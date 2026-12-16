import { NextResponse, type NextRequest } from "next/server";

// Barreira rápida: sem cookie de sessão, vai para o login. A validação completa acontece no servidor (lib/auth).
export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const publica = path.startsWith("/login") || path.startsWith("/redefinir-senha") || path.startsWith("/api/cron");
  if (publica || request.cookies.has("fr_sessao")) return NextResponse.next();
  const dest = request.nextUrl.clone();
  dest.pathname = "/login";
  dest.search = "";
  return NextResponse.redirect(dest);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon|apple-icon|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|webp)$).*)"],
};
