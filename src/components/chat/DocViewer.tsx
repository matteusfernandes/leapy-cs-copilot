"use client";

import { useEffect, useRef, useState } from "react";
import type { Citation } from "@/types/answer";
import type { KnowledgeDoc } from "@/types/document";

interface Props {
  citation: Citation;
  onClose: () => void;
}

/**
 * Painel de fontes. No desktop abre LADO A LADO com a conversa (o caso
 * de uso real é ler resposta e fonte simultaneamente); no mobile,
 * sobrepõe. A seção citada é realçada e rolada para a vista.
 */
export default function DocViewer({ citation, onClose }: Props) {
  const [doc, setDoc] = useState<KnowledgeDoc | null>(null);
  const [error, setError] = useState<string | null>(null);
  const citedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    setDoc(null);
    setError(null);
    fetch(`/api/docs/${citation.docId}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => !cancelled && setDoc(d))
      .catch(() => !cancelled && setError(`Não foi possível carregar o documento ${citation.docId}.`));
    return () => {
      cancelled = true;
    };
  }, [citation.docId]);

  useEffect(() => {
    if (doc) citedRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [doc, citation.section]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const sections = doc ? splitSections(doc.content) : [];

  return (
    <aside
      className="absolute inset-y-0 right-0 z-10 flex w-full max-w-md flex-col border-l border-ink/10 bg-white shadow-xl md:static md:z-auto md:ml-5 md:w-[400px] md:max-w-none md:shrink-0 md:rounded-3xl md:border md:shadow-sm"
      aria-label={`Documento ${citation.docId}`}
    >
      <header className="flex items-center justify-between gap-2 border-b border-ink/10 px-4 py-3">
        <div className="min-w-0">
          <span className="font-mono text-xs font-semibold text-leap-700">
            {citation.docId} {doc?.version ? `· ${doc.version}` : ""}
          </span>
          <h2 className="truncate font-display text-sm font-medium">{doc?.title ?? "Carregando…"}</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar documento"
          className="shrink-0 rounded-md px-2 py-1 text-lg leading-none text-ink/50 transition hover:bg-paper hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-leap-500"
        >
          ×
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {error && <p className="text-sm text-conf-baixa">{error}</p>}
        {!doc && !error && <p className="text-sm text-ink/50">Carregando documento…</p>}
        {sections.map((section, i) => {
          const isCited = sectionMatches(section.heading, citation.section);
          return (
            <div
              key={i}
              ref={isCited ? citedRef : undefined}
              className={`mb-1 scroll-mt-2 p-2 ${isCited ? "cited-section" : ""}`}
            >
              <MarkdownLite text={section.raw} />
            </div>
          );
        })}
      </div>
    </aside>
  );
}

interface Section {
  heading: string | null;
  raw: string;
}

/** Divide o markdown nas seções "## §N ..." para permitir o realce. */
function splitSections(md: string): Section[] {
  const lines = md.split("\n");
  const sections: Section[] = [];
  let current: Section = { heading: null, raw: "" };

  for (const line of lines) {
    if (/^##\s+§/.test(line)) {
      if (current.raw.trim()) sections.push(current);
      current = { heading: line.replace(/^##\s+/, ""), raw: line + "\n" };
    } else {
      current.raw += line + "\n";
    }
  }
  if (current.raw.trim()) sections.push(current);
  return sections;
}

function sectionMatches(heading: string | null, cited: string): boolean {
  if (!heading) return false;
  const num = cited.replace(/[^\d]/g, "");
  return new RegExp(`^§${num}\\b`).test(heading);
}

/* ------------------------------------------------------------------ */
/* Renderizador markdown mínimo, sem dependências.                     */
/* Agrupa linhas em blocos: títulos, tabelas, itens de lista e         */
/* parágrafos (linhas consecutivas unidas — quebra só em linha vazia). */
/* ------------------------------------------------------------------ */

type Block =
  | { type: "h1" | "h2"; text: string }
  | { type: "li"; text: string }
  | { type: "p"; text: string }
  | { type: "table"; rows: string[][] };

function parseBlocks(text: string): Block[] {
  const lines = text.trim().split("\n");
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  let table: string[][] = [];

  const flushParagraph = () => {
    if (paragraph.length) blocks.push({ type: "p", text: paragraph.join(" ") });
    paragraph = [];
  };
  const flushTable = () => {
    if (table.length) blocks.push({ type: "table", rows: table });
    table = [];
  };

  for (const line of lines) {
    if (/^\|/.test(line)) {
      flushParagraph();
      if (!/^\|[\s:-]+\|/.test(line)) {
        table.push(line.split("|").slice(1, -1).map((c) => c.trim()));
      }
      continue;
    }
    flushTable();

    if (/^#\s/.test(line)) {
      flushParagraph();
      blocks.push({ type: "h1", text: line.replace(/^#\s/, "") });
    } else if (/^##\s/.test(line)) {
      flushParagraph();
      blocks.push({ type: "h2", text: line.replace(/^##\s/, "") });
    } else if (/^\s*[-*]\s/.test(line) || /^\s*\d+\.\s/.test(line)) {
      flushParagraph();
      blocks.push({ type: "li", text: line.trim() });
    } else if (!line.trim()) {
      flushParagraph();
    } else {
      paragraph.push(line.trim());
    }
  }
  flushParagraph();
  flushTable();
  return blocks;
}

function MarkdownLite({ text }: { text: string }) {
  const blocks = parseBlocks(text);
  return (
    <div className="space-y-2 text-sm leading-relaxed">
      {blocks.map((block, i) => {
        switch (block.type) {
          case "h1":
            return (
              <h3 key={i} className="font-display text-base font-bold">
                {inline(block.text)}
              </h3>
            );
          case "h2":
            return (
              <h4 key={i} className="pt-1 font-display text-sm font-semibold text-leap-700">
                {inline(block.text)}
              </h4>
            );
          case "li":
            return (
              <p key={i} className="pl-4">
                {inline(block.text)}
              </p>
            );
          case "table":
            return (
              <div key={i} className="overflow-x-auto">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr>
                      {block.rows[0]?.map((cell, j) => (
                        <th
                          key={j}
                          className="border-b border-ink/15 px-2 py-1.5 text-left font-display font-semibold text-ink/70"
                        >
                          {inline(cell)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.slice(1).map((row, r) => (
                      <tr key={r} className="border-b border-ink/5 last:border-0">
                        {row.map((cell, c) => (
                          <td key={c} className="px-2 py-1.5 align-top">
                            {inline(cell)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          default:
            return <p key={i}>{inline(block.text)}</p>;
        }
      })}
    </div>
  );
}

/** Converte **negrito** em <strong>. */
function inline(line: string): React.ReactNode[] {
  return line.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={i}>{part.slice(2, -2)}</strong>
    ) : (
      <span key={i}>{part}</span>
    )
  );
}
