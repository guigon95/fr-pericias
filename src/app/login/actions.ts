"use server";

import { createClient as createAdmin } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient, supabaseConfigurado, supabaseUrl } from "@/lib/supabase/server";

function voltar(modo: string, msg: string, tipo: "erro" | "ok" = "erro"): never {
  redirect(`/login?modo=${modo}&${tipo}=${encodeURIComponent(msg)}`);
}

export async function entrar(fd: FormData) {
  if (!supabaseConfigurado()) voltar("entrar", "Banco de dados ainda não configurado.");
  const email = String(fd.get("email") || "").trim();
  const senha = String(fd.get("senha") || "");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
  if (error) voltar("entrar", "E-mail ou senha incorretos.");
  redirect("/");
}

export async function primeiroAcesso(fd: FormData) {
  if (!supabaseConfigurado()) voltar("primeiro", "Banco de dados ainda não configurado.");
  const nome = String(fd.get("nome") || "").trim();
  const email = String(fd.get("email") || "").trim().toLowerCase();
  const senha = String(fd.get("senha") || "");
  const conf = String(fd.get("confirmacao") || "");
  if (senha.length < 10) voltar("primeiro", "Use uma senha com pelo menos 10 caracteres.");
  if (senha !== conf) voltar("primeiro", "As senhas não conferem.");

  const service = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  if (!service) voltar("primeiro", "Chave de serviço do Supabase ausente no servidor.");
  const admin = createAdmin(supabaseUrl(), service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await admin.auth.admin.createUser({
    email,
    password: senha,
    email_confirm: true,
    user_metadata: { nome },
  });
  if (error) {
    const msg = /database error|não autorizado/i.test(error.message)
      ? "Este e-mail não está autorizado a criar conta."
      : /already|registered|exists/i.test(error.message)
        ? "Este e-mail já tem conta. Use \"Entrar\"."
        : "Não foi possível criar a conta.";
    voltar("primeiro", msg);
  }
  const supabase = await createClient();
  await supabase.auth.signInWithPassword({ email, password: senha });
  redirect("/");
}

export async function recuperarSenha(fd: FormData) {
  if (!supabaseConfigurado()) voltar("recuperar", "Banco de dados ainda não configurado.");
  const email = String(fd.get("email") || "").trim();
  const h = await headers();
  const origem = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${origem}/auth/confirm?next=/redefinir-senha` });
  voltar("entrar", "Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha.", "ok");
}

export async function sair() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function redefinirSenha(fd: FormData) {
  const senha = String(fd.get("senha") || "");
  if (senha.length < 10) redirect("/redefinir-senha?erro=" + encodeURIComponent("Use pelo menos 10 caracteres."));
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: senha });
  if (error) redirect("/redefinir-senha?erro=" + encodeURIComponent("Link expirado. Solicite outro."));
  redirect("/?ok=" + encodeURIComponent("Senha alterada."));
}
