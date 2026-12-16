import Link from "next/link";
import { Aviso, Campo } from "@/components/ui";
import { supabaseConfigurado } from "@/lib/supabase/server";
import { entrar, primeiroAcesso, recuperarSenha } from "./actions";

export const metadata = { title: "Entrar" };

export default async function Login({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const modo = sp.modo ?? "entrar";
  const configurado = supabaseConfigurado();

  return (
    <main className="flex min-h-screen items-center justify-center bg-navy-900 px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.svg" alt="" className="mx-auto h-14 w-14" />
          <h1 className="mt-3 text-xl font-semibold tracking-wide text-white">FR PERÍCIAS</h1>
          <p className="text-sm text-navy-200">Gestão Pericial</p>
        </div>
        <div className="card p-5">
          {!configurado && <Aviso tipo="info">O banco de dados ainda não foi conectado a este projeto.</Aviso>}
          {sp.erro && <Aviso>{sp.erro}</Aviso>}
          {sp.ok && <Aviso tipo="ok">{sp.ok}</Aviso>}

          {modo === "entrar" && (
            <form action={entrar} className="space-y-3">
              <Campo label="E-mail">
                <input name="email" type="email" autoComplete="email" required className="input" />
              </Campo>
              <Campo label="Senha">
                <input name="senha" type="password" autoComplete="current-password" required className="input" />
              </Campo>
              <button className="btn-primary w-full">Entrar</button>
              <div className="flex justify-between pt-1 text-xs">
                <Link href="/login?modo=recuperar" className="text-navy-600 hover:underline">Esqueci minha senha</Link>
                <Link href="/login?modo=primeiro" className="text-navy-600 hover:underline">Primeiro acesso</Link>
              </div>
            </form>
          )}

          {modo === "primeiro" && (
            <form action={primeiroAcesso} className="space-y-3">
              <p className="text-sm text-slate-600">Crie sua conta com o e-mail autorizado para este sistema.</p>
              <Campo label="Nome">
                <input name="nome" required className="input" autoComplete="name" />
              </Campo>
              <Campo label="E-mail">
                <input name="email" type="email" required className="input" autoComplete="email" />
              </Campo>
              <Campo label="Senha (mín. 10 caracteres)">
                <input name="senha" type="password" minLength={10} required className="input" autoComplete="new-password" />
              </Campo>
              <Campo label="Confirme a senha">
                <input name="confirmacao" type="password" minLength={10} required className="input" autoComplete="new-password" />
              </Campo>
              <button className="btn-primary w-full">Criar conta</button>
              <Link href="/login" className="block pt-1 text-center text-xs text-navy-600 hover:underline">Voltar</Link>
            </form>
          )}

          {modo === "recuperar" && (
            <form action={recuperarSenha} className="space-y-3">
              <p className="text-sm text-slate-600">Informe seu e-mail para receber o link de redefinição.</p>
              <Campo label="E-mail">
                <input name="email" type="email" required className="input" />
              </Campo>
              <button className="btn-primary w-full">Enviar link</button>
              <Link href="/login" className="block pt-1 text-center text-xs text-navy-600 hover:underline">Voltar</Link>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
