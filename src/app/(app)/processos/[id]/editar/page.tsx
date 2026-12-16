import { notFound } from "next/navigation";
import { ProcessoForm } from "@/components/ProcessoForm";
import { Aviso, PageHeader } from "@/components/ui";
import { numeroCNJ } from "@/lib/format";
import { requireUser } from "@/lib/supabase/server";

export const metadata = { title: "Editar processo" };

export default async function Editar({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erro?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase } = await requireUser();
  const [{ data: p }, { data: tribunais }] = await Promise.all([
    supabase.from("processos").select("*").eq("id", id).maybeSingle(),
    supabase.from("tribunais").select("sigla, nome").order("sigla"),
  ]);
  if (!p) notFound();
  return (
    <>
      <PageHeader titulo="Editar processo" sub={numeroCNJ(p.numero)} />
      {sp.erro && <Aviso>{sp.erro}</Aviso>}
      <ProcessoForm p={p} tribunais={tribunais ?? []} />
    </>
  );
}
