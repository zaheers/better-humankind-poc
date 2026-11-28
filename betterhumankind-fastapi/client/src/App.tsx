import { useEffect, useMemo, useRef, useState } from "react";

type Lang = "eng" | "arb" | "hin";

type ScoreItem = { label: string; score: number };
type Scores = { mh: ScoreItem[]; emotion: ScoreItem[] };

type ClassifyResponse = {
  input_lang: string;
  text_en: string;
  mode: string;
  suicide_score: number;
  mh: Array<Record<string, any>>;
  emotion: Array<Record<string, any>>;
  scores?: Scores;
  raw?: Record<string, any>;
  models?: Record<string, any>;
};

type ChatResponse = ClassifyResponse & {
  response: string;
  messages_used?: Array<{ role: "user" | "assistant"; content: string }>;
};

type HealthResponse = {
  status: string;
  translation_enabled: boolean;
  device: string;
  models?: Record<string, any>;
};

type UIMessage = {
  role: "user" | "assistant";
  text: string;
  ts: number;
};

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:8000";

function pretty(n: number) {
  if (Number.isFinite(n)) return Math.round(n * 1000) / 1000;
  return n;
}

function cx(...classes: Array<string | false | undefined | null>) {
  return classes.filter(Boolean).join(" ");
}

function Chip({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "teal" | "danger";
}) {
  const styles =
    tone === "teal"
      ? "bg-teal-50 text-teal-700 border-teal-100"
      : tone === "danger"
      ? "bg-red-50 text-red-700 border-red-100"
      : "bg-slate-50 text-slate-700 border-slate-200";

  return (
    <span className={cx("inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs", styles)}>
      {children}
    </span>
  );
}

function Bubble({ role, text }: { role: "user" | "assistant"; text: string }) {
  const isUser = role === "user";
  return (
    <div className={cx("flex", isUser ? "justify-end" : "justify-start")}>
      <div
        className={cx(
          "max-w-[84%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm",
          isUser ? "bg-teal-600 text-white" : "bg-slate-50 text-slate-900 border border-slate-200"
        )}
      >
        {text}
      </div>
    </div>
  );
}

