import type { APIRoute } from "astro";
import getAllPosts from "@/utils/getAllPosts";
import getSortedPosts from "@/utils/getSortedPosts";
import { getPath } from "@/utils/getPath";
import { SITE } from "@/config";
import portfolio from "@/data/portfolio.json";

const PORTFOLIO_ORIGIN = "https://paper.cihebi.vip/me/";
const resolveProjectUrl = (url: string) => {
  if (!url) return "";
  if (/^https?:\/\//i.test(url) || url.startsWith("/")) return url;
  return new URL(url.replace(/^\.\//, ""), PORTFOLIO_ORIGIN).href;
};

export const GET: APIRoute = async () => {
  const posts = await getAllPosts();
  const published = getSortedPosts(posts.filter(({ data }) => !data.draft));
  const origin = SITE.website.replace(/\/$/, "");
  const publishedProjects = (portfolio.projects ?? []).filter(
    p => p.published !== false
  );

  const lines: string[] = [
    `# ${SITE.title}`,
    "",
    `> ${SITE.desc} — 涵盖 AI4Science（蛋白质设计、纳米抗体、分子对接、扩散模型）、大模型微调与 GraphRAG、AI Agent 与自动化知识库落地。`,
    "",
    "## 核心入口",
    `- 门户首页: ${origin}/`,
    `- 个人能力与产品服务: ${origin}/services/`,
    `- 技术博客归档: ${origin}/posts/`,
    `- 专题标签索引: ${origin}/tags/`,
    `- 站内全文搜索: ${origin}/search/`,
    `- 行思录（短思考沉淀）: ${origin}/xingsi/`,
    `- 关于作者: ${origin}/about/`,
    `- RSS 订阅: ${origin}/rss.xml`,
    `- Sitemap: ${origin}/sitemap-index.xml`,
    "",
    "## 在线产品、专题与外部工作台",
    `- PaperLumen 科研论文与知识图谱工作台（3,100+ 篇论文方案卡 / 7.1 万图表）: https://paper.cihebi.vip/`,
    `- 个人能力与技术服务清单（数据驱动，完整介绍见 ${origin}/services/）: ${origin}/services/`,
  ];

  for (const proj of publishedProjects) {
    lines.push(
      `- [${proj.title}](${resolveProjectUrl(proj.url)}) (${proj.status}): ${proj.summary}`
    );
  }

  lines.push("", "## 核心技术能力方向");
  for (const cat of portfolio.categories) {
    const capTitles = portfolio.capabilities
      .filter(c => c.categoryId === cat.id)
      .map(c => c.title)
      .join(" / ");
    lines.push(`- **${cat.name}**：${cat.summary}（涵盖：${capTitles}）`);
  }

  lines.push("", `## 全部已发布文章（共 ${published.length} 篇，按时间倒序）`);
  for (const post of published) {
    const path = getPath(post.id, post.filePath);
    const url = `${origin}${path.startsWith("/") ? path : `/${path}`}`;
    const date = new Date(post.data.modDatetime ?? post.data.pubDatetime)
      .toISOString()
      .slice(0, 10);
    const desc = (post.data.description || "").replace(/\s+/g, " ").trim();
    lines.push(`- [${post.data.title}](${url}) (${date}): ${desc}`);
  }

  lines.push("");

  return new Response(lines.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
