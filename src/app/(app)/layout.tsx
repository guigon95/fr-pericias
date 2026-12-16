import Link from "next/link";
import { BottomNav, Sidebar } from "@/components/Nav";
import { requireUser } from "@/lib/auth";
import { sair } from "../login/actions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const s = await requireUser();
  const nome = s.nome || s.email;

  return (
    <div className="min-h-screen">
      <Sidebar nome={nome} sair={sair} />
      <header className="sticky top-0 z-10 flex items-center justify-between bg-navy-900 px-4 py-3 md:hidden">
        <div className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.svg" alt="" className="h-7 w-7" />
          <span className="text-sm font-semibold tracking-wide text-white">FR PERÍCIAS</span>
        </div>
        <div className="flex items-center gap-4 text-xs text-navy-200">
          <Link href="/equipe">Equipe</Link>
          <form action={sair}>
            <button>Sair</button>
          </form>
        </div>
      </header>
      <main className="px-4 pb-24 pt-5 md:ml-60 md:px-8 md:pb-10 md:pt-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
      <BottomNav />
    </div>
  );
}
