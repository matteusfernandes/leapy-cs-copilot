import ChatWindow from "@/components/chat/ChatWindow";
import { defaultProviderId, listProviders } from "@/lib/llm";

/**
 * Server Component: lê a configuração (.env) no servidor e entrega ao
 * cliente apenas dados serializáveis — o seletor de modelo nasce pronto
 * no primeiro paint, sem round-trip de rede e sem expor chaves.
 */
export default function Home() {
  return (
    <main className="mx-auto flex h-dvh max-w-6xl flex-col px-4 py-4 sm:px-6">
      <ChatWindow providers={listProviders()} defaultProvider={defaultProviderId()} />
    </main>
  );
}
