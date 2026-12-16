import Link from "next/link";
import { FormProvidencia, ListaProvidencias, type Providencia } from "@/components/blocos";
import { Aviso, Card, PageHeader } from "@/components/ui";
import { DIAS_ALERTA } from "@/lib/constants";
import { hojeISO, somarDias } from "@/lib/format";
import { requireUser } from "@/lib/supabase/server";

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
  const { supabase } = await requireUser();

  let q = supabase.from("providencias").select("*, processos(numero, tribunal, comarca)");
  if (f === "concluidas") q = q.eq("situacao", "concluida").order("concluida_em", { ascending: false }).limit(200);
  else {
    q = q.eq("situacao", "pendente").order("data_vencimento", { ascending: true, nullsFirst: false });
    if (f === "hoje") q = q.eq("data_vencimento", hoje);
    if (f === "vencidas") q = q.lt("data_vencimento", hoje);
    if (f === "proximas") q = q.gte("data_vencimento", hoje).lte("data_vencimento", somarDias(hoje, DIAS_ALERTA));
    if (f === "semana") q = q.gte("data_vencimento", hoje).lte("data_vencimento", somarDias(hoje, 7));
    if (f === "mes") q = q.gte("data_vencimento", hoje).lte("data_vencimento", somarDias(hoje, 30));
    if (f === "sem_prazo") q = q.is("data_vencimento", null);
  }
  const [{ data: itens }, { data: processos }] = await Promise.all([
    q,
    supabase.from("processos").select("id, numero").neq("situacao", "encerrado").order("numero"),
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
        <Card titulo={`${itens?.length ?? 0} providência(s)`}>
          <ListaProvidencias itens={(itens ?? []) as Providencia[]} mostrarProcesso />
        </Card>
        <Card titulo="Nova providência">
          <FormProvidencia processos={processos ?? []} voltar={`/prazos?f=${f}`} />
        </Card>
      </div>
    </>
  );
}
