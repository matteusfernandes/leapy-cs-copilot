import type { Citation } from "@/types/answer";

interface Props {
  citation: Citation;
  onClick: () => void;
}

/** Citação clicável: abre o documento original com a seção realçada. */
export default function CitationChip({ citation, onClick }: Props) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={`Abrir ${citation.docId} ${citation.section} — ${citation.sectionTitle}`}
      className="inline-flex items-center gap-1.5 rounded-md border border-leap-100 bg-leap-50 px-2 py-1 font-mono text-xs text-leap-700 transition hover:border-leap-500 hover:bg-leap-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-leap-500"
    >
      <span className="font-semibold">{citation.docId} {citation.section}</span>
      <span className="hidden text-leap-600/70 sm:inline">{citation.sectionTitle}</span>
      <span className="text-leap-600/50">{citation.version}</span>
    </button>
  );
}
