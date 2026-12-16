import { notFound } from "next/navigation";
import { ProcessoForm } from "@/components/ProcessoForm";
import { Aviso, PageHeader } from "@/components/ui";
import { numeroCNJ } from "@/lib/format";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata = { title: "Editar processo" };

export default async function Editar({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erro?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const s = await requireUser();
  const sql = db();
  const [[p], tribunais] = await Promise.all([
    sql<Record<string, unknown>[]>`select * from public.processos where id = ${id} and escritorio_id = ${s.escritorioId}`,
    sql<{ sigla: string; nome: string }[]>`select sigla, nome from public.tribunais order by sigla`,
  ]);
  if (!p) notFound();
  return (
    <>
      <PageHeader titulo="Editar processo" sub={numeroCNJ(String(p.numero))} />
      {sp.erro && <Aviso>{sp.erro}</Aviso>}
      <ProcessoForm p={p} tribunais={tribunais} />
    </>
  );
}
