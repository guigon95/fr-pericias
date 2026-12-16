"use server";

import { del } from "@vercel/blob";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireEditor, requireUser } from "@/lib/auth";
import { aliasDatajud, consultarDatajud, digitos, siglaTribunalPeloNumero } from "@/lib/datajud";
import { comUsuario, db } from "@/lib/db";
import { sincronizar, type ProcSync } from "@/lib/sync";
import { adaptadorSql } from "@/lib/sync-sql";

type Val = string | number | boolean | null;

// ---------------------------------------------------------------- helpers
function txt(fd: FormData, k: string) {
  const v = fd.get(k);
  if (v === null) return undefined;
  const s = String(v).trim();
  return s === "" ? null : s;
}
function num(fd: FormData, k: string) {
  const s = txt(fd, k);
  if (s === undefined) return undefined;
  if (s === null) return null;
  const n = s.includes(",") ? Number(s.replace(/\./g, "").replace(",", ".")) : Number(s);
  return Number.isFinite(n) ? n : null;
}
function pick(fd: FormData, campos: string[], numericos: string[] = []) {
  const o: Record<string, Val> = {};
  for (const c of campos) {
    const v = numericos.includes(c) ? num(fd, c) : txt(fd, c);
    if (v !== undefined) o[c] = v;
  }
  return o;
}
function voltar(path: string, msg: string, tipo: "erro" | "ok" = "ok"): never {
  const sep = path.includes("?") ? "&" : "?";
  redirect(`${path}${sep}${tipo}=${encodeURIComponent(msg)}`);
}
function msgErro(e: unknown) {
  const m = e instanceof Error ? e.message : String(e);
  if (/duplicate|unique/i.test(m)) return "Já existe um processo com este número neste tribunal.";
  return "Não foi possível salvar: " + m;
}

// ---------------------------------------------------------------- processos
const CAMPOS_PROCESSO = [
  "numero", "tribunal", "comarca", "vara", "juiz", "classe", "area_pericia", "assunto_pericia", "data_nomeacao",
  "autor", "reu", "advogado_autor", "advogado_reu", "contatos",
  "objeto", "equipamento", "fabricante", "modelo", "ano", "numero_serie", "local_diligencia", "tipo_pericia",
  "instrumentos", "documentos_necessarios", "observacoes_tecnicas",
  "situacao", "ultima_movimentacao", "ultima_movimentacao_em", "proxima_providencia", "observacoes",
];

export async function salvarProcesso(fd: FormData) {
  const s = await requireEditor();
  const id = txt(fd, "id");
  const dados = pick(fd, CAMPOS_PROCESSO);
  dados.necessita_desmontagem = fd.get("necessita_desmontagem") === "on";
  if (!dados.numero || !dados.tribunal) voltar(id ? `/processos/${id}/editar` : "/processos/novo", "Informe número e tribunal.", "erro");
  const cols = Object.keys(dados);

  let novoId: string | null = null;
  try {
    await comUsuario(s.userId, async (tx) => {
      if (id) {
        await tx`update public.processos set ${tx(dados, ...cols)} where id = ${id} and escritorio_id = ${s.escritorioId}`;
      } else {
        const linha: Record<string, Val> = { ...dados, escritorio_id: s.escritorioId };
        const [r] = await tx<{ id: string }[]>`insert into public.processos ${tx(linha, ...Object.keys(linha))} returning id`;
        novoId = r.id;
      }
    });
  } catch (e) {
    voltar(id ? `/processos/${id}/editar` : "/processos/novo", msgErro(e), "erro");
  }
  revalidatePath("/", "layout");
  voltar(`/processos/${id ?? novoId}`, id ? "Processo atualizado." : "Processo cadastrado.");
}

export async function excluirProcesso(fd: FormData) {
  const s = await requireEditor();
  const id = String(fd.get("id"));
  const docs = await db()<{ caminho: string }[]>`select caminho from public.documentos where processo_id = ${id} and escritorio_id = ${s.escritorioId}`;
  if (docs.length) await del(docs.map((d) => d.caminho)).catch(() => {});
  await comUsuario(s.userId, (tx) => tx`delete from public.processos where id = ${id} and escritorio_id = ${s.escritorioId}`);
  revalidatePath("/", "layout");
  voltar("/processos", "Processo excluído.");
}

/** Usado no formulário: traz dados de capa do Datajud para pré-preencher. */
export async function buscarNoDatajud(numero: string) {
  await requireUser();
  const alias = aliasDatajud(numero);
  if (!alias) return { erro: "Número fora do padrão CNJ (20 dígitos)." };
  try {
    const r = (await consultarDatajud(alias, [numero])).get(digitos(numero));
    if (!r) return { erro: "Processo não encontrado no Datajud (pode estar em segredo de justiça ou ainda não ter sido enviado pelo tribunal)." };
    return {
      tribunal: siglaTribunalPeloNumero(numero),
      classe: r.classe ?? null,
      vara: r.orgaoJulgador ?? null,
      assunto: r.assuntos ?? null,
      ultima: r.movimentos[0] ? { descricao: r.movimentos[0].descricao, data: r.movimentos[0].dataHora.slice(0, 10) } : null,
      atualizadoEm: r.atualizadoEm ?? null,
    };
  } catch (e) {
    return { erro: e instanceof Error ? e.message : "Falha ao consultar o Datajud." };
  }
}

