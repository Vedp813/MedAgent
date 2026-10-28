"use client";

import { Search } from "lucide-react";
import { useState } from "react";
import { createApiClient, type FaqResult } from "@/core/api";
import { Button } from "@/components/ui/Button";
import Notice from "@/components/ui/Notice";
import Progress from "@/components/ui/Progress";
import { card } from "@/components/ui/styles";
import { loadWebEmbedder } from "@/lib/web/embedder";

const api = createApiClient();

// "What is coinsurance?" — answered from the knowledge base. The question is turned into numbers on this device
// (the model loads only when you search); just those numbers go to our server, never the text.
export default function FaqSearch() {
  const [q, setQ] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [results, setResults] = useState<FaqResult[] | null>(null);
  const [error, setError] = useState<string>();

  async function search(e: React.FormEvent) {
    e.preventDefault();
    if (q.trim().length < 3) return;
    setError(undefined);
    setProgress(0);
    try {
      const embedder = await loadWebEmbedder(({ loaded, total }) => total && setProgress(loaded / total));
      setProgress(1);
      const [vector] = await embedder.embed([q.trim()]);
      setResults((await api.searchKnowledge(vector)).results);
    } catch {
      setError("Search isn't available right now. Try again in a moment.");
    } finally {
      setProgress(null);
    }
  }

  return (
    <div className={`${card} space-y-3 p-4`}>
      <h3 className="font-semibold text-ink">Questions about insurance terms?</h3>
      <form onSubmit={search} className="flex gap-2">
        <label className="min-w-0 flex-1">
          <span className="sr-only">Your question</span>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            maxLength={200}
            placeholder="e.g. what is coinsurance?"
            enterKeyHint="search"
            className="h-12 w-full rounded-[12px] border border-line-strong bg-surface-2 px-4 text-base text-ink outline-none placeholder:text-faint focus:border-brand"
          />
        </label>
        <Button type="submit" size="sm" className="h-12" loading={progress !== null} aria-label="Search">
          <Search size={18} aria-hidden />
        </Button>
      </form>
      {progress !== null && progress < 1 && <Progress value={progress} label="Loading the on-device search model (first time only, ~23 MB)" />}
      {error && <Notice tone="danger">{error}</Notice>}
      {results && results.length === 0 && <Notice tone="info">We don&apos;t have an answer for that yet. Try a term like deductible, tier or prior authorization.</Notice>}
      {results && results.length > 0 && (
        <dl className="space-y-3">
          {results.map((r) => (
            <div key={r.id}>
              <dt className="text-[15px] font-medium text-ink">{r.title}</dt>
              <dd className="text-[15px] leading-6 text-muted">{r.body}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
