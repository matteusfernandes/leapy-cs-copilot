import type { ChatMessage, Citation } from "@/types/answer";
import AnswerCard from "./AnswerCard";

interface Props {
  message: ChatMessage;
  onCitationClick: (c: Citation) => void;
}

export default function MessageBubble({ message, onCitationClick }: Props) {
  if (message.role === "user") {
    return (
      <div className="ml-auto max-w-[85%] rounded-3xl rounded-br-md bg-leap-500 px-4 py-2.5 text-sm text-white sm:max-w-[70%]">
        {message.text}
      </div>
    );
  }

  if (message.structured) {
    return <AnswerCard answer={message.structured} onCitationClick={onCitationClick} />;
  }

  // Fallback: erro ou resposta sem estrutura.
  return (
    <div className="max-w-[85%] rounded-3xl rounded-bl-md border border-ink/10 bg-white px-4 py-2.5 text-sm sm:max-w-[70%]">
      {message.text}
    </div>
  );
}
