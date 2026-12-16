import { Aviso, Campo, Card, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { dataHora } from "@/lib/format";
import { alterarMinhaSenha } from "../../login/actions";
import { convidar, gerarLinkSenha, removerConvite } from "./actions";

export const metadata = { title: "Equipe e senha" };

const PAPEIS: Record<string, string> = { admin: "Administrador", colaborador: "Colaborador", leitura: "Somente leitura" };

export default async function Equipe({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const s = await requireUser();
  const sql = db();
  const [membros, convites] = await Promise.all([
    sql<{ id: string; nome: string | null; email: string; papel: string; criado_em: string; ultimo: string | null }[]>`
      select u.id, u.nome, u.email, m.papel, u.criado_em,
             (select max(criado_em) from public.sessoes x where x.user_id = u.id) as ultimo
      from public.membros m join public.usuarios u on u.id = m.user_id
      where m.escritorio_id = ${s.escritorioId} order by u.criado_em`,
    sql<{ email: string; papel: string; criado_em: string }[]>`
      select email, papel, criado_em from public.convites
      where escritorio_id = ${s.escritorioId} and usado_em is null order by criado_em`,
  ]);
  const admin = s.papel === "admin";

  return (
    <>
      <PageHeader titulo="Equipe e senha" sub={`Você entrou como ${s.email}`} />
      {sp.erro && <Aviso>{sp.erro}</Aviso>}
      {sp.ok && <Aviso tipo="ok">{sp.ok}</Aviso>}
      {sp.link && (
        <div className="mb-4 rounded-lg border border-navy-100 bg-white p-3">
          <div className="label">Link de redefinição (copie e envie)</div>
          <input readOnly value={sp.link} className="input font-mono text-xs" />
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card titulo="Pessoas com acesso">
          <ul className="divide-y divide-slate-100">
            {membros.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <div className="text-sm font-medium text-slate-900">{m.nome || m.email}</div>
                  <div className="text-xs text-slate-500">
                    {m.email} · {PAPEIS[m.papel] ?? m.papel} · último acesso {dataHora(m.ultimo)}
                  </div>
                </div>
                {admin && m.id !== s.userId && (
                  <form action={gerarLinkSenha}>
                    <input type="hidden" name="user_id" value={m.id} />
                    <button className="btn-secondary text-xs">Gerar link de nova senha</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
          {convites.length > 0 && (
            <>
              <div className="label mt-4">Autorizados que ainda não criaram acesso</div>
              <ul className="divide-y divide-slate-100">
                {convites.map((c) => (
                  <li key={c.email} className="flex items-center justify-between gap-2 py-2 text-sm">
                    <span>
                      {c.email} <span className="text-xs text-slate-500">· {PAPEIS[c.papel] ?? c.papel}</span>
                    </span>
                    {admin && (
                      <form action={removerConvite}>
                        <input type="hidden" name="email" value={c.email} />
                        <button className="text-xs text-red-600 hover:underline">Remover</button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>

        <div className="space-y-4">
          <Card titulo="Alterar minha senha">
            <form action={alterarMinhaSenha} className="space-y-3">
              <Campo label="Senha atual">
                <input name="atual" type="password" required className="input" autoComplete="current-password" />
              </Campo>
              <Campo label="Nova senha (mín. 10 caracteres)">
                <input name="senha" type="password" minLength={10} required className="input" autoComplete="new-password" />
              </Campo>
              <Campo label="Confirme a nova senha">
                <input name="confirmacao" type="password" minLength={10} required className="input" autoComplete="new-password" />
              </Campo>
              <button className="btn-primary">Salvar nova senha</button>
            </form>
          </Card>
          {admin && (
            <Card titulo="Autorizar outra pessoa">
              <form action={convidar} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Campo label="E-mail" className="sm:col-span-2">
                  <input name="email" type="email" required className="input" />
                </Campo>
                <Campo label="Papel">
                  <select name="papel" className="input" defaultValue="colaborador">
                    <option value="admin">Administrador</option>
                    <option value="colaborador">Colaborador</option>
                    <option value="leitura">Somente leitura</option>
                  </select>
                </Campo>
                <div className="sm:col-span-3">
                  <button className="btn-primary">Autorizar</button>
                </div>
              </form>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
