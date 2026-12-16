import { NextResponse, type NextRequest } from "next/server";
import { bancoConfigurado, db } from "@/lib/db";
import { sincronizar, type ProcSync } from "@/lib/sync";
import { adaptadorSql } from "@/lib/sync-sql";

export const maxDuration = 60;

// Executado diariamente pelo Vercel Cron (vercel.json). Consulta no Datajud todos os processos ativos.
export async function GET(request: NextRequest) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || request.headers.get("authorization") !== `Bearer ${segredo}`) {
    return NextResponse.json({ erro: "não autorizado" }, { status: 401 });
  }
  if (!bancoConfigurado()) return NextResponse.json({ erro: "banco não configurado" }, { status: 500 });
  try {
    const sql = db();
    const procs = await sql<ProcSync[]>`
      select id, escritorio_id, numero, ultima_movimentacao_em
      from public.processos
      where situacao <> 'encerrado'
      order by datajud_consultado_em nulls first
      limit 200`;
    const resumo = await sincronizar(procs, adaptadorSql(sql));
    return NextResponse.json({ ok: true, ...resumo });
  } catch (e) {
    return NextResponse.json({ erro: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
