/** Documento da base de conhecimento. */
export interface KnowledgeDoc {
  /** Ex.: "LPY-005" (ou "00-INDICE" para o índice mestre). */
  id: string;
  title: string;
  version: string | null;
  /** ISO date da última atualização, quando declarada no documento. */
  updatedAt: string | null;
  /** Conteúdo markdown integral. */
  content: string;
  /** Nome do arquivo de origem. */
  filename: string;
}
