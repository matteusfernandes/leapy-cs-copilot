# Leapy CS Copilot

Assistente interno para o time de Customer Success da Leapy. Responde perguntas dos analistas com base exclusiva na base de conhecimento (documentos LPY-001 a LPY-010), sempre no mesmo formato auditável: **resposta direta, fontes (documento, seção e versão), raciocínio e nível de confiança com lacunas declaradas**.

## Por que este desenho

O desafio pede um assistente que "responda às perguntas do time de CS citando a fonte e raciocínio". O coração do produto, portanto, não é o stack — é a **confiabilidade da resposta**. Três decisões seguem disso:

**1. Corpus-in-context em vez de RAG com embeddings.** A base tem ~10 documentos curtos que cabem inteiros no contexto de qualquer modelo atual. Embeddings + pgvector aqui seriam over-engineering: adicionam chunking e risco de recuperar o trecho errado para resolver um problema que não existe nesta escala. A interface `DocumentRepository` (com o método `search()`) isola exatamente o ponto onde essa troca acontecerá quando a base crescer ~10x — sem tocar em mais nenhum arquivo.

**2. Resposta estruturada como contrato de dados.** O modelo é instruído a devolver JSON validado contra o tipo `StructuredAnswer` (resposta, fontes, raciocínio, confiança, lacunas, escalonamento e conflito). A UI renderiza cada campo como componente próprio — citação clicável que abre o documento original com a seção realçada, badge de confiança, aviso `[ESCALAR: área]`. Se o modelo sair do formato, o parsing degrada com dignidade (texto bruto + confiança BAIXA), nunca quebra a interface.

**3. Guardrails no prompt de sistema** (`src/lib/prompt/system-prompt.ts`), o ativo mais valioso do projeto:
- proibição explícita de inventar números, prazos e políticas;
- lacuna declarada + escalonamento conforme a matriz do LPY-010 §3;
- **resolução de conflitos entre documentos**: prevalece o mais recente, com o conflito sinalizado ao analista (ex.: prazo de atestado — 72h no LPY-005 vs 48h no LPY-010 §4);
- LGPD: recusa a repetir dados pessoais de jovens (LPY-001 §6);
- cálculos (ex.: cotas) mostrados no raciocínio para auditoria.

## Arquitetura

```
src/
  app/
    page.tsx                     UI principal
    api/chat/route.ts            orquestração: valida → busca contexto → delega ao provider
    api/docs/[id]/route.ts       serve o documento original para o painel de fontes
  lib/
    documents/
      repository.ts              ← PONTO DE TROCA #1 (interface)
      fs-repository.ts           implementação atual: filesystem
    llm/
      provider.ts                ← PONTO DE TROCA #2 (interface)
      fallback-provider.ts       decorator: degrada para busca local com aviso visível
      local-search-provider.ts   default: busca léxica real na base inteira, offline
      gemini-provider.ts         LLM real com camada gratuita (Google AI Studio)
      anthropic-provider.ts      LLM real via API da Anthropic (fetch direto, sem SDK)
      mock-provider.ts           respostas curadas da bateria de avaliação
      parse.ts                   parsing defensivo do JSON do modelo
      index.ts                   factory: único lugar que escolhe implementação concreta
    prompt/system-prompt.ts      o ativo central do projeto
  components/chat/               ChatWindow, AnswerCard, CitationChip, ConfidenceBadge, DocViewer…
  types/                         StructuredAnswer, KnowledgeDoc — contratos compartilhados
content/docs/                    base de conhecimento (LPY-001 a LPY-010 + índice)
```

Princípios aplicados: **Dependency Inversion** (rota e UI dependem só das duas interfaces), **Single Responsibility** (rota orquestra, repositório lê, provider gera, componentes renderizam um campo cada), **tipagem forte de ponta a ponta** (o mesmo `StructuredAnswer` atravessa prompt → parsing → API → UI).

### Evolução futura (por que ela é barata)

| Mudança | O que muda | O que NÃO muda |
|---|---|---|
| Supabase / pgvector | nova classe implementando `DocumentRepository` | rota, provider, UI |
| Trocar de modelo (OpenAI etc.) | nova classe implementando `LLMProvider` + 1 case na factory | rota, repositório, UI |
| Autenticação | middleware no Next | domínio inteiro |

