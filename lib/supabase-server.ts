import { createClient } from "@supabase/supabase-js";

// Ensure this client is only instantiated on the server
if (typeof window !== "undefined") {
  throw new Error("supabase-server cannot be used on the client side");
}

const supabaseUrl =
  process.env.SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  "https://cfovajnpjxawuctmnwuy.supabase.co";

const supabaseServiceRoleKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY || "placeholder-key-for-build";

if (!process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.NODE_ENV === "production") {
  console.error(
    "[CRITICAL] SUPABASE_SERVICE_ROLE_KEY is missing in server environment. Admin queries will fail under RLS."
  );
}

export const supabaseServer = createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
  global: {
    fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }),
  },
});

/**
 * Per-request ephemeral auth client for signInWithPassword / refreshSession.
 * Prevents Supabase JS from mutating the singleton supabaseServer service_role
 * Authorization header into an authenticated user JWT.
 */
export function createSupabaseAuthClient() {
  return createClient(supabaseUrl, supabaseServiceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    global: {
      fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }),
    },
  });
}
