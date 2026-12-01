import type { APIRoute } from "astro";

const getRobotsTxt = (site: URL) => {
  const sitemapURL = new URL("sitemap-index.xml", site);
  const rssURL = new URL("rss.xml", site);
  const llmsURL = new URL("llms.txt", site);

  return `User-agent: *
Allow: /
Disallow: /admin/
Disallow: /.well-known/
Disallow: /api/
Disallow: /age-25/
Disallow: /ncaa-roadmap/

# Traditional Search Engines
User-agent: Googlebot
Allow: /

User-agent: Bingbot
Allow: /

User-agent: Baiduspider
Allow: /

User-agent: 360Spider
Allow: /

User-agent: Sogou web spider
Allow: /

# AI Search & Citation Crawlers (GEO)
User-agent: OAI-SearchBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Claude-SearchBot
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: Google-Extended
Allow: /

# Discovery
Sitemap: ${sitemapURL.href}
Sitemap: ${rssURL.href}
# LLMs guide: ${llmsURL.href}
`;
};

export const GET: APIRoute = ({ site }) => {
  const base = site ?? new URL("https://cihebi.top/");
  return new Response(getRobotsTxt(base), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
