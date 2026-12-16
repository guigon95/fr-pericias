"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarClock, FileText, FolderKanban, LayoutDashboard, LogOut, Users, Wallet } from "lucide-react";

const ITENS = [
  { href: "/", l: "Início", icon: LayoutDashboard },
  { href: "/processos", l: "Processos", icon: FolderKanban },
  { href: "/prazos", l: "Prazos", icon: CalendarClock },
  { href: "/honorarios", l: "Honorários", icon: Wallet },
  { href: "/documentos", l: "Documentos", icon: FileText },
];

function ativo(path: string, href: string) {
  return href === "/" ? path === "/" : path.startsWith(href);
}

export function Sidebar({ nome, sair }: { nome: string; sair: () => Promise<void> }) {
  const path = usePathname();
  return (
    <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col bg-navy-900 text-navy-100 md:flex">
      <div className="flex items-center gap-3 px-5 py-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon.svg" alt="" className="h-9 w-9" />
        <div>
          <div className="text-sm font-semibold tracking-wide text-white">FR PERÍCIAS</div>
          <div className="text-xs text-navy-200">Gestão Pericial</div>
        </div>
      </div>
      <nav className="flex-1 space-y-1 px-3">
        {ITENS.map(({ href, l, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${ativo(path, href) ? "bg-navy-700 text-white" : "hover:bg-navy-800 hover:text-white"}`}
          >
            <Icon size={18} /> {l}
          </Link>
        ))}
      </nav>
      <div className="border-t border-navy-800 px-5 py-4 text-xs">
        <Link href="/equipe" className={`mb-2 flex items-center gap-2 ${path.startsWith("/equipe") ? "text-white" : "text-navy-200 hover:text-white"}`}>
          <Users size={14} /> Equipe e senha
        </Link>
        <div className="truncate text-navy-200">{nome}</div>
        <form action={sair}>
          <button className="mt-2 flex items-center gap-2 text-navy-200 hover:text-white">
            <LogOut size={14} /> Sair
          </button>
        </form>
      </div>
    </aside>
  );
}

export function BottomNav() {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
      {ITENS.map(({ href, l, icon: Icon }) => (
        <Link key={href} href={href} className={`flex flex-col items-center gap-0.5 py-2 text-[11px] ${ativo(path, href) ? "text-navy-700" : "text-slate-400"}`}>
          <Icon size={20} />
          {l}
        </Link>
      ))}
    </nav>
  );
}
