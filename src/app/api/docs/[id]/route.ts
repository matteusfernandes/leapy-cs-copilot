import { NextResponse } from "next/server";
import { FsDocumentRepository } from "@/lib/documents/fs-repository";

/** Serve o documento original para o painel de fontes (citação clicável). */
const repository = new FsDocumentRepository();

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const id = params.id.toUpperCase();
  if (!/^(LPY-\d{3}|00-INDICE)$/.test(id)) {
    return NextResponse.json({ error: "ID de documento inválido." }, { status: 400 });
  }

  const doc = await repository.getById(id);
  if (!doc) {
    return NextResponse.json({ error: `Documento ${id} não encontrado.` }, { status: 404 });
  }

  return NextResponse.json(doc);
}
