import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { LanguageProvider } from "@/components/LanguageProvider";

export const metadata: Metadata = {
  title: "LAN / ЛАН — Enterprise Agro-OS",
  description: "Production Multi-Tenant Agro-ERP SaaS Platform",
  manifest: "/manifest.json",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="uk">
      <body className="antialiased selection:bg-volt selection:text-obsidian">
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}
