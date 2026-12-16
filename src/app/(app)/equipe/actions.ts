"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { novoToken, requireUser, sha256 } from "@/lib/auth";
import { db } from "@/lib/db";

function volta(msg: string, tipo: "ok" | "erro" = "ok", extra = ""): never {
  redirect(`/equipe?${tipo}=${encodeURIComponent(msg)}${extra}`);
}

async function exigirAdmin() {
  const s = await requireUser();
  if (s.papel !== "admin") volta("Somente administradores podem fazer isso.", "erro");
  return s;
}

export async function convidar(fd: FormData) {
  const s = await exigirAdmin();
  const email = String(fd.get("email") || "").trim().toLowerCase();
  const papel = String(fd.get("papel") || "colaborador");
  if (!/^\S+@\S+\.\S+$/.test(email)) volta("E-mail inválido.", "erro");
  if (!["admin", "colaborador", "leitura"].includes(papel)) volta("Papel inválido.", "erro");
  await db()`
    insert into public.convites(email, escritorio_id, papel) values (${email}, ${s.escritorioId}, ${papel})
    on conflict (email) do nothing`;
  volta(`${email} autorizado. A pessoa deve usar "Primeiro acesso" na tela de login.`);
}

export async function removerConvite(fd: FormData) {
  const s = await exigirAdmin();
  await db()`delete from public.convites where email = ${String(fd.get("email"))} and escritorio_id = ${s.escritorioId} and usado_em is null`;
  volta("Convite removido.");
}

/** Gera um link de uso único (24 h) para a pessoa criar uma nova senha. */
export async function gerarLinkSenha(fd: FormData) {
  const s = await exigirAdmin();
  const userId = String(fd.get("user_id"));
  const [m] = await db()`select 1 from public.membros where user_id = ${userId} and escritorio_id = ${s.escritorioId}`;
  if (!m) volta("Usuário não encontrado.", "erro");
  const token = novoToken();
  await db()`
    insert into public.tokens_senha(token_hash, user_id, expira_em, criado_por)
    values (${sha256(token)}, ${userId}, now() + interval '24 hours', ${s.userId})`;
  const h = await headers();
  const link = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}/redefinir-senha?t=${token}`;
  volta("Link gerado. Envie para a pessoa; ele vale por 24 horas e só pode ser usado uma vez.", "ok", `&link=${encodeURIComponent(link)}`);
}
