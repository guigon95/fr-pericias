import { NextResponse, type NextRequest } from "next/server";
import postgres from "postgres";
import { sincronizar, type ProcSync } from "@/lib/sync";

export const maxDuration = 60;

// Executado diariamente pelo Vercel Cron (vercel.json). Consulta no Datajud todos os processos ativos.
export async function GET(request: NextRequest) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || request.headers.get("authorization") !== `Bearer ${segredo}`) {
    return NextResponse.json({ erro: "não autorizado" }, { status: 401 });
  }
  const url = process.env.POSTGRES_URL || process.env.POSTGRES_URL_NON_POOLING;
  if (!url) return NextResponse.json({ erro: "banco não configurado" }, { status: 500 });

  const sql = postgres(url, { prepare: false, max: 1, ssl: process.env.PGSSLMODE === "disable" ? false : "require" });
  try {
    const procs = await sql<ProcSync[]>`
      select id, escritorio_id, numero, to_char(ultima_movimentacao_em, 'YYYY-MM-DD') as ultima_movimentacao_em
      from public.processos
      where situacao <> 'encerrado'
      order by datajud_consultado_em nulls first
      limit 200`;
    const resumo = await sincronizar(procs, {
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
    });
    return NextResponse.json({ ok: true, ...resumo });
  } catch (e) {
    return NextResponse.json({ erro: e instanceof Error ? e.message : String(e) }, { status: 500 });
  } finally {
    await sql.end({ timeout: 5 });
  }
}
