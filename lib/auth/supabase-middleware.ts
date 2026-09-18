import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSafeRedirectUrl } from "./redirect";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/doctor",
  "/history",
  "/progress",
  "/topics",
  "/settings",
  "/security",
];

const AUTH_PAGES = ["/login"];

/**
 * Middleware session handler for Supabase Auth in Next.js App Router.
 * Refreshes auth cookies and enforces server-side route access policies.
 */
export async function updateSession(request: NextRequest): Promise<NextResponse> {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabaseUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    "https://placeholder-project.supabase.co";
  const supabaseAnonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-anon-key";

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  // IMPORTANT: Use getUser() instead of getSession() for trustworthy server-side verification
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;

  const isProtectedRoute = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  const isAuthPage = AUTH_PAGES.some(
    (page) => pathname === page || pathname.startsWith(`${page}/`)
  );

  // 1. If user is NOT authenticated and attempts to access a protected route
  if (!user && isProtectedRoute) {
    const redirectUrl = new URL("/login", request.url);
    const safeTarget = getSafeRedirectUrl(pathname + request.nextUrl.search);
    redirectUrl.searchParams.set("redirectTo", safeTarget);
    return NextResponse.redirect(redirectUrl);
  }

  // 2. If user IS authenticated and attempts to access the login page
  if (user && isAuthPage) {
    const rawRedirect = request.nextUrl.searchParams.get("redirectTo");
    const safeTarget = getSafeRedirectUrl(rawRedirect, "/dashboard");
    const redirectUrl = new URL(safeTarget, request.url);
    return NextResponse.redirect(redirectUrl);
  }

  return supabaseResponse;
}
