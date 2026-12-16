/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, RefreshCw } from "lucide-react";
import {
  CartaoHonorario,
  FormHonorario,
  FormProvidencia,
  LinhaDoTempo,
  ListaDocumentos,
  ListaProvidencias,
  type Documento,
  type Honorario,
  type Movimentacao,
  type Providencia,
} from "@/components/blocos";
import { UploadDocumento } from "@/components/UploadDocumento";
import { Aviso, Badge, Campo, Card, Info, Select } from "@/components/ui";
import { SITUACOES_PROCESSO, TIPOS_MOVIMENTACAO, TIPOS_PERICIA, rotulo } from "@/lib/constants";
import { data, dataHora, hojeISO, numeroCNJ } from "@/lib/format";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { adicionarMovimentacao, atualizarPeloDatajud, excluirProcesso } from "../../actions";

const ABAS = [
  { k: "resumo", l: "Resumo" },
  { k: "prazos", l: "Prazos" },
  { k: "honorarios", l: "Honorários" },
  { k: "documentos", l: "Documentos" },
  { k: "linha", l: "Linha do tempo" },
];

export default async function Processo({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { id } = await params;
  const sp = await searchParams;
  const aba = sp.aba ?? "resumo";
  const ses = await requireUser();
  const sql = db();
  const E = ses.escritorioId;
  const [[p], provs, hons, docs, movs] = await Promise.all([
    sql<Record<string, any>[]>`select * from public.processos where id = ${id} and escritorio_id = ${E}`,
    sql<Providencia[]>`select * from public.providencias where processo_id = ${id} and escritorio_id = ${E}
                       order by situacao desc, data_vencimento asc nulls last`,
    sql<Honorario[]>`select * from public.honorarios where processo_id = ${id} and escritorio_id = ${E} order by criado_em`,
    sql<Documento[]>`select * from public.documentos where processo_id = ${id} and escritorio_id = ${E} order by criado_em desc`,
    sql<Movimentacao[]>`select id, data, tipo, descricao, origem, observacao from public.movimentacoes
                        where processo_id = ${id} and escritorio_id = ${E} order by data desc limit 300`,
  ]);
  if (!p) notFound();
  const s = SITUACOES_PROCESSO.find((x) => x.v === p.situacao);
  const pendentes = provs.filter((x) => x.situacao === "pendente").length;
  const voltar = (a: string) => `/processos/${id}?aba=${a}`;

  const grupos = new Map<string, { grupo_id: string; nome: string; versao: number }>();
  for (const d of docs) {
    const g = grupos.get(d.grupo_id);
    if (!g || d.versao > g.versao) grupos.set(d.grupo_id, { grupo_id: d.grupo_id, nome: d.nome, versao: d.versao });
  }

  return (
    <>
      <div className="mb-4">
        <Link href="/processos" className="text-xs text-navy-600 hover:underline">← Processos</Link>
        <div className="mt-1 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-mono text-lg font-semibold text-navy-900 md:text-xl">{numeroCNJ(p.numero)}</h1>
            <p className="text-sm text-slate-500">
              {p.tribunal}
              {p.comarca ? ` · ${p.comarca}` : ""}
              {p.vara ? ` · ${p.vara}` : ""}
            </p>
            <div className="mt-2">
              <Badge cor={s?.cor}>{s?.l ?? p.situacao}</Badge>
            </div>
          </div>
          <div className="flex gap-2">
            <form action={atualizarPeloDatajud}>
              <input type="hidden" name="id" value={p.id} />
              <button className="btn-secondary" title="Buscar movimentações no Datajud">
                <RefreshCw size={16} /> Datajud
              </button>
            </form>
            <Link href={`/processos/${p.id}/editar`} className="btn-primary">
              <Pencil size={16} /> Editar
            </Link>
          </div>
        </div>
      </div>

      {sp.erro && <Aviso>{sp.erro}</Aviso>}
      {sp.ok && <Aviso tipo="ok">{sp.ok}</Aviso>}

      <nav className="-mx-4 mb-4 flex gap-1 overflow-x-auto border-b border-slate-200 px-4 md:mx-0 md:px-0">
        {ABAS.map((a) => (
          <Link
            key={a.k}
            href={voltar(a.k)}
            replace
            scroll={false}
            className={`whitespace-nowrap border-b-2 px-3 py-2 text-sm ${aba === a.k ? "border-navy-700 font-medium text-navy-800" : "border-transparent text-slate-500 hover:text-slate-800"}`}
          >
            {a.l}
            {a.k === "prazos" && pendentes > 0 && <span className="ml-1 rounded-full bg-amber-100 px-1.5 text-xs text-amber-800">{pendentes}</span>}
          </Link>
        ))}
      </nav>

      {aba === "resumo" && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card titulo="Controle processual">
            <dl className="grid grid-cols-2 gap-3">
              <Info label="Próxima providência">{p.proxima_providencia}</Info>
              <Info label="Data da nomeação">{data(p.data_nomeacao)}</Info>
              <div className="col-span-2">
                <Info label="Última movimentação conhecida">
                  {p.ultima_movimentacao ? `${p.ultima_movimentacao} (${data(p.ultima_movimentacao_em)})` : null}
                </Info>
              </div>
              <Info label="Última consulta ao Datajud">{p.datajud_consultado_em ? dataHora(p.datajud_consultado_em) : "Nunca consultado"}</Info>
              <Info label="Atualizado no sistema">{dataHora(p.atualizado_em)}</Info>
              {p.datajud_erro && (
                <div className="col-span-2 text-xs text-amber-700">Datajud: {p.datajud_erro}</div>
              )}
              <div className="col-span-2">
                <Info label="Observações">{p.observacoes}</Info>
              </div>
            </dl>
          </Card>
          <Card titulo="Identificação">
            <dl className="grid grid-cols-2 gap-3">
              <Info label="Classe">{p.classe}</Info>
              <Info label="Juiz">{p.juiz}</Info>
              <Info label="Área da perícia">{p.area_pericia}</Info>
              <Info label="Assunto">{p.assunto_pericia}</Info>
            </dl>
          </Card>
          <Card titulo="Partes">
            <dl className="grid grid-cols-2 gap-3">
              <Info label="Autor">{p.autor}</Info>
              <Info label="Réu">{p.reu}</Info>
              <Info label="Advogado do autor">{p.advogado_autor}</Info>
              <Info label="Advogado do réu">{p.advogado_reu}</Info>
              <div className="col-span-2">
                <Info label="Contatos">{p.contatos}</Info>
              </div>
            </dl>
          </Card>
          <Card titulo="Informações periciais">
            <dl className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <Info label="Objeto">{p.objeto}</Info>
              </div>
              <Info label="Equipamento / objeto avaliado">{p.equipamento}</Info>
              <Info label="Tipo de perícia">{p.tipo_pericia ? rotulo(TIPOS_PERICIA, p.tipo_pericia) : null}</Info>
              <Info label="Fabricante / modelo">{[p.fabricante, p.modelo, p.ano].filter(Boolean).join(" · ")}</Info>
              <Info label="Nº de série">{p.numero_serie}</Info>
              <Info label="Local da diligência">{p.local_diligencia}</Info>
              <Info label="Desmontagem">{p.necessita_desmontagem ? "Sim" : "Não"}</Info>
              <Info label="Instrumentos">{p.instrumentos}</Info>
              <Info label="Documentos necessários">{p.documentos_necessarios}</Info>
              <div className="col-span-2">
                <Info label="Observações técnicas">{p.observacoes_tecnicas}</Info>
              </div>
            </dl>
          </Card>
          <details className="md:col-span-2">
            <summary className="cursor-pointer text-xs text-slate-400">Excluir processo</summary>
            <form action={excluirProcesso} className="mt-2 flex items-center gap-3">
              <input type="hidden" name="id" value={p.id} />
              <p className="text-xs text-slate-500">Exclui o processo com prazos, honorários, documentos e linha do tempo. Não pode ser desfeito.</p>
              <button className="btn-danger">Excluir definitivamente</button>
            </form>
          </details>
        </div>
      )}

      {aba === "prazos" && (
        <div className="space-y-4">
          <Card titulo="Nova providência">
            <FormProvidencia processoId={p.id} voltar={voltar("prazos")} />
          </Card>
          <Card titulo="Providências">
            <ListaProvidencias itens={provs} />
          </Card>
        </div>
      )}

      {aba === "honorarios" && (
        <div className="space-y-4">
          <Card titulo="Lançamentos">
            <div className="space-y-2">
              {hons.length === 0 && <p className="text-sm text-slate-400">Nenhum lançamento ainda.</p>}
              {hons.map((h) => (
                <CartaoHonorario key={h.id} h={h} voltar={voltar("honorarios")} />
              ))}
            </div>
          </Card>
          <Card titulo="Novo lançamento">
            <FormHonorario processoId={p.id} voltar={voltar("honorarios")} />
          </Card>
        </div>
      )}

      {aba === "documentos" && (
        <div className="space-y-4">
          <Card titulo="Enviar documento">
            <UploadDocumento escritorioId={p.escritorio_id} processoId={p.id} grupos={[...grupos.values()]} />
          </Card>
          <Card titulo={`Documentos (${docs.length})`}>
            <ListaDocumentos docs={docs} />
          </Card>
        </div>
      )}

      {aba === "linha" && (
        <div className="space-y-4">
          <Card titulo="Registrar movimentação">
            <form action={adicionarMovimentacao} className="grid grid-cols-1 gap-3 md:grid-cols-4">
              <input type="hidden" name="processo_id" value={p.id} />
              <Campo label="Data">
                <input type="date" name="data" defaultValue={hojeISO()} className="input" />
              </Campo>
              <Campo label="Tipo">
                <Select name="tipo" opcoes={TIPOS_MOVIMENTACAO} defaultValue="intimacao" />
              </Campo>
              <Campo label="Descrição *" className="md:col-span-2">
                <input name="descricao" required className="input" />
              </Campo>
              <Campo label="Observação" className="md:col-span-2">
                <input name="observacao" className="input" />
              </Campo>
              <Campo label="Documento relacionado">
                <select name="documento_id" className="input" defaultValue="">
                  <option value="">—</option>
                  {docs.map((d) => (
                    <option key={d.id} value={d.id}>{d.nome}</option>
                  ))}
                </select>
              </Campo>
              <div className="flex flex-col justify-end gap-2">
                <label className="flex items-center gap-2 text-xs text-slate-600">
                  <input type="checkbox" name="atualizar_ultima" defaultChecked /> Usar como última movimentação
                </label>
                <button className="btn-primary">Registrar</button>
              </div>
            </form>
          </Card>
          <Card
            titulo="Linha do tempo"
            acoes={<span className="text-xs text-slate-400">Datajud: {p.datajud_consultado_em ? `consultado em ${dataHora(p.datajud_consultado_em)}` : "nunca consultado"}</span>}
          >
            <LinhaDoTempo movs={movs} />
          </Card>
        </div>
      )}
    </>
  );
}
