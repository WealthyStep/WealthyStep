import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { supabaseServer } from "@/lib/supabase-server";
import { getB2FileBytes, getB2SignedPreviewUrl } from "@/lib/b2";
import { recordAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (!auth.authenticated) return auth.response;

  const { id } = await params;
  const url = new URL(request.url);
  const isStream = url.searchParams.get("stream") === "1" || url.searchParams.get("stream") === "true";

  try {
    const { data: doc, error } = await supabaseServer
      .from("documents")
      .select("id, client_id, title, file_key, file_size, mime_type")
      .eq("id", id)
      .single();

    if (error || !doc) {
      return NextResponse.json({ error: "Document not found." }, { status: 404 });
    }

    const ipAddress =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "unknown";

    await recordAuditLog({
      actor: auth.user.email || "admin",
      actorId: auth.user.id,
      action: "DOCUMENT_PREVIEWED",
      module: "client_vault",
      targetType: "document",
      targetId: doc.id,
      result: "success",
      ipAddress,
      userAgent: request.headers.get("user-agent"),
      details: { clientId: doc.client_id, title: doc.title, mode: isStream ? "stream" : "signed_url" },
    });

    // Direct Binary Stream mode (same-origin, 0 frame restriction)
    if (isStream) {
      const { buffer, contentType, contentLength } = await getB2FileBytes(doc.file_key);

      return new Response(new Uint8Array(buffer), {
        status: 200,
        headers: {
          "Content-Type": contentType || "application/pdf",
          "Content-Disposition": `inline; filename="${encodeURIComponent(doc.title)}.pdf"`,
          "Content-Length": String(contentLength || buffer.length),
          "Cache-Control": "private, max-age=300",
          "X-Frame-Options": "SAMEORIGIN",
        },
      });
    }

    // JSON Metadata mode
    const signedUrl = await getB2SignedPreviewUrl(doc.file_key, 300);

    return NextResponse.json({
      success: true,
      title: doc.title,
      fileSize: doc.file_size,
      signedUrl,
      streamUrl: `/api/admin/documents/${id}/preview?stream=1`,
    });
  } catch (err: any) {
    console.error("Error in admin document preview:", err);
    return NextResponse.json({ error: "Failed to load document." }, { status: 500 });
  }
}
