import "server-only";
import { createKnowledgeStore, type KnowledgeVectors } from "@/core/knowledge";
import vectors from "@/core/knowledge/knowledge.vectors.json";

// The knowledge vectors are loaded server-side only (they stay out of the browser bundle), once per server instance.
export const knowledgeStore = createKnowledgeStore(vectors as KnowledgeVectors);
export const knowledgeModelId = (vectors as KnowledgeVectors).modelId;
