import Link from "next/link";
import { ListaDocumentos, type Documento } from "@/components/blocos";
import { Card, PageHeader } from "@/components/ui";
import { CATEGORIAS_DOC, TIPOS_DOC } from "@/lib/constants";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata = { title: "Documentos" };

export default async function Documentos({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const ses = await requireUser();
  const sql = db();
  const data = await sql<Documento[]>`
    select d.*, json_build_object('numero', p.numero, 'tribunal', p.tribunal) as processos
    from public.documentos d join public.processos p on p.id = d.processo_id
    where d.escritorio_id = ${ses.escritorioId}
      ${sp.q ? sql`and d.nome ilike ${"%" + sp.q.replace(/[%_\\]/g, "") + "%"}` : sql``}
      ${sp.categoria ? sql`and d.categoria = ${sp.categoria}` : sql``}
      ${sp.tipo ? sql`and d.tipo_documento = ${sp.tipo}` : sql``}
    order by d.criado_em desc limit 300`;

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
      <Card titulo={`${data.length} documento(s)`}>
        <ListaDocumentos docs={data} mostrarProcesso />
      </Card>
    </>
  );
}
