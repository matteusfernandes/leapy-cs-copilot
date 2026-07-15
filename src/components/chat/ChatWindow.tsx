"use client";

import { useRef, useState } from "react";
import type { ChatMessage, Citation, StructuredAnswer } from "@/types/answer";
import MessageBubble from "./MessageBubble";
import SuggestedQuestions from "./SuggestedQuestions";
import DocViewer from "./DocViewer";
import ProviderSelect from "./ProviderSelect";

interface ProviderOption {
  id: string;
  label: string;
  description: string;
  available: boolean;
}

interface Props {
  /** Resolvidos no servidor (page.tsx) a partir do .env — o seletor nasce pronto. */
  providers: ProviderOption[];
  defaultProvider: string;
}

export default function ChatWindow({ providers, defaultProvider }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [openCitation, setOpenCitation] = useState<Citation | null>(null);
  const [provider, setProvider] = useState<string>(defaultProvider);
  const listRef = useRef<HTMLDivElement>(null);

  async function ask(question: string) {
    const q = question.trim();
    if (!q || loading) return;

    setMessages((m) => [...m, { role: "user", text: q }]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: q, provider }),
      });
      const data = await res.json();

      if (!res.ok) {
        setMessages((m) => [...m, { role: "assistant", text: data.error ?? "Erro ao gerar resposta." }]);
      } else {
        const structured = data as StructuredAnswer;
        setMessages((m) => [...m, { role: "assistant", text: structured.answer, structured }]);
      }
    } catch {
      setMessages((m) => [
        ...m,
        { role: "assistant", text: "Falha de rede ao consultar o Copilot. Verifique a conexão e tente de novo." },
      ]);
    } finally {
      setLoading(false);
      requestAnimationFrame(() => listRef.current?.scrollTo({ top: listRef.current.scrollHeight }));
    }
  }

  return (
    <>
      <header className="flex items-center justify-between border-b border-ink/10 pb-3">
        <div className="flex items-center gap-3">
          <img src="/leapy-logo.png" alt="Logo Leapy" className="h-7 w-7" />
          <h1 className="font-display text-xl font-extrabold tracking-tight text-leap-500">
            Leapy <span className="text-ink">CS Copilot</span>
          </h1>
          <p className="hidden text-sm text-ink/60 sm:block">
            Respostas com fonte, raciocínio e nível de confiança
          </p>
        </div>
        <ProviderSelect providers={providers} value={provider} onChange={setProvider} disabled={loading} />
      </header>
      <div className="relative flex min-h-0 flex-1">
      <section className="flex min-h-0 flex-1 flex-col" aria-label="Conversa com o Copilot">
        <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto py-6">
          {messages.length === 0 ? (
            <SuggestedQuestions onPick={ask} />
          ) : (
            <div className="flex flex-col gap-5">
              {messages.map((msg, i) => (
                <MessageBubble key={i} message={msg} onCitationClick={setOpenCitation} />
              ))}
              {loading && (
                <p className="text-sm text-ink/50" role="status">
                  Conferindo na base de conhecimento…
                </p>
              )}
            </div>
          )}
        </div>

        <form
          className="flex gap-2 border-t border-ink/10 pt-3"
          onSubmit={(e) => {
            e.preventDefault();
            ask(input);
          }}
        >
          <label htmlFor="question" className="sr-only">
            Pergunta para o Copilot
          </label>
          <input
            id="question"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ex.: Qual o prazo para o jovem anexar atestado?"
            className="flex-1 rounded-full border border-ink/15 bg-white px-5 py-2.5 text-sm outline-none transition focus:border-leap-500 focus:ring-2 focus:ring-leap-100"
            maxLength={2000}
            autoComplete="off"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="rounded-full bg-leap-500 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-leap-600 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Perguntar
          </button>
        </form>
      </section>

      {openCitation && <DocViewer citation={openCitation} onClose={() => setOpenCitation(null)} />}
      </div>
    </>
  );
}
