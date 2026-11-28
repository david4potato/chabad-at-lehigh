/**
 * Areas that need a signed-in person. The proxy sends signed-out visitors to the sign-in page sooner
 * (pages also check on the server), turns crawlers away from them (src/lib/crawlers.ts), and
 * robots.txt asks crawlers to stay out. Kept free of Next.js so unit tests can read it.
 */
export const SIGNED_IN_PATHS = ["/admin", "/my-events", "/profile", "/notifications", "/welcome"];

/** Whether the path is one of SIGNED_IN_PATHS or under one. */
export function needsSignIn(pathname: string) {
  return SIGNED_IN_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}
