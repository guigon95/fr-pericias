"use server";

import { redirect } from "next/navigation";
import { conferirSenha, criarSessao, encerrarSessao, gerarHash, requireUser, sha256 } from "@/lib/auth";
import { bancoConfigurado, db } from "@/lib/db";

const MAX_ERROS = 5; // bloqueio de 15 minutos após 5 erros seguidos

function voltar(modo: string, msg: string, tipo: "erro" | "ok" = "erro"): never {
  redirect(`/login?modo=${modo}&${tipo}=${encodeURIComponent(msg)}`);
}

function validarSenha(senha: string, conf: string) {
  if (senha.length < 10) return "Use uma senha com pelo menos 10 caracteres.";
  if (senha !== conf) return "As senhas não conferem.";
  return null;
}

export async function entrar(fd: FormData) {
  if (!bancoConfigurado()) voltar("entrar", "Banco de dados ainda não configurado.");
  const email = String(fd.get("email") || "").trim().toLowerCase();
  const senha = String(fd.get("senha") || "");
  const sql = db();

  const recentes = await sql<{ sucesso: boolean }[]>`
    select sucesso from public.tentativas_login
    where lower(email) = ${email} and em > now() - interval '15 minutes'
    order by em desc limit ${MAX_ERROS}`;
  if (recentes.length >= MAX_ERROS && recentes.every((r) => !r.sucesso)) {
    voltar("entrar", "Muitas tentativas. Aguarde 15 minutos e tente de novo.");
  }

  const [u] = await sql<{ id: string; senha_hash: string }[]>`
    select id, senha_hash from public.usuarios where lower(email) = ${email} and ativo`;
  const ok = u ? await conferirSenha(senha, u.senha_hash) : false;
  await sql`insert into public.tentativas_login(email, sucesso) values (${email}, ${ok})`;
  if (!u || !ok) voltar("entrar", "E-mail ou senha incorretos.");
  await criarSessao(u.id);
  redirect("/");
}

export async function primeiroAcesso(fd: FormData) {
  if (!bancoConfigurado()) voltar("primeiro", "Banco de dados ainda não configurado.");
  const nome = String(fd.get("nome") || "").trim();
  const email = String(fd.get("email") || "").trim().toLowerCase();
  const senha = String(fd.get("senha") || "");
  const erro = validarSenha(senha, String(fd.get("confirmacao") || ""));
  if (erro) voltar("primeiro", erro);
  const sql = db();

  const [conv] = await sql<{ escritorio_id: string | null; papel: string; usado_em: string | null }[]>`
    select escritorio_id, papel, usado_em from public.convites where lower(email) = ${email}`;
  if (!conv) voltar("primeiro", "Este e-mail não está autorizado a criar conta.");
  const [existe] = await sql`select 1 from public.usuarios where lower(email) = ${email}`;
  if (existe || conv.usado_em) voltar("entrar", "Este e-mail já tem conta. Entre com sua senha.");

  const hash = await gerarHash(senha);
  const userId = await sql.begin(async (tx) => {
    let esc = conv.escritorio_id;
    if (!esc) {
      const [e] = await tx<{ id: string }[]>`insert into public.escritorios(nome) values ('FR PERÍCIAS') returning id`;
      esc = e.id;
    }
    const [u] = await tx<{ id: string }[]>`
      insert into public.usuarios(email, nome, senha_hash) values (${email}, ${nome || null}, ${hash}) returning id`;
    await tx`insert into public.membros(escritorio_id, user_id, papel) values (${esc}, ${u.id}, ${conv.papel})`;
    await tx`update public.convites set usado_em = now(), escritorio_id = ${esc} where lower(email) = ${email}`;
    return u.id;
  });
  await criarSessao(userId as string);
  redirect("/");
}

export async function sair() {
  await encerrarSessao();
  redirect("/login");
}

/** Redefinição por link de uso único (gerado por um administrador na tela Equipe). */
export async function redefinirSenha(fd: FormData) {
  const token = String(fd.get("token") || "");
  const senha = String(fd.get("senha") || "");
  const erro = validarSenha(senha, String(fd.get("confirmacao") || ""));
  const volta = (m: string): never => redirect(`/redefinir-senha?t=${encodeURIComponent(token)}&erro=${encodeURIComponent(m)}`);
  if (erro) volta(erro);
  const sql = db();
  const [t] = await sql<{ user_id: string }[]>`
    select user_id from public.tokens_senha
    where token_hash = ${sha256(token)} and usado_em is null and expira_em > now()`;
  if (!t) volta("Link inválido ou expirado. Peça um novo link.");
  const hash = await gerarHash(senha);
  await sql.begin(async (tx) => {
    await tx`update public.usuarios set senha_hash = ${hash}, senha_alterada_em = now() where id = ${t.user_id}`;
    await tx`update public.tokens_senha set usado_em = now() where token_hash = ${sha256(token)}`;
    await tx`delete from public.sessoes where user_id = ${t.user_id}`;
  });
  voltar("entrar", "Senha alterada. Entre com a nova senha.", "ok");
}

export async function alterarMinhaSenha(fd: FormData) {
  const s = await requireUser();
  const atual = String(fd.get("atual") || "");
  const senha = String(fd.get("senha") || "");
  const erro = validarSenha(senha, String(fd.get("confirmacao") || ""));
  const volta = (m: string, tipo = "erro"): never => redirect(`/equipe?${tipo}=${encodeURIComponent(m)}`);
  if (erro) volta(erro);
  const [u] = await db()<{ senha_hash: string }[]>`select senha_hash from public.usuarios where id = ${s.userId}`;
  if (!u || !(await conferirSenha(atual, u.senha_hash))) volta("Senha atual incorreta.");
  await db()`update public.usuarios set senha_hash = ${await gerarHash(senha)}, senha_alterada_em = now() where id = ${s.userId}`;
  volta("Senha alterada.", "ok");
}
