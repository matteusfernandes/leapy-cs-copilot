import { NextResponse } from "next/server";
import { FsDocumentRepository } from "@/lib/documents/fs-repository";
import { createLLMProvider, isProviderAvailable } from "@/lib/llm";

/**
 * Camada fina de orquestração: valida entrada, busca contexto no
 * repositório, delega ao provider e devolve o StructuredAnswer.
 * Não conhece filesystem nem Anthropic — só as duas interfaces.
 */
const repository = new FsDocumentRepository();

export async function POST(req: Request) {
  let question: string;
  let requestedProvider: string | undefined;
  try {
    const body = await req.json();
    question = typeof body?.question === "string" ? body.question.trim() : "";
    requestedProvider = typeof body?.provider === "string" ? body.provider : undefined;
  } catch {
    question = "";
  }

  if (!question) {
    return NextResponse.json({ error: "Envie { question: string } no corpo da requisição." }, { status: 400 });
  }
  if (question.length > 2000) {
    return NextResponse.json({ error: "Pergunta muito longa (máx. 2000 caracteres)." }, { status: 400 });
  }
  if (requestedProvider && !isProviderAvailable(requestedProvider)) {
    return NextResponse.json(
      { error: `O modo "${requestedProvider}" não está configurado neste servidor.` },
      { status: 400 }
    );
  }

  try {
    const context = await repository.search(question);
    const provider = createLLMProvider(requestedProvider);
    const answer = await provider.answer(question, context);
    return NextResponse.json(answer);
  } catch (err) {
    console.error("[/api/chat]", err);
    return NextResponse.json(
      { error: "Não foi possível gerar a resposta. Verifique a configuração do provedor no .env e tente de novo." },
      { status: 500 }
    );
  }
}
