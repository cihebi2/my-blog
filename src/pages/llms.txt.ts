import type { APIRoute } from "astro";
import getAllPosts from "@/utils/getAllPosts";
import getSortedPosts from "@/utils/getSortedPosts";
import { getPath } from "@/utils/getPath";
import { SITE } from "@/config";

export const GET: APIRoute = async () => {
  const posts = await getAllPosts();
  const published = getSortedPosts(posts.filter(({ data }) => !data.draft));
  const origin = SITE.website.replace(/\/$/, "");

  const lines: string[] = [
    `# ${SITE.title}`,
    "",
    `> ${SITE.desc} — 涵盖 AI4Science（蛋白质设计、纳米抗体、分子对接、扩散模型）、大模型微调与 GraphRAG、AI Agent 与自动化知识库落地。`,
    "",
    "## 核心入口",
    `- 门户首页: ${origin}/`,
    `- 技术博客归档: ${origin}/posts/`,
    `- 专题标签索引: ${origin}/tags/`,
    `- 站内全文搜索: ${origin}/search/`,
    `- 行思录（短思考沉淀）: ${origin}/xingsi/`,
    `- 关于作者: ${origin}/about/`,
    `- RSS 订阅: ${origin}/rss.xml`,
    `- Sitemap: ${origin}/sitemap-index.xml`,
    "",
    "## 关联产品与外部工作台",
    `- PaperLumen 科研论文与知识图谱工作台（3,100+ 篇论文方案卡 / 7.1 万图表）: https://paper.cihebi.vip/`,
    `- 个人能力与技术服务清单（数据采集 / AI 知识库 / Agent 自动化落地）: https://paper.cihebi.vip/me/`,
    "",
    `## 全部已发布文章（共 ${published.length} 篇，按时间倒序）`,
  ];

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
