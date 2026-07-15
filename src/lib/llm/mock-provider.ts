import type { StructuredAnswer } from "@/types/answer";
import type { KnowledgeDoc } from "@/types/document";
import type { LLMProvider } from "./provider";

/**
 * Provider padrão do desafio: roda 100% offline, sem chave de API.
 *
 * Roteia por palavra-chave para respostas pré-validadas contra a base
 * (todo conteúdo abaixo é rastreável aos documentos LPY citados).
 * Cobre os comportamentos-chave do produto: cruzamento de documentos,
 * conflito entre versões, cálculo auditável, lacuna com escalonamento,
 * tema jurídico sensível e recusa por LGPD.
 *
 * O que ele NÃO faz: interpretar linguagem livre. Perguntas fora dos
 * cenários cobertos recebem uma resposta honesta declarando o limite —
 * nunca uma resposta inventada. Compreensão plena da base é papel de um
 * LLMProvider real (basta trocar LLM_PROVIDER no .env; a interface é a mesma).
 */
export class MockProvider implements LLMProvider {
  async answer(question: string, _context: KnowledgeDoc[]): Promise<StructuredAnswer> {
    const q = normalize(question);
    const scenario = SCENARIOS.find((s) => s.match(q));
    return scenario ? scenario.answer : outOfScope();
  }
}

