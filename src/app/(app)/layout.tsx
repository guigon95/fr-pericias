import { BottomNav, Sidebar } from "@/components/Nav";
import { requireUser } from "@/lib/supabase/server";
import { sair } from "../login/actions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user } = await requireUser();
  const { data: membro } = await supabase.from("membros").select("nome").eq("user_id", user.id).maybeSingle();
  const nome = membro?.nome || user.email || "";

  return (
    <div className="min-h-screen">
      <Sidebar nome={nome} sair={sair} />
      <header className="sticky top-0 z-10 flex items-center justify-between bg-navy-900 px-4 py-3 md:hidden">
        <div className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.svg" alt="" className="h-7 w-7" />
          <span className="text-sm font-semibold tracking-wide text-white">FR PERÍCIAS</span>
        </div>
        <form action={sair}>
          <button className="text-xs text-navy-200">Sair</button>
        </form>
      </header>
      <main className="px-4 pb-24 pt-5 md:ml-60 md:px-8 md:pb-10 md:pt-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
      <BottomNav />
    </div>
  );
}
