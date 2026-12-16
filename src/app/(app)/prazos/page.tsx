import Link from "next/link";
import { FormProvidencia, ListaProvidencias, type Providencia } from "@/components/blocos";
import { Aviso, Card, PageHeader } from "@/components/ui";
import { DIAS_ALERTA } from "@/lib/constants";
import { hojeISO, somarDias } from "@/lib/format";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata = { title: "Prazos e providências" };

const FILTROS = [
  { k: "abertas", l: "Em aberto" },
  { k: "hoje", l: "Hoje" },
  { k: "vencidas", l: "Vencidas" },
  { k: "proximas", l: `Próximos ${DIAS_ALERTA} dias` },
  { k: "semana", l: "Próximos 7 dias" },
  { k: "mes", l: "Próximos 30 dias" },
  { k: "sem_prazo", l: "Sem prazo" },
  { k: "concluidas", l: "Concluídas" },
];

export default async function Prazos({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const f = sp.f ?? "abertas";
  const hoje = hojeISO();
  const ses = await requireUser();
  const sql = db();
  const filtro =
    f === "hoje" ? sql`and v.data_vencimento = ${hoje}`
    : f === "vencidas" ? sql`and v.data_vencimento < ${hoje}`
    : f === "proximas" ? sql`and v.data_vencimento between ${hoje} and ${somarDias(hoje, DIAS_ALERTA)}`
    : f === "semana" ? sql`and v.data_vencimento between ${hoje} and ${somarDias(hoje, 7)}`
    : f === "mes" ? sql`and v.data_vencimento between ${hoje} and ${somarDias(hoje, 30)}`
    : f === "sem_prazo" ? sql`and v.data_vencimento is null`
    : sql``;
  const [itens, processos] = await Promise.all([
    sql<Providencia[]>`
      select v.*, json_build_object('numero', p.numero, 'tribunal', p.tribunal, 'comarca', p.comarca) as processos
      from public.providencias v join public.processos p on p.id = v.processo_id
      where v.escritorio_id = ${ses.escritorioId}
        ${f === "concluidas" ? sql`and v.situacao = 'concluida'` : sql`and v.situacao = 'pendente' ${filtro}`}
      order by ${f === "concluidas" ? sql`v.concluida_em desc` : sql`v.data_vencimento asc nulls last`}
      limit 300`,
    sql<{ id: string; numero: string }[]>`select id, numero from public.processos where escritorio_id = ${ses.escritorioId} and situacao <> 'encerrado' order by numero`,
  ]);

  return (
    <>
      <PageHeader titulo="Prazos e providências" sub="Verde: concluída · Amarelo: vence em breve · Vermelho: vencida · Cinza: sem prazo" />
      {sp.erro && <Aviso>{sp.erro}</Aviso>}
      {sp.ok && <Aviso tipo="ok">{sp.ok}</Aviso>}
      <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
        {FILTROS.map((x) => (
          <Link
            key={x.k}
            href={`/prazos?f=${x.k}`}
            className={`whitespace-nowrap rounded-full border px-3 py-1 text-sm ${f === x.k ? "border-navy-700 bg-navy-700 text-white" : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"}`}
          >
            {x.l}
          </Link>
        ))}
      </div>
      <div className="space-y-4">
        <Card titulo={`${itens.length} providência(s)`}>
          <ListaProvidencias itens={itens} mostrarProcesso />
        </Card>
        <Card titulo="Nova providência">
          <FormProvidencia processos={processos} voltar={`/prazos?f=${f}`} />
        </Card>
      </div>
    </>
  );
}
