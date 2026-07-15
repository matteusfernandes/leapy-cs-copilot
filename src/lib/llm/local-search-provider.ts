import type { StructuredAnswer } from "@/types/answer";
import type { KnowledgeDoc } from "@/types/document";
import type { LLMProvider } from "./provider";

/**
 * Busca léxica REAL na base inteira, 100% offline e sem chave.
 *
 * Como funciona: divide todos os documentos em seções (## §N), tokeniza
 * a pergunta (normalização de acentos + remoção de stopwords) e ranqueia
 * as seções por sobreposição de termos, com peso extra para termos raros
 * (IDF simplificado) e para acertos no título da seção. Devolve o trecho
 * mais relevante com citação exata.
 *
 * Limites honestos (refletidos na confiança MEDIA/BAIXA): este provider
 * ENCONTRA e CITA, mas não sintetiza, não cruza documentos, não resolve
 * conflitos de versão nem faz cálculos — isso é papel de um LLM real
 * (LLM_PROVIDER=gemini ou anthropic).
 */
export class LocalSearchProvider implements LLMProvider {
  async answer(question: string, context: KnowledgeDoc[]): Promise<StructuredAnswer> {
    const sections = context.filter((d) => d.id !== "00-INDICE").flatMap(splitIntoSections);
    const queryTokens = tokenize(question);

    if (queryTokens.length === 0) return notFound();

    const df = documentFrequency(sections);
    const ranked = sections
      .map((s) => ({ section: s, score: score(queryTokens, s, df, sections.length) }))
      .sort((a, b) => b.score - a.score);

    const top = ranked[0];
    if (!top || top.score < 1) return notFound();

    // Inclui a 2ª seção quando a relevância é próxima (pergunta multi-tema).
    const picked = [top];
    if (ranked[1] && ranked[1].score >= top.score * 0.6) picked.push(ranked[1]);

    return {
      answer: buildAnswerText(picked.map((p) => p.section)),
      sources: picked.map((p) => ({
        docId: p.section.docId,
        section: p.section.sectionNumber,
        sectionTitle: p.section.sectionTitle,
        version: p.section.version,
      })),
      reasoning: `Busca léxica: ranqueei as ${sections.length} seções da base pela sobreposição de termos com a pergunta (com peso para termos raros e para o título da seção). Melhor resultado: ${picked
        .map((p) => `${p.section.docId} ${p.section.sectionNumber}`)
        .join(" e ")}. O trecho é citado tal como está no documento, sem síntese.`,
      confidence: "MEDIA",
      gaps:
        "Este modo encontra e cita o trecho mais relevante, mas não cruza documentos, não resolve conflitos de versão nem faz cálculos. Confira o documento completo pelo chip da fonte; para respostas sintetizadas, use o modo LLM (gemini/anthropic).",
      escalation: null,
      conflictNote: null,
    };
  }
}

/* ------------------------------------------------------------------ */

interface DocSection {
  docId: string;
  version: string;
  sectionNumber: string;
  sectionTitle: string;
  body: string;
  titleTokens: string[];
  bodyTokens: string[];
}

const STOPWORDS = new Set([
  "a", "o", "e", "de", "da", "do", "das", "dos", "em", "no", "na", "nos", "nas",
  "um", "uma", "uns", "umas", "para", "por", "com", "sem", "que", "qual", "quais",
  "como", "quando", "onde", "quem", "ser", "esta", "este", "isso", "ela", "ele",
  "seu", "sua", "seus", "suas", "mais", "menos", "muito", "pode", "tem", "sao",
  "foi", "ate", "apos", "sobre", "entre", "nao", "sim", "se", "ou", "ao", "aos",
  "pela", "pelo", "me", "te", "eu", "voce", "nos", "ja", "so",
]);

function normalize(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/** Stemmer leve pt-BR: normaliza plural e flexões comuns (empresas→empresa, aprendizes→aprendiz). */
function stem(t: string): string {
  if (t.length > 4 && t.endsWith("coes")) return t.slice(0, -4) + "cao";
  if (t.length > 3 && t.endsWith("is")) return t.slice(0, -2) + "l";
  if (t.length > 3 && t.endsWith("ns")) return t.slice(0, -2) + "m";
  if (t.length > 3 && t.endsWith("es")) return t.slice(0, -2);
  if (t.length > 3 && t.endsWith("s")) return t.slice(0, -1);
  return t;
}

function tokenize(s: string): string[] {
  return normalize(s)
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3 || /^\d+$/.test(t))
    .filter((t) => !STOPWORDS.has(t))
    .map(stem);
}

