"use client";

import { useRef, useState, useTransition } from "react";
import { Search } from "lucide-react";
import { buscarNoDatajud, salvarProcesso } from "@/app/(app)/actions";
import { SITUACOES_PROCESSO, TIPOS_PERICIA } from "@/lib/constants";

type P = Record<string, unknown>;

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <fieldset className="card p-4">
      <legend className="px-1 text-sm font-semibold text-navy-900">{titulo}</legend>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">{children}</div>
    </fieldset>
  );
}

function C({ label, name, p, type = "text", full, area, placeholder }: { label: string; name: string; p: P; type?: string; full?: boolean; area?: boolean; placeholder?: string }) {
  const v = (p[name] as string | null | undefined) ?? "";
  return (
    <label className={`block ${full ? "md:col-span-2" : ""}`}>
      <span className="label">{label}</span>
      {area ? (
        <textarea name={name} defaultValue={v} rows={3} className="input" placeholder={placeholder} />
      ) : (
        <input name={name} type={type} defaultValue={v} className="input" placeholder={placeholder} />
      )}
    </label>
  );
}

export function ProcessoForm({ p = {}, tribunais }: { p?: P; tribunais: { sigla: string; nome: string }[] }) {
  const form = useRef<HTMLFormElement>(null);
  const [msg, setMsg] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const [pend, start] = useTransition();

  function set(name: string, valor: string | null | undefined, sobrescrever = false) {
    if (!valor || !form.current) return;
    const el = form.current.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement | null;
    if (el && (sobrescrever || !el.value)) el.value = valor;
  }

  function buscar() {
    const numero = (form.current?.elements.namedItem("numero") as HTMLInputElement)?.value ?? "";
    setMsg(null);
    start(async () => {
      const r = await buscarNoDatajud(numero);
      if ("erro" in r && r.erro) return setMsg({ tipo: "erro", texto: r.erro });
      if (!("tribunal" in r)) return;
      if (r.tribunal && tribunais.some((t) => t.sigla === r.tribunal)) set("tribunal", r.tribunal, true);
      set("classe", r.classe);
      set("vara", r.vara);
      set("assunto_pericia", r.assunto);
      if (r.ultima) {
        set("ultima_movimentacao", r.ultima.descricao, true);
        set("ultima_movimentacao_em", r.ultima.data, true);
      }
      setMsg({ tipo: "ok", texto: "Dados trazidos do Datajud. Confira antes de salvar." });
    });
  }

  return (
    <form ref={form} action={salvarProcesso} className="space-y-4">
      {typeof p.id === "string" && <input type="hidden" name="id" value={p.id} />}

      <Secao titulo="Identificação">
        <label className="block md:col-span-2">
          <span className="label">Número do processo *</span>
          <div className="flex gap-2">
            <input name="numero" required defaultValue={(p.numero as string) ?? ""} className="input" placeholder="0000000-00.0000.8.26.0000" />
            <button type="button" onClick={buscar} disabled={pend} className="btn-secondary shrink-0" title="Buscar dados no Datajud">
              <Search size={16} /> {pend ? "Buscando…" : "Datajud"}
            </button>
          </div>
          {msg && <p className={`mt-1 text-xs ${msg.tipo === "erro" ? "text-red-600" : "text-emerald-700"}`}>{msg.texto}</p>}
        </label>
        <label className="block">
          <span className="label">Tribunal *</span>
          <select name="tribunal" required defaultValue={(p.tribunal as string) ?? ""} className="input">
            <option value="">Selecione</option>
            {tribunais.map((t) => (
              <option key={t.sigla} value={t.sigla}>
                {t.sigla} – {t.nome}
              </option>
            ))}
          </select>
        </label>
        <C label="Comarca" name="comarca" p={p} />
        <C label="Vara judicial" name="vara" p={p} />
        <C label="Juiz responsável" name="juiz" p={p} />
        <C label="Classe processual" name="classe" p={p} />
        <C label="Área da perícia" name="area_pericia" p={p} placeholder="Ex.: engenharia mecânica" />
        <C label="Assunto da perícia" name="assunto_pericia" p={p} />
        <C label="Data da nomeação" name="data_nomeacao" type="date" p={p} />
      </Secao>

      <Secao titulo="Controle processual">
        <label className="block">
          <span className="label">Situação atual</span>
          <select name="situacao" defaultValue={(p.situacao as string) ?? "nomeado"} className="input">
            {SITUACOES_PROCESSO.map((s) => (
              <option key={s.v} value={s.v}>
                {s.l}
              </option>
            ))}
          </select>
        </label>
        <C label="Próxima providência" name="proxima_providencia" p={p} />
        <C label="Última movimentação conhecida" name="ultima_movimentacao" p={p} />
        <C label="Data da última movimentação" name="ultima_movimentacao_em" type="date" p={p} />
        <C label="Observações" name="observacoes" p={p} full area />
      </Secao>

      <Secao titulo="Partes envolvidas">
        <C label="Autor" name="autor" p={p} />
        <C label="Réu" name="reu" p={p} />
        <C label="Advogado do autor" name="advogado_autor" p={p} />
        <C label="Advogado do réu" name="advogado_reu" p={p} />
        <C label="Contatos relevantes (e-mails, telefones)" name="contatos" p={p} full area />
      </Secao>

      <Secao titulo="Informações periciais">
        <C label="Objeto da perícia" name="objeto" p={p} full area />
        <C label="Equipamento, veículo, máquina ou sistema" name="equipamento" p={p} />
        <C label="Fabricante" name="fabricante" p={p} />
        <C label="Modelo" name="modelo" p={p} />
        <C label="Ano" name="ano" p={p} />
        <C label="Nº de série / identificação" name="numero_serie" p={p} />
        <C label="Local da diligência" name="local_diligencia" p={p} />
        <label className="block">
          <span className="label">Tipo de perícia</span>
          <select name="tipo_pericia" defaultValue={(p.tipo_pericia as string) ?? ""} className="input">
            <option value="">—</option>
            {TIPOS_PERICIA.map((t) => (
              <option key={t.v} value={t.v}>
                {t.l}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 self-end pb-2 text-sm text-slate-700">
          <input type="checkbox" name="necessita_desmontagem" defaultChecked={Boolean(p.necessita_desmontagem)} className="h-4 w-4" />
          Necessita desmontagem
        </label>
        <C label="Instrumentos específicos" name="instrumentos" p={p} area />
        <C label="Documentos necessários" name="documentos_necessarios" p={p} area />
        <C label="Observações técnicas" name="observacoes_tecnicas" p={p} full area />
      </Secao>

      <div className="sticky bottom-16 flex justify-end gap-2 md:bottom-4">
        <button className="btn-primary shadow-lg">Salvar processo</button>
      </div>
    </form>
  );
}