export async function atualizarPeloDatajud(fd: FormData) {
  const s = await requireEditor();
  const id = fd.get("id") ? String(fd.get("id")) : null;
  const sql = db();
  const procs = await sql<ProcSync[]>`
    select id, escritorio_id, numero, ultima_movimentacao_em from public.processos
    where escritorio_id = ${s.escritorioId} and situacao <> 'encerrado' ${id ? sql`and id = ${id}` : sql``}`;
  const r = await comUsuario(s.userId, (tx) => sincronizar(procs, adaptadorSql(tx)));
  revalidatePath("/", "layout");
  const destino = id ? `/processos/${id}?aba=linha` : "/processos";
  if (r.erros.length) voltar(destino, `Datajud: ${r.erros[0]}`, "erro");
  voltar(destino, `Datajud consultado: ${r.encontrados} de ${r.consultados} processo(s) encontrados, ${r.novas} movimentação(ões) nova(s).`);
}

// ---------------------------------------------------------------- providências
export async function salvarProvidencia(fd: FormData) {
  const s = await requireEditor();
  const id = txt(fd, "id");
  const voltarPara = String(fd.get("voltar") || "/prazos");
  const dados = pick(fd, ["tipo", "descricao", "data_inicio", "data_vencimento", "prioridade", "responsavel", "observacoes"]);
  const processoId = txt(fd, "processo_id");
  if (!dados.descricao) voltar(voltarPara, "Descreva a providência.", "erro");
  const cols = Object.keys(dados);
  try {
    await comUsuario(s.userId, async (tx) => {
      if (id) {
        await tx`update public.providencias set ${tx(dados, ...cols)} where id = ${id} and escritorio_id = ${s.escritorioId}`;
      } else {
        const [p] = await tx`select id from public.processos where id = ${processoId ?? null} and escritorio_id = ${s.escritorioId}`;
        if (!p) throw new Error("processo não encontrado");
        const linha: Record<string, Val> = { ...dados, processo_id: processoId!, escritorio_id: s.escritorioId };
        await tx`insert into public.providencias ${tx(linha, ...Object.keys(linha))}`;
      }
    });
  } catch (e) {
    voltar(voltarPara, msgErro(e), "erro");
  }
  revalidatePath("/", "layout");
  voltar(voltarPara, id ? "Providência atualizada." : "Providência cadastrada.");
}

export async function concluirProvidencia(fd: FormData) {
  const s = await requireEditor();
  const id = String(fd.get("id"));
  const reabrir = fd.get("reabrir") === "1";
  await comUsuario(s.userId, (tx) =>
    reabrir
      ? tx`update public.providencias set situacao = 'pendente', concluida_em = null where id = ${id} and escritorio_id = ${s.escritorioId}`
      : tx`update public.providencias set situacao = 'concluida', concluida_em = now() where id = ${id} and escritorio_id = ${s.escritorioId}`,
  );
  revalidatePath("/", "layout");
}

export async function excluirProvidencia(fd: FormData) {
  const s = await requireEditor();
  await comUsuario(s.userId, (tx) => tx`delete from public.providencias where id = ${String(fd.get("id"))} and escritorio_id = ${s.escritorioId}`);
  revalidatePath("/", "layout");
}

// ---------------------------------------------------------------- honorários
const CAMPOS_HON = [
  "descricao", "valor_proposto", "data_proposta", "valor_arbitrado", "data_arbitramento",
  "valor_depositado", "data_deposito", "percentual_adiantamento", "valor_adiantamento", "data_liberacao",
  "valor_recebido", "data_recebimento", "forma_pagamento", "situacao", "observacoes",
];
const NUM_HON = ["valor_proposto", "valor_arbitrado", "valor_depositado", "percentual_adiantamento", "valor_adiantamento", "valor_recebido"];

