#!/usr/bin/env node
/**
 * 增量推送最新站点 URL 到 Bing (IndexNow) 与 百度普通收录 API。
 *
 * 用法：
 *   node scripts/push-search-engines.mjs
 *   node scripts/push-search-engines.mjs --limit 50
 *   node scripts/push-search-engines.mjs --urls https://cihebi.top/posts/xxx
 *
 * 环境变量：
 *   SITE_URL          默认 https://cihebi.top
 *   INDEXNOW_KEY      默认 c1eb4a9f7e2d4816a5c390b2d4f6e81a (需与 public/<key>.txt 一致)
 *   BAIDU_PUSH_TOKEN  可选，配置后自动同步推送到百度普通收录 API
 */

const SITE_URL = (process.env.SITE_URL || "https://cihebi.top").replace(/\/$/, "");
const HOST = new URL(SITE_URL).host;
const INDEXNOW_KEY =
  process.env.INDEXNOW_KEY || "c1eb4a9f7e2d4816a5c390b2d4f6e81a";
const BAIDU_PUSH_TOKEN = process.env.BAIDU_PUSH_TOKEN || "";

function parseArgs(argv) {
  const args = { urls: [], limit: 100 };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--limit" && argv[i + 1]) {
      args.limit = Number(argv[++i]) || 100;
    } else if (argv[i] === "--urls") {
      while (argv[i + 1] && !argv[i + 1].startsWith("--")) {
        args.urls.push(argv[++i]);
      }
    }
  }
  return args;
}

async function fetchSitemapUrls(limit) {
  const indexRes = await fetch(`${SITE_URL}/sitemap-index.xml`);
  if (!indexRes.ok) {
    throw new Error(`Failed to fetch sitemap-index.xml: HTTP ${indexRes.status}`);
  }
  const indexXml = await indexRes.text();
  const childSitemaps = [...indexXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    m => m[1].trim()
  );

  const urls = [];
  for (const sm of childSitemaps) {
    const res = await fetch(sm);
    if (!res.ok) continue;
    const xml = await res.text();
    for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
      urls.push(m[1].trim());
    }
  }
  return [...new Set(urls)].slice(0, limit);
}

async function pushIndexNow(urlList) {
  const payload = {
    host: HOST,
    key: INDEXNOW_KEY,
    keyLocation: `${SITE_URL}/${INDEXNOW_KEY}.txt`,
    urlList,
  };
  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(payload),
  });
  console.log(
    `[IndexNow/Bing] status=${res.status} pushed=${urlList.length} urls`
  );
  if (!res.ok) {
    console.warn("[IndexNow/Bing] response:", await res.text());
  }
}

async function pushBaidu(urlList) {
  if (!BAIDU_PUSH_TOKEN) {
    console.log("[Baidu] skipped (BAIDU_PUSH_TOKEN not set)");
    return;
  }
  const endpoint = `http://data.zz.baidu.com/urls?site=${encodeURIComponent(
    SITE_URL
  )}&token=${encodeURIComponent(BAIDU_PUSH_TOKEN)}`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "text/plain" },
    body: urlList.join("\n"),
  });
  const text = await res.text();
  console.log(`[Baidu] status=${res.status} response=${text}`);
}

async function main() {
  const { urls, limit } = parseArgs(process.argv.slice(2));
  const urlList = urls.length > 0 ? urls : await fetchSitemapUrls(limit);
  if (urlList.length === 0) {
    console.log("No URLs found to push.");
    return;
  }
  console.log(`Prepared ${urlList.length} URLs for ${SITE_URL}`);
  await pushIndexNow(urlList);
  await pushBaidu(urlList);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
