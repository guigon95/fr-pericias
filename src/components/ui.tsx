import Link from "next/link";
import type { ReactNode } from "react";
import type { Sinal } from "@/lib/format";

export function PageHeader({ titulo, sub, acoes }: { titulo: string; sub?: ReactNode; acoes?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold text-navy-900 md:text-2xl">{titulo}</h1>
        {sub && <p className="mt-0.5 text-sm text-slate-500">{sub}</p>}
      </div>
      {acoes && <div className="flex flex-wrap gap-2">{acoes}</div>}
    </div>
  );
}

export function Card({ titulo, acoes, children, className = "" }: { titulo?: ReactNode; acoes?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card ${className}`}>
      {(titulo || acoes) && (
        <header className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
          <h2 className="text-sm font-semibold text-navy-900">{titulo}</h2>
          {acoes}
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function Badge({ children, cor = "bg-slate-100 text-slate-700" }: { children: ReactNode; cor?: string }) {
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${cor}`}>{children}</span>;
}

const CORES_SINAL: Record<Sinal, string> = {
  verde: "bg-emerald-500",
  amarelo: "bg-amber-400",
  vermelho: "bg-red-500",
  cinza: "bg-slate-300",
  azul: "bg-navy-500",
};
export function Sinaleiro({ sinal }: { sinal: Sinal }) {
  return <span className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${CORES_SINAL[sinal]}`} aria-hidden />;
}

export function Vazio({ children }: { children: ReactNode }) {
  return <p className="py-6 text-center text-sm text-slate-400">{children}</p>;
}

export function Campo({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

export function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className="mt-0.5 whitespace-pre-wrap text-sm text-slate-800">{children || "—"}</dd>
    </div>
  );
}

export function Select({ name, opcoes, defaultValue, vazio, required }: { name: string; opcoes: readonly { v: string; l: string }[]; defaultValue?: string | null; vazio?: string; required?: boolean }) {
  return (
    <select name={name} defaultValue={defaultValue ?? ""} className="input" required={required}>
      {vazio !== undefined && <option value="">{vazio}</option>}
      {opcoes.map((o) => (
        <option key={o.v} value={o.v}>
          {o.l}
        </option>
      ))}
    </select>
  );
}

export function Aviso({ tipo = "erro", children }: { tipo?: "erro" | "ok" | "info"; children: ReactNode }) {
  const cor = tipo === "erro" ? "border-red-200 bg-red-50 text-red-800" : tipo === "ok" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-navy-100 bg-navy-50 text-navy-800";
  return <div className={`mb-4 rounded-lg border px-3 py-2 text-sm ${cor}`}>{children}</div>;
}

export function LinkBtn({ href, children, variante = "primary" }: { href: string; children: ReactNode; variante?: "primary" | "secondary" }) {
  return (
    <Link href={href} className={variante === "primary" ? "btn-primary" : "btn-secondary"}>
      {children}
    </Link>
  );
}
