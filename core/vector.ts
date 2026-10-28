// Vector search behind an interface, so the in-memory store can be swapped for pgvector later.

export type VectorRecord<M = unknown> = { id: string; vector: ArrayLike<number>; metadata: M };
export type Match<M = unknown> = { id: string; score: number; metadata: M };

export interface VectorStore<M = unknown> {
  search(query: ArrayLike<number>, opts?: { k?: number; filter?: (metadata: M, id: string) => boolean }): Promise<Match<M>[]>;
}

export function cosine(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

// Mean of several vectors (e.g. "the situation" = the reasons that fired), re-normalized.
export function meanVector(vectors: ArrayLike<number>[], weights?: number[]): number[] {
  if (!vectors.length) return [];
  const out = new Array<number>(vectors[0].length).fill(0);
  vectors.forEach((v, j) => {
    const w = weights?.[j] ?? 1;
    for (let i = 0; i < out.length; i++) out[i] += v[i] * w;
  });
  const norm = Math.sqrt(out.reduce((s, x) => s + x * x, 0)) || 1;
  return out.map((x) => x / norm);
}

// ponytail: brute-force cosine over every record — fine for a few hundred entries; use pgvector / an ANN index past ~50k.
export class InMemoryVectorStore<M = unknown> implements VectorStore<M> {
  private readonly records: VectorRecord<M>[];
  constructor(records: VectorRecord<M>[]) {
    this.records = records;
  }

  async search(query: ArrayLike<number>, { k = 5, filter }: { k?: number; filter?: (metadata: M, id: string) => boolean } = {}) {
    return this.records
      .filter((r) => !filter || filter(r.metadata, r.id))
      .map((r) => ({ id: r.id, score: cosine(query, r.vector), metadata: r.metadata }))
      .sort((a, b) => b.score - a.score)
      .slice(0, k);
  }
}
