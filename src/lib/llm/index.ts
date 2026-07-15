import type { LLMProvider } from "./provider";
import { AnthropicProvider } from "./anthropic-provider";
import { FallbackProvider } from "./fallback-provider";
import { GeminiProvider } from "./gemini-provider";
import { LocalSearchProvider } from "./local-search-provider";
import { MockProvider } from "./mock-provider";

/**
 * Único lugar do projeto onde implementações concretas são escolhidas
 * (Dependency Inversion na prática).
 *
 * A disponibilidade de cada provider é decidida AQUI, no servidor, a
 * partir das chaves no .env — o cliente só recebe booleanos, nunca as
 * chaves. O seletor da UI oferece apenas o que está configurado.
 */

export type ProviderId = "local" | "gemini" | "anthropic" | "mock";

export interface ProviderInfo {
  id: ProviderId;
  label: string;
  description: string;
  available: boolean;
}

/** Providers exibidos no seletor da UI ("mock" fica fora: é artefato de dev, via .env). */
export function listProviders(): ProviderInfo[] {
  return [
    {
      id: "local",
      label: "Busca local",
      description: "Offline: encontra e cita a seção certa, sem sintetizar",
      available: true,
    },
    {
      id: "gemini",
      label: "Gemini",
      description: "LLM (camada gratuita): sintetiza, cruza documentos e calcula",
      available: Boolean(process.env.GEMINI_API_KEY),
    },
    {
      id: "anthropic",
      label: "Claude",
      description: "LLM (Anthropic): sintetiza, cruza documentos e calcula",
      available: Boolean(process.env.ANTHROPIC_API_KEY),
    },
  ];
}

export function isProviderAvailable(id: string): id is ProviderId {
  if (id === "mock") return true;
  return listProviders().some((p) => p.id === id && p.available);
}

/** Provider padrão: o do .env se estiver disponível; senão, busca local. */
export function defaultProviderId(): ProviderId {
  const fromEnv = process.env.LLM_PROVIDER ?? "local";
  return isProviderAvailable(fromEnv) ? (fromEnv as ProviderId) : "local";
}

export function createLLMProvider(requested?: string): LLMProvider {
  const provider = requested && isProviderAvailable(requested) ? requested : defaultProviderId();
  const fallbackEnabled = process.env.LLM_FALLBACK !== "off";

  switch (provider) {
    case "anthropic":
      return withFallback(
        new AnthropicProvider(process.env.ANTHROPIC_API_KEY!, process.env.ANTHROPIC_MODEL),
        "Claude",
        fallbackEnabled
      );
    case "gemini":
      return withFallback(
        new GeminiProvider(process.env.GEMINI_API_KEY!, process.env.GEMINI_MODEL),
        "Gemini",
        fallbackEnabled
      );
    case "mock":
      return new MockProvider();
    default:
      return new LocalSearchProvider();
  }
}

function withFallback(primary: LLMProvider, name: string, enabled: boolean): LLMProvider {
  if (!enabled) return primary;
  return new FallbackProvider(primary, new LocalSearchProvider(), name, "busca local");
}
