import Link from "next/link";
import { Plus, RefreshCw } from "lucide-react";
import { Aviso, Badge, PageHeader, Vazio } from "@/components/ui";
import { SITUACOES_PROCESSO, TIPOS_PERICIA, rotulo } from "@/lib/constants";
import { data, numeroCNJ } from "@/lib/format";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { atualizarPeloDatajud } from "../actions";

export const metadata = { title: "Processos" };

type SP = Record<string, string | undefined>;
type Linha = {
  id: string; numero: string; tribunal: string; comarca: string | null; vara: string | null; autor: string | null; reu: string | null;
  objeto: string | null; situacao: string; tipo_pericia: string | null; data_nomeacao: string | null; ultima_movimentacao: string | null;
  ultima_movimentacao_em: string | null; proxima_providencia: string | null; datajud_consultado_em: string | null;
};

const ORDENS: Record<string, { col: string; asc: boolean; l: string }> = {
  recentes: { col: "criado_em", asc: false, l: "Cadastro mais recente" },
  nomeacao: { col: "data_nomeacao", asc: false, l: "Nomeação mais recente" },
  movimento: { col: "ultima_movimentacao_em", asc: false, l: "Última movimentação" },
  numero: { col: "numero", asc: true, l: "Número" },
  comarca: { col: "comarca", asc: true, l: "Comarca" },
};

export default async function Processos({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const ses = await requireUser();
  const ordem = ORDENS[sp.ordem ?? "recentes"] ?? ORDENS.recentes;
  const sql = db();
  const busca = sp.q ? sp.q.replace(/[%_\\]/g, " ").trim() : "";
  const dig = busca.replace(/\D/g, "");
  const like = `%${busca}%`;
  const processos = await sql<Linha[]>`
    select id, numero, tribunal, comarca, vara, autor, reu, objeto, situacao, tipo_pericia, data_nomeacao,
           ultima_movimentacao, ultima_movimentacao_em, proxima_providencia, datajud_consultado_em
    from public.processos
    where escritorio_id = ${ses.escritorioId}
      ${sp.tribunal ? sql`and tribunal = ${sp.tribunal}` : sql``}
      ${sp.situacao ? sql`and situacao = ${sp.situacao}` : sp.todos ? sql`` : sql`and situacao <> 'encerrado'`}
      ${sp.tipo ? sql`and tipo_pericia = ${sp.tipo}` : sql``}
      ${sp.de ? sql`and data_nomeacao >= ${sp.de}` : sql``}
      ${sp.ate ? sql`and data_nomeacao <= ${sp.ate}` : sql``}
      ${busca ? sql`and (numero ilike ${like} or comarca ilike ${like} or vara ilike ${like} or autor ilike ${like} or reu ilike ${like}
                    or advogado_autor ilike ${like} or advogado_reu ilike ${like} or objeto ilike ${like} or equipamento ilike ${like}
                    ${dig.length >= 4 ? sql`or regexp_replace(numero, '[^0-9]', '', 'g') like ${"%" + dig + "%"}` : sql``})` : sql``}
    order by ${sql(ordem.col)} ${ordem.asc ? sql`asc` : sql`desc`} nulls last`;
  const tribunais = await sql<{ sigla: string }[]>`select sigla from public.tribunais order by sigla`;

  return (
    <>
      <PageHeader
        titulo="Processos"
        sub={`${processos.length} processo(s)`}
        acoes={
          <>
            <form action={atualizarPeloDatajud}>
              <button className="btn-secondary" title="Consultar todos os processos ativos no Datajud">
                <RefreshCw size={16} /> Datajud
              </button>
            </form>
            <Link href="/processos/novo" className="btn-primary">
              <Plus size={16} /> Novo processo
            </Link>
          </>
        }
      />
      {sp.erro && <Aviso>{sp.erro}</Aviso>}
      {sp.ok && <Aviso tipo="ok">{sp.ok}</Aviso>}

      <form className="card mb-4 grid grid-cols-2 gap-2 p-3 md:grid-cols-6">
        <input name="q" defaultValue={sp.q} placeholder="Número, parte, advogado, comarca…" className="input col-span-2" />
        <select name="tribunal" defaultValue={sp.tribunal ?? ""} className="input">
          <option value="">Tribunal</option>
          {tribunais.map((t) => (
            <option key={t.sigla}>{t.sigla}</option>
          ))}
        </select>
        <select name="situacao" defaultValue={sp.situacao ?? ""} className="input">
          <option value="">Situação (ativos)</option>
          {SITUACOES_PROCESSO.map((s) => (
            <option key={s.v} value={s.v}>
              {s.l}
            </option>
          ))}
        </select>
        <select name="tipo" defaultValue={sp.tipo ?? ""} className="input">
          <option value="">Tipo de perícia</option>
          {TIPOS_PERICIA.map((s) => (
            <option key={s.v} value={s.v}>
              {s.l}
            </option>
          ))}
        </select>
        <select name="ordem" defaultValue={sp.ordem ?? "recentes"} className="input">
          {Object.entries(ORDENS).map(([k, o]) => (
            <option key={k} value={k}>
              {o.l}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-1 text-xs text-slate-500">
          Nomeação de <input type="date" name="de" defaultValue={sp.de} className="input" />
        </label>
        <label className="flex items-center gap-1 text-xs text-slate-500">
          até <input type="date" name="ate" defaultValue={sp.ate} className="input" />
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" name="todos" value="1" defaultChecked={Boolean(sp.todos)} /> Incluir encerrados
        </label>
        <div className="col-span-2 flex gap-2 md:col-span-3 md:justify-end">
          <Link href="/processos" className="btn-secondary">Limpar</Link>
          <button className="btn-primary">Filtrar</button>
        </div>
      </form>

      <div className="space-y-2">
        {!processos.length && <div className="card"><Vazio>Nenhum processo encontrado.</Vazio></div>}
        {processos.map((p) => {
          const s = SITUACOES_PROCESSO.find((x) => x.v === p.situacao);
          return (
            <Link key={p.id} href={`/processos/${p.id}`} className="card block p-4 transition hover:border-navy-200 hover:shadow">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-mono text-sm font-semibold text-navy-800">{numeroCNJ(p.numero)}</div>
                <Badge cor={s?.cor}>{s?.l ?? p.situacao}</Badge>
              </div>
              <div className="mt-1 text-sm text-slate-600">
                {p.tribunal}
                {p.comarca ? ` · ${p.comarca}` : ""}
                {p.vara ? ` · ${p.vara}` : ""}
              </div>
              {(p.autor || p.reu) && (
                <div className="mt-1 truncate text-sm text-slate-800">
                  {p.autor ?? "—"} <span className="text-slate-400">×</span> {p.reu ?? "—"}
                </div>
              )}
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                {p.tipo_pericia && <span>Perícia {rotulo(TIPOS_PERICIA, p.tipo_pericia).toLowerCase()}</span>}
                <span>Nomeação: {data(p.data_nomeacao)}</span>
                <span>Últ. mov.: {data(p.ultima_movimentacao_em)}</span>
                {p.proxima_providencia && <span className="text-navy-700">Próxima: {p.proxima_providencia}</span>}
              </div>
            </Link>
          );
        })}
      </div>
    </>
  );
}
