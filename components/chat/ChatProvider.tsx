"use client";

import { createContext, useContext, useRef, useState } from "react";
import type { CheckParams } from "@/app/results/params";
import { uploadEOB } from "@/components/search/EOBUpload";
import type { ChatEvent, ChatMessage } from "@/lib/ai/chat";
import type { Card, Source } from "@/lib/ai/tools";
import type { EOBFields } from "@/lib/services/EOBParser";
import type { Tier } from "@/lib/tiers";

export type Message = {
  role: "user" | "assistant";
  text: string;
  sources?: Source[];
  cards?: Card[]; // price list / pharmacy map from the tools (not saved — a reload shows only the text)
  attachment?: { name: string; fields?: EOBFields }; // an EOB the user attached (fields once it's been read)
};

type Chat = {
  messages: Message[];
  busy: boolean;
  status: string | null;
  error?: string;
  tier: Tier;
  send: (text: string) => void;
  attach: (file: File) => void;
  reset: () => void;
};

const ChatContext = createContext<Chat | null>(null);

export function useChat() {
  const chat = useContext(ChatContext);
  if (!chat) throw new Error("useChat outside <ChatProvider>");
  return chat;
}

// Chat state lives here, above the pages, so switching tabs keeps the conversation — and a reply
// that is still streaming keeps streaming. `initial` = the latest saved conversation (latestChat), so a reload or
// another page picks up where the user left off. `check` = the price check on screen (results page).
export function ChatProvider({
  check,
  userId,
  tier,
  initial,
  children,
}: {
  check?: Partial<CheckParams>;
  userId: string;
  tier: Tier;
  initial: { sessionId?: string; messages: ChatMessage[] };
  children: React.ReactNode;
}) {
  const [messages, setMessages] = useState<Message[]>(() => initial.messages.map((m) => ({ role: m.role, text: m.content })));
  const [busy, setBusy] = useState(false); // true for the whole reply, so a new message can't interleave with it
  const [status, setStatus] = useState<string | null>(null); // "Thinking" / tool label until text starts
  const [error, setError] = useState<string>();
  const sessionId = useRef<string | undefined>(initial.sessionId);

  const updateLast = (fn: (m: Message) => Message) => setMessages((ms) => [...ms.slice(0, -1), fn(ms[ms.length - 1])]);

  // Streams one reply. `text` goes to the model; the user's bubble is pushed by the caller.
  async function stream(text: string) {
    setMessages((ms) => [...ms, { role: "assistant", text: "" }]);
    setStatus("Thinking");
    try {
      const res = await fetch("/api/chat", { method: "POST", body: JSON.stringify({ message: text, sessionId: sessionId.current, check }) });
      if (!res.ok || !res.body) {
        const json = await res.json().catch(() => ({}));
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
          else if (e.type === "card") updateLast((m) => ({ ...m, cards: [...(m.cards ?? []), e.card] }));
          else if (e.type === "done") sessionId.current = e.sessionId;
          else if (e.type === "error") setError(e.error);
        }
      }
    } catch {
      setError("Couldn't reach MedAgent. Check your connection and try again.");
    } finally {
      setStatus(null);
      setMessages((ms) => (ms[ms.length - 1]?.text || ms[ms.length - 1]?.cards ? ms : ms.slice(0, -1))); // drop an empty reply after an error
    }
  }

  async function send(text: string) {
    text = text.trim();
    if (!text || busy) return;
    setBusy(true);
    setError(undefined);
    setMessages((ms) => [...ms, { role: "user", text }]);
    await stream(text);
    setBusy(false);
  }

  // EOB → Storage → rule-based parser (no LLM) → saved row. The model never sees the PDF or its text; it reads
  // the saved structured fields with get_my_plan (PHI boundary, CLAUDE.md).
  async function attach(file: File) {
    if (busy) return;
    if (tier !== "plus") return setError("Reading your EOB is part of MedAgent Plus — see Your plan in the account menu.");
    setBusy(true);
    setError(undefined);
    setMessages((ms) => [...ms, { role: "user", text: "", attachment: { name: file.name } }]);
    setStatus("Reading your EOB");
    const result = await uploadEOB(file, userId);
    if ("error" in result) {
      setStatus(null);
      setMessages((ms) => ms.slice(0, -1));
      // The paperclip reads EOBs only. A drug list (formulary) is read on the device from a price check's results.
      setError(`${result.error} The paperclip reads EOBs. For your plan's drug list, run a price check and use "Check my drug list" on the results.`);
    } else {
      updateLast((m) => ({ ...m, attachment: { name: file.name, fields: result.fields } }));
      await stream("I just uploaded my EOB. Briefly explain my plan details and where I stand on my deductible and out-of-pocket max.");
    }
    setBusy(false);
  }

  // "New chat": the next message starts a new session; the old one stays saved.
  function reset() {
    if (busy) return;
    sessionId.current = undefined;
    setMessages([]);
    setError(undefined);
  }

  return <ChatContext.Provider value={{ messages, busy, status, error, tier, send, attach, reset }}>{children}</ChatContext.Provider>;
}
