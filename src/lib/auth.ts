import "server-only";
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { bancoConfigurado, db } from "./db";

const scrypt = promisify(scryptCb) as (s: string, salt: Buffer, len: number, o: { N: number; r: number; p: number }) => Promise<Buffer>;
const PARAMS = { N: 16384, r: 8, p: 1 };
export const COOKIE = "fr_sessao";
const DURACAO_DIAS = 30;

export async function gerarHash(senha: string) {
  const salt = randomBytes(16);
  const h = await scrypt(senha, salt, 64, PARAMS);
  return `scrypt$${PARAMS.N}$${salt.toString("base64")}$${h.toString("base64")}`;
}

export async function conferirSenha(senha: string, armazenado: string) {
  const [alg, n, saltB64, hashB64] = armazenado.split("$");
  if (alg !== "scrypt") return false;
  const esperado = Buffer.from(hashB64, "base64");
  const h = await scrypt(senha, Buffer.from(saltB64, "base64"), esperado.length, { ...PARAMS, N: Number(n) });
  return timingSafeEqual(h, esperado);
}

export function sha256(v: string) {
  return createHash("sha256").update(v).digest("hex");
}

export function novoToken() {
  return randomBytes(32).toString("base64url");
}

export async function criarSessao(userId: string) {
  const token = novoToken();
  const h = await headers();
  await db()`
    insert into public.sessoes(token_hash, user_id, expira_em, user_agent)
    values (${sha256(token)}, ${userId}, now() + ${DURACAO_DIAS + " days"}::interval, ${h.get("user-agent")?.slice(0, 200) ?? null})`;
  const c = await cookies();
  c.set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DURACAO_DIAS * 86400,
  });
}

export async function encerrarSessao() {
  const c = await cookies();
  const t = c.get(COOKIE)?.value;
  if (t && bancoConfigurado()) await db()`delete from public.sessoes where token_hash = ${sha256(t)}`;
  c.delete(COOKIE);
}

export type Sessao = { userId: string; email: string; nome: string | null; escritorioId: string; papel: string };

export async function sessaoAtual(): Promise<Sessao | null> {
  if (!bancoConfigurado()) return null;
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t) return null;
  const [s] = await db()<Sessao[]>`
    select u.id as "userId", u.email, u.nome, m.escritorio_id as "escritorioId", m.papel
    from public.sessoes s
    join public.usuarios u on u.id = s.user_id and u.ativo
    join public.membros m on m.user_id = u.id
    where s.token_hash = ${sha256(t)} and s.expira_em > now()
    order by m.criado_em
    limit 1`;
  return s ?? null;
}

/** Usuário autenticado; redireciona para o login se não houver sessão válida. */
export async function requireUser(): Promise<Sessao> {
  const s = await sessaoAtual();
  if (!s) redirect("/login");
  return s;
}

export async function requireEditor(): Promise<Sessao> {
  const s = await requireUser();
  if (s.papel === "leitura") throw new Error("Seu acesso é somente leitura.");
  return s;
}
