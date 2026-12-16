"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { aliasDatajud, consultarDatajud, digitos, siglaTribunalPeloNumero } from "@/lib/datajud";
import { requireUser } from "@/lib/supabase/server";
import { sincronizar, type ProcSync } from "@/lib/sync";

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
  // aceita "1.234,56" e "1234.56"
  const n = s.includes(",") ? Number(s.replace(/\./g, "").replace(",", ".")) : Number(s);
  return Number.isFinite(n) ? n : null;
}
function bool(fd: FormData, k: string) {
  return fd.get(k) === "on";
}
function pick(fd: FormData, campos: string[], numericos: string[] = []) {
  const o: Record<string, unknown> = {};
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

// ---------------------------------------------------------------- processos
const CAMPOS_PROCESSO = [
  "numero", "tribunal", "comarca", "vara", "juiz", "classe", "area_pericia", "assunto_pericia", "data_nomeacao",
  "autor", "reu", "advogado_autor", "advogado_reu", "contatos",
  "objeto", "equipamento", "fabricante", "modelo", "ano", "numero_serie", "local_diligencia", "tipo_pericia",
  "instrumentos", "documentos_necessarios", "observacoes_tecnicas",
  "situacao", "ultima_movimentacao", "ultima_movimentacao_em", "proxima_providencia", "observacoes",
];

export async function salvarProcesso(fd: FormData) {
  const { supabase } = await requireUser();
  const id = txt(fd, "id");
  const dados = pick(fd, CAMPOS_PROCESSO);
  dados.necessita_desmontagem = bool(fd, "necessita_desmontagem");
  if (!dados.numero || !dados.tribunal) voltar(id ? `/processos/${id}/editar` : "/processos/novo", "Informe número e tribunal.", "erro");

  if (id) {
    const { error } = await supabase.from("processos").update(dados).eq("id", id);
    if (error) voltar(`/processos/${id}/editar`, mensagemErro(error.message), "erro");
    revalidatePath("/", "layout");
    voltar(`/processos/${id}`, "Processo atualizado.");
  }
  const { data, error } = await supabase.from("processos").insert(dados).select("id").single();
  if (error || !data) voltar("/processos/novo", mensagemErro(error?.message ?? ""), "erro");
  revalidatePath("/", "layout");
  voltar(`/processos/${data.id}`, "Processo cadastrado.");
}

function mensagemErro(m: string) {
  if (/duplicate|unique/i.test(m)) return "Já existe um processo com este número neste tribunal.";
  return "Não foi possível salvar: " + m;
}

export async function excluirProcesso(fd: FormData) {
  const { supabase } = await requireUser();
  const id = String(fd.get("id"));
  const { data: docs } = await supabase.from("documentos").select("caminho").eq("processo_id", id);
  if (docs?.length) await supabase.storage.from("documentos").remove(docs.map((d) => d.caminho));
  const { error } = await supabase.from("processos").delete().eq("id", id);
  if (error) voltar(`/processos/${id}`, "Não foi possível excluir: " + error.message, "erro");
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

function adaptadorSupabase(supabase: Awaited<ReturnType<typeof requireUser>>["supabase"]) {
  return {
    async inserirMovs(p: ProcSync, movs: { chave: string; dataHora: string; descricao: string }[]) {
      if (!movs.length) return 0;
      const linhas = movs.map((m) => ({
        processo_id: p.id,
        escritorio_id: p.escritorio_id,
        data: m.dataHora,
        tipo: "outro",
        descricao: m.descricao,
        origem: "datajud",
        chave_externa: m.chave,
      }));
      const { data, error } = await supabase
        .from("movimentacoes")
        .upsert(linhas, { onConflict: "processo_id,chave_externa", ignoreDuplicates: true })
        .select("id");
      if (error) throw new Error(error.message);
      return data?.length ?? 0;
    },
    async atualizar(id: string, patch: Record<string, unknown>) {
      await supabase.from("processos").update(patch).eq("id", id);
    },
  };
}

export async function atualizarPeloDatajud(fd: FormData) {
  const { supabase } = await requireUser();
  const id = fd.get("id") ? String(fd.get("id")) : null;
  let q = supabase.from("processos").select("id, escritorio_id, numero, ultima_movimentacao_em").neq("situacao", "encerrado");
  if (id) q = q.eq("id", id);
  const { data } = await q;
  const r = await sincronizar((data ?? []) as ProcSync[], adaptadorSupabase(supabase));
  revalidatePath("/", "layout");
  const destino = id ? `/processos/${id}?aba=linha` : "/processos";
  if (r.erros.length) voltar(destino, `Datajud: ${r.erros[0]}`, "erro");
  voltar(destino, `Datajud consultado: ${r.encontrados} de ${r.consultados} processo(s) encontrados, ${r.novas} movimentação(ões) nova(s).`);
}

// ---------------------------------------------------------------- providências
export async function salvarProvidencia(fd: FormData) {
  const { supabase } = await requireUser();
  const id = txt(fd, "id");
  const voltarPara = String(fd.get("voltar") || "/prazos");
  const dados = pick(fd, ["processo_id", "tipo", "descricao", "data_inicio", "data_vencimento", "prioridade", "responsavel", "observacoes"]);
  if (!dados.descricao) voltar(voltarPara, "Descreva a providência.", "erro");
  const { error } = id
    ? await supabase.from("providencias").update(dados).eq("id", id)
    : await supabase.from("providencias").insert(dados);
  if (error) voltar(voltarPara, "Não foi possível salvar: " + error.message, "erro");
  revalidatePath("/", "layout");
  voltar(voltarPara, id ? "Providência atualizada." : "Providência cadastrada.");
}

export async function concluirProvidencia(fd: FormData) {
  const { supabase } = await requireUser();
  const id = String(fd.get("id"));
  const reabrir = fd.get("reabrir") === "1";
  await supabase
    .from("providencias")
    .update(reabrir ? { situacao: "pendente", concluida_em: null } : { situacao: "concluida", concluida_em: new Date().toISOString() })
    .eq("id", id);
  revalidatePath("/", "layout");
}

export async function excluirProvidencia(fd: FormData) {
  const { supabase } = await requireUser();
  await supabase.from("providencias").delete().eq("id", String(fd.get("id")));
  revalidatePath("/", "layout");
}

// ---------------------------------------------------------------- honorários
const CAMPOS_HON = [
  "processo_id", "descricao", "valor_proposto", "data_proposta", "valor_arbitrado", "data_arbitramento",
  "valor_depositado", "data_deposito", "percentual_adiantamento", "valor_adiantamento", "data_liberacao",
  "valor_recebido", "data_recebimento", "forma_pagamento", "situacao", "observacoes",
];
const NUM_HON = ["valor_proposto", "valor_arbitrado", "valor_depositado", "percentual_adiantamento", "valor_adiantamento", "valor_recebido"];

export async function salvarHonorario(fd: FormData) {
  const { supabase } = await requireUser();
  const id = txt(fd, "id");
  const voltarPara = String(fd.get("voltar") || "/honorarios");
  const dados = pick(fd, CAMPOS_HON, NUM_HON);
  const { error } = id
    ? await supabase.from("honorarios").update(dados).eq("id", id)
    : await supabase.from("honorarios").insert(dados);
  if (error) voltar(voltarPara, "Não foi possível salvar: " + error.message, "erro");
  revalidatePath("/", "layout");
  voltar(voltarPara, "Honorários salvos.");
}

export async function excluirHonorario(fd: FormData) {
  const { supabase } = await requireUser();
  await supabase.from("honorarios").delete().eq("id", String(fd.get("id")));
  revalidatePath("/", "layout");
}

// ---------------------------------------------------------------- movimentações
export async function adicionarMovimentacao(fd: FormData) {
  const { supabase } = await requireUser();
  const processo_id = String(fd.get("processo_id"));
  const dados = pick(fd, ["tipo", "descricao", "observacao", "documento_id"]);
  const dataStr = txt(fd, "data");
  if (!dados.descricao) voltar(`/processos/${processo_id}?aba=linha`, "Descreva a movimentação.", "erro");
  const { error } = await supabase.from("movimentacoes").insert({
    ...dados,
    processo_id,
    origem: "manual",
    data: dataStr ? `${dataStr}T12:00:00-03:00` : new Date().toISOString(),
  });
  if (error) voltar(`/processos/${processo_id}?aba=linha`, "Não foi possível salvar: " + error.message, "erro");
  if (fd.get("atualizar_ultima") === "on") {
    await supabase.from("processos").update({ ultima_movimentacao: dados.descricao, ultima_movimentacao_em: dataStr ?? new Date().toISOString().slice(0, 10) }).eq("id", processo_id);
  }
  revalidatePath("/", "layout");
  voltar(`/processos/${processo_id}?aba=linha`, "Movimentação registrada.");
}

// ---------------------------------------------------------------- documentos
export async function registrarDocumento(input: {
  processo_id: string;
  escritorio_id: string;
  caminho: string;
  nome: string;
  mime: string;
  tamanho: number;
  tipo_documento: string;
  categoria: string;
  observacoes: string | null;
  grupo_id: string | null;
}) {
  const { supabase } = await requireUser();
  let versao = 1;
  let grupo = input.grupo_id;
  if (grupo) {
    const { data } = await supabase.from("documentos").select("versao").eq("grupo_id", grupo).order("versao", { ascending: false }).limit(1);
    versao = (data?.[0]?.versao ?? 0) + 1;
    await supabase.from("documentos").update({ categoria: "substituido" }).eq("grupo_id", grupo);
  } else {
    grupo = crypto.randomUUID();
  }
  const { error } = await supabase.from("documentos").insert({ ...input, grupo_id: grupo, versao });
  if (error) {
    await supabase.storage.from("documentos").remove([input.caminho]);
    return { erro: error.message };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function excluirDocumento(fd: FormData) {
  const { supabase } = await requireUser();
  const id = String(fd.get("id"));
  const { data } = await supabase.from("documentos").select("caminho").eq("id", id).single();
  if (data) await supabase.storage.from("documentos").remove([data.caminho]);
  await supabase.from("documentos").delete().eq("id", id);
  revalidatePath("/", "layout");
}
