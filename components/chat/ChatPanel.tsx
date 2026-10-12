"use client";

import { useEffect, useRef, useState } from "react";
import Notice from "@/components/ui/Notice";
import type { CheckParams } from "@/app/results/params";
import type { ChatEvent } from "@/lib/ai/chat";
import type { Source } from "@/lib/ai/tools";

type Message = { role: "user" | "assistant"; text: string; sources?: Source[] };

// Streaming chat with MedAgent. `check` = the price check on screen (results page), so "why so much?" just works.
export default function ChatPanel({ check, suggestions }: { check?: Partial<CheckParams>; suggestions: string[] }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [sessionId, setSessionId] = useState<string>();
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false); // true for the whole reply, so a new message can't interleave with it
  const [status, setStatus] = useState<string | null>(null); // "Thinking" / tool label until text starts
  const [error, setError] = useState<string>();
  const bottom = useRef<HTMLDivElement>(null);

  // Braces matter: newer browsers return a Promise from scrollIntoView, and an effect must not return one.
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "nearest" });
  }, [messages, status]);

  const updateLast = (fn: (m: Message) => Message) => setMessages((ms) => [...ms.slice(0, -1), fn(ms[ms.length - 1])]);

  async function send(text: string) {
    text = text.trim();
    if (!text || busy) return;
    setBusy(true);
    setInput("");
    setError(undefined);
    setMessages((ms) => [...ms, { role: "user", text }, { role: "assistant", text: "" }]);
    setStatus("Thinking");

    const res = await fetch("/api/chat", { method: "POST", body: JSON.stringify({ message: text, sessionId, check }) });
    if (!res.ok || !res.body) {
      const json = await res.json().catch(() => ({}));
      setMessages((ms) => ms.slice(0, -1));
      setStatus(null);
      setBusy(false);
      return setError(json.error ?? "Something went wrong. Try again.");
    }

    // Newline-delimited JSON events; a chunk can end mid-line, so keep the remainder.
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffered = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffered += value;
      const lines = buffered.split("\n");
      buffered = lines.pop() ?? "";
      for (const line of lines.filter(Boolean)) {
        const e = JSON.parse(line) as ChatEvent;
        if (e.type === "text") {
          setStatus(null);
          updateLast((m) => ({ ...m, text: m.text + e.text }));
        } else if (e.type === "tool") setStatus(e.label);
        else if (e.type === "sources") updateLast((m) => ({ ...m, sources: e.sources }));
        else if (e.type === "done") setSessionId(e.sessionId);
        else if (e.type === "error") setError(e.error);
      }
    }
    setStatus(null);
    setBusy(false);
    setMessages((ms) => (ms[ms.length - 1]?.text ? ms : ms.slice(0, -1))); // drop an empty reply after an error
  }

  return (
    <div className="space-y-3 rounded-xl border-[0.5px] border-gray-300 bg-white p-4">
      <div>
        <h2 className="font-medium">Ask MedAgent</h2>
        <p className="text-xs text-gray-500">Prices, your plan, pharmacies, insurance terms. General information, not advice.</p>
      </div>

      {messages.length > 0 && (
        <div className="max-h-[28rem] space-y-3 overflow-y-auto" aria-live="polite">
          {messages.map((m, i) =>
            m.role === "user" ? (
              <p key={i} className="ml-8 rounded-xl bg-gray-100 px-3 py-2 text-sm">
                {m.text}
              </p>
            ) : (
              <div key={i} className="mr-4 space-y-1">
                {m.text && <p className="text-sm whitespace-pre-line">{m.text}</p>}
                {m.sources && m.sources.length > 0 && (
                  <ul className="space-y-0.5 text-xs text-gray-500">
                    {m.sources.map((s) => (
                      <li key={s.n}>
                        [{s.n}]{" "}
                        <a href={s.url} target="_blank" rel="noopener noreferrer" className="underline">
                          {s.title}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ),
          )}
          {status && <p className="animate-pulse text-sm text-gray-500">{status}…</p>}
          <div ref={bottom} />
        </div>
      )}

      {messages.length === 0 && (
        <div className="flex flex-wrap gap-2">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => send(s)}
              className="min-h-11 rounded-full border-[0.5px] border-gray-300 px-3 text-left text-sm text-gray-700 hover:border-teal"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {error && <Notice tone="danger">{error}</Notice>}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="flex gap-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          maxLength={1000}
          placeholder="Ask a question…"
          enterKeyHint="send"
          className="h-11 min-w-0 flex-1 rounded-lg border-[0.5px] border-gray-300 px-3 text-base outline-none focus:border-teal"
        />
        <button disabled={busy} className="h-11 rounded-lg bg-teal px-4 font-medium text-white disabled:opacity-60">
          Send
        </button>
      </form>
    </div>
  );
}
