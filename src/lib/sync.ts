import { aliasDatajud, consultarDatajud, digitos, type MovDatajud } from "./datajud";

export type ProcSync = {
  id: string;
  escritorio_id: string;
  numero: string;
  ultima_movimentacao_em: string | null;
};

export type Adaptador = {
  inserirMovs(p: ProcSync, movs: MovDatajud[]): Promise<number>;
  atualizar(id: string, patch: Record<string, unknown>): Promise<void>;
};

export type Resumo = { consultados: number; encontrados: number; novas: number; erros: string[] };

/** Consulta o Datajud (uma chamada por tribunal) e grava as movimentações novas. */
export async function sincronizar(processos: ProcSync[], db: Adaptador): Promise<Resumo> {
  const resumo: Resumo = { consultados: 0, encontrados: 0, novas: 0, erros: [] };
  const grupos = new Map<string, ProcSync[]>();
  for (const p of processos) {
    const a = aliasDatajud(p.numero);
    if (!a) {
      await db.atualizar(p.id, { datajud_erro: "Número fora do padrão CNJ (20 dígitos)", datajud_consultado_em: new Date().toISOString() });
      continue;
    }
    grupos.set(a, [...(grupos.get(a) ?? []), p]);
  }
  for (const [alias, lista] of grupos) {
    // lotes de 20 para não estourar o tempo de resposta
    for (let i = 0; i < lista.length; i += 20) {
      const lote = lista.slice(i, i + 20);
      resumo.consultados += lote.length;
      try {
        const res = await consultarDatajud(alias, lote.map((p) => p.numero));
        for (const p of lote) {
          const r = res.get(digitos(p.numero));
          const agora = new Date().toISOString();
          if (!r) {
            await db.atualizar(p.id, { datajud_consultado_em: agora, datajud_erro: "Não encontrado no Datajud (pode estar em segredo de justiça ou ainda não enviado pelo tribunal)" });
            continue;
          }
          resumo.encontrados++;
          const novas = await db.inserirMovs(p, r.movimentos);
          resumo.novas += novas;
          const ult = r.movimentos[0];
          const patch: Record<string, unknown> = {
            datajud_consultado_em: agora,
            datajud_erro: null,
            datajud_ultimo_movimento_em: ult?.dataHora ?? null,
          };
          if (ult && (!p.ultima_movimentacao_em || ult.dataHora.slice(0, 10) > p.ultima_movimentacao_em)) {
            patch.ultima_movimentacao = ult.descricao;
            patch.ultima_movimentacao_em = ult.dataHora.slice(0, 10);
          }
          await db.atualizar(p.id, patch);
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        resumo.erros.push(`${alias}: ${msg}`);
        for (const p of lote) await db.atualizar(p.id, { datajud_consultado_em: new Date().toISOString(), datajud_erro: msg.slice(0, 300) });
      }
    }
  }
  return resumo;
}
