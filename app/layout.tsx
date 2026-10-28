import type { Metadata } from "next";
import "./globals.css";
import { Sidebar } from "@/components/ui/Sidebar";
import { MobileNavbar } from "@/components/ui/MobileNavbar";
import { ThemeProvider } from "@/components/ui/ThemeProvider";

export const metadata: Metadata = {
  title: "ChessScout – Chess Game Analysis & Opponent Preparation",
  description:
    "Scout opponents on Lichess & Chess.com, replay games with Stockfish WASM, and train personal blunder puzzles.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full flex flex-col md:flex-row antialiased" style={{ background: "var(--bg-main)", color: "var(--text-primary)" }}>
        <ThemeProvider>
          <Sidebar />
          <div className="flex-1 flex flex-col min-w-0">
            <MobileNavbar />
            <main className="flex-1 overflow-y-auto">{children}</main>
          </div>
        </ThemeProvider>
      </body>
    </html>
  );
}
