import React, { useMemo, useState } from "react";

type Score = { label: string; score: number; raw_label?: string };
type ClassifyResp = {
  input_lang: string;
  text_en: string;
  mode: string;
  suicide_score: number;
  scores?: { mh?: Score[]; emotion?: Score[] };
  mh?: Score[];
  emotion?: Score[];
  response?: string;
};

const API_BASE = import.meta.env.VITE_API_BASE ?? "http://localhost:8000";

async function postJSON<T>(path: string, body: any): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`${res.status} ${res.statusText}: ${txt}`);
  }
  return res.json();
}

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span style={{ padding: "2px 8px", borderRadius: 999, border: "1px solid #444", fontSize: 12 }}>
      {children}
    </span>
  );
}

export default function TestConsole() {
  const [text, setText] = useState("I feel overwhelmed and cannot sleep lately.");
  const [lang, setLang] = useState<"eng" | "arb" | "hin">("eng");
  const [countryHint, setCountryHint] = useState("UAE / India");

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ClassifyResp | null>(null);
  const [error, setError] = useState<string>("");

  const canTranslate = useMemo(() => lang !== "eng", [lang]);

  const run = async (mode: "classify" | "chat") => {
    setError("");
    setLoading(true);
    try {
      const payload = { text, lang, country_hint: countryHint };
      const data =
        mode === "classify"
          ? await postJSON<ClassifyResp>("/classify", { text, lang })
          : await postJSON<ClassifyResp>("/chat", payload);
      setResult(data);
    } catch (e: any) {
      setError(e?.message ?? String(e));
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 980, margin: "24px auto", padding: 16, fontFamily: "ui-sans-serif, system-ui" }}>
      <h1 style={{ fontSize: 22, marginBottom: 8 }}>BetterHumanKind — Test Console</h1>
      <p style={{ marginTop: 0, opacity: 0.8 }}>
        Quick UI to test <code>/classify</code> and <code>/chat</code>.
      </p>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 260px", gap: 16 }}>
        <div>
          <label style={{ fontSize: 13, opacity: 0.9 }}>Input</label>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={6}
            style={{
              width: "100%",
              marginTop: 6,
              padding: 10,
              borderRadius: 10,
              border: "1px solid #333",
              background: "#0b0f14",
              color: "#e6edf3",
            }}
          />
          <div style={{ display: "flex", gap: 10, marginTop: 10, flexWrap: "wrap" }}>
            <button
              onClick={() => run("classify")}
              disabled={loading}
              style={{
                padding: "10px 14px",
                borderRadius: 12,
                border: "1px solid #333",
                background: "#121826",
                color: "#e6edf3",
                cursor: "pointer",
              }}
            >
              {loading ? "Running..." : "Classify"}
            </button>
            <button
              onClick={() => run("chat")}
              disabled={loading}
              style={{
                padding: "10px 14px",
                borderRadius: 12,
                border: "1px solid #333",
                background: "#1a2b4a",
                color: "#e6edf3",
                cursor: "pointer",
              }}
            >
              {loading ? "Running..." : "Chat"}
            </button>

            <div style={{ display: "flex", alignItems: "center", gap: 8, marginLeft: "auto" }}>
              <Badge>API: {API_BASE}</Badge>
            </div>
          </div>

          {error && (
            <div style={{ marginTop: 12, padding: 10, borderRadius: 12, border: "1px solid #7a2e2e", background: "#1a0f0f" }}>
              <b style={{ color: "#ffb4b4" }}>Error:</b>
              <div style={{ whiteSpace: "pre-wrap", marginTop: 6, color: "#ffb4b4" }}>{error}</div>
            </div>
          )}
        </div>

        <div>
          <label style={{ fontSize: 13, opacity: 0.9 }}>Settings</label>
          <div style={{ marginTop: 6, padding: 12, borderRadius: 12, border: "1px solid #333", background: "#0b0f14" }}>
            <div style={{ marginBottom: 10 }}>
              <div style={{ fontSize: 12, opacity: 0.8 }}>Language</div>
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value as any)}
                style={{ width: "100%", marginTop: 6, padding: 8, borderRadius: 10, border: "1px solid #333", background: "#0b0f14", color: "#e6edf3" }}
              >
                <option value="eng">English (eng)</option>
                <option value="arb">Arabic (arb)</option>
                <option value="hin">Hindi (hin)</option>
              </select>
              {canTranslate && (
                <div style={{ fontSize: 12, opacity: 0.75, marginTop: 6 }}>
                  Translation enabled only if FastAPI <code>ENABLE_TRANSLATION=true</code>.
                </div>
              )}
            </div>

            <div>
              <div style={{ fontSize: 12, opacity: 0.8 }}>Country Hint (for crisis message)</div>
              <input
                value={countryHint}
                onChange={(e) => setCountryHint(e.target.value)}
                style={{ width: "100%", marginTop: 6, padding: 8, borderRadius: 10, border: "1px solid #333", background: "#0b0f14", color: "#e6edf3" }}
              />
            </div>
          </div>
        </div>
      </div>

      <div style={{ marginTop: 16, padding: 12, borderRadius: 12, border: "1px solid #333", background: "#0b0f14" }}>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <Badge>mode: {result?.mode ?? "-"}</Badge>
          <Badge>suicide_score: {result?.suicide_score ?? "-"}</Badge>
          <Badge>lang: {result?.input_lang ?? "-"}</Badge>
        </div>

        {result?.response && (
          <div style={{ marginTop: 12 }}>
            <div style={{ fontSize: 13, opacity: 0.85, marginBottom: 6 }}>Response</div>
            <div style={{ whiteSpace: "pre-wrap", lineHeight: 1.5 }}>{result.response}</div>
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 14 }}>
          <div>
            <div style={{ fontSize: 13, opacity: 0.85, marginBottom: 6 }}>Top Mental Health Signals (UI)</div>
            <pre style={{ margin: 0, overflowX: "auto" }}>
{JSON.stringify(result?.scores?.mh ?? [], null, 2)}
            </pre>
          </div>
          <div>
            <div style={{ fontSize: 13, opacity: 0.85, marginBottom: 6 }}>Top Emotions</div>
            <pre style={{ margin: 0, overflowX: "auto" }}>
{JSON.stringify(result?.scores?.emotion ?? [], null, 2)}
            </pre>
          </div>
        </div>

        <details style={{ marginTop: 12 }}>
          <summary style={{ cursor: "pointer", opacity: 0.85 }}>Raw outputs (debug)</summary>
          <pre style={{ marginTop: 10, overflowX: "auto" }}>
{JSON.stringify(result, null, 2)}
          </pre>
        </details>
      </div>
    </div>
  );
}