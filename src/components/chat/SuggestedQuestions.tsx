interface Props {
  onPick: (question: string) => void;
}

/**
 * Estado vazio como início de conversa: o Copilot se apresenta como um
 * colega se apresentaria, e as sugestões são atalhos de pergunta — não
 * um menu de features.
 */
const SUGGESTIONS = [
  "Quando sai o certificado do jovem que concluiu a trilha?",
  "Qual o prazo para o jovem anexar atestado?",
  "Tem desconto para contratos acima de 50 aprendizes?",
];

export default function SuggestedQuestions({ onPick }: Props) {
  return (
    <div className="flex flex-col gap-4">
      <div className="answer-enter max-w-full rounded-3xl rounded-bl-md border border-ink/10 bg-white px-5 py-4 shadow-sm sm:max-w-[88%]">
        <p className="text-[15px] leading-relaxed">
          Oi! Eu sou o Copilot do CS. Me pergunte do jeito que você perguntaria a um colega —
          eu respondo direto e te mostro de onde tirei cada informação, com o documento e a
          seção a um clique. E quando algo não estiver na base, eu aviso e indico para quem
          escalar, em vez de inventar.
        </p>
      </div>
      <div className="flex flex-wrap gap-2 pl-1">
        {SUGGESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => onPick(q)}
            className="rounded-full border border-ink/15 bg-white px-3.5 py-1.5 text-sm text-ink/75 transition hover:border-leap-500 hover:text-leap-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-leap-500"
          >
            {q}
          </button>
        ))}
      </div>
    </div>
  );
}
