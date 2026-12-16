import "server-only";
import postgres from "postgres";

// Conexão com o Postgres (Neon). Datas viram texto "AAAA-MM-DD", timestamps viram ISO e numéricos viram number.
function criar() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) throw new Error("Banco de dados não configurado (DATABASE_URL).");
  return postgres(url, {
    prepare: false,
    max: 3,
    idle_timeout: 20,
    ssl: process.env.PGSSLMODE === "disable" ? false : "require",
    onnotice: () => {},
    types: {
      date: { to: 1082, from: [1082], serialize: (x: string) => x, parse: (x: string) => x },
      timestamptz: {
        to: 1184,
        from: [1114, 1184],
        serialize: (x: string | Date) => (x instanceof Date ? x.toISOString() : x),
        parse: (x: string) => new Date(x.includes("T") || x.includes("+") ? x : x + "Z").toISOString(),
      },
      numeric: { to: 1700, from: [1700], serialize: (x: number) => String(x), parse: (x: string) => Number(x) },
    },
  });
}

type Sql = ReturnType<typeof criar>;
const g = globalThis as unknown as { __frSql?: Sql };

export function bancoConfigurado() {
  return Boolean(process.env.DATABASE_URL || process.env.POSTGRES_URL);
}

export function db(): Sql {
  if (!g.__frSql) g.__frSql = criar();
  return g.__frSql;
}

/** Executa gravações numa transação, registrando o usuário para o log de auditoria. */
export async function comUsuario<T>(userId: string, fn: (tx: postgres.TransactionSql) => Promise<T>): Promise<T> {
  return (await db().begin(async (tx) => {
    await tx`select set_config('app.user_id', ${userId}, true)`;
    return fn(tx);
  })) as T;
}
