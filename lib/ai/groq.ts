import "server-only";
import Groq from "groq-sdk";

export const GROQ_MODEL = "openai/gpt-oss-20b";

// Optional fallback: null until GROQ_API_KEY is set (the SDK throws if constructed without a key).
let client: Groq | null | undefined;
export const groq = () => (client ??= process.env.GROQ_API_KEY ? new Groq({ apiKey: process.env.GROQ_API_KEY }) : null);
