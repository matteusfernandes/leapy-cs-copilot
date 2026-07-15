/**
 * Contrato de resposta estruturada do Copilot.
 * Este tipo é a espinha dorsal do produto: a API sempre devolve
 * este formato e a UI sempre renderiza a partir dele.
 */

export type Confidence = "ALTA" | "MEDIA" | "BAIXA";

/** Citação rastreável a um documento da base. */
export interface Citation {
  /** Ex.: "LPY-005" */
  docId: string;
  /** Ex.: "§2" */
  section: string;
  /** Ex.: "Faltas justificadas" */
  sectionTitle: string;
  /** Ex.: "v1.2" */
  version: string;
}

/** Encaminhamento conforme a matriz de escalonamento (LPY-010 §3). */
export interface Escalation {
  /** Ex.: "Jurídico", "Financeiro", "Produto", "Entidade formadora" */
  area: string;
  instruction: string;
}

export interface StructuredAnswer {
  /** Resposta direta, 1–4 frases, acionável para o analista de CS. */
  answer: string;
  /** Documentos efetivamente usados. Vazio quando o tema está fora da base. */
  sources: Citation[];
  /** Como a resposta foi construída: trechos combinados e interpretações. */
  reasoning: string;
  confidence: Confidence;
  /** Lacunas, ambiguidades ou suposições. */
  gaps: string;
  /** Presente apenas quando o tema exige escalonamento. */
  escalation: Escalation | null;
  /** Conflito entre documentos detectado e resolvido pela regra da versão mais recente. */
  conflictNote: string | null;
}

export interface ChatMessage {
  role: "user" | "assistant";
  /** Pergunta do usuário (role=user) ou fallback textual (role=assistant). */
  text: string;
  /** Presente somente em mensagens do assistente. */
  structured?: StructuredAnswer;
}
