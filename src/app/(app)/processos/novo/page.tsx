import { ProcessoForm } from "@/components/ProcessoForm";
import { Aviso, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/supabase/server";

export const metadata = { title: "Novo processo" };

export default async function Novo({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireUser();
  const { data: tribunais } = await supabase.from("tribunais").select("sigla, nome").eq("ativo", true).order("sigla");
  return (
    <>
      <PageHeader titulo="Novo processo" sub="Digite o número e use o botão Datajud para preencher a capa automaticamente." />
      {sp.erro && <Aviso>{sp.erro}</Aviso>}
      <ProcessoForm tribunais={tribunais ?? []} />
    </>
  );
}
