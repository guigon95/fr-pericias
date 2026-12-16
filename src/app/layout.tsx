import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "FR PERÍCIAS – Gestão Pericial", template: "%s · FR PERÍCIAS" },
  description: "Sistema de gestão de perícias judiciais",
  appleWebApp: { capable: true, title: "FR Perícias", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#0b1f3a",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
