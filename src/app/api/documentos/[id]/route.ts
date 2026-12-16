import { get } from "@vercel/blob";
import { NextResponse, type NextRequest } from "next/server";
import { sessaoAtual } from "@/lib/auth";
import { db } from "@/lib/db";

// Abre ou baixa um documento do Blob privado, depois de conferir a sessão.
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await sessaoAtual();
  if (!s) return NextResponse.redirect(new URL("/login", request.url));
  const [doc] = await db()<{ caminho: string; nome: string; mime: string | null }[]>`
    select caminho, nome, mime from public.documentos where id = ${id} and escritorio_id = ${s.escritorioId}`;
  if (!doc) return new NextResponse("Documento não encontrado", { status: 404 });
  const r = await get(doc.caminho, { access: "private" });
  if (!r || r.statusCode !== 200) return new NextResponse("Arquivo indisponível", { status: 404 });
  const baixar = request.nextUrl.searchParams.has("baixar");
  const nome = encodeURIComponent(doc.nome);
  return new NextResponse(r.stream, {
    headers: {
      "Content-Type": doc.mime || r.blob.contentType || "application/octet-stream",
      "Content-Disposition": `${baixar ? "attachment" : "inline"}; filename*=UTF-8''${nome}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
