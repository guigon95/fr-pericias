const TZ = "America/Sao_Paulo";

export function hojeISO() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
}

export function somarDias(iso: string, dias: number) {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

export function diasAte(iso: string | null | undefined) {
  if (!iso) return null;
  const a = new Date(hojeISO() + "T12:00:00Z").getTime();
  const b = new Date(iso.slice(0, 10) + "T12:00:00Z").getTime();
  return Math.round((b - a) / 86400000);
}

export function data(v: string | null | undefined) {
  if (!v) return "—";
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
    const [y, m, d] = v.split("-");
    return `${d}/${m}/${y}`;
  }
  return new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, dateStyle: "short" }).format(new Date(v));
}

export function dataHora(v: string | null | undefined) {
  if (!v) return "—";
  return new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, dateStyle: "short", timeStyle: "short" }).format(new Date(v));
}

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export function moeda(v: number | string | null | undefined) {
  if (v === null || v === undefined || v === "") return "—";
  return brl.format(Number(v));
}

/** Formata um número CNJ (20 dígitos) como NNNNNNN-DD.AAAA.J.TR.OOOO */
export function numeroCNJ(v: string) {
  const d = (v || "").replace(/\D/g, "");
  if (d.length !== 20) return v;
  return `${d.slice(0, 7)}-${d.slice(7, 9)}.${d.slice(9, 13)}.${d.slice(13, 14)}.${d.slice(14, 16)}.${d.slice(16)}`;
}

export type Sinal = "verde" | "amarelo" | "vermelho" | "cinza" | "azul";
export function sinalPrazo(vencimento: string | null, situacao: string, diasAlerta = 5): Sinal {
  if (situacao === "concluida" || situacao === "cancelada") return "verde";
  const d = diasAte(vencimento);
  if (d === null) return "cinza";
  if (d < 0) return "vermelho";
  if (d <= diasAlerta) return "amarelo";
  return "azul";
}
