import { needsSignIn, SIGNED_IN_PATHS } from "@/lib/signed-in-paths";

/**
 * Crawlers: which requests the proxy (src/proxy.ts) turns away before anything else runs, and what
 * robots.txt (src/app/robots.ts) asks of them. Both read this file, so they never differ. Kept free
 * of Next.js so the unit tests read it directly. Pages here are built for each request, so a
 * crawler costs server time on every page it opens; turned away in the proxy, it costs one short
 * run with no session read, database call or page built. Ported from Project OS (src/lib/crawlers.ts).
 */

/**
 * AI crawlers, by the names they give in their user agent and read in robots.txt. robots.txt
 * disallows them everywhere and the proxy turns them away from every page. Google-Extended and
 * Applebot-Extended are robots.txt names only, so they never match a user agent.
 */
export const AI_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "Claude-Web",
  "anthropic-ai",
  "CCBot",
  "Google-Extended",
  "Applebot-Extended",
  "PerplexityBot",
  "Perplexity-User",
  "Bytespider",
  "Amazonbot",
  "meta-externalagent",
  "meta-externalfetcher",
  "FacebookBot",
  "cohere-ai",
  "cohere-training-data-crawler",
  "Diffbot",
  "ImagesiftBot",
  "Omgilibot",
  "Timpibot",
  "YouBot",
  "AI2Bot",
  "PanguBot",
  "DuckAssistBot",
  "MistralAI-User",
] as const;

/** A pattern that matches any of the names, as written, whatever their case. */
const anyOf = (names: readonly string[]) =>
  new RegExp(names.map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "i");

const AI_CRAWLER = anyOf(AI_CRAWLERS);

/**
 * What robots.txt asks every other crawler to stay out of: the signed-in areas, sign-in itself,
 * /api/, and every address with a query string (filters, tabs and the month view repeat the same
 * content in endless combinations).
 */
export const ROBOTS_DISALLOW = [...SIGNED_IN_PATHS, "/sign-in", "/auth", "/api/", "/*?"];

/** What it allows, even with a query string: the page files and the link preview image. */
export const ROBOTS_ALLOW = ["/", "/_next/static/", "/og-image.png"];

/** Seconds between two requests, for the crawlers that read Crawl-delay (not Google's). */
export const CRAWL_DELAY_SECONDS = 10;

/**
 * Words other crawlers name themselves with, or a web address to read about them ("+https://…"),
 * which no browser gives. "bot" counts only at the end of a word or name ("Googlebot/2.1",
 * "UptimeRobot/2.0"), never inside one, and never in "CUBOT", a phone maker Android browsers name.
 */
const CRAWLER_WORD = /(?<!cu)bot(?![a-z])|crawl|spider|slurp|scraper|scrapy|fetcher|archiver|\+https?:\/\//i;

/** Crawlers whose user agent has none of those words: Google's tools and Bing's page previews. */
const NAMED_CRAWLER = /GoogleOther|Google-InspectionTool|BingPreview/i;

/**
 * The HTTP libraries scripts use, named at the start of their user agent ("curl/8.5.0",
 * "python-requests/2.32.3"; Node's own fetch sends just "node"). Browsers start theirs with
 * "Mozilla/5.0", and Playwright's own requests with "Playwright/".
 */
const SCRIPT = /^(?:curl|wget|python|go-http-client|java|apache-httpclient|okhttp|axios|node-fetch|undici|libwww-perl|node$)/i;

/**
 * Fetchers that open only the page a person is on, to read it aloud, and follow no link. The
 * query-string rule doesn't apply to them. They are not AI crawlers.
 */
export const READ_ALOUD_FETCHERS = ["Google-Read-Aloud"] as const;

const READ_ALOUD = anyOf(READ_ALOUD_FETCHERS);

/** Whether the user agent names an AI crawler (AI_CRAWLERS). */
export function isAiCrawler(userAgent: string | null | undefined) {
  return AI_CRAWLER.test(userAgent ?? "");
}

/**
 * Whether the user agent names itself as a crawler or script, AI crawlers included. No user agent
 * at all doesn't count: a privacy tool can remove it, and that person must still be able to sign in.
 */
export function isCrawler(userAgent: string | null | undefined) {
  const ua = (userAgent ?? "").trim();
  return AI_CRAWLER.test(ua) || CRAWLER_WORD.test(ua) || NAMED_CRAWLER.test(ua) || SCRIPT.test(ua);
}

/** Whether the user agent names a fetcher that reads a person's page aloud (READ_ALOUD_FETCHERS). */
export function readsAloud(userAgent: string | null | undefined) {
  return READ_ALOUD.test(userAgent ?? "");
}

/**
 * Whether one of the cookies is Supabase's sign-in cookie: "sb-<project>-auth-token", split into
 * ".0", ".1" and so on when long, or "…-auth-token-code-verifier" while an emailed link is on its
 * way. Crawlers don't sign in.
 */
export function hasSessionCookie(names: Iterable<string>) {
  for (const name of names) if (/^sb-.+-auth-token(?:[.-]|$)/.test(name)) return true;
  return false;
}

export type CrawlerRequest = {
  /** The User-Agent header, or null without one. */
  userAgent: string | null;
  /** The path, without the query string. */
  pathname: string;
  /** The query string with its "?", or "". */
  search: string;
  /** Whether the request carries a Supabase sign-in cookie (hasSessionCookie). */
  hasSessionCookie: boolean;
};

/** Why a request is turned away. */
export type CrawlerRefusal = "ai-crawler" | "query-string" | "signed-in-area";

/**
 * Whether the proxy turns this request away, and why; null lets it through. Nothing under /api/
 * (the daily keepalive) and never robots.txt. Then: an AI crawler on every page; any other crawler
 * on an address with a query string (not a read-aloud fetcher), or in the signed-in areas. A
 * request with a sign-in cookie, or with no user agent, is never turned away by the last two.
 */
export function crawlerRefusal(request: CrawlerRequest): CrawlerRefusal | null {
  const { pathname, userAgent } = request;
  if (pathname === "/robots.txt" || pathname === "/api" || pathname.startsWith("/api/")) return null;
  if (isAiCrawler(userAgent)) return "ai-crawler";
  if (request.hasSessionCookie || !isCrawler(userAgent)) return null;
  if (request.search.length > 1 && !readsAloud(userAgent)) return "query-string";
  if (needsSignIn(pathname)) return "signed-in-area";
  return null;
}

/** Headers of the proxy's empty 403: no cache may keep a refusal meant for one crawler. */
export const REFUSAL_HEADERS = { "Cache-Control": "private, no-store" } as const;
