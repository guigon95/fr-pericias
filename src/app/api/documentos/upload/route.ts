import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { sessaoAtual } from "@/lib/auth";
import { db } from "@/lib/db";

// Gera o token para o navegador enviar o arquivo direto ao Vercel Blob (privado).
export async function POST(request: Request) {
  const body = (await request.json()) as HandleUploadBody;
  try {
    const resp = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        const s = await sessaoAtual();
        if (!s || s.papel === "leitura") throw new Error("Não autorizado");
        const [esc, processoId] = pathname.split("/");
        if (esc !== s.escritorioId) throw new Error("Caminho inválido");
        const [p] = await db()`select id from public.processos where id = ${processoId} and escritorio_id = ${s.escritorioId}`;
        if (!p) throw new Error("Processo não encontrado");
        return { maximumSizeInBytes: 100 * 1024 * 1024, addRandomSuffix: false, allowOverwrite: false };
      },
    });
    return NextResponse.json(resp);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 400 });
  }
}
