import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { cn } from "@/utils/cn";

type Message = { role: "user" | "assistant"; content: string };

const initialMessages: Message[] = [
  {
    role: "assistant",
    content:
      "你好～我是你的 ncAA 课题助手。\n\n你可以问我：\n- 我现在最应该做什么？\n- 某个 Phase/任务要怎么更细拆？\n- 目前的风险点/缺口在哪里？",
  },
];

export default function NcaaChatWidget({
  roadmapSnapshot,
}: {
  roadmapSnapshot: any;
}) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const sendPayloadMessages = useMemo(
    () => messages.map(m => ({ role: m.role, content: m.content })),
    [messages]
  );

  useEffect(() => {
    if (!open) return;
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages, open]);

  async function send() {
    const content = input.trim();
    if (!content || loading) return;

    const userMsg: Message = { role: "user", content };
    setMessages(prev => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const resp = await fetch("/api/roadmap-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [...sendPayloadMessages, { role: "user", content }],
          roadmapSnapshot,
        }),
      });

      const data = await resp.json().catch(() => ({}));
      if (resp.ok) {
        setMessages(prev => [
          ...prev,
          { role: "assistant", content: data.text || "（没有返回内容）" },
        ]);
      } else {
        setMessages(prev => [
          ...prev,
          {
            role: "assistant",
            content: `请求失败：${data.error || resp.statusText}`,
          },
        ]);
      }
    } catch {
      setMessages(prev => [
        ...prev,
        { role: "assistant", content: "网络异常，请稍后再试～" },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }

  return (
    <div className="fixed bottom-6 right-6 z-50">
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="btn-animate flex items-center gap-2 rounded-full bg-accent px-4 py-3 text-background shadow-lg"
        >
          🤖 课题助手
        </button>
      )}

      {open && (
        <div className="w-[min(92vw,420px)] overflow-hidden rounded-2xl border border-skin-line bg-skin-card/95 backdrop-blur-md shadow-2xl animate-scaleIn">
          <div className="flex items-center justify-between border-b border-skin-line bg-skin-card-muted/60 px-4 py-3">
            <div className="text-sm font-semibold">🤖 ncAA 课题助手</div>
            <div className="flex items-center gap-2 text-xs">
              <button
                onClick={() => setMessages(initialMessages)}
                className="rounded-full border border-skin-line bg-skin-card px-2 py-1 hover:opacity-90"
              >
                清空
              </button>
              <button
                onClick={() => setOpen(false)}
                className="rounded-full border border-skin-line bg-skin-card px-2 py-1 hover:opacity-90"
              >
                收起
              </button>
            </div>
          </div>

          <div
            ref={listRef}
            className="max-h-[60vh] space-y-2 overflow-y-auto px-4 py-3 text-sm"
          >
            {messages.map((m, i) => (
              <div
                key={i}
                className={cn(
                  "flex",
                  m.role === "user" ? "justify-end" : "justify-start"
                )}
              >
                <div
                  className={cn(
                    "max-w-[85%] whitespace-pre-wrap rounded-xl px-3 py-2 shadow-sm",
                    m.role === "user"
                      ? "bg-accent text-background"
                      : "bg-skin-card-muted text-foreground"
                  )}
                >
                  {m.content}
                </div>
              </div>
            ))}
            {loading && (
              <div className="text-xs text-skin-base/60">助手思考中…</div>
            )}
          </div>

          <div className="flex gap-2 border-t border-skin-line px-3 py-2">
            <textarea
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="问我：我下一步该做什么？"
              rows={1}
              className="flex-1 resize-none rounded-xl border border-skin-line bg-skin-card px-3 py-2 text-sm focus:border-accent focus:outline-none"
            />
            <button
              onClick={send}
              disabled={loading}
              className="rounded-xl bg-accent px-3 py-2 text-sm text-background disabled:opacity-50"
            >
              发送
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
