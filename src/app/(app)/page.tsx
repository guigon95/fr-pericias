import Link from "next/link";
import { AlertTriangle, CalendarClock, FilePen, FolderPlus, MapPin, PauseCircle, Plus, Wallet } from "lucide-react";
import { aReceber, ListaProvidencias, type Honorario, type Providencia } from "@/components/blocos";
import { GraficoBarras, GraficoHonorarios } from "@/components/Graficos";
import { Aviso, Card } from "@/components/ui";
import { DIAS_ALERTA, DIAS_PARADO, SITUACOES_PROCESSO } from "@/lib/constants";
import { diasAte, hojeISO, moeda, numeroCNJ, somarDias } from "@/lib/format";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata = { title: "Início" };

type Proc = { id: string; numero: string; tribunal: string; comarca: string | null; situacao: string; ultima_movimentacao_em: string | null; criado_em: string };

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const sp = await searchParams;
  const ses = await requireUser();
  const hoje = hojeISO();
  const sql = db();
  const E = ses.escritorioId;
  const [P, PV, H, movs] = await Promise.all([
    sql<Proc[]>`select id, numero, tribunal, comarca, situacao, ultima_movimentacao_em, criado_em from public.processos where escritorio_id = ${E}`,
    sql<Providencia[]>`
      select v.*, json_build_object('numero', p.numero, 'tribunal', p.tribunal, 'comarca', p.comarca) as processos
      from public.providencias v join public.processos p on p.id = v.processo_id
      where v.escritorio_id = ${E} and v.situacao = 'pendente' order by v.data_vencimento asc nulls last`,
    sql<Honorario[]>`
      select h.*, json_build_object('numero', p.numero, 'tribunal', p.tribunal) as processos
      from public.honorarios h join public.processos p on p.id = h.processo_id where h.escritorio_id = ${E}`,
    sql<{ processo_id: string; data: string }[]>`
      select processo_id, max(data) as data from public.movimentacoes
      where escritorio_id = ${E} and origem <> 'sistema' group by processo_id`,
  ]);
  const ativos = P.filter((p) => p.situacao !== "encerrado");

  // última atividade por processo
  const ultima = new Map<string, string>();
  for (const m of movs) ultima.set(m.processo_id, m.data.slice(0, 10));
  const parados = ativos.filter((p) => {
    const ref = [ultima.get(p.id), p.ultima_movimentacao_em, p.criado_em.slice(0, 10)].filter(Boolean).sort().at(-1)!;
    const d = diasAte(ref);
    return d !== null && -d >= DIAS_PARADO;
  });

  const vencidas = PV.filter((p) => p.data_vencimento && p.data_vencimento < hoje);
  const deHoje = PV.filter((p) => p.data_vencimento === hoje);
  const proximas = PV.filter((p) => p.data_vencimento && p.data_vencimento > hoje && p.data_vencimento <= somarDias(hoje, DIAS_ALERTA));
  const laudos = ativos.filter((p) => p.situacao === "laudo_em_elaboracao");
  const diligencias = PV.filter((p) => p.tipo === "diligencia");
  const honPendentes = H.filter((h) => h.situacao !== "recebido");
  const totalAReceber = H.reduce((a, h) => a + aReceber(h), 0);
  const mes = hoje.slice(0, 7);
  const recebidoMes = H.filter((h) => h.data_recebimento?.startsWith(mes)).reduce((a, h) => a + Number(h.valor_recebido ?? 0), 0);

  const porSituacao = SITUACOES_PROCESSO.map((s) => ({ v: s.v, nome: s.l, valor: P.filter((p) => p.situacao === s.v).length }));
  const tribunais = [...new Set(P.map((p) => p.tribunal))].sort();
  const porTribunal = tribunais.map((t) => ({ nome: t, valor: P.filter((p) => p.tribunal === t).length }));
  const comarcas = new Map<string, number>();
  for (const p of P) comarcas.set(p.comarca || "Não informada", (comarcas.get(p.comarca || "Não informada") ?? 0) + 1);
  const porComarca = [...comarcas].map(([nome, valor]) => ({ nome, valor })).sort((a, b) => b.valor - a.valor).slice(0, 8);
  const honTribunal = [...new Set(H.map((h) => h.processos?.tribunal ?? "—"))].sort().map((t) => {
    const hs = H.filter((h) => (h.processos?.tribunal ?? "—") === t);
    return { nome: t, recebido: hs.reduce((a, h) => a + Number(h.valor_recebido ?? 0), 0), aReceber: hs.reduce((a, h) => a + aReceber(h), 0) };
  });
  const meses: { nome: string; valor: number }[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(hoje + "T12:00:00Z");
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() - i);
    const k = d.toISOString().slice(0, 7);
    meses.push({
      nome: d.toLocaleDateString("pt-BR", { month: "short", timeZone: "UTC" }).replace(".", ""),
      valor: H.filter((h) => h.data_recebimento?.startsWith(k)).reduce((a, h) => a + Number(h.valor_recebido ?? 0), 0),
    });
  }
  const sum = (k: keyof Honorario) => H.reduce((a, h) => a + Number(h[k] ?? 0), 0);
  const cont = (v: string) => P.filter((p) => p.situacao === v).length;

  const hojeCards = [
    { l: "Para hoje / vencidas", v: deHoje.length + vencidas.length, href: "/prazos?f=vencidas", icon: AlertTriangle, cor: vencidas.length ? "text-red-600" : "text-navy-700" },
    { l: `Prazos em ${DIAS_ALERTA} dias`, v: proximas.length, href: "/prazos?f=proximas", icon: CalendarClock, cor: proximas.length ? "text-amber-600" : "text-navy-700" },
    { l: `Parados há ${DIAS_PARADO}+ dias`, v: parados.length, href: "#parados", icon: PauseCircle, cor: "text-navy-700" },
    { l: "Laudos a elaborar", v: laudos.length, href: "/processos?situacao=laudo_em_elaboracao", icon: FilePen, cor: "text-navy-700" },
    { l: "Diligências pendentes", v: diligencias.length, href: "/prazos?f=abertas", icon: MapPin, cor: "text-navy-700" },
    { l: "Honorários pendentes", v: honPendentes.length, href: "/honorarios", icon: Wallet, cor: "text-navy-700" },
    { l: "A receber", v: moeda(totalAReceber), href: "/honorarios", icon: Wallet, cor: "text-navy-700" },
    { l: "Recebido no mês", v: moeda(recebidoMes), href: "/honorarios", icon: Wallet, cor: "text-emerald-700" },
  ];

  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-navy-900 md:text-2xl">Visão geral</h1>
          <p className="text-sm text-slate-500">{new Date(hoje + "T12:00:00Z").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/processos/novo" className="btn-primary"><FolderPlus size={16} /> Novo processo</Link>
          <Link href="/prazos" className="btn-secondary"><Plus size={16} /> Providência</Link>
          <Link href="/honorarios" className="btn-secondary"><Plus size={16} /> Honorários</Link>
        </div>
      </div>
      {sp.ok && <Aviso tipo="ok">{sp.ok}</Aviso>}

      {P.length === 0 && (
        <Aviso tipo="info">
          Nenhum processo cadastrado ainda. <Link href="/processos/novo" className="font-medium underline">Cadastre o primeiro</Link> — o número CNJ já traz a capa pelo Datajud.
        </Aviso>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {hojeCards.map(({ l, v, href, icon: Icon, cor }) => (
          <Link key={l} href={href} className="card p-4 transition hover:border-navy-200 hover:shadow">
            <div className="flex items-center justify-between text-xs text-slate-500">
              {l} <Icon size={16} className="text-slate-300" />
            </div>
            <div className={`mt-1 text-xl font-semibold md:text-2xl ${cor}`}>{v}</div>
          </Link>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card titulo="O que fazer agora" className="lg:col-span-2" acoes={<Link href="/prazos" className="text-xs text-navy-600 hover:underline">Ver todos</Link>}>
          <ListaProvidencias itens={[...vencidas, ...deHoje, ...proximas].slice(0, 10)} mostrarProcesso />
        </Card>
        <Card titulo="Processos">
          <ul className="space-y-2 text-sm">
            <Linha l="Total cadastrados" v={P.length} />
            <Linha l="Ativos" v={ativos.length} />
            {SITUACOES_PROCESSO.map((s) => (
              <Linha key={s.v} l={s.l} v={cont(s.v)} href={`/processos?situacao=${s.v}`} />
            ))}
          </ul>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        {[
          { l: "Honorários propostos", v: sum("valor_proposto") },
          { l: "Arbitrados", v: sum("valor_arbitrado") },
          { l: "Depositados", v: sum("valor_depositado") },
          { l: "Recebidos", v: sum("valor_recebido") },
          { l: "Pendentes de recebimento", v: totalAReceber },
        ].map((x) => (
          <div key={x.l} className="card p-4">
            <div className="text-xs text-slate-500">{x.l}</div>
            <div className="mt-1 text-lg font-semibold text-navy-900">{moeda(x.v)}</div>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card titulo="Processos por situação">
          <GraficoBarras dados={porSituacao.filter((x) => x.valor > 0)} horizontal />
        </Card>
        <Card titulo="Processos por tribunal">
          <GraficoBarras dados={porTribunal} />
        </Card>
        <Card titulo="Honorários por tribunal">
          <GraficoHonorarios dados={honTribunal} />
        </Card>
        <Card titulo="Receitas mensais (recebido)">
          <GraficoBarras dados={meses.some((m) => m.valor) ? meses : []} moeda />
        </Card>
        <Card titulo="Processos por comarca">
          <GraficoBarras dados={porComarca} horizontal />
        </Card>
        <Card titulo={`Processos sem movimentação há ${DIAS_PARADO}+ dias`}>
          <div id="parados">
            {parados.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-400">Nenhum processo parado.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {parados.slice(0, 12).map((p) => (
                  <li key={p.id} className="py-2">
                    <Link href={`/processos/${p.id}`} className="font-mono text-sm text-navy-700 hover:underline">{numeroCNJ(p.numero)}</Link>
                    <span className="ml-2 text-xs text-slate-500">{p.tribunal}{p.comarca ? ` · ${p.comarca}` : ""}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>
      </div>
    </>
  );
}

function Linha({ l, v, href }: { l: string; v: number; href?: string }) {
  const c = (
    <span className="flex justify-between gap-2">
      <span className="text-slate-600">{l}</span>
      <span className="font-medium text-navy-900">{v}</span>
    </span>
  );
  return <li>{href ? <Link href={href} className="block hover:text-navy-700">{c}</Link> : c}</li>;
}
