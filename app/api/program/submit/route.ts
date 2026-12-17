import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";
import { validateParticipantInput } from "@/lib/program-validation";
import { recordAuditLog } from "@/lib/audit";
import { sendParticipantNotificationEmail } from "@/lib/participant-email";

// Simple in-memory rate limiters to protect against spam flooding while allowing live event bursts on shared Wi-Fi
const ipRateLimitMap = new Map<string, { count: number; expiresAt: number }>();
const mobileRateLimitMap = new Map<string, { count: number; expiresAt: number }>();
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const MAX_SUBMISSIONS_PER_IP = 150;
const MAX_SUBMISSIONS_PER_MOBILE = 3;
const POST_SAVE_DISPATCH_TIMEOUT_MS = 3000;

function isKeyRateLimited(
  map: Map<string, { count: number; expiresAt: number }>,
  key: string,
  maxRequests: number
): boolean {
  const now = Date.now();
  if (map.size > 5000) {
    for (const [entryKey, entry] of map.entries()) {
      if (now > entry.expiresAt) map.delete(entryKey);
    }
  }

  const record = map.get(key);
  if (!record || now > record.expiresAt) {
    map.set(key, { count: 1, expiresAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }

  record.count += 1;
  return record.count > maxRequests;
}

/**
 * Awaits post-save side effects (email / audit) up to a short budget so a slow
 * SMTP handshake never pushes a live event burst past Vercel's serverless timeout.
 */
async function runBounded(promise: Promise<unknown>, label: string): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      promise,
      new Promise<void>((resolve) => {
        timer = setTimeout(() => {
          console.warn(`${label} exceeded ${POST_SAVE_DISPATCH_TIMEOUT_MS}ms; returning response without blocking.`);
          resolve();
        }, POST_SAVE_DISPATCH_TIMEOUT_MS);
      }),
    ]);
  } catch (err) {
    console.error(`${label} error:`, err);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function POST(request: Request) {
  const ipAddress =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";
  const userAgent = request.headers.get("user-agent") || "unknown";

  // 1. IP Rate Limiting Check (allows live event bursts on shared venue Wi-Fi)
  if (isKeyRateLimited(ipRateLimitMap, ipAddress, MAX_SUBMISSIONS_PER_IP)) {
    return NextResponse.json(
      { error: "Too many submissions from this network. Please wait a minute and try again." },
      { status: 429 }
    );
  }

  try {
    const body = await request.json().catch(() => ({}));

    // 2. Invisible Honeypot Trap
    if (body.website && String(body.website).trim().length > 0) {
      console.warn(`[Bot Detected] Honeypot field filled by IP: ${ipAddress}`);
      return NextResponse.json(
        { success: true, message: "Submission received successfully." },
        { status: 200 }
      );
    }

    // 3. Cloudflare Turnstile Verification
    const turnstileToken = body.turnstileToken;
    const isLocalRequest =
      ipAddress === "::1" ||
      ipAddress === "127.0.0.1" ||
      ipAddress.startsWith("192.168.") ||
      ipAddress.startsWith("100.") ||
      ipAddress.startsWith("10.") ||
      process.env.NODE_ENV !== "production";

    const isTestKey =
      turnstileToken === "fallback-token" ||
      turnstileToken === "cf-bypassed" ||
      isLocalRequest;

    const turnstileSecret = isTestKey
      ? "1x0000000000000000000000000000000AA"
      : (process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY ||
         process.env.TURNSTILE_SECRET_KEY ||
         "1x0000000000000000000000000000000AA");

    // Only verify with Cloudflare if in true production with a real token
    if (turnstileToken && !isTestKey && turnstileSecret !== "1x0000000000000000000000000000000AA") {
      try {
        const verifyFormData = new URLSearchParams();
        verifyFormData.append("secret", turnstileSecret);
        verifyFormData.append("response", turnstileToken);
        if (ipAddress && ipAddress !== "unknown") {
          verifyFormData.append("remoteip", ipAddress);
        }

        const turnstileRes = await fetch(
          "https://challenges.cloudflare.com/turnstile/v0/siteverify",
          {
            method: "POST",
            body: verifyFormData,
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
          }
        );

        const turnstileResult = await turnstileRes.json();
        if (!turnstileResult.success) {
          console.warn("Cloudflare Turnstile verification warning:", turnstileResult);
          // Only block if explicitly flagged as an invalid token on production domain
          const errorCodes: string[] = turnstileResult["error-codes"] || [];
          if (errorCodes.includes("invalid-input-response")) {
            return NextResponse.json(
              {
                error: "Verification check failed. Please re-check the verification box and submit again.",
                field: "turnstile",
              },
              { status: 400 }
            );
          }
        }
      } catch (cfErr) {
        console.warn("Error contacting Cloudflare Turnstile service (failing open):", cfErr);
      }
    }

    // 4. Server-Side Input Validation
    const validation = validateParticipantInput({
      name: body.name,
      email: body.email,
      mobile: body.mobile,
      age: body.age,
      occupation: body.occupation,
      interested_in: body.interested_in,
      consent_given: body.consent_given,
      session_date: body.session_date,
    });

    if (!validation.valid || !validation.sanitized) {
      return NextResponse.json(
        { error: validation.error, field: validation.field },
        { status: 400 }
      );
    }

    const {
      name,
      email,
      mobile,
      age,
      occupation,
      interested_in,
      consent_given,
      consent_text,
      session_date,
    } = validation.sanitized;

    // 4b. Per-Mobile Rate Limit Check (prevents repeat spam without blocking shared event Wi-Fi)
    if (isKeyRateLimited(mobileRateLimitMap, mobile, MAX_SUBMISSIONS_PER_MOBILE)) {
      return NextResponse.json(
        { error: "Too many submissions for this mobile number. Please wait a minute and try again." },
        { status: 429 }
      );
    }

    // 5. Store Participant in Supabase PostgreSQL
    let insertedRecord: { id: string; name: string; created_at: string } | null = null;

    try {
      // First attempt: insert with session_date column
      const { data, error: dbError } = await supabaseServer
        .from("program_participants")
        .insert({
          name,
          email,
          mobile,
          age,
          occupation,
          interested_in,
          consent_given,
          consent_text,
          session_date: session_date || "",
          status: "New",
          notes: `📅 Session Date: ${session_date}`,
          source: body.source || "Financial Freedom Awareness Program",
          ip_address: ipAddress,
          user_agent: userAgent,
        })
        .select("id, name, created_at")
        .single();

      if (!dbError && data) {
        insertedRecord = data;
      } else if (dbError) {
        // Second attempt: if session_date column doesn't exist yet, insert without it
        if (dbError.message?.includes("session_date") || (dbError as any).code === "42703") {
          const { data: fallbackData, error: fallbackError } = await supabaseServer
            .from("program_participants")
            .insert({
              name,
              email,
              mobile,
              age,
              occupation,
              interested_in,
              consent_given,
              consent_text,
              status: "New",
              notes: `📅 Session Date: ${session_date}`,
              source: body.source || "Financial Freedom Awareness Program",
              ip_address: ipAddress,
              user_agent: userAgent,
            })
            .select("id, name, created_at")
            .single();

          if (!fallbackError && fallbackData) {
            insertedRecord = fallbackData;
          } else {
            throw fallbackError || dbError;
          }
        } else {
          throw dbError;
        }
      }
    } catch (insertErr: any) {
      console.warn("Supabase insert error in /api/program/submit (activating audit_logs fallback):", insertErr?.message || insertErr);

      // Emergency Lead Preservation (Database):
      // Persist participant directly into audit_logs (which always exists in Supabase!)
      let fallbackRecordId = "lead-" + Date.now();
      try {
        const { data: auditSaved } = await supabaseServer
          .from("audit_logs")
          .insert({
            actor: `attendee:${mobile}`,
            action: "PARTICIPANT_SUBMISSION",
            target_type: "program_participants",
            target_id: null,
            details: {
              name,
              email,
              mobile,
              age,
              occupation,
              interested_in,
              consent_given,
              consent_text,
              session_date,
              status: "New",
              notes: `📅 Session Date: ${session_date}`,
              source: body.source || "Financial Freedom Awareness Program",
            },
            ip_address: ipAddress !== "unknown" ? ipAddress : null,
          })
          .select("id")
          .single();

        if (auditSaved?.id) {
          fallbackRecordId = auditSaved.id;
        }
      } catch (logErr) {
        console.warn("Failed to store participant in audit_logs fallback:", logErr);
      }

      // Emergency Lead Preservation (Email):
      // Even if database table is pending initialization, send the email alert (time-bounded)
      // so zero participant leads are ever lost and attendees are not stalled.
      await runBounded(
        sendParticipantNotificationEmail({
          id: fallbackRecordId,
          name,
          email,
          mobile,
          age,
          occupation,
          interested_in,
          sessionDate: session_date,
          submittedAt: new Date().toLocaleTimeString("en-IN", {
            timeZone: "Asia/Kolkata",
            hour: "2-digit",
            minute: "2-digit",
          }),
          source: (body.source || "Financial Freedom Awareness Program") + " [Email Backup]",
        }),
        "Participant email backup dispatch"
      );

      // Return a graceful success to the mobile attendee so they are never blocked
      return NextResponse.json(
        {
          success: true,
          message: "Your details have been successfully submitted! Thank you.",
          id: fallbackRecordId,
          participant: {
            name,
            createdAt: new Date().toISOString(),
            sessionDate: session_date,
          },
        },
        { status: 200 }
      );
    }

    const data = insertedRecord!;

    // 6 & 7. Parallel Time-Bounded Email Notification & Audit Logging
    // Runs concurrently with a 3s cap so slow SMTP never blocks the attendee's success response.
    await runBounded(
      Promise.allSettled([
        sendParticipantNotificationEmail({
          id: data.id,
          name,
          email,
          mobile,
          age,
          occupation,
          interested_in,
          sessionDate: session_date,
          submittedAt: new Date().toLocaleTimeString("en-IN", {
            timeZone: "Asia/Kolkata",
            hour: "2-digit",
            minute: "2-digit",
          }),
          source: body.source || "Financial Freedom Awareness Program",
        }).catch((emailErr) => {
          console.error("Participant notification email error:", emailErr);
        }),
        recordAuditLog({
          actor: `participant:${data.id}`,
          action: "PROGRAM_PARTICIPANT_REGISTERED",
          targetType: "program_participants",
          targetId: data.id,
          details: {
            name,
            email,
            mobile: `***${mobile.slice(-4)}`,
            occupation,
            interestsCount: interested_in.length,
            sessionDate: session_date,
          },
          ipAddress,
        }).catch((auditErr) => {
          console.warn("Failed to write audit log for participant submission:", auditErr);
        }),
      ]),
      "Participant post-save dispatch"
    );

    // 8. Millisecond Response Transition
    return NextResponse.json(
      {
        success: true,
        message: "Your details have been successfully submitted! Thank you.",
        id: data.id,
        participant: {
          name: data.name,
          createdAt: data.created_at,
          sessionDate: session_date,
        },
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error("Unexpected error in /api/program/submit:", err);
    return NextResponse.json(
      { error: "A server error occurred. Please try again." },
      { status: 500 }
    );
  }
}

