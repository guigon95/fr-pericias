import Link from "next/link";
import { Check, RotateCcw, Trash2 } from "lucide-react";
import { concluirProvidencia, excluirDocumento, excluirHonorario, excluirProvidencia, salvarHonorario, salvarProvidencia } from "@/app/(app)/actions";
import { CATEGORIAS_DOC, DIAS_ALERTA, PRIORIDADES, SITUACOES_HONORARIOS, TIPOS_DOC, TIPOS_MOVIMENTACAO, TIPOS_PROVIDENCIA, rotulo } from "@/lib/constants";
import { data, dataHora, diasAte, moeda, numeroCNJ, sinalPrazo } from "@/lib/format";
import { Badge, Campo, Select, Sinaleiro, Vazio } from "./ui";

// ------------------------------------------------------------------ Providências
export type Providencia = {
  id: string;
  processo_id: string;
  tipo: string;
  descricao: string;
  data_inicio: string | null;
  data_vencimento: string | null;
  prioridade: string;
  responsavel: string | null;
  situacao: string;
  concluida_em: string | null;
  observacoes: string | null;
  processos?: { numero: string; tribunal: string; comarca: string | null } | null;
};

function textoPrazo(p: Providencia) {
  if (p.situacao === "concluida") return `Concluída em ${dataHora(p.concluida_em)}`;
  const d = diasAte(p.data_vencimento);
  if (d === null) return "Sem prazo definido";
  if (d < 0) return `Vencida há ${-d} dia(s) · ${data(p.data_vencimento)}`;
  if (d === 0) return `Vence hoje · ${data(p.data_vencimento)}`;
  return `Vence em ${d} dia(s) · ${data(p.data_vencimento)}`;
}