export async function salvarHonorario(fd: FormData) {
  const s = await requireEditor();
  const id = txt(fd, "id");
  const voltarPara = String(fd.get("voltar") || "/honorarios");
  const dados = pick(fd, CAMPOS_HON, NUM_HON);
  const processoId = txt(fd, "processo_id");
  const cols = Object.keys(dados);
  try {
    await comUsuario(s.userId, async (tx) => {
      if (id) {
        await tx`update public.honorarios set ${tx(dados, ...cols)} where id = ${id} and escritorio_id = ${s.escritorioId}`;
      } else {
        const [p] = await tx`select id from public.processos where id = ${processoId ?? null} and escritorio_id = ${s.escritorioId}`;
        if (!p) throw new Error("processo não encontrado");
        const linha: Record<string, Val> = { ...dados, processo_id: processoId!, escritorio_id: s.escritorioId };
        await tx`insert into public.honorarios ${tx(linha, ...Object.keys(linha))}`;
      }
    });
  } catch (e) {
    voltar(voltarPara, msgErro(e), "erro");
  }
  revalidatePath("/", "layout");
  voltar(voltarPara, "Honorários salvos.");
}

export async function excluirHonorario(fd: FormData) {
  const s = await requireEditor();
  await comUsuario(s.userId, (tx) => tx`delete from public.honorarios where id = ${String(fd.get("id"))} and escritorio_id = ${s.escritorioId}`);
  revalidatePath("/", "layout");
}

// ---------------------------------------------------------------- movimentações
export async function adicionarMovimentacao(fd: FormData) {
  const s = await requireEditor();
  const processoId = String(fd.get("processo_id"));
  const destino = `/processos/${processoId}?aba=linha`;
  const descricao = txt(fd, "descricao");
  const dataStr = txt(fd, "data");
  if (!descricao) voltar(destino, "Descreva a movimentação.", "erro");
  try {
    await comUsuario(s.userId, async (tx) => {
      const [p] = await tx`select id from public.processos where id = ${processoId} and escritorio_id = ${s.escritorioId}`;
      if (!p) throw new Error("processo não encontrado");
      await tx`
        insert into public.movimentacoes(escritorio_id, processo_id, data, tipo, descricao, observacao, documento_id, origem)
        values (${s.escritorioId}, ${processoId}, ${dataStr ? `${dataStr}T12:00:00-03:00` : new Date().toISOString()},
                ${txt(fd, "tipo") ?? "outro"}, ${descricao}, ${txt(fd, "observacao") ?? null}, ${txt(fd, "documento_id") ?? null}, 'manual')`;
      if (fd.get("atualizar_ultima") === "on") {
        await tx`update public.processos set ultima_movimentacao = ${descricao}, ultima_movimentacao_em = ${dataStr ?? new Date().toISOString().slice(0, 10)}
                 where id = ${processoId}`;
      }
    });
  } catch (e) {
    voltar(destino, msgErro(e), "erro");
  }
  revalidatePath("/", "layout");
  voltar(destino, "Movimentação registrada.");
}

// ---------------------------------------------------------------- documentos
export async function registrarDocumento(input: {
  processo_id: string;
  caminho: string;
  nome: string;
  mime: string;
  tamanho: number;
  tipo_documento: string;
  categoria: string;
  observacoes: string | null;
  grupo_id: string | null;
}) {
  const s = await requireEditor();
  if (!input.caminho.startsWith(`${s.escritorioId}/${input.processo_id}/`)) return { erro: "Caminho inválido." };
  try {
    await comUsuario(s.userId, async (tx) => {
      const [p] = await tx`select id from public.processos where id = ${input.processo_id} and escritorio_id = ${s.escritorioId}`;
      if (!p) throw new Error("processo não encontrado");
      let versao = 1;
      let grupo = input.grupo_id;
      if (grupo) {
        const [v] = await tx<{ max: number | null }[]>`select max(versao)::int as max from public.documentos where grupo_id = ${grupo} and escritorio_id = ${s.escritorioId}`;
        versao = (v?.max ?? 0) + 1;
        await tx`update public.documentos set categoria = 'substituido' where grupo_id = ${grupo} and escritorio_id = ${s.escritorioId}`;
      } else {
        grupo = crypto.randomUUID();
      }
      await tx`
        insert into public.documentos(escritorio_id, processo_id, grupo_id, versao, nome, tipo_documento, categoria, caminho, mime, tamanho, observacoes)
        values (${s.escritorioId}, ${input.processo_id}, ${grupo}, ${versao}, ${input.nome}, ${input.tipo_documento}, ${input.categoria},
                ${input.caminho}, ${input.mime || null}, ${input.tamanho}, ${input.observacoes})`;
    });
  } catch (e) {
    await del(input.caminho).catch(() => {});
    return { erro: e instanceof Error ? e.message : String(e) };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function excluirDocumento(fd: FormData) {
  const s = await requireEditor();
  const id = String(fd.get("id"));
  const [d] = await db()<{ caminho: string }[]>`select caminho from public.documentos where id = ${id} and escritorio_id = ${s.escritorioId}`;
  if (!d) return;
  await del(d.caminho).catch(() => {});
  await comUsuario(s.userId, (tx) => tx`delete from public.documentos where id = ${id} and escritorio_id = ${s.escritorioId}`);
  revalidatePath("/", "layout");
}
