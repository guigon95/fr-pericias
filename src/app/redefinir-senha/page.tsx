import { Aviso, Campo } from "@/components/ui";
import { redefinirSenha } from "../login/actions";

export const metadata = { title: "Redefinir senha" };

export default async function Redefinir({ searchParams }: { searchParams: Promise<{ t?: string; erro?: string }> }) {
  const sp = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center bg-navy-900 px-4">
      <form action={redefinirSenha} className="card w-full max-w-sm space-y-3 p-5">
        <h1 className="text-lg font-semibold text-navy-900">Nova senha</h1>
        {sp.erro && <Aviso>{sp.erro}</Aviso>}
        {!sp.t && <Aviso>Link incompleto. Peça um novo link de redefinição.</Aviso>}
        <input type="hidden" name="token" value={sp.t ?? ""} />
        <Campo label="Nova senha (mín. 10 caracteres)">
          <input name="senha" type="password" minLength={10} required className="input" autoComplete="new-password" />
        </Campo>
        <Campo label="Confirme a senha">
          <input name="confirmacao" type="password" minLength={10} required className="input" autoComplete="new-password" />
        </Campo>
        <button className="btn-primary w-full">Salvar</button>
      </form>
    </main>
  );
}