export function ListaProvidencias({ itens, mostrarProcesso = false }: { itens: Providencia[]; mostrarProcesso?: boolean }) {
  if (!itens.length) return <Vazio>Nenhuma providência.</Vazio>;
  return (
    <ul className="divide-y divide-slate-100">
      {itens.map((p) => {
        const sinal = sinalPrazo(p.data_vencimento, p.situacao, DIAS_ALERTA);
        const concluida = p.situacao === "concluida";
        return (
          <li key={p.id} className="flex items-start gap-3 py-3">
            <span className="mt-1.5">
              <Sinaleiro sinal={sinal} />
            </span>
            <div className="min-w-0 flex-1">
              <div className={`text-sm font-medium ${concluida ? "text-slate-400 line-through" : "text-slate-900"}`}>{p.descricao}</div>
              <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-slate-500">
                <span className={sinal === "vermelho" ? "font-medium text-red-600" : sinal === "amarelo" ? "font-medium text-amber-700" : ""}>{textoPrazo(p)}</span>
                <span>{rotulo(TIPOS_PROVIDENCIA, p.tipo)}</span>
                {p.prioridade !== "normal" && <span className={p.prioridade === "urgente" || p.prioridade === "alta" ? "text-red-600" : ""}>Prioridade {rotulo(PRIORIDADES, p.prioridade).toLowerCase()}</span>}
                {p.responsavel && <span>Resp.: {p.responsavel}</span>}
              </div>
              {mostrarProcesso && p.processos && (
                <Link href={`/processos/${p.processo_id}?aba=prazos`} className="mt-0.5 block font-mono text-xs text-navy-600 hover:underline">
                  {numeroCNJ(p.processos.numero)} · {p.processos.tribunal}
                  {p.processos.comarca ? ` · ${p.processos.comarca}` : ""}
                </Link>
              )}
              {p.observacoes && <p className="mt-1 text-xs text-slate-500">{p.observacoes}</p>}
            </div>
            <div className="flex shrink-0 gap-1">
              <form action={concluirProvidencia}>
                <input type="hidden" name="id" value={p.id} />
                {concluida && <input type="hidden" name="reabrir" value="1" />}
                <button className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50" title={concluida ? "Reabrir" : "Marcar como concluída"}>
                  {concluida ? <RotateCcw size={15} /> : <Check size={15} />}
                </button>
              </form>
              <form action={excluirProvidencia}>
                <input type="hidden" name="id" value={p.id} />
                <button className="rounded-md border border-slate-200 p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600" title="Excluir">
                  <Trash2 size={15} />
                </button>
              </form>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function FormProvidencia({ processoId, processos, voltar }: { processoId?: string; processos?: { id: string; numero: string }[]; voltar: string }) {
  return (
    <form action={salvarProvidencia} className="grid grid-cols-1 gap-3 md:grid-cols-4">
      <input type="hidden" name="voltar" value={voltar} />
      {processoId ? (
        <input type="hidden" name="processo_id" value={processoId} />
      ) : (
        <Campo label="Processo *" className="md:col-span-2">
          <select name="processo_id" required className="input" defaultValue="">
            <option value="">Selecione</option>
            {processos?.map((p) => (
              <option key={p.id} value={p.id}>
                {numeroCNJ(p.numero)}
              </option>
            ))}
          </select>
        </Campo>
      )}
      <Campo label="Tipo">
        <Select name="tipo" opcoes={TIPOS_PROVIDENCIA} defaultValue="manifestacao" />
      </Campo>
      <Campo label="Prioridade">
        <Select name="prioridade" opcoes={PRIORIDADES} defaultValue="normal" />
      </Campo>
      <Campo label="Descrição *" className="md:col-span-4">
        <input name="descricao" required className="input" placeholder="Ex.: Apresentar proposta de honorários" />
      </Campo>
      <Campo label="Início">
        <input type="date" name="data_inicio" className="input" />
      </Campo>
      <Campo label="Vencimento">
        <input type="date" name="data_vencimento" className="input" />
      </Campo>
      <Campo label="Responsável">
        <input name="responsavel" className="input" />
      </Campo>
      <Campo label="Observações">
        <input name="observacoes" className="input" />
      </Campo>
      <p className="text-xs text-slate-500 md:col-span-3">
        O vencimento é a data que você informa. O sistema não faz contagem de prazo processual (dias úteis, feriados e suspensões).
      </p>
      <div className="flex justify-end">
        <button className="btn-primary">Adicionar</button>
      </div>
    </form>
  );
}

// ------------------------------------------------------------------ Honorários
export type Honorario = {
  id: string;
  processo_id: string;
  descricao: string | null;
  valor_proposto: number | null;
  data_proposta: string | null;
  valor_arbitrado: number | null;
  data_arbitramento: string | null;
  valor_depositado: number | null;
  data_deposito: string | null;
  percentual_adiantamento: number | null;
  valor_adiantamento: number | null;
  data_liberacao: string | null;
  valor_recebido: number | null;
  data_recebimento: string | null;
  forma_pagamento: string | null;
  situacao: string;
  observacoes: string | null;
  processos?: { numero: string; tribunal: string } | null;
};

export function valorReferencia(h: Honorario) {
  return Number(h.valor_arbitrado ?? h.valor_proposto ?? 0);
}
export function aReceber(h: Honorario) {
  if (h.situacao === "recebido") return 0;
  return Math.max(0, valorReferencia(h) - Number(h.valor_recebido ?? 0));
}

export function CartaoHonorario({ h, voltar, mostrarProcesso = false }: { h: Honorario; voltar: string; mostrarProcesso?: boolean }) {
  const restante = aReceber(h);
  return (
    <details className="group rounded-lg border border-slate-200">
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 p-3">
        <div>
          <div className="text-sm font-medium text-slate-900">{h.descricao || "Honorários periciais"}</div>
          {mostrarProcesso && h.processos && (
            <Link href={`/processos/${h.processo_id}?aba=honorarios`} className="font-mono text-xs text-navy-600 hover:underline">
              {numeroCNJ(h.processos.numero)} · {h.processos.tribunal}
            </Link>
          )}
        </div>
        <Badge cor={h.situacao === "recebido" ? "bg-emerald-100 text-emerald-800" : "bg-navy-50 text-navy-700"}>{rotulo(SITUACOES_HONORARIOS, h.situacao)}</Badge>
        <div className="grid w-full grid-cols-2 gap-2 text-xs sm:grid-cols-5">
          <Valor l="Proposto" v={h.valor_proposto} />
          <Valor l="Arbitrado" v={h.valor_arbitrado} />
          <Valor l="Depositado" v={h.valor_depositado} />
          <Valor l="Recebido" v={h.valor_recebido} destaque />
          <Valor l="A receber" v={restante} />
        </div>
        <span className="text-xs text-navy-600 group-open:hidden">Editar ▾</span>
      </summary>
      <div className="border-t border-slate-100 p-3">
        <FormHonorario processoId={h.processo_id} h={h} voltar={voltar} />
        <form action={excluirHonorario} className="mt-2 text-right">
          <input type="hidden" name="id" value={h.id} />
          <button className="text-xs text-red-600 hover:underline">Excluir lançamento</button>
        </form>
      </div>
    </details>
  );
}

function Valor({ l, v, destaque }: { l: string; v: number | null; destaque?: boolean }) {
  return (
    <div>
      <div className="text-slate-400">{l}</div>
      <div className={`font-medium ${destaque ? "text-emerald-700" : "text-slate-800"}`}>{moeda(v)}</div>
    </div>
  );
}

function br(v: number | null | undefined) {
  return v === null || v === undefined ? "" : String(v).replace(".", ",");
}

export function FormHonorario({ processoId, h, voltar, processos }: { processoId?: string; h?: Honorario; voltar: string; processos?: { id: string; numero: string }[] }) {
  const D = (k: keyof Honorario) => (h?.[k] as string | null) ?? "";
  return (
    <form action={salvarHonorario} className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <input type="hidden" name="voltar" value={voltar} />
      {h && <input type="hidden" name="id" value={h.id} />}
      {processoId ? (
        <input type="hidden" name="processo_id" value={processoId} />
      ) : (
        <Campo label="Processo *" className="col-span-2">
          <select name="processo_id" required className="input" defaultValue="">
            <option value="">Selecione</option>
            {processos?.map((p) => (
              <option key={p.id} value={p.id}>
                {numeroCNJ(p.numero)}
              </option>
            ))}
          </select>
        </Campo>
      )}
      <Campo label="Descrição" className="col-span-2">
        <input name="descricao" defaultValue={D("descricao") || "Honorários periciais"} className="input" />
      </Campo>
      <Campo label="Situação" className="col-span-2">
        <Select name="situacao" opcoes={SITUACOES_HONORARIOS} defaultValue={h?.situacao ?? "a_propor"} />
      </Campo>
      <Campo label="Valor proposto (R$)"><input name="valor_proposto" inputMode="decimal" defaultValue={br(h?.valor_proposto)} className="input" /></Campo>
      <Campo label="Data da proposta"><input type="date" name="data_proposta" defaultValue={D("data_proposta")} className="input" /></Campo>
      <Campo label="Valor arbitrado (R$)"><input name="valor_arbitrado" inputMode="decimal" defaultValue={br(h?.valor_arbitrado)} className="input" /></Campo>
      <Campo label="Data do arbitramento"><input type="date" name="data_arbitramento" defaultValue={D("data_arbitramento")} className="input" /></Campo>
      <Campo label="Valor depositado (R$)"><input name="valor_depositado" inputMode="decimal" defaultValue={br(h?.valor_depositado)} className="input" /></Campo>
      <Campo label="Data do depósito"><input type="date" name="data_deposito" defaultValue={D("data_deposito")} className="input" /></Campo>
      <Campo label="% de adiantamento"><input name="percentual_adiantamento" inputMode="decimal" defaultValue={br(h?.percentual_adiantamento)} className="input" /></Campo>
      <Campo label="Valor do adiantamento (R$)"><input name="valor_adiantamento" inputMode="decimal" defaultValue={br(h?.valor_adiantamento)} className="input" /></Campo>
      <Campo label="Data da liberação"><input type="date" name="data_liberacao" defaultValue={D("data_liberacao")} className="input" /></Campo>
      <Campo label="Valor recebido (R$)"><input name="valor_recebido" inputMode="decimal" defaultValue={br(h?.valor_recebido)} className="input" /></Campo>
      <Campo label="Data do recebimento"><input type="date" name="data_recebimento" defaultValue={D("data_recebimento")} className="input" /></Campo>
      <Campo label="Forma de pagamento"><input name="forma_pagamento" defaultValue={D("forma_pagamento")} className="input" placeholder="Alvará, transferência…" /></Campo>
      <Campo label="Observações" className="col-span-2 md:col-span-4"><input name="observacoes" defaultValue={D("observacoes")} className="input" /></Campo>
      <div className="col-span-2 flex justify-end md:col-span-4">
        <button className="btn-primary">{h ? "Salvar alterações" : "Adicionar lançamento"}</button>
      </div>
    </form>
  );
}

// ------------------------------------------------------------------ Documentos
export type Documento = {
  id: string;
  processo_id: string;
  grupo_id: string;
  versao: number;
  nome: string;
  tipo_documento: string;
  categoria: string;
  mime: string | null;
  tamanho: number | null;
  observacoes: string | null;
  criado_em: string;
  processos?: { numero: string; tribunal: string } | null;
};

function tam(n: number | null) {
  if (!n) return "";
  return n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.ceil(n / 1024)} KB`;
}

export function ListaDocumentos({ docs, mostrarProcesso = false }: { docs: Documento[]; mostrarProcesso?: boolean }) {
  if (!docs.length) return <Vazio>Nenhum documento.</Vazio>;
  return (
    <ul className="divide-y divide-slate-100">
      {docs.map((d) => (
        <li key={d.id} className="flex items-start gap-3 py-3">
          <div className="min-w-0 flex-1">
            <a href={`/api/documentos/${d.id}`} target="_blank" className="block truncate text-sm font-medium text-navy-700 hover:underline">
              {d.nome}
            </a>
            <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-slate-500">
              <span>{rotulo(TIPOS_DOC, d.tipo_documento)}</span>
              <span>{rotulo(CATEGORIAS_DOC, d.categoria)}</span>
              <span>v{d.versao}</span>
              <span>{dataHora(d.criado_em)}</span>
              <span>{tam(d.tamanho)}</span>
            </div>
            {mostrarProcesso && d.processos && (
              <Link href={`/processos/${d.processo_id}?aba=documentos`} className="font-mono text-xs text-navy-600 hover:underline">
                {numeroCNJ(d.processos.numero)} · {d.processos.tribunal}
              </Link>
            )}
            {d.observacoes && <p className="mt-1 text-xs text-slate-500">{d.observacoes}</p>}
          </div>
          <div className="flex shrink-0 gap-2 text-xs">
            <a href={`/api/documentos/${d.id}?baixar=1`} className="text-navy-600 hover:underline">Baixar</a>
            <form action={excluirDocumento}>
              <input type="hidden" name="id" value={d.id} />
              <button className="text-slate-400 hover:text-red-600" title="Excluir arquivo">
                <Trash2 size={14} />
              </button>
            </form>
          </div>
        </li>
      ))}
    </ul>
  );
}

// ------------------------------------------------------------------ Linha do tempo
export type Movimentacao = { id: string; data: string; tipo: string; descricao: string; origem: string; observacao: string | null };

export function LinhaDoTempo({ movs }: { movs: Movimentacao[] }) {
  if (!movs.length) return <Vazio>Nenhuma movimentação registrada.</Vazio>;
  const cor: Record<string, string> = { manual: "bg-navy-600", sistema: "bg-slate-400", datajud: "bg-emerald-500" };
  return (
    <ol className="relative ml-2 border-l border-slate-200">
      {movs.map((m) => (
        <li key={m.id} className="mb-4 ml-4">
          <span className={`absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full ring-4 ring-white ${cor[m.origem] ?? "bg-slate-400"}`} />
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <time>{m.origem === "datajud" ? dataHora(m.data) : data(m.data.slice(0, 10))}</time>
            <Badge cor={m.origem === "datajud" ? "bg-emerald-50 text-emerald-700" : m.origem === "sistema" ? "bg-slate-100 text-slate-600" : "bg-navy-50 text-navy-700"}>
              {m.origem === "datajud" ? "Datajud" : m.origem === "sistema" ? "Sistema" : rotulo(TIPOS_MOVIMENTACAO, m.tipo)}
            </Badge>
          </div>
          <p className="mt-0.5 text-sm text-slate-800">{m.descricao}</p>
          {m.observacao && <p className="text-xs text-slate-500">{m.observacao}</p>}
        </li>
      ))}
    </ol>
  );
}
