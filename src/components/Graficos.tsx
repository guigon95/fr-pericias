"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const AZUL = "#1e4a85";
const AZUL_CLARO = "#7fa6d9";
const VERDE = "#0f9f6e";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

export function GraficoBarras({ dados, chave = "valor", horizontal = false, moeda = false }: { dados: { nome: string; valor: number }[]; chave?: string; horizontal?: boolean; moeda?: boolean }) {
  if (!dados.length) return <p className="py-8 text-center text-sm text-slate-400">Sem dados ainda.</p>;
  const altura = horizontal ? Math.max(160, dados.length * 34) : 220;
  return (
    <ResponsiveContainer width="100%" height={altura}>
      <BarChart data={dados} layout={horizontal ? "vertical" : "horizontal"} margin={{ left: horizontal ? 8 : 0, right: 12, top: 8, bottom: 0 }}>
        <CartesianGrid stroke="#eef1f5" vertical={!horizontal} horizontal={horizontal ? false : true} />
        {horizontal ? (
          <>
            <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} tickFormatter={moeda ? brl : undefined} />
            <YAxis type="category" dataKey="nome" width={150} tick={{ fontSize: 11, fill: "#334155" }} axisLine={false} tickLine={false} />
          </>
        ) : (
          <>
            <XAxis dataKey="nome" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} width={moeda ? 72 : 30} tickFormatter={moeda ? brl : undefined} />
          </>
        )}
        <Tooltip cursor={{ fill: "#f1f5f9" }} formatter={(v) => (moeda ? brl(Number(v)) : String(v))} />
        <Bar isAnimationActive={false} dataKey={chave} name={moeda ? "Valor" : "Processos"} fill={AZUL} radius={horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]} maxBarSize={36} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function GraficoHonorarios({ dados }: { dados: { nome: string; recebido: number; aReceber: number }[] }) {
  if (!dados.length) return <p className="py-8 text-center text-sm text-slate-400">Sem dados ainda.</p>;
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={dados} margin={{ right: 12, top: 8 }}>
        <CartesianGrid stroke="#eef1f5" vertical={false} />
        <XAxis dataKey="nome" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} width={72} tickFormatter={brl} />
        <Tooltip cursor={{ fill: "#f1f5f9" }} formatter={(v) => brl(Number(v))} />
        <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
        <Bar isAnimationActive={false} dataKey="recebido" name="Recebido" stackId="a" fill={VERDE} maxBarSize={36} />
        <Bar isAnimationActive={false} dataKey="aReceber" name="A receber" stackId="a" fill={AZUL_CLARO} radius={[4, 4, 0, 0]} maxBarSize={36} />
      </BarChart>
    </ResponsiveContainer>
  );
}