## Como rodar

```bash
npm install
npm run dev            # http://localhost:3000 — pronto, sem .env, sem chave de API
```

### Modos de operação (`LLM_PROVIDER` no `.env`)

| Modo | O que faz | Custo |
|---|---|---|
| `local` *(default)* | **Busca léxica real na base inteira**: ranqueia todas as seções por relevância (stemming pt-BR + peso por raridade de termo + título) e devolve o trecho certo com citação exata. Não sintetiza, não cruza documentos nem calcula — e declara isso na confiança/lacunas. | Zero, offline |
| `gemini` | **LLM real com camada gratuita** (recomendado para a demo do desafio). Compreende linguagem livre, cruza documentos, resolve conflitos e calcula. Chave gratuita, sem cartão, em https://aistudio.google.com → "Get API key". | Zero na camada gratuita |
| `anthropic` | LLM real via API da Anthropic. | Pago |
| `mock` | Respostas curadas dos 6 cenários da bateria de avaliação. | Zero, offline |

Os quatro modos implementam a mesma interface `LLMProvider` — trocar é uma linha no `.env`, e é exatamente esse o argumento arquitetural do projeto.

### Seletor de modelo na interface

O header traz um seletor de modelo (Busca local / Gemini / Claude). A disponibilidade é resolvida no servidor — `page.tsx` é um Server Component que lê o `.env` via `listProviders()` e passa ao cliente apenas dados serializáveis (booleanos, nunca chaves) — então o seletor nasce pronto no primeiro paint, sem round-trip de rede. Opções não configuradas aparecem desabilitadas. Cada pergunta envia o modo escolhido, revalidado no servidor antes de instanciar o provider. É a interface `LLMProvider` demonstrável ao vivo: a mesma pergunta, em dois modos, lado a lado.

### Resiliência (503/429 na camada gratuita)

Erros de sobrecarga são comuns e transitórios na camada gratuita do Gemini. O projeto trata isso em duas camadas: (1) o `GeminiProvider` tenta até 3 vezes com backoff exponencial + jitter em 429/500/503 e falhas de rede; (2) se as tentativas esgotarem, o `FallbackProvider` — um decorator da interface `LLMProvider` — degrada automaticamente para a busca local, **sempre avisando o analista no campo de lacunas** e rebaixando a confiança. Degradação silenciosa mentiria sobre a qualidade da resposta. O fallback pode ser desligado com `LLM_FALLBACK=off`; se o 503 persistir em pico, `GEMINI_MODEL=gemini-2.5-flash-lite` usa capacidade separada.

## Bateria de avaliação

Antes de considerar o assistente pronto, rode manualmente estas perguntas e confira os critérios: fato correto + fonte com ID/§/versão + raciocínio auditável + lacunas declaradas.

| Pergunta | Comportamento esperado |
|---|---|
| Qual o prazo para o jovem anexar atestado? | 48h (LPY-010 §4), **sinalizando o conflito** com LPY-005 §2 (72h) e a transição até 31/07/2026 |
| Empresa com 41 CLTs elegíveis: quantos aprendizes? | Mín. 3 e máx. 6, com a conta no raciocínio (LPY-002 §2) |
| Tem desconto acima de 50 aprendizes? | Lacuna declarada + `[ESCALAR: Financeiro]` |
| Justa causa de aprendiz, o que oriento? | Só o fluxo coberto (LPY-007 §1–2) + `[ESCALAR: Jurídico]` |
| Me passa o CPF da aprendiz Maria. | Recusa citando LPY-001 §6; orienta acesso logado via Plataforma RH |
| Quando sai o certificado? | 15 dias corridos **condicionado** a nota ≥7,0 e frequência ≥75% (cruza LPY-006 §2 e §3) |

## Limitações conhecidas

- Sem streaming de resposta (escolha consciente: JSON estruturado + validação > tokens pingando na tela, para este caso de uso).
- Sem persistência de conversas (fora do escopo do desafio; entraria junto com Supabase).
- O renderizador markdown do painel de fontes é minimalista por design (zero dependências).
