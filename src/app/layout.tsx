import type { Metadata } from "next";
import { Roboto } from "next/font/google";
import { Suspense } from "react";
import { Header } from "@/components/header";
import { UserMenu } from "@/components/user-menu";
import "./globals.css";

const roboto = Roboto({
  variable: "--font-roboto",
  subsets: ["latin"],
  weight: ["300", "400", "500", "700"],
});

export const metadata: Metadata = {
  title: "Spliter Tibia — controle de farm",
  description: "Acumule seus loot splits e saiba quantos kk's você tem pra receber.",
};

// Aplica o tema salvo antes da pintura, para não piscar.
const themeScript = `try{var t=localStorage.getItem('theme')||'dark';document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme='dark'}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" data-theme="dark" className={`${roboto.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full flex flex-col">
        <Header
          userMenu={
            <Suspense fallback={null}>
              <UserMenu />
            </Suspense>
          }
        />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">{children}</main>
        <footer className="py-6 text-center text-xs text-onSurface/50">
          Spliter Tibia · imagens via TibiaWiki · visual inspirado no Exevo Pan
        </footer>
      </body>
    </html>
  );
}
