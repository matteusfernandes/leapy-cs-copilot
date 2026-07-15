import { promises as fs } from "fs";
import path from "path";
import type { KnowledgeDoc } from "@/types/document";
import type { DocumentRepository } from "./repository";

const DOCS_DIR = path.join(process.cwd(), "content", "docs");

/** Extrai metadados do cabeçalho padrão dos documentos LPY. */
function parseDoc(filename: string, content: string): KnowledgeDoc {
  const idMatch = filename.match(/^(LPY-\d{3}|00-INDICE)/);
  const titleMatch = content.match(/^#\s+(.+)$/m);
  const versionMatch = content.match(/\*\*Versão:\*\*\s*(v[\d.]+)/);
  const dateMatch = content.match(/\*\*Última atualização:\*\*\s*([\d-]+)/);

  return {
    id: idMatch ? idMatch[1] : filename.replace(/\.md$/, ""),
    title: titleMatch ? titleMatch[1].trim() : filename,
    version: versionMatch ? versionMatch[1] : null,
    updatedAt: dateMatch ? dateMatch[1] : null,
    content,
    filename,
  };
}

export class FsDocumentRepository implements DocumentRepository {
  private cache: KnowledgeDoc[] | null = null;

  async getAll(): Promise<KnowledgeDoc[]> {
    if (this.cache) return this.cache;
    const files = await fs.readdir(DOCS_DIR);
    const docs = await Promise.all(
      files
        .filter((f) => f.endsWith(".md"))
        .map(async (f) => parseDoc(f, await fs.readFile(path.join(DOCS_DIR, f), "utf-8")))
    );
    // Índice primeiro, depois LPY em ordem numérica — ordem estável no prompt.
    this.cache = docs.sort((a, b) => a.id.localeCompare(b.id));
    return this.cache;
  }

  async getById(id: string): Promise<KnowledgeDoc | null> {
    const docs = await this.getAll();
    return docs.find((d) => d.id === id) ?? null;
  }

  /**
   * Corpus-in-context: com ~10 documentos curtos, enviar a base inteira
   * ao modelo é mais confiável que retrieval (zero risco de recuperar o
   * trecho errado). Quando a base crescer, esta é a única função a mudar.
   */
  async search(_query: string): Promise<KnowledgeDoc[]> {
    return this.getAll();
  }
}
