import type { Citation, StructuredAnswer } from "@/types/answer";
import CitationChip from "./CitationChip";
import ConfidenceBadge from "./ConfidenceBadge";

interface Props {
  answer: StructuredAnswer;
  onCitationClick: (c: Citation) => void;
}

/**
 * Hierarquia: humano primeiro, prova depois. A resposta é uma bolha de
 * conversa normal; a camada de auditoria (fontes, confiança, raciocínio
 * e lacunas) vive num rodapé discreto com revelação progressiva
 * ("Por que essa resposta?"). Avisos de escalonamento e conflito
 * continuam visíveis porque mudam a ação do analista.
 */
export default function AnswerCard({ answer, onCitationClick }: Props) {
  const hasAudit = Boolean(answer.reasoning || answer.gaps);
  const gapsRelevant = answer.gaps && !/^nenhuma\.?$/i.test(answer.gaps.trim());

  return (
    <article className="answer-enter max-w-full rounded-3xl rounded-bl-md border border-ink/10 bg-white px-5 py-4 shadow-sm sm:max-w-[88%]">
      {/* A resposta, como um colega responderia */}
      <p className="text-[15px] leading-relaxed">{answer.answer}</p>

      {/* Avisos que mudam a ação do analista */}
      {answer.escalation && (
        <div className="mt-3 rounded-xl bg-sun-100 px-3 py-2 text-sm text-ink/80">
          <span className="font-medium text-conf-media">Este tema segue para {answer.escalation.area}.</span>{" "}
          {answer.escalation.instruction}
        </div>
      )}
      {answer.conflictNote && (
        <div className="mt-3 rounded-xl bg-leap-50 px-3 py-2 text-sm text-leap-700">
          <span className="font-medium">Dois documentos divergiam aqui.</span> {answer.conflictNote}
        </div>
      )}

      {/* Camada de auditoria: discreta, mas sempre a um clique */}
      {(answer.sources.length > 0 || hasAudit) && (
        <div className="mt-3.5 border-t border-ink/5 pt-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <ConfidenceBadge level={answer.confidence} />
            {answer.sources.map((c, i) => (
              <CitationChip key={i} citation={c} onClick={() => onCitationClick(c)} />
            ))}
          </div>

          {hasAudit && (
            <details className="group mt-2">
              <summary className="cursor-pointer list-none text-xs font-medium text-leap-600 transition hover:text-leap-700 hover:underline">
                Por que essa resposta?
              </summary>
              <div className="mt-2 space-y-2 text-sm leading-relaxed text-ink/75">
                {answer.reasoning && <p>{answer.reasoning}</p>}
                {gapsRelevant && (
                  <p className="text-ink/60">
                    <span className="font-medium text-ink/70">Fique de olho:</span> {answer.gaps}
                  </p>
                )}
              </div>
            </details>
          )}
        </div>
      )}
    </article>
  );
}
