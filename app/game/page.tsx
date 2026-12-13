"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { AlertCircle, FileText, Link2, Cpu } from "lucide-react";
import type { GameMetadata } from "@/components/board/GameReviewBoard";
import { Chess } from "chess.js";

const GameReviewBoard = dynamic(
  () => import("@/components/board/GameReviewBoard").then((m) => m.GameReviewBoard),
  { ssr: false }
);

const DEMO_PGN = `[Event "Live Chess"]
[Site "Chess.com"]
[Date "2021.10.29"]
[White "SeeSusi"]
[Black "markus2832"]
[Result "0-1"]
[WhiteElo "812"]
[BlackElo "743"]
[ECO "C50"]
[Opening "Italian Game: Giuoco Piano"]
[TimeControl "600"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. d3 Nf6 5. Nc3 d6 6. Bg5 Bg4 7. Nd5 Nd4 8. Nxf6+ gxf6 9. Bh4 Bxf3 10. gxf3 Qe7 11. c3 Ne6 12. Qb3 O-O-O 13. O-O-O Rhg8 14. Rhg1 Rg6 15. Rxg6 fxg6 16. Bxe6+ Kb8 17. Bd5 c6 18. Bxc6 g5 19. Bg3 h5 20. h4 gxh4 21. Bxh4 Bxf2 22. Bxf2 h4 23. Bxh4 Rh8 24. Bxf6 0-1`;

function parsePgnMetadata(pgn: string): Partial<GameMetadata> {
  try {
    const chess = new Chess();
    chess.loadPgn(pgn);
    const header = chess.header();
    const result = (header.Result || "") as "1-0" | "0-1" | "1/2-1/2";
    const tc = header.TimeControl;
    const tcLabel = tc
      ? (() => {
          const secs = parseInt(tc.split("+")[0]);
          const inc = parseInt(tc.split("+")[1] || "0");
          return isNaN(secs) ? tc : `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}${inc > 0 ? `+${inc}` : ""}`;
        })()
      : undefined;

    return {
      white: { name: header.White || "White", rating: parseInt(header.WhiteElo || "0") || undefined },
      black: { name: header.Black || "Black", rating: parseInt(header.BlackElo || "0") || undefined },
      result: ["1-0", "0-1", "1/2-1/2"].includes(result) ? result : "1/2-1/2",
      eco: header.ECO ?? undefined,
      openingName: header.Opening ?? header.Variant ?? undefined,
      event: header.Event ?? undefined,
      date: header.Date?.replace(/\./g, "-") ?? undefined,
      timeControl: tcLabel,
    };
  } catch {
    return {};
  }
}