export default function App() {
  const [lang, setLang] = useState<Lang>("eng");
  const [countryHint, setCountryHint] = useState("UAE / India");

  const [draft, setDraft] = useState("Feeling a bit overwhelmed with work deadlines honestly.");
  const [messages, setMessages] = useState<UIMessage[]>([
    { role: "assistant", text: "Good morning! How are you feeling today? 🌿", ts: Date.now() - 60000 },
  ]);

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [chatOut, setChatOut] = useState<ChatResponse | null>(null);
  const [translateOut, setTranslateOut] = useState<any>(null);

  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canTranslate = useMemo(() => health?.translation_enabled === true, [health]);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    // auto-scroll chat panel
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages, busy]);

  async function call<T>(path: string, body?: any): Promise<T> {
    const res = await fetch(`${API_BASE}${path}`, {
      method: body ? "POST" : "GET",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`HTTP ${res.status}: ${txt}`);
    }
    return (await res.json()) as T;
  }

  async function doHealth() {
    setError(null);
    setBusy("health");
    try {
      const h = await call<HealthResponse>("/health");
      setHealth(h);
    } catch (e: any) {
      setError(e?.message ?? String(e));
    } finally {
      setBusy(null);
    }
  }

  async function doChat(sendText?: string) {
    setError(null);
    setBusy("chat");
    try {
      const pending = (sendText ?? draft).trim();
      if (!pending) return;

      const apiMessages = [
        ...messages.map((m) => ({ role: m.role, content: m.text })),
        { role: "user" as const, content: pending },
      ];

      setMessages((m) => [...m, { role: "user", text: pending, ts: Date.now() }]);
      setDraft("");

      const out = await call<ChatResponse>("/chat", {
        lang,
        country_hint: countryHint,
        messages: apiMessages,
      });

      setChatOut(out);

      setMessages((m) => [...m, { role: "assistant", text: out.response, ts: Date.now() }]);
    } catch (e: any) {
      setError(e?.message ?? String(e));
    } finally {
      setBusy(null);
    }
  }

  async function doTranslateDemo() {
    setError(null);
    setBusy("translate");
    try {
      const tgt = lang === "arb" ? "arb_Arab" : lang === "hin" ? "hin_Deva" : "eng_Latn";
      const out = await call("/translate", {
        text: draft || "Hello! This is a translation demo.",
        src_lang: "eng_Latn",
        tgt_lang: tgt,
      });
      setTranslateOut(out);
    } catch (e: any) {
      setError(e?.message ?? String(e));
    } finally {
      setBusy(null);
    }
  }

  function clearChat() {
    setMessages([{ role: "assistant", text: "Good morning! How are you feeling today? 🌿", ts: Date.now() }]);
    setChatOut(null);
  }

  const topEmotion = chatOut?.scores?.emotion?.[0];
  const modeTone = chatOut?.mode === "crisis" ? "danger" : "teal";

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Top nav */}
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-2xl bg-teal-50 ring-1 ring-teal-100">
              <div className="h-4 w-4 rounded bg-teal-600" />
            </div>
            <div className="text-sm font-semibold">BetterHumanKind</div>
          </div>

          <nav className="hidden items-center gap-8 text-sm text-slate-600 md:flex">
            <a className="hover:text-slate-900" href="#home">
              Home
            </a>
            <a className="hover:text-slate-900" href="#how">
              How it works
            </a>
            <a className="hover:text-slate-900" href="#features">
              Features
            </a>
            <a className="hover:text-slate-900" href="#testimonials">
              Testimonials
            </a>
          </nav>

          <button className="rounded-full bg-teal-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-teal-700">
            Get started
          </button>
        </div>
      </header>

      {/* Background glow (same teal scheme) */}
      <div className="relative">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -top-24 right-0 h-[520px] w-[520px] rounded-full bg-teal-100/40 blur-3xl" />
          <div className="absolute left-10 top-40 h-[420px] w-[420px] rounded-full bg-teal-50/60 blur-3xl" />
        </div>

        <main className="relative mx-auto max-w-7xl px-6 pb-16 pt-14">
          <section className="grid gap-10 lg:grid-cols-2 lg:items-center">
            {/* Left hero */}
            <div>
              <Chip tone="teal">New: AI Mood Tracking</Chip>

              <h1 className="mt-5 text-5xl font-semibold leading-[1.05] tracking-tight text-slate-900">
                Your daily{" "}
                <span className="rounded-2xl bg-teal-100/70 px-3 py-1 text-teal-700">
                  AI-powered
                </span>{" "}
                mental wellness studio
              </h1>

              <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-600">
                Reduce stress, build better habits, and find emotional balance with a personal AI coach —{" "}
                <span className="text-slate-700">connected to your local FastAPI POC.</span>
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button className="rounded-full bg-teal-600 px-7 py-3 text-sm font-semibold text-white shadow-sm hover:bg-teal-700">
                  Start free session
                </button>
                <button className="rounded-full border border-slate-300 bg-white px-7 py-3 text-sm font-semibold text-slate-900 shadow-sm hover:bg-slate-50">
                  ↗ Watch how it works
                </button>
              </div>

              {/* POC controls row */}
              <div className="mt-8 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                <span>
                  API: <span className="font-mono text-slate-600">{API_BASE}</span>
                </span>
                <span className="text-slate-300">•</span>
                <button
                  onClick={doHealth}
                  disabled={busy !== null}
                  className="rounded-full border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  {busy === "health" ? "Health…" : "Health"}
                </button>
                <button
                  onClick={() => doChat()}
                  disabled={busy !== null}
                  className="rounded-full border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  {busy === "chat" ? "Chat…" : "Chat"}
                </button>
                <button
                  onClick={clearChat}
                  disabled={busy !== null}
                  className="rounded-full border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Clear
                </button>
                <button
                  onClick={doTranslateDemo}
                  disabled={busy !== null || !canTranslate}
                  title={canTranslate ? "" : "Enable translation in API (.env ENABLE_TRANSLATION=1)"}
                  className="rounded-full border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  {busy === "translate" ? "Translate…" : "Translate demo"}
                </button>
              </div>
            </div>

            {/* Right chat widget card */}
            <div className="lg:justify-self-end">
              <div className="w-full max-w-xl rounded-3xl border border-slate-200 bg-white/90 shadow-[0_24px_70px_rgba(2,6,23,0.10)] backdrop-blur">
                {/* Header */}
                <div className="flex items-center justify-between gap-4 rounded-t-3xl border-b border-slate-200 bg-gradient-to-r from-white to-teal-50/50 px-5 py-4">
                  <div className="flex items-center gap-3">
                    <div className="grid h-10 w-10 place-items-center rounded-2xl bg-teal-50 ring-1 ring-teal-100">
                      <span className="text-xs font-bold text-teal-700">AI</span>
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-slate-900">Wellness Coach</div>
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                        Live · 24/7 Support
                      </div>
                    </div>
                  </div>

                  <div className="text-xs text-slate-500">
                    Device: <span className="font-mono">{health?.device ?? "—"}</span>
                  </div>
                </div>

                {/* Body */}
                <div className="px-5 py-5">
                  {error ? (
                    <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                      {error}
                    </div>
                  ) : null}

                  {/* Messages */}
                  <div
                    ref={scrollRef}
                    className="h-[290px] overflow-auto rounded-2xl border border-slate-200 bg-white p-4"
                  >
                    <div className="space-y-3">
                      {messages.map((m, i) => (
                        <Bubble key={i} role={m.role} text={m.text} />
                      ))}
                      {busy === "chat" ? (
                        <div className="flex justify-start">
                          <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                            Thinking…
                          </div>
                        </div>
                      ) : null}
                    </div>
                  </div>

                  {/* Controls inside the chat card (matches screenshot) */}
                  <div className="mt-4 grid gap-3 md:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-600">Language</label>
                      <select
                        className="w-full rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-teal-100"
                        value={lang}
                        onChange={(e) => setLang(e.target.value as Lang)}
                      >
                        <option value="eng">English (eng)</option>
                        <option value="arb">Arabic (arb)</option>
                        <option value="hin">Hindi (hin)</option>
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-600">Country hint</label>
                      <input
                        className="w-full rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-teal-100"
                        value={countryHint}
                        onChange={(e) => setCountryHint(e.target.value)}
                      />
                    </div>
                  </div>

                  {/* Input row */}
                  <div className="mt-3 flex items-center gap-3">
                    <input
                      className="h-12 flex-1 rounded-2xl border border-slate-200 bg-white px-4 text-sm outline-none focus:ring-2 focus:ring-teal-100"
                      placeholder="Type a message…"
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          if (!busy) doChat();
                        }
                      }}
                    />
                    <button
                      onClick={() => doChat()}
                      disabled={busy !== null || !draft.trim()}
                      className="grid h-12 w-12 place-items-center rounded-2xl bg-teal-600 text-white shadow-sm hover:bg-teal-700 disabled:opacity-50"
                      aria-label="Send"
                      title="Send"
                    >
                      ➜
                    </button>
                  </div>

                  {/* Signals row (mode / risk / emotion) */}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Chip tone={modeTone}>
                      Mode: <span className="font-mono">{chatOut?.mode ?? "—"}</span>
                    </Chip>
                    <Chip tone={chatOut?.mode === "crisis" ? "danger" : "neutral"}>
                      Suicide score: <span className="font-mono">{chatOut ? pretty(chatOut.suicide_score) : "—"}</span>
                    </Chip>
                    <Chip tone="neutral">
                      Top emotion:{" "}
                      <span className="font-mono">
                        {topEmotion ? `${topEmotion.label} (${pretty(topEmotion.score)})` : "—"}
                      </span>
                    </Chip>
                  </div>

                  {/* Debug (POC) */}
                  <div className="mt-4">
                    <details>
                      <summary className="cursor-pointer select-none text-sm font-semibold text-slate-700">
                        Debug (raw JSON)
                      </summary>
                      <pre className="mt-3 max-h-[260px] overflow-auto rounded-2xl bg-slate-950 p-4 text-xs text-slate-100">
{JSON.stringify(
  { health, chat: chatOut, translate: translateOut, messages },
  null,
  2
)}
                      </pre>
                    </details>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Feature strip */}
          <section id="features" className="mt-16">
            <div className="grid gap-6 md:grid-cols-3">
              <div className="rounded-3xl border border-slate-200 bg-white/80 p-6 shadow-sm backdrop-blur">
                <div className="text-sm font-semibold text-slate-900">🙂 Reduce daily stress</div>
                <div className="mt-2 text-sm text-slate-600">
                  Simple tools to calm your nervous system.
                </div>
              </div>
              <div className="rounded-3xl border border-slate-200 bg-white/80 p-6 shadow-sm backdrop-blur">
                <div className="text-sm font-semibold text-slate-900">⚡ Build healthier routines</div>
                <div className="mt-2 text-sm text-slate-600">
                  Small habits that create big changes.
                </div>
              </div>
              <div className="rounded-3xl border border-slate-200 bg-white/80 p-6 shadow-sm backdrop-blur">
                <div className="text-sm font-semibold text-slate-900">🛡️ Feel more in control</div>
                <div className="mt-2 text-sm text-slate-600">
                  Track emotion + risk signals from every chat.
                </div>
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
