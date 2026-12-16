import "server-only";
import type postgres from "postgres";
import type { Adaptador } from "./sync";

type Sql = postgres.Sql | postgres.TransactionSql;

/** Grava o resultado da consulta ao Datajud direto no Postgres. */
export function adaptadorSql(sql: Sql): Adaptador {
  return {
    async inserirMovs(p, movs) {
      if (!movs.length) return 0;
      const linhas = movs.map((m) => ({
        escritorio_id: p.escritorio_id,
        processo_id: p.id,
        data: m.dataHora,
        tipo: "outro",
        descricao: m.descricao,
        origem: "datajud",
        chave_externa: m.chave,
      }));
      const r = await sql`
        insert into public.movimentacoes ${sql(linhas, "escritorio_id", "processo_id", "data", "tipo", "descricao", "origem", "chave_externa")}
        on conflict (processo_id, chave_externa) do nothing
        returning id`;
      return r.length;
    },
    async atualizar(id, patch) {
      const cols = Object.keys(patch);
      if (!cols.length) return;
      await sql`update public.processos set ${sql(patch as Record<string, string | null>, ...cols)} where id = ${id}`;
    },
  };
}
