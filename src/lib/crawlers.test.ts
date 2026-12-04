import { describe, expect, it } from "vitest";
import { crawlerRefusal, hasSessionCookie, isCrawler } from "./crawlers";

const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const GOOGLEBOT = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
const GPTBOT = "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2; +https://openai.com/gptbot";

const req = (userAgent: string | null, path: string, signedIn = false) => {
  const [pathname, query] = path.split("?");
  return { userAgent, pathname, search: query === undefined ? "" : `?${query}`, hasSessionCookie: signedIn };
};

describe("crawlerRefusal", () => {
  it("turns AI crawlers away from every page, but never from /api/ or robots.txt", () => {
    expect(crawlerRefusal(req(GPTBOT, "/"))).toBe("ai-crawler");
    expect(crawlerRefusal(req(GPTBOT, "/events/demo"))).toBe("ai-crawler");
    expect(crawlerRefusal(req(GPTBOT, "/robots.txt"))).toBeNull();
    expect(crawlerRefusal(req(GPTBOT, "/api/keepalive"))).toBeNull();
  });

  it("lets other crawlers read public pages, but not query strings or signed-in areas", () => {
    expect(crawlerRefusal(req(GOOGLEBOT, "/events"))).toBeNull();
    expect(crawlerRefusal(req(GOOGLEBOT, "/events/calendar.ics"))).toBeNull();
    expect(crawlerRefusal(req(GOOGLEBOT, "/events?view=month"))).toBe("query-string");
    expect(crawlerRefusal(req(GOOGLEBOT, "/admin/events"))).toBe("signed-in-area");
    expect(crawlerRefusal(req("curl/8.5.0", "/profile"))).toBe("signed-in-area");
  });

  it("never turns away a browser, a request with no user agent, or someone signed in", () => {
    expect(crawlerRefusal(req(CHROME, "/events?view=month"))).toBeNull();
    expect(crawlerRefusal(req(null, "/admin"))).toBeNull();
    expect(crawlerRefusal(req(GOOGLEBOT, "/admin", true))).toBeNull();
  });

  it("lets a read-aloud fetcher open the page a person is on", () => {
    const ua = "Mozilla/5.0 (compatible; Google-Read-Aloud; +https://support.google.com/webmasters/answer/1061943)";
    expect(crawlerRefusal(req(ua, "/sign-in?next=/profile"))).toBeNull();
  });
});

describe("isCrawler", () => {
  it("tells crawlers and scripts from browsers and test tools", () => {
    expect(isCrawler(GOOGLEBOT)).toBe(true);
    expect(isCrawler("UptimeRobot/2.0")).toBe(true);
    expect(isCrawler("node")).toBe(true);
    expect(isCrawler(CHROME)).toBe(false);
    expect(isCrawler("Mozilla/5.0 (Linux; Android 12; CUBOT KINGKONG 7) Chrome/120.0 Mobile Safari/537.36")).toBe(false);
    expect(isCrawler("Playwright/1.56.0 (x64; ubuntu 24.04) node/22.22")).toBe(false);
  });
});

describe("hasSessionCookie", () => {
  it("finds Supabase's sign-in cookie, whole or split", () => {
    expect(hasSessionCookie(["sb-abc-auth-token"])).toBe(true);
    expect(hasSessionCookie(["sb-abc-auth-token.0", "sb-abc-auth-token.1"])).toBe(true);
    expect(hasSessionCookie(["sb-abc-auth-token-code-verifier"])).toBe(true);
    expect(hasSessionCookie(["theme", "sb-abc-other"])).toBe(false);
  });
});