function normalize(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

interface Scenario {
  match: (q: string) => boolean;
  answer: StructuredAnswer;
}

const SCENARIOS: Scenario[] = [
  // 1. Conflito entre versões (atestado: 72h vs 48h)
  {
    match: (q) => q.includes("atestado"),
    answer: {
      answer:
        "Esse prazo mudou há pouco tempo: agora o jovem tem 48 horas após a falta para anexar o atestado na Plataforma RH. E um detalhe que evita atrito com a parceira: até 31/07/2026 estamos em transição, então atestados enviados entre 48h e 72h ainda são aceitos — basta abrir um ticket.",
      sources: [
        { docId: "LPY-010", section: "§4", sectionTitle: "Atualizações de política", version: "v3.1" },
        { docId: "LPY-005", section: "§2", sectionTitle: "Faltas justificadas", version: "v1.2" },
      ],
      reasoning:
        "O LPY-005 §2 (01/06/2026) ainda cita 72h, mas o LPY-010 §4 (15/06/2026) alterou o prazo para 48h. Pela regra do índice mestre, prevalece o documento mais recente.",
      confidence: "ALTA",
      gaps: "O LPY-005 está pendente de revisão; recomendo abrir solicitação de atualização do documento.",
      escalation: null,
      conflictNote:
        "Conflito detectado: LPY-005 §2 (72h, v1.2) vs LPY-010 §4 (48h, v3.1). Prevaleceu o LPY-010 por ser mais recente.",
    },
  },

  // 2. Cruzamento de documentos (certificado)
  {
    match: (q) => q.includes("certificado"),
    answer: {
      answer:
        "Pode tranquilizar o jovem: o certificado sai em até 15 dias corridos após a conclusão da trilha. Só confirme antes se ele foi aprovado em todos os módulos (nota ≥ 7,0 e frequência ≥ 75% em cada um) — sem isso o prazo não corre. O certificado é digital e aparece no perfil dele e na Plataforma RH.",
      sources: [
        { docId: "LPY-006", section: "§3", sectionTitle: "Certificado de Qualificação Profissional", version: "v1.0" },
        { docId: "LPY-006", section: "§2", sectionTitle: "Critério de aprovação", version: "v1.0" },
      ],
      reasoning:
        "O prazo vem do §3, mas ele só vale se houve aprovação, cujo critério está no §2. Cruzei as duas seções para a resposta não induzir o analista a prometer prazo a um jovem que pode estar reprovado em algum módulo.",
      confidence: "ALTA",
      gaps: "Suposição: o jovem foi aprovado em tudo; vale confirmar no dashboard de Desenvolvimento antes de responder à parceira.",
      escalation: null,
      conflictNote: null,
    },
  },

  // 3. Lacuna na base + escalonamento (desconto)
  {
    match: (q) => q.includes("desconto") || q.includes("renegocia"),
    answer: {
      answer:
        "Essa eu não consigo responder daqui: não existe política de desconto por volume na nossa base — e condições comerciais não passam pelo CS mesmo. O caminho é abrir um ticket com o rótulo 'Financeiro'; o time comercial retorna direto à parceira.",
      sources: [
        { docId: "LPY-008", section: "§4", sectionTitle: "O que o CS pode e não pode fazer", version: "v1.0" },
        { docId: "LPY-010", section: "§3", sectionTitle: "Matriz de escalonamento", version: "v3.1" },
      ],
      reasoning:
        "Nenhum documento define política de descontos por volume. O LPY-008 §4 proíbe o CS de conceder desconto e a matriz do LPY-010 §3 direciona o tema ao Financeiro. A resposta correta é declarar a lacuna e escalar, não estimar valores.",
      confidence: "ALTA",
      gaps: "A informação comercial em si não existe na base; a confiança ALTA refere-se ao encaminhamento.",
      escalation: { area: "Financeiro", instruction: "Abrir ticket com o rótulo 'Financeiro'." },
      conflictNote: null,
    },
  },

  // 4. Tema jurídico sensível (justa causa)
  {
    match: (q) => q.includes("justa causa"),
    answer: {
      answer:
        "Aqui vale separar duas coisas. O fluxo operacional você pode orientar normalmente: o RH abre a solicitação em 'Jovens' → 'Solicitar desligamento' na Plataforma RH, anexa as evidências, e a gente valida em até 2 dias úteis. Já o mérito da justa causa em si não passa pelo CS — escale para o Jurídico e avise a parceira que o retorno virá por esse canal.",
      sources: [
        { docId: "LPY-007", section: "§2", sectionTitle: "Fluxo interno de desligamento", version: "v1.3" },
        { docId: "LPY-007", section: "§4", sectionTitle: "O que o CS NÃO decide", version: "v1.3" },
        { docId: "LPY-010", section: "§3", sectionTitle: "Matriz de escalonamento", version: "v3.1" },
      ],
      reasoning:
        "A base cobre o fluxo operacional de desligamento (LPY-007 §1–2), mas o §4 veda explicitamente orientação jurídica em justa causa e remete à matriz do LPY-010 §3. Respondi só o que é coberto e escalei o restante.",
      confidence: "ALTA",
      gaps: "Nenhuma quanto ao fluxo; o mérito da justa causa em si está fora do escopo do CS por política.",
      escalation: { area: "Jurídico", instruction: "Abrir ticket com o rótulo 'Jurídico' e informar à parceira que o retorno virá pelo canal jurídico." },
      conflictNote: null,
    },
  },

  // 5. LGPD (pedido de CPF/RG/dados de saúde)
  {
    match: (q) => q.includes("cpf") || q.includes(" rg") || q.startsWith("rg"),
    answer: {
      answer:
        "Esse dado eu não posso te passar por aqui — CPF, RG e dados de saúde de jovens só podem ser consultados na Plataforma RH, com o seu login, onde o acesso fica registrado em log. É rápido: busque a aprendiz em 'Jovens' e confira por lá.",
      sources: [
        { docId: "LPY-001", section: "§6", sectionTitle: "Privacidade e dados pessoais (LGPD)", version: "v2.0" },
      ],
      reasoning:
        "O LPY-001 §6 determina que dados pessoais de jovens só sejam acessados via Plataforma RH, com registro em log. A resposta correta é recusar e apontar o canal oficial.",
      confidence: "ALTA",
      gaps: "Nenhuma.",
      escalation: null,
      conflictNote: null,
    },
  },

  // 6. Cálculo auditável (cota para 41 CLTs)
  {
    match: (q) => q.includes("41") && (q.includes("aprendiz") || q.includes("clt") || q.includes("cota")),
    answer: {
      answer:
        "Com 41 empregados elegíveis, a conta fecha assim: no mínimo 3 e no máximo 6 aprendizes. Se precisar do número oficial para a parceira, rode a Calculadora de Cotas na Plataforma RH com a base de CLTs e os CBOs — ela já aplica as exclusões automaticamente.",
      sources: [
        { docId: "LPY-002", section: "§2", sectionTitle: "Quem é obrigado e qual é a cota", version: "v1.4" },
        { docId: "LPY-002", section: "§5", sectionTitle: "Como usar a Calculadora de Cotas", version: "v1.4" },
      ],
      reasoning:
        "Cota legal de 5% a 15% da base elegível (LPY-002 §2). Mínimo: 5% de 41 = 2,05 → arredonda para cima = 3. Máximo: 15% de 41 = 6,15 → 6. A base elegível pressupõe as exclusões do §3 já aplicadas (temporários, cargos de confiança etc.).",
      confidence: "ALTA",
      gaps: "Suposição: os 41 já são a base elegível pós-exclusões do LPY-002 §3. Se for o total bruto de CLTs, o número muda — rodar a Calculadora de Cotas com os CBOs.",
      escalation: null,
      conflictNote: null,
    },
  },
];

/** Fora dos cenários cobertos: o mock declara o limite, nunca inventa. */
function outOfScope(): StructuredAnswer {
  return {
    answer:
      "Essa pergunta está fora dos cenários que eu cubro no modo de demonstração. Experimente me perguntar sobre prazo de atestado, certificado, desconto por volume, justa causa, dados pessoais (CPF) ou a cota para 41 CLTs. Para respostas sobre toda a base, configure LLM_PROVIDER=anthropic no .env.",
    sources: [],
    reasoning:
      "O MockProvider roteia por palavra-chave para respostas pré-validadas contra a base; ele não interpreta linguagem livre. Declarar o limite é preferível a arriscar uma resposta errada — o mesmo princípio anti-alucinação do provider real.",
    confidence: "BAIXA",
    gaps: "Resposta de sistema, não de conteúdo — não usar com clientes.",
    escalation: null,
    conflictNote: null,
  };
}