export default function GamePage() {
  const [pgn, setPgn] = useState(DEMO_PGN);
  // Text in the PGN box; only applied after typing pauses so the engine isn't restarted per keystroke
  const [draftPgn, setDraftPgn] = useState(DEMO_PGN);
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPgnInput, setShowPgnInput] = useState(false);
  const [metadata, setMetadata] = useState<Partial<GameMetadata>>(parsePgnMetadata(DEMO_PGN));

  async function handleLoadUrl() {
    if (!url.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const lichessMatch = url.match(/lichess\.org\/([a-zA-Z0-9]{8})/);
      if (lichessMatch) {
        const gameId = lichessMatch[1];
        const res = await fetch(
          `https://lichess.org/game/export/${gameId}?clocks=false&evals=false&opening=true`,
          { headers: { Accept: "application/x-chess-pgn" } }
        );
        if (!res.ok) throw new Error("Could not fetch game from Lichess");
        const text = await res.text();
        loadPgn(text);
        return;
      }

      const chesscomMatch = url.match(/chess\.com\/(?:analysis\/)?game\/(?:live|daily)\/(\d+)/);
      if (chesscomMatch) {
        const gameId = chesscomMatch[1];
        const res = await fetch(`https://api.chess.com/pub/game/${gameId}/pgn`);
        if (!res.ok) throw new Error("Could not fetch game from Chess.com");
        const text = await res.text();
        loadPgn(text);
        return;
      }

      throw new Error("Enter a valid Lichess or Chess.com game URL");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  function loadPgn(text: string) {
    setPgn(text);
    setDraftPgn(text);
    setMetadata(parsePgnMetadata(text));
  }

  useEffect(() => {
    if (draftPgn === pgn) return;
    const t = setTimeout(() => {
      setPgn(draftPgn);
      setMetadata(parsePgnMetadata(draftPgn));
    }, 700);
    return () => clearTimeout(t);
  }, [draftPgn, pgn]);

  return (
    <div className="p-4 lg:p-8 max-w-[1400px] mx-auto">
      {/* Header & Load Bar */}
      <div className="bg-[#262421] rounded-xl p-4 border border-[#38352f] mb-6 flex flex-col md:flex-row items-center justify-between gap-4 shadow-lg">
        <div>
          <h1 className="text-xl font-black text-white flex items-center gap-2">
            <span className="w-6 h-6 rounded bg-[#81b64c] flex items-center justify-center text-xs text-white font-black">★</span>
            Game Review & Engine Evaluation
          </h1>
          <p className="text-xs text-[#8b8987] mt-0.5">
            Move-by-move Stockfish evaluation, accuracy scores, best-move arrows, and auto-play.
            Use ← → to navigate · Space to auto-play.
          </p>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <div className="relative flex-1 md:w-80">
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleLoadUrl()}
              placeholder="Paste Lichess or Chess.com game URL…"
              aria-label="Game URL from Lichess or Chess.com"
              className="w-full bg-[#21201d] border border-[#38352f] px-3 py-2 rounded-lg text-xs text-white placeholder-[#8b8987] outline-none focus:border-[#81b64c]"
            />
          </div>
          <button
            onClick={handleLoadUrl}
            disabled={loading || !url.trim()}
            className="px-4 py-2 chess-btn-green text-xs font-bold disabled:opacity-50 shrink-0 flex items-center gap-1.5"
          >
            <Link2 size={13} />
            {loading ? "Loading…" : "Load"}
          </button>
          <button
            onClick={() => setShowPgnInput(!showPgnInput)}
            className="p-2 chess-btn-dark text-xs shrink-0"
            title="Paste raw PGN"
          >
            <FileText size={15} />
          </button>
        </div>
      </div>

      {showPgnInput && (
        <div className="bg-[#262421] rounded-xl p-4 border border-[#38352f] mb-6">
          <div className="text-xs font-bold text-white mb-2">Paste Custom PGN</div>
          <textarea
            value={draftPgn}
            onChange={(e) => setDraftPgn(e.target.value)}
            rows={5}
            className="w-full bg-[#21201d] border border-[#38352f] rounded-lg p-2.5 text-xs text-white font-mono outline-none focus:border-[#81b64c]"
          />
        </div>
      )}

      {!url && !showPgnInput && (
        <div className="mb-4 px-1 flex flex-wrap gap-3 text-[11px] text-[#8b8987]">
          <span className="font-semibold text-[#c3c1be]">Quick start:</span>
          {[
            { label: "Lichess example", url: "https://lichess.org/study/jNNX1qKV" },
            { label: "Paste PGN →", action: "pgn" },
          ].map((item) =>
            "action" in item ? (
              <button
                key={item.label}
                onClick={() => setShowPgnInput(true)}
                className="underline underline-offset-2 hover:text-white transition-colors"
              >
                {item.label}
              </button>
            ) : null
          )}
          <span>· Supports Lichess & Chess.com game links</span>
        </div>
      )}

      {error && (
        <div className="mb-6 p-3 bg-[#fa412d]/10 border border-[#fa412d]/30 rounded-lg flex items-center gap-2 text-xs text-[#fa412d]">
          <AlertCircle size={15} />
          <span>{error}</span>
        </div>
      )}

      {/* key: a new game remounts the board, resetting navigation and restarting the engine review */}
      <GameReviewBoard key={pgn} pgn={pgn} metadata={metadata} />
    </div>
  );
}
