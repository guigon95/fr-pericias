// Aplica as migrações SQL de supabase/migrations no banco do Supabase.
// Roda antes do build (npm run build). Se não houver banco configurado, apenas avisa.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import postgres from "postgres";

const url =
  process.env.DATABASE_URL_UNPOOLED ||
  process.env.POSTGRES_URL_NON_POOLING ||
  process.env.DATABASE_URL ||
  process.env.POSTGRES_URL;

if (!url) {
  console.warn("[migrate] Nenhuma variável DATABASE_URL encontrada — migrações não aplicadas.");
  process.exit(0);
}

const sql = postgres(url, { prepare: false, max: 1, ssl: process.env.PGSSLMODE === "disable" ? false : "require", onnotice: () => {} });
const dir = path.join(process.cwd(), "db", "migrations");

try {
  await sql`create table if not exists public._migracoes (nome text primary key, aplicada_em timestamptz not null default now())`;
  const feitas = new Set((await sql`select nome from public._migracoes`).map((r) => r.nome));
  const arquivos = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
  for (const f of arquivos) {
    if (feitas.has(f)) continue;
    const conteudo = await readFile(path.join(dir, f), "utf8");
    console.log(`[migrate] aplicando ${f}`);
    await sql.begin(async (tx) => {
      await tx.unsafe(conteudo);
      await tx`insert into public._migracoes(nome) values (${f})`;
    });
  }
  // ADMIN_EMAILS: lista separada por vírgula. Todos entram no mesmo escritório, como administradores.
  const emails = (process.env.ADMIN_EMAILS || process.env.ADMIN_EMAIL || "")
    .split(/[,;\s]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (emails.length) {
    let [esc] = await sql`select id from public.escritorios order by criado_em limit 1`;
    if (!esc) [esc] = await sql`insert into public.escritorios(nome) values ('FR PERÍCIAS') returning id`;
    for (const email of emails) {
      await sql`insert into public.convites(email, papel, escritorio_id) values (${email}, 'admin', ${esc.id})
                on conflict (email) do update set escritorio_id = coalesce(public.convites.escritorio_id, excluded.escritorio_id)`;
    }
    console.log(`[migrate] ${emails.length} e-mail(s) autorizado(s)`);
  }
  console.log("[migrate] ok");
} catch (e) {
  console.error("[migrate] falhou:", e.message);
  process.exitCode = 1;
} finally {
  await sql.end({ timeout: 5 });
}
