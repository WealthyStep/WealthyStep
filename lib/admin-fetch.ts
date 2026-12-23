"use client";

import { supabaseBrowser } from "@/lib/supabase-browser";

let refreshInFlight: Promise<{ token: string; user: any; session: any } | null> | null = null;
const LAST_REFRESH_TS_KEY = "ws_admin_last_refresh_at";

async function executeRefresh(): Promise<{
  token: string;
  user: any;
  session: any;
} | null> {
  try {
    let refreshToken: string | undefined;
    if (typeof window !== "undefined") {
      // If another tab completed a refresh within the last 8 seconds, reuse its fresh session
      const lastRefreshTs = Number(localStorage.getItem(LAST_REFRESH_TS_KEY) || "0");
      const localStr = localStorage.getItem("ws_admin_session");
      if (localStr) {
        try {
          const parsed = JSON.parse(localStr);
          if (
            lastRefreshTs > 0 &&
            Date.now() - lastRefreshTs < 8000 &&
            parsed?.access_token &&
            parsed?.user
          ) {
            return { token: parsed.access_token, user: parsed.user, session: parsed };
          }
          refreshToken = parsed?.refresh_token;
        } catch {}
      }
    }

    const res = await fetch("/api/admin/refresh/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(refreshToken ? { refresh_token: refreshToken } : {}),
    });

    if (!res.ok) return null;
    const data = await res.json();
    if (data?.success && data?.token && data?.user) {
      if (typeof window !== "undefined") {
        localStorage.setItem("ws_admin_session", JSON.stringify(data.session));
        localStorage.setItem(LAST_REFRESH_TS_KEY, String(Date.now()));
        window.dispatchEvent(
          new CustomEvent("ws-admin-token-refreshed", {
            detail: { token: data.token, user: data.user },
          })
        );
      }
      try {
        await supabaseBrowser.auth.setSession({
          access_token: data.token,
          refresh_token: data.session?.refresh_token || "",
        });
        supabaseBrowser.realtime.setAuth(data.token);
      } catch {}
      return { token: data.token, user: data.user, session: data.session };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Single-flight admin token refresh (in-tab + cross-tab via Web Locks API).
 * Deduplicates concurrent refresh calls across tabs/modules so Supabase refresh
 * token rotation never races or invalidates an active session.
 */
export async function refreshAdminSession(): Promise<{
  token: string;
  user: any;
  session: any;
} | null> {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  refreshInFlight = (async () => {
    try {
      if (typeof navigator !== "undefined" && navigator.locks?.request) {
        return await navigator.locks.request("ws_admin_refresh_lock", () => executeRefresh());
      }
      return await executeRefresh();
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

/**
 * Performs an authenticated admin fetch with automatic single-flight 401 recovery.
 */
export async function adminFetch(
  input: RequestInfo | URL,
  init: RequestInit = {},
  authToken?: string | null,
  onSessionExpired?: () => void
): Promise<Response> {
  const buildHeaders = (tok?: string | null): Headers => {
    const h = new Headers(init.headers || {});
    if (tok && tok !== "cookie-authenticated") {
      h.set("Authorization", `Bearer ${tok}`);
    }
    return h;
  };

  let res = await fetch(input, {
    ...init,
    headers: buildHeaders(authToken),
    credentials: "include",
  });

  if (res.status === 401) {
    const refreshed = await refreshAdminSession();
    if (refreshed?.token) {
      res = await fetch(input, {
        ...init,
        headers: buildHeaders(refreshed.token),
        credentials: "include",
      });
    }
    if (res.status === 401 && onSessionExpired) {
      onSessionExpired();
    }
  }

  return res;
}
