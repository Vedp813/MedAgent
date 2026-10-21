"use client";

import { useState } from "react";

// Right side of /results: the chat or the pharmacy map, one at a time, so the page fits on one screen.
// Both stay mounted (hidden, not removed): switching keeps the conversation and the map as they were.
export default function ResultsTabs({ chat, pharmacies, pharmacyLabel }: { chat: React.ReactNode; pharmacies: React.ReactNode; pharmacyLabel: string }) {
  const [tab, setTab] = useState<"chat" | "pharmacies">("chat");
  const tabs = [
    { id: "chat", label: "Ask about this" },
    { id: "pharmacies", label: pharmacyLabel },
  ] as const;

  return (
    <div className="flex min-h-0 flex-col gap-3 lg:h-full">
      <div role="tablist" className="flex shrink-0 gap-1 rounded-lg bg-gray-100 p-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`h-9 flex-1 rounded-md px-3 text-sm ${tab === t.id ? "bg-white font-medium text-gray-900" : "text-gray-600 hover:text-gray-900"}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" className={`h-[70vh] min-h-0 lg:h-auto lg:flex-1 ${tab === "chat" ? "" : "hidden"}`}>
        {chat}
      </div>
      <div role="tabpanel" className={`min-h-0 lg:flex-1 lg:overflow-y-auto ${tab === "pharmacies" ? "" : "hidden"}`}>
        {pharmacies}
      </div>
    </div>
  );
}
