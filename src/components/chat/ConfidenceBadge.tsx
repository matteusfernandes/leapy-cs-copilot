import type { Confidence } from "@/types/answer";

const styles: Record<Confidence, { label: string; dot: string }> = {
  ALTA: { label: "Confiança alta", dot: "bg-conf-alta" },
  MEDIA: { label: "Confiança média", dot: "bg-conf-media" },
  BAIXA: { label: "Confiança baixa", dot: "bg-conf-baixa" },
};

/** Sinal discreto de confiança: um ponto colorido + rótulo em linguagem natural. */
export default function ConfidenceBadge({ level }: { level: Confidence }) {
  const s = styles[level];
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-paper px-2 py-1 text-xs text-ink/65">
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} aria-hidden />
      {s.label}
    </span>
  );
}
