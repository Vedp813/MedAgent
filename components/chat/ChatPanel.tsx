"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import PharmacyFinder from "@/components/pharmacy/PharmacyFinder";
import { LABELS } from "@/components/search/EOBUpload";
import PriceList from "@/components/search/PriceList";
import Notice from "@/components/ui/Notice";
import Spinner from "@/components/ui/Spinner";
import type { EOBFields } from "@/lib/services/EOBParser";
import { useChat, type Message } from "./ChatProvider";

const PAPERCLIP = "M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48";

const fieldValue = (key: keyof EOBFields, v: string | number) =>
  typeof v === "number" && key !== "planYear" ? v.toLocaleString("en-US", { style: "currency", currency: "USD" }) : String(v);

// The EOB the user attached: file name, then what the rule-based parser found, with a link to fix it.
function Attachment({ a }: { a: NonNullable<Message["attachment"]> }) {
  const found = a.fields ? (Object.entries(a.fields) as [keyof EOBFields, string | number | null][]).filter(([, v]) => v !== null) : [];
  return (
    <div className="ml-8 space-y-2 rounded-xl border-[0.5px] border-gray-300 bg-white p-3 text-sm">
      <p className="flex items-center gap-2 font-medium">
        <svg
          viewBox="0 0 24 24"
          aria-hidden
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          className="h-4 w-4 shrink-0 text-teal"
        >
          <path d={PAPERCLIP} />
        </svg>
        <span className="truncate">{a.name}</span>
      </p>
      {a.fields && (
        <>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
            {found.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-gray-500">{LABELS[k].replace(" ($)", "")}</dt>
                <dd>{fieldValue(k, v!)}</dd>
              </div>
            ))}
          </dl>
          <p className="text-xs text-gray-500">
            Read {found.length} of 7 plan details. The PDF was deleted after reading.{" "}
            <Link href="/dashboard/plan" className="text-teal underline">
              Review or fill in
            </Link>
          </p>
        </>
      )}
    </div>
  );
}

// fill = take the parent's full height (the Ask tab); otherwise the message list caps at 70vh (results page).
export default function ChatPanel({ suggestions, fill = false }: { suggestions: string[]; fill?: boolean }) {
  const { messages, busy, status, error, tier, send, attach, reset } = useChat();
  const [input, setInput] = useState("");
  const [note, setNote] = useState<string>();
  const list = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);

  // Grow the message box to fit its text (CSS max-h caps it, then it scrolls); shrinks back after sending.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [input]);

  // Keep the newest message in view by scrolling the message list itself — scrollIntoView also scrolled the page.
  useEffect(() => {
    const el = list.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, status]);

  function submit(text: string) {
    setNote(undefined);
    send(text);
    setInput("");
  }

  return (
    <div className={`flex flex-col gap-3 rounded-xl border-[0.5px] border-gray-300 bg-white p-4 ${fill ? "h-full" : ""}`}>
      <div className="flex shrink-0 items-start justify-between gap-3">
        <div>
          <h2 className="font-medium">Ask MedAgent</h2>
          <p className="text-xs text-gray-500">
            Drug prices, pharmacies near you (with a map), your plan, insurance terms. Attach your EOB with the paperclip. General
            information, not advice.
          </p>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={reset}
            disabled={busy}
            className="h-9 shrink-0 rounded-lg border-[0.5px] border-gray-300 px-3 text-sm text-gray-700 hover:border-teal disabled:opacity-60"
          >
            New chat
          </button>
        )}
      </div>

      {/* fill: the chat is the page (Ask tab) — this list takes the leftover height and is the only thing that scrolls. */}
      <div ref={list} className={`space-y-3 overflow-y-auto ${fill ? "min-h-0 flex-1" : "max-h-[70vh]"}`} aria-live="polite">
        {messages.map((m, i) =>
          m.attachment ? (
            <Attachment key={i} a={m.attachment} />
          ) : m.role === "user" ? (
            <p key={i} className="ml-8 rounded-xl bg-gray-100 px-3 py-2 text-sm wrap-break-word whitespace-pre-line">
              {m.text}
            </p>
          ) : (
            <div key={i} className="space-y-2">
              {m.cards?.map((c, j) =>
                c.kind === "prices" ? <PriceList key={j} result={c.lookup} /> : <PharmacyFinder key={j} initial={c.result} compact />,
              )}
              {m.text && <p className="mr-4 text-sm wrap-break-word whitespace-pre-line">{m.text}</p>}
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
        {status && (
          <p role="status" className="flex items-center gap-2 text-sm text-gray-500">
            <Spinner className="text-teal" />
            {status}…
          </p>
        )}
        {messages.length === 0 && (
          <div className="flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => submit(s)}
                className="min-h-11 rounded-full border-[0.5px] border-gray-300 px-3 text-left text-sm text-gray-700 hover:border-teal"
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>

      {(error || note) && <Notice tone={note ? "warning" : "danger"}>{note ?? error}</Notice>}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(input);
        }}
        className="flex shrink-0 items-end gap-2"
      >
        <input
          ref={file}
          type="file"
          accept="application/pdf"
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = ""; // the same file can be attached again
            if (f) attach(f);
          }}
        />
        <button
          type="button"
          disabled={busy}
          aria-label="Attach your EOB (PDF)"
          title="Attach your EOB (PDF)"
          onClick={() =>
            tier === "plus"
              ? file.current?.click()
              : setNote("Reading your EOB is part of MedAgent Plus — see Your plan in the account menu.")
          }
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border-[0.5px] border-gray-300 text-gray-600 hover:border-teal hover:text-teal disabled:opacity-60"
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            className="h-5 w-5"
          >
            <path d={PAPERCLIP} />
          </svg>
        </button>
        {/* Wraps and grows with the text (up to ~6 lines). Enter sends, Shift+Enter is a new line. */}
        <textarea
          ref={box}
          rows={1}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              if (!busy) submit(input);
            }
          }}
          maxLength={1000}
          placeholder="Ask a question…"
          enterKeyHint="send"
          className="max-h-40 min-h-11 min-w-0 flex-1 resize-none rounded-lg border-[0.5px] border-gray-300 px-3 py-2.5 text-base leading-6 outline-none focus:border-teal"
        />
        <button disabled={busy} className="flex h-11 items-center gap-2 rounded-lg bg-teal px-4 font-medium text-white disabled:opacity-60">
          {busy && <Spinner />}
          Send
        </button>
      </form>
    </div>
  );
}
