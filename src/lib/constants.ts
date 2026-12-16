export const SITUACOES_PROCESSO = [
  { v: "nomeado", l: "Nomeação recebida", cor: "bg-sky-100 text-sky-800" },
  { v: "aguardando_honorarios", l: "Aguardando fixação de honorários", cor: "bg-amber-100 text-amber-800" },
  { v: "aguardando_deposito", l: "Aguardando depósito", cor: "bg-amber-100 text-amber-800" },
  { v: "aguardando_diligencia", l: "Aguardando diligência", cor: "bg-indigo-100 text-indigo-800" },
  { v: "laudo_em_elaboracao", l: "Laudo em elaboração", cor: "bg-blue-100 text-blue-800" },
  { v: "laudo_apresentado", l: "Laudo apresentado", cor: "bg-emerald-100 text-emerald-800" },
  { v: "aguardando_esclarecimentos", l: "Aguardando esclarecimentos", cor: "bg-orange-100 text-orange-800" },
  { v: "suspenso", l: "Suspenso", cor: "bg-slate-200 text-slate-700" },
  { v: "encerrado", l: "Encerrado", cor: "bg-slate-200 text-slate-600" },
] as const;

export const SITUACOES_HONORARIOS = [
  { v: "a_propor", l: "Honorários a propor" },
  { v: "proposta_apresentada", l: "Proposta apresentada" },
  { v: "aguardando_arbitramento", l: "Aguardando arbitramento" },
  { v: "arbitrados", l: "Honorários arbitrados" },
  { v: "aguardando_deposito", l: "Aguardando depósito" },
  { v: "deposito_parcial", l: "Depósito parcial" },
  { v: "deposito_integral", l: "Depósito integral" },
  { v: "aguardando_levantamento", l: "Aguardando levantamento" },
  { v: "recebimento_parcial", l: "Recebimento parcial" },
  { v: "recebido", l: "Recebido integralmente" },
  { v: "pendentes", l: "Honorários pendentes" },
] as const;

export const TIPOS_PROVIDENCIA = [
  { v: "manifestacao", l: "Manifestação" },
  { v: "laudo", l: "Apresentação de laudo" },
  { v: "esclarecimentos", l: "Esclarecimentos" },
  { v: "quesitos", l: "Resposta a quesitos" },
  { v: "documentos", l: "Apresentação de documentos" },
  { v: "diligencia", l: "Agendamento de diligência" },
  { v: "honorarios", l: "Manifestação sobre honorários" },
  { v: "outra", l: "Outra providência" },
] as const;

export const PRIORIDADES = [
  { v: "baixa", l: "Baixa" },
  { v: "normal", l: "Normal" },
  { v: "alta", l: "Alta" },
  { v: "urgente", l: "Urgente" },
] as const;

export const TIPOS_PERICIA = [
  { v: "direta", l: "Direta" },
  { v: "indireta", l: "Indireta" },
  { v: "documental", l: "Documental" },
] as const;

export const CATEGORIAS_DOC = [
  { v: "recebido", l: "Recebido" },
  { v: "produzido", l: "Produzido" },
  { v: "protocolado", l: "Protocolado" },
  { v: "pendente", l: "Pendente" },
  { v: "substituido", l: "Substituído" },
] as const;

export const TIPOS_DOC = [
  { v: "laudo", l: "Laudo pericial" },
  { v: "parecer", l: "Parecer técnico" },
  { v: "quesitos", l: "Respostas aos quesitos" },
  { v: "peticao_honorarios", l: "Petição de honorários" },
  { v: "peticao", l: "Petição intercorrente" },
  { v: "esclarecimentos", l: "Esclarecimentos" },
  { v: "foto", l: "Fotografia" },
  { v: "video", l: "Vídeo" },
  { v: "doc_partes", l: "Documento das partes" },
  { v: "comprovante_deposito", l: "Comprovante de depósito" },
  { v: "comprovante_pagamento", l: "Comprovante de pagamento" },
  { v: "outro", l: "Outro" },
] as const;

export const TIPOS_MOVIMENTACAO = [
  { v: "nomeacao", l: "Nomeação" },
  { v: "aceite", l: "Aceitação do encargo" },
  { v: "proposta_honorarios", l: "Proposta de honorários" },
  { v: "arbitramento", l: "Arbitramento" },
  { v: "deposito", l: "Depósito" },
  { v: "intimacao", l: "Intimação" },
  { v: "manifestacao", l: "Manifestação" },
  { v: "agendamento", l: "Agendamento" },
  { v: "diligencia", l: "Realização de diligência" },
  { v: "laudo", l: "Apresentação de laudo" },
  { v: "esclarecimentos", l: "Apresentação de esclarecimentos" },
  { v: "liberacao", l: "Liberação de honorários" },
  { v: "encerramento", l: "Encerramento" },
  { v: "outro", l: "Outro" },
] as const;

type Op = { v: string; l: string };
export function rotulo(lista: readonly Op[], v: string | null | undefined) {
  if (!v) return "—";
  return lista.find((o) => o.v === v)?.l ?? v.replaceAll("_", " ");
}

export const DIAS_ALERTA = 5; // prazo "próximo" quando vence em até N dias
export const DIAS_PARADO = 30; // processo "parado" sem movimentação há N dias
