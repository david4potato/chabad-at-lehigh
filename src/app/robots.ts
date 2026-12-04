import type { MetadataRoute } from "next";
import { AI_CRAWLERS, CRAWL_DELAY_SECONDS, ROBOTS_ALLOW, ROBOTS_DISALLOW } from "@/lib/crawlers";

// The same rules the proxy enforces (src/lib/crawlers.ts). Pages stay noindex until launch.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: [...AI_CRAWLERS], disallow: "/" },
      { userAgent: "*", allow: ROBOTS_ALLOW, disallow: ROBOTS_DISALLOW, crawlDelay: CRAWL_DELAY_SECONDS },
    ],
  };
}
