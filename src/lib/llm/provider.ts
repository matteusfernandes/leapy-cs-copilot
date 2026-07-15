import type { StructuredAnswer } from "@/types/answer";
import type { KnowledgeDoc } from "@/types/document";

/**
 * Ponto de troca #2.
 *
 * Hoje: AnthropicProvider (API direta, sem SDK) e MockProvider (demo
 * offline, sem chave). Amanhã: OpenAIProvider, GeminiProvider etc. —
 * basta implementar `answer()` devolvendo o mesmo StructuredAnswer.
 * A rota /api/chat e a UI não conhecem o provedor.
 */
export interface LLMProvider {
  answer(question: string, context: KnowledgeDoc[]): Promise<StructuredAnswer>;
}
