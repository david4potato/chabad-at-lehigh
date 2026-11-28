import { NextResponse, type NextRequest } from "next/server";
import { crawlerRefusal, hasSessionCookie, REFUSAL_HEADERS } from "@/lib/crawlers";
import { updateSession } from "@/lib/supabase/proxy";

// Crawlers are turned away first (src/lib/crawlers.ts), before the session is read or anything is
// built, so they cost almost nothing. Everyone else's session is refreshed.
export async function proxy(request: NextRequest) {
  const refusal = crawlerRefusal({
    userAgent: request.headers.get("user-agent"),
    pathname: request.nextUrl.pathname,
    search: request.nextUrl.search,
    hasSessionCookie: hasSessionCookie(request.cookies.getAll().map((cookie) => cookie.name)),
  });
  if (refusal) return new NextResponse(null, { status: 403, headers: REFUSAL_HEADERS });
  return updateSession(request);
}

export const config = {
  matcher: [
    // Everything except static assets and image files. robots.txt stays out, so every crawler can read it.
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|robots.txt|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
