import type { Citation, Confidence, StructuredAnswer } from "@/types/answer";

/**
 * Parsing defensivo da saída do modelo. LLMs ocasionalmente envolvem o JSON
 * em crases ou texto — aqui isolamos o objeto e validamos campo a campo,
 * com defaults seguros. Se nada for parseável, degradamos com dignidade:
 * a resposta vira texto puro com confiança BAIXA, nunca um crash na UI.
 */
export function parseStructuredAnswer(raw: string): StructuredAnswer {
  const jsonText = extractJson(raw);

  if (jsonText) {
    try {
      const obj = JSON.parse(jsonText) as Record<string, unknown>;
      return {
        answer: str(obj.answer) ?? raw.trim(),
        sources: citations(obj.sources),
        reasoning: str(obj.reasoning) ?? "",
        confidence: confidence(obj.confidence),
        gaps: str(obj.gaps) ?? "",
        escalation: escalation(obj.escalation),
        conflictNote: str(obj.conflictNote),
      };
    } catch {
      /* cai no fallback abaixo */
    }
  }

  return {
    answer: raw.trim(),
    sources: [],
    reasoning: "O modelo não retornou o formato estruturado; exibindo texto bruto.",
    confidence: "BAIXA",
    gaps: "Resposta sem estrutura validável — trate com cautela e confira as fontes manualmente.",
    escalation: null,
    conflictNote: null,
  };
}

/**
 * Extrai o primeiro objeto JSON BALANCEADO do texto, tolerando lixo
 * antes e depois (ex.: um "}" extra no fim, cercas de markdown, texto
 * explicativo). Varre contando profundidade de chaves e ignorando
 * chaves dentro de strings — muito mais robusto que indexOf/lastIndexOf.
 */
function extractJson(raw: string): string | null {
  const cleaned = raw.replace(/```json|```/g, "").trim();
  const start = cleaned.indexOf("{");
  if (start < 0) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
    } else if (ch === '"') {
      inString = true;
    } else if (ch === "{") {
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0) return cleaned.slice(start, i + 1);
    }
  }
  return null;
}

function str(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

function confidence(v: unknown): Confidence {
  return v === "ALTA" || v === "MEDIA" || v === "BAIXA" ? v : "BAIXA";
}

function citations(v: unknown): Citation[] {
  if (!Array.isArray(v)) return [];
  return v
    .map((c) => ({
      docId: str(c?.docId) ?? "",
      section: str(c?.section) ?? "",
      sectionTitle: str(c?.sectionTitle) ?? "",
      version: str(c?.version) ?? "",
    }))
    .filter((c) => c.docId);
}

function escalation(v: unknown): StructuredAnswer["escalation"] {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const area = str(o.area);
  return area ? { area, instruction: str(o.instruction) ?? "" } : null;
}
