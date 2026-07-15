import type { StructuredAnswer } from "@/types/answer";
import type { KnowledgeDoc } from "@/types/document";
import type { LLMProvider } from "./provider";
import { buildSystemPrompt } from "@/lib/prompt/system-prompt";
import { parseStructuredAnswer } from "./parse";

/**
 * Provider gratuito para a demo: o Google AI Studio oferece camada
 * gratuita nos modelos Gemini Flash (sem cartão de crédito).
 * Chave em https://aistudio.google.com → "Get API key".
 *
 * Resiliência: na camada gratuita, 503 (modelo sobrecarregado) e 429
 * (limite de taxa) são comuns e transitórios — este provider tenta até
 * 3 vezes com backoff exponencial antes de desistir. Se ainda assim
 * falhar, o FallbackProvider (ver factory) assume com a busca local.
 */
const RETRYABLE_STATUS = new Set([429, 500, 503]);
const MAX_ATTEMPTS = 3;
const BASE_DELAY_MS = 800;


/** Espelho do tipo StructuredAnswer no formato de schema do Gemini. */
const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    answer: { type: "STRING" },
    sources: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          docId: { type: "STRING" },
          section: { type: "STRING" },
          sectionTitle: { type: "STRING" },
          version: { type: "STRING" },
        },
        required: ["docId", "section", "sectionTitle", "version"],
      },
    },
    reasoning: { type: "STRING" },
    confidence: { type: "STRING", enum: ["ALTA", "MEDIA", "BAIXA"] },
    gaps: { type: "STRING" },
    escalation: {
      type: "OBJECT",
      nullable: true,
      properties: {
        area: { type: "STRING" },
        instruction: { type: "STRING" },
      },
      required: ["area", "instruction"],
    },
    conflictNote: { type: "STRING", nullable: true },
  },
  required: ["answer", "sources", "reasoning", "confidence", "gaps"],
} as const;

export class GeminiProvider implements LLMProvider {
  constructor(
    private apiKey: string,
    private model: string = "gemini-2.5-flash"
  ) {}

  async answer(question: string, context: KnowledgeDoc[]): Promise<StructuredAnswer> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent`;
    const body = JSON.stringify({
      system_instruction: { parts: [{ text: buildSystemPrompt(context) }] },
      contents: [{ role: "user", parts: [{ text: question }] }],
      generationConfig: {
        maxOutputTokens: 1500,
        responseMimeType: "application/json",
        // Structured output nativo: o Gemini valida a resposta contra este
        // schema ANTES de devolver — elimina JSON malformado na origem.
        // O parser defensivo (parse.ts) continua como segunda linha de defesa.
        responseSchema: RESPONSE_SCHEMA,
      },
    });

    let lastError: Error = new Error("Gemini: nenhuma tentativa executada.");

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      let res: Response;
      try {
        res = await fetch(url, {
          method: "POST",
          headers: { "content-type": "application/json", "x-goog-api-key": this.apiKey },
          body,
        });
      } catch (err) {
        // Falha de rede: também vale retry.
        lastError = err instanceof Error ? err : new Error(String(err));
        await backoff(attempt);
        continue;
      }

      if (res.ok) {
        const data = await res.json();
        const text: string = (data.candidates?.[0]?.content?.parts ?? [])
          .map((p: { text?: string }) => p.text ?? "")
          .join("\n");
        return parseStructuredAnswer(text);
      }

      const errBody = await res.text();
      lastError = new Error(`Gemini API ${res.status}: ${errBody.slice(0, 300)}`);

      if (!RETRYABLE_STATUS.has(res.status)) throw lastError; // 400/401/403: retry não ajuda
      if (attempt < MAX_ATTEMPTS) {
        console.warn(`[GeminiProvider] ${res.status} na tentativa ${attempt}/${MAX_ATTEMPTS}; aguardando para tentar de novo…`);
        await backoff(attempt);
      }
    }

    throw lastError;
  }
}

/** Backoff exponencial com jitter: 0.8s → 1.6s (+ até 300ms aleatórios). */
function backoff(attempt: number): Promise<void> {
  const delay = BASE_DELAY_MS * 2 ** (attempt - 1) + Math.random() * 300;
  return new Promise((resolve) => setTimeout(resolve, delay));
}
