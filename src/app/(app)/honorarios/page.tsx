import Link from "next/link";
import { CartaoHonorario, FormHonorario, aReceber, type Honorario } from "@/components/blocos";
import { Aviso, Card, PageHeader } from "@/components/ui";
import { SITUACOES_HONORARIOS } from "@/lib/constants";
import { moeda } from "@/lib/format";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata = { title: "Honorários" };

export default async function Honorarios({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const ses = await requireUser();
  const sql = db();
  const [hons, processos, tribunais] = await Promise.all([
    sql<Honorario[]>`
      select h.*, json_build_object('numero', p.numero, 'tribunal', p.tribunal) as processos
      from public.honorarios h join public.processos p on p.id = h.processo_id
      where h.escritorio_id = ${ses.escritorioId}
        ${sp.situacao ? sql`and h.situacao = ${sp.situacao}` : sql``}
        ${sp.tribunal ? sql`and p.tribunal = ${sp.tribunal}` : sql``}
      order by h.atualizado_em desc`,
    sql<{ id: string; numero: string }[]>`select id, numero from public.processos where escritorio_id = ${ses.escritorioId} order by numero`,
    sql<{ sigla: string }[]>`select sigla from public.tribunais order by sigla`,
  ]);
  const soma = (k: keyof Honorario) => hons.reduce((a, h) => a + Number(h[k] ?? 0), 0);
  const totais = [
    { l: "Propostos", v: soma("valor_proposto") },
    { l: "Arbitrados", v: soma("valor_arbitrado") },
    { l: "Depositados", v: soma("valor_depositado") },
    { l: "Recebidos", v: soma("valor_recebido") },
    { l: "A receber", v: hons.reduce((a, h) => a + aReceber(h), 0) },
  ];

  return (
    <>
      <PageHeader titulo="Honorários periciais" sub="Valores propostos, arbitrados, depositados e efetivamente recebidos aparecem separados." />
      {sp.erro && <Aviso>{sp.erro}</Aviso>}
      {sp.ok && <Aviso tipo="ok">{sp.ok}</Aviso>}
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-5">
        {totais.map((t) => (
          <div key={t.l} className="card p-3">
            <div className="text-xs text-slate-500">{t.l}</div>
            <div className="mt-1 text-base font-semibold text-navy-900">{moeda(t.v)}</div>
          </div>
        ))}
      </div>
      <form className="card mb-4 flex flex-wrap gap-2 p-3">
        <select name="situacao" defaultValue={sp.situacao ?? ""} className="input max-w-xs">
          <option value="">Todas as situações</option>
          {SITUACOES_HONORARIOS.map((s) => (
            <option key={s.v} value={s.v}>{s.l}</option>
          ))}
        </select>
        <select name="tribunal" defaultValue={sp.tribunal ?? ""} className="input max-w-[10rem]">
          <option value="">Tribunal</option>
          {tribunais.map((t) => (
            <option key={t.sigla}>{t.sigla}</option>
          ))}
        </select>
        <button className="btn-primary">Filtrar</button>
        <Link href="/honorarios" className="btn-secondary">Limpar</Link>
      </form>
      <div className="space-y-4">
        <Card titulo={`${hons.length} lançamento(s)`}>
          <div className="space-y-2">
            {hons.length === 0 && <p className="text-sm text-slate-400">Nenhum lançamento.</p>}
            {hons.map((h) => (
              <CartaoHonorario key={h.id} h={h} voltar="/honorarios" mostrarProcesso />
            ))}
          </div>
        </Card>
        <Card titulo="Novo lançamento">
          <FormHonorario processos={processos} voltar="/honorarios" />
        </Card>
      </div>
    </>
  );
}
