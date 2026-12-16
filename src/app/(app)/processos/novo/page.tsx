import { ProcessoForm } from "@/components/ProcessoForm";
import { Aviso, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata = { title: "Novo processo" };

export default async function Novo({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const sp = await searchParams;
  await requireUser();
  const tribunais = await db()<{ sigla: string; nome: string }[]>`select sigla, nome from public.tribunais where ativo order by sigla`;
  return (
    <>
      <PageHeader titulo="Novo processo" sub="Digite o número e use o botão Datajud para preencher a capa automaticamente." />
      {sp.erro && <Aviso>{sp.erro}</Aviso>}
      <ProcessoForm tribunais={tribunais} />
    </>
  );
}
