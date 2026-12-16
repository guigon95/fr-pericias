// Integração com a API Pública do Datajud (CNJ).
// Documentação: https://datajud-wiki.cnj.jus.br/api-publica/
// A chave pública é divulgada pelo CNJ e pode mudar; atualize DATAJUD_API_KEY se as consultas falharem com 401.

const CHAVE_PADRAO = "TXpyMllLSUJIOW84aDU4bldtY2M6ZnQxaTN0WkxRcENaanQzWU9aRGw2dw==";
const BASE = "https://api-publica.datajud.cnj.jus.br";

const UF_TJ: Record<string, string> = {
  "01": "tjac", "02": "tjal", "03": "tjap", "04": "tjam", "05": "tjba", "06": "tjce", "07": "tjdft",
  "08": "tjes", "09": "tjgo", "10": "tjma", "11": "tjmt", "12": "tjms", "13": "tjmg", "14": "tjpa",
  "15": "tjpb", "16": "tjpr", "17": "tjpe", "18": "tjpi", "19": "tjrj", "20": "tjrn", "21": "tjrs",
  "22": "tjro", "23": "tjrr", "24": "tjsc", "25": "tjse", "26": "tjsp", "27": "tjto",
};

export function digitos(numero: string) {
  return (numero || "").replace(/\D/g, "");
}

/** Descobre o endpoint do Datajud a partir do número CNJ (segmento J e tribunal TR). */
export function aliasDatajud(numero: string): string | null {
  const d = digitos(numero);
  if (d.length !== 20) return null;
  const j = d[13];
  const tr = d.slice(14, 16);
  if (j === "8") return UF_TJ[tr] ? `api_publica_${UF_TJ[tr]}` : null;
  if (j === "4") return `api_publica_trf${Number(tr)}`;
  if (j === "5") return `api_publica_trt${Number(tr)}`;
  return null;
}

export function siglaTribunalPeloNumero(numero: string): string | null {
  const a = aliasDatajud(numero);
  return a ? a.replace("api_publica_", "").toUpperCase() : null;
}

export type MovDatajud = { chave: string; dataHora: string; descricao: string; grau: string };
export type ProcessoDatajud = {
  numero: string;
  classe?: string;
  orgaoJulgador?: string;
  assuntos?: string;
  dataAjuizamento?: string;
  sistema?: string;
  atualizadoEm?: string;
  movimentos: MovDatajud[];
};

type Hit = {
  _source: {
    numeroProcesso: string;
    grau?: string;
    classe?: { nome?: string };
    orgaoJulgador?: { nome?: string };
    assuntos?: { nome?: string }[];
    dataAjuizamento?: string;
    sistema?: { nome?: string };
    dataHoraUltimaAtualizacao?: string;
    movimentos?: {
      codigo?: number;
      nome?: string;
      dataHora?: string;
      complementosTabelados?: { nome?: string; descricao?: string }[];
    }[];
  };
};

function ajuizamento(v?: string) {
  if (!v) return undefined;
  const m = /^(\d{4})(\d{2})(\d{2})/.exec(v);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : v.slice(0, 10);
}

/** Consulta vários processos do mesmo tribunal numa única chamada. */
export async function consultarDatajud(alias: string, numeros: string[]): Promise<Map<string, ProcessoDatajud>> {
  const chave = process.env.DATAJUD_API_KEY || CHAVE_PADRAO;
  const lista = [...new Set(numeros.map(digitos))];
  let resp: Response | null = null;
  // O Datajud às vezes recusa por sobrecarga (429/5xx): tenta de novo com espera crescente.
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    if (tentativa) await new Promise((r) => setTimeout(r, 2000 * tentativa));
    resp = await fetch(`${BASE}/${alias}/_search`, {
      method: "POST",
      headers: { Authorization: `APIKey ${chave}`, "Content-Type": "application/json" },
      body: JSON.stringify({ size: Math.max(10, lista.length * 4), query: { terms: { numeroProcesso: lista } } }),
      signal: AbortSignal.timeout(40_000),
      cache: "no-store",
    });
    if (resp.ok || (resp.status !== 429 && resp.status < 500)) break;
  }
  if (!resp || !resp.ok) {
    const st = resp?.status ?? 0;
    if (st === 401) throw new Error("Datajud recusou a chave pública (401). O CNJ pode ter trocado a chave; atualize DATAJUD_API_KEY.");
    if (st === 429 || st >= 500) throw new Error(`Datajud sobrecarregado no momento (${st}). Tente de novo em alguns minutos.`);
    throw new Error(`Datajud respondeu ${st}.`);
  }
  const json = (await resp.json()) as { hits?: { hits?: Hit[] } };
  const out = new Map<string, ProcessoDatajud>();
  for (const h of json.hits?.hits ?? []) {
    const s = h._source;
    const num = s.numeroProcesso;
    const grau = s.grau || "";
    const atual = out.get(num) ?? { numero: num, movimentos: [] };
    atual.classe ??= s.classe?.nome;
    atual.orgaoJulgador ??= s.orgaoJulgador?.nome;
    atual.assuntos ??= s.assuntos?.map((a) => a.nome).filter(Boolean).join("; ");
    atual.dataAjuizamento ??= ajuizamento(s.dataAjuizamento);
    atual.sistema ??= s.sistema?.nome;
    if (!atual.atualizadoEm || (s.dataHoraUltimaAtualizacao && s.dataHoraUltimaAtualizacao > atual.atualizadoEm)) {
      atual.atualizadoEm = s.dataHoraUltimaAtualizacao;
    }
    for (const m of s.movimentos ?? []) {
      if (!m.dataHora) continue;
      const comp = (m.complementosTabelados ?? []).map((c) => c.nome).filter(Boolean).join(", ");
      const nome = m.nome || `Movimento (código ${m.codigo ?? "?"})`;
      atual.movimentos.push({
        chave: `datajud|${grau}|${m.codigo ?? ""}|${m.dataHora}`,
        dataHora: m.dataHora,
        descricao: `${nome}${comp ? ` – ${comp}` : ""}${grau ? ` [${grau}]` : ""}`,
        grau,
      });
    }
    out.set(num, atual);
  }
  for (const p of out.values()) p.movimentos.sort((a, b) => b.dataHora.localeCompare(a.dataHora));
  return out;
}
