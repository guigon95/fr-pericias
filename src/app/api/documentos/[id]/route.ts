import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Abre ou baixa um documento por meio de um link temporário (5 minutos).
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) return NextResponse.redirect(new URL("/login", request.url));
  const { data: doc } = await supabase.from("documentos").select("caminho, nome").eq("id", id).maybeSingle();
  if (!doc) return new NextResponse("Documento não encontrado", { status: 404 });
  const baixar = request.nextUrl.searchParams.has("baixar");
  const { data, error } = await supabase.storage.from("documentos").createSignedUrl(doc.caminho, 300, baixar ? { download: doc.nome } : undefined);
  if (error || !data) return new NextResponse("Não foi possível abrir o documento", { status: 500 });
  return NextResponse.redirect(data.signedUrl);
}
