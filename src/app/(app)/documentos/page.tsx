import Link from "next/link";
import { ListaDocumentos, type Documento } from "@/components/blocos";
import { Card, PageHeader } from "@/components/ui";
import { CATEGORIAS_DOC, TIPOS_DOC } from "@/lib/constants";
import { requireUser } from "@/lib/supabase/server";

export const metadata = { title: "Documentos" };

export default async function Documentos({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const { supabase } = await requireUser();
  let q = supabase.from("documentos").select("*, processos(numero, tribunal)").order("criado_em", { ascending: false }).limit(300);
  if (sp.q) q = q.ilike("nome", `%${sp.q.replace(/[%_]/g, "")}%`);
  if (sp.categoria) q = q.eq("categoria", sp.categoria);
  if (sp.tipo) q = q.eq("tipo_documento", sp.tipo);
  const { data } = await q;

  return (
    <>
      <PageHeader titulo="Documentos" sub="Para enviar arquivos, abra o processo e use a aba Documentos." />
      <form className="card mb-4 grid grid-cols-2 gap-2 p-3 md:grid-cols-5">
        <input name="q" defaultValue={sp.q} placeholder="Buscar pelo nome do arquivo" className="input col-span-2" />
        <select name="tipo" defaultValue={sp.tipo ?? ""} className="input">
          <option value="">Tipo</option>
          {TIPOS_DOC.map((t) => (
            <option key={t.v} value={t.v}>{t.l}</option>
          ))}
        </select>
        <select name="categoria" defaultValue={sp.categoria ?? ""} className="input">
          <option value="">Categoria</option>
          {CATEGORIAS_DOC.map((t) => (
            <option key={t.v} value={t.v}>{t.l}</option>
          ))}
        </select>
        <div className="col-span-2 flex gap-2 md:col-span-1">
          <button className="btn-primary flex-1">Buscar</button>
          <Link href="/documentos" className="btn-secondary">Limpar</Link>
        </div>
      </form>
      <Card titulo={`${data?.length ?? 0} documento(s)`}>
        <ListaDocumentos docs={(data ?? []) as Documento[]} mostrarProcesso />
      </Card>
    </>
  );
}
