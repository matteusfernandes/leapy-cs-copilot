import type { StructuredAnswer } from "@/types/answer";
import type { KnowledgeDoc } from "@/types/document";
import type { LLMProvider } from "./provider";

/**
 * Decorator de resiliência: tenta o provider principal e, se ele falhar
 * (ex.: 503 de sobrecarga na camada gratuita do Gemini), degrada com
 * dignidade para o provider reserva — SEMPRE avisando o analista de que
 * a resposta veio do modo de contingência. Degradação silenciosa seria
 * mentir sobre a qualidade da resposta.
 *
 * Por implementar a mesma interface LLMProvider que decora, é invisível
 * para a rota e para a UI (Open/Closed na prática).
 */
export class FallbackProvider implements LLMProvider {
  constructor(
    private primary: LLMProvider,
    private fallback: LLMProvider,
    private primaryName: string,
    private fallbackName: string
  ) {}

  async answer(question: string, context: KnowledgeDoc[]): Promise<StructuredAnswer> {
    try {
      return await this.primary.answer(question, context);
    } catch (err) {
      console.warn(
        `[FallbackProvider] ${this.primaryName} indisponível (${err instanceof Error ? err.message : err}). Usando ${this.fallbackName}.`
      );
      const result = await this.fallback.answer(question, context);
      return {
        ...result,
        // Contingência nunca aumenta a confiança — e o analista precisa saber.
        confidence: result.confidence === "ALTA" ? "MEDIA" : result.confidence,
        gaps: appendNote(
          result.gaps,
          `Modo de contingência: o provedor principal (${this.primaryName}) estava indisponível e esta resposta veio do reserva (${this.fallbackName}). Se o tema for crítico, tente novamente em alguns minutos.`
        ),
      };
    }
  }
}

function appendNote(gaps: string, note: string): string {
  const base = gaps && !/^nenhuma\.?$/i.test(gaps.trim()) ? gaps.trim().replace(/\.$/, "") + ". " : "";
  return base + note;
}