function splitIntoSections(doc: KnowledgeDoc): DocSection[] {
  const sections: DocSection[] = [];
  const regex = /^##\s+(§\d+)\s+(.+)$/gm;
  const matches = [...doc.content.matchAll(regex)];

  matches.forEach((m, i) => {
    const start = (m.index ?? 0) + m[0].length;
    const end = i + 1 < matches.length ? matches[i + 1].index : doc.content.length;
    const body = doc.content.slice(start, end).trim();
    sections.push({
      docId: doc.id,
      version: doc.version ?? "",
      sectionNumber: m[1],
      sectionTitle: m[2].trim(),
      body,
      titleTokens: tokenize(m[2]),
      bodyTokens: tokenize(body),
    });
  });
  return sections;
}

/** Em quantas seções cada termo aparece (para dar peso a termos raros). */
function documentFrequency(sections: DocSection[]): Map<string, number> {
  const df = new Map<string, number>();
  for (const s of sections) {
    for (const t of new Set([...s.titleTokens, ...s.bodyTokens])) {
      df.set(t, (df.get(t) ?? 0) + 1);
    }
  }
  return df;
}

function score(
  queryTokens: string[],
  section: DocSection,
  df: Map<string, number>,
  totalSections: number
): number {
  let total = 0;
  for (const token of queryTokens) {
    const inTitle = section.titleTokens.includes(token);
    const tf = section.bodyTokens.filter((t) => t === token).length;
    if (!inTitle && tf === 0) continue;
    const rarity = Math.log(1 + totalSections / (df.get(token) ?? 1));
    total += rarity * (Math.log(1 + tf) + (inTitle ? 1.5 : 0));
  }
  return total;
}

/**
 * Limpa markdown e limita o trecho para caber numa bolha de conversa.
 * Listas viram itens legíveis; tabelas ficam para o painel de fontes;
 * o corte respeita o fim de frase para não truncar no meio.
 */
function excerpt(body: string, maxLen = 480): string {
  const clean = body
    .replace(/\*\*/g, "")
    .replace(/^\|.*$/gm, "")
    .replace(/\(ver LPY-[^)]*\)/g, "")
    .replace(/^\s*[-*]\s+/gm, "• ")
    .replace(/^\s*(\d+)\.\s+/gm, "$1) ")
    .replace(/\n{2,}/g, " ")
    .replace(/\n/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
  if (clean.length <= maxLen) return clean;
  const cut = clean.slice(0, maxLen);
  const lastSentence = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("; "));
  if (lastSentence > maxLen * 0.5) return cut.slice(0, lastSentence + 1);
  return cut.slice(0, cut.lastIndexOf(" ")) + "…";
}

/**
 * A citação (doc, §, versão) já mora nos chips de fonte — repeti-la no
 * texto deixava a resposta robótica. Aqui só o essencial: um convite
 * natural + o trecho, nomeando a seção pelo título humano.
 */
function buildAnswerText(sections: DocSection[]): string {
  const [first, second] = sections;
  let text = `Olhando na base, quem cobre isso é a seção "${first.sectionTitle}". O que ela diz: ${excerpt(
    first.body,
    second ? 340 : 480
  )}`;
  if (second) {
    text += ` Também vale conferir "${second.sectionTitle}": ${excerpt(second.body, 260)}`;
  }
  return text + " Se precisar do contexto completo, é só abrir a fonte aqui embaixo.";
}

function notFound(): StructuredAnswer {
  return {
    answer:
      "Não encontrei nenhuma seção da base com boa correspondência para essa pergunta. Tente reformular com os termos do tema (ex.: 'atestado', 'cota', 'certificado') — ou, se o assunto realmente não estiver na base, o caminho é escalar conforme a matriz do LPY-010 §3.",
    sources: [],
    reasoning:
      "A busca léxica ranqueou todas as seções da base e nenhuma atingiu o limiar mínimo de relevância. Declarar 'não encontrei' é preferível a devolver um trecho errado.",
    confidence: "BAIXA",
    gaps: "Busca léxica não interpreta sinônimos nem intenção; a pergunta pode estar coberta pela base com outros termos.",
    escalation: null,
    conflictNote: null,
  };
}
