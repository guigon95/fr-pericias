"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";
import { registrarDocumento } from "@/app/(app)/actions";
import { CATEGORIAS_DOC, TIPOS_DOC } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";

const ACEITOS = ".pdf,.docx,.doc,.xlsx,.xls,.jpg,.jpeg,.png,.heic,.mp4,.mov,.txt";

function limpar(nome: string) {
  return nome.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w.\-]+/g, "_").slice(-120);
}

export function UploadDocumento(props: {
  url: string;
  chave: string;
  escritorioId: string;
  processoId: string;
  grupos: { grupo_id: string; nome: string; versao: number }[];
}) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [estado, setEstado] = useState<{ enviando: boolean; msg?: string; erro?: boolean }>({ enviando: false });

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const arquivos = (fd.getAll("arquivo") as File[]).filter((f) => f.size > 0);
    if (!arquivos.length) return setEstado({ enviando: false, msg: "Escolha um arquivo.", erro: true });
    setEstado({ enviando: true, msg: "Enviando…" });
    const supabase = createClient(props.url, props.chave);
    const grupo = (fd.get("grupo_id") as string) || null;
    let ok = 0;
    for (const f of arquivos) {
      const caminho = `${props.escritorioId}/${props.processoId}/${crypto.randomUUID()}-${limpar(f.name)}`;
      const up = await supabase.storage.from("documentos").upload(caminho, f, { contentType: f.type || undefined, upsert: false });
      if (up.error) {
        setEstado({ enviando: false, msg: `Falha ao enviar ${f.name}: ${up.error.message}`, erro: true });
        return;
      }
      const r = await registrarDocumento({
        processo_id: props.processoId,
        escritorio_id: props.escritorioId,
        caminho,
        nome: f.name,
        mime: f.type,
        tamanho: f.size,
        tipo_documento: String(fd.get("tipo_documento") || "outro"),
        categoria: String(fd.get("categoria") || "recebido"),
        observacoes: (fd.get("observacoes") as string) || null,
        grupo_id: arquivos.length === 1 ? grupo : null,
      });
      if ("erro" in r && r.erro) {
        setEstado({ enviando: false, msg: `Falha ao registrar ${f.name}: ${r.erro}`, erro: true });
        return;
      }
      ok++;
    }
    form.current?.reset();
    setEstado({ enviando: false, msg: `${ok} arquivo(s) enviado(s).` });
    router.refresh();
  }

  return (
    <form ref={form} onSubmit={enviar} className="grid grid-cols-1 gap-3 md:grid-cols-4">
      <label className="block md:col-span-4">
        <span className="label">Arquivo(s) – PDF, DOCX, XLSX, JPG, PNG, vídeo (até 50 MB cada)</span>
        <input name="arquivo" type="file" multiple accept={ACEITOS} className="input file:mr-3 file:rounded-md file:border-0 file:bg-navy-50 file:px-3 file:py-1 file:text-navy-700" />
      </label>
      <label className="block">
        <span className="label">Tipo</span>
        <select name="tipo_documento" className="input" defaultValue="outro">
          {TIPOS_DOC.map((t) => (
            <option key={t.v} value={t.v}>{t.l}</option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="label">Categoria</span>
        <select name="categoria" className="input" defaultValue="recebido">
          {CATEGORIAS_DOC.filter((c) => c.v !== "substituido").map((t) => (
            <option key={t.v} value={t.v}>{t.l}</option>
          ))}
        </select>
      </label>
      <label className="block md:col-span-2">
        <span className="label">Nova versão de (opcional)</span>
        <select name="grupo_id" className="input" defaultValue="">
          <option value="">— documento novo —</option>
          {props.grupos.map((g) => (
            <option key={g.grupo_id} value={g.grupo_id}>{g.nome} (v{g.versao})</option>
          ))}
        </select>
      </label>
      <label className="block md:col-span-3">
        <span className="label">Observações</span>
        <input name="observacoes" className="input" />
      </label>
      <div className="flex items-end justify-end">
        <button disabled={estado.enviando} className="btn-primary w-full md:w-auto">
          <Upload size={16} /> {estado.enviando ? "Enviando…" : "Enviar"}
        </button>
      </div>
      {estado.msg && <p className={`text-sm md:col-span-4 ${estado.erro ? "text-red-600" : "text-emerald-700"}`}>{estado.msg}</p>}
    </form>
  );
}
