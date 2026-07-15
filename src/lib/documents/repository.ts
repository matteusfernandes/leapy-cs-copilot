import type { KnowledgeDoc } from "@/types/document";

/**
 * Ponto de troca #1.
 *
 * Hoje: leitura direta do filesystem (FsDocumentRepository) — o corpus
 * inteiro (~10 docs) cabe no contexto do modelo, então não há retrieval.
 *
 * Amanhã: uma implementação SupabaseDocumentRepository (com ou sem
 * pgvector) satisfaz esta mesma interface. `search()` existe justamente
 * para isso: na implementação atual ela devolve tudo; numa implementação
 * com embeddings ela devolve os top-k chunks relevantes. Nenhum outro
 * arquivo do projeto precisa mudar.
 */
export interface DocumentRepository {
  getAll(): Promise<KnowledgeDoc[]>;
  getById(id: string): Promise<KnowledgeDoc | null>;
  /**
   * Recupera os documentos relevantes para uma pergunta.
   * Implementação atual: devolve o corpus completo (corpus-in-context).
   */
  search(query: string): Promise<KnowledgeDoc[]>;
}
