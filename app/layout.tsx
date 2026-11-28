import type { Metadata } from "next";
import "./globals.css";
import "leaflet/dist/leaflet.css";
import "./dashboard.css";
import "./ponto.css";
import "./lembretes.css";
import "./demo-acesso.css";
import { DemoProvider } from "./demo";
export const metadata: Metadata = {
  title: "Rio Pulse · Operação e Ponto Vivo",
  description:
    "Demonstração de mobilidade do Rio: evidências, investigação e avisos aprovados pelo operador.",
};
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <link
          rel="preload"
          href="/fonts/inter-latin.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <script
          dangerouslySetInnerHTML={{
            __html:
              'try{document.documentElement.classList.toggle("dark",localStorage.getItem("rio-pulse-tema")==="dark")}catch{}',
          }}
        />
      </head>
      <body>
        <DemoProvider>{children}</DemoProvider>
      </body>
    </html>
  );
}
