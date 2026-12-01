import type { APIRoute } from "astro";
import { ncaaRoadmap } from "@/data/ncaaRoadmap";
import { SITE } from "@/config";

export const prerender = false;

const MODEL = "google/gemini-3-pro-preview";

export const POST: APIRoute = async ({ request }) => {
  const apiKey = import.meta.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return new Response(
      JSON.stringify({ error: "Missing OPENROUTER_API_KEY" }),
      { status: 500 }
    );
  }

  let body: any = {};
  try {
    body = await request.json();
  } catch {
    // ignore
  }

  const messages = body?.messages;
  const roadmapSnapshot = body?.roadmapSnapshot ?? ncaaRoadmap;

  if (!Array.isArray(messages)) {
    return new Response(JSON.stringify({ error: "Invalid messages" }), {
      status: 400,
    });
  }

  const systemPrompt = [
    "你是一个严谨但友好的研究课题项目经理（PM）。",
    "你会基于用户给你的 ncAA 课题路线图，给出：",
    "1) 当前进度评估（用简洁要点）；",
    "2) 最重要的下一步（3-5 条，可执行、可量化）；",
    "3) 风险/卡点提醒（依赖、数据、对照、写作等）。",
    "若用户要求拆解某任务，请拆到可直接执行的子步骤。",
    "输出用中文，尽量结构化，避免空话。",
  ].join("\n");

  const payload = {
    model: MODEL,
    temperature: 0.2,
    messages: [
      {
        role: "system",
        content:
          systemPrompt +
          "\n\n下面是路线图 JSON（包含 phase、task、status、progress、priority、due 等）：\n" +
          JSON.stringify(roadmapSnapshot),
      },
      ...messages,
    ],
  };

  const resp = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": SITE.website,
      "X-Title": "ncAA-roadmap-assistant",
    },
    body: JSON.stringify(payload),
  });

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    return new Response(
      JSON.stringify({
        error:
          data?.error?.message ||
          data?.message ||
          "OpenRouter request failed",
      }),
      { status: resp.status }
    );
  }

  const text = data?.choices?.[0]?.message?.content ?? "";
  return new Response(JSON.stringify({ text }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

