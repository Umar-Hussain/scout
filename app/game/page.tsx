"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { AlertCircle, Link2, FileText, Sparkles, Trophy, Download } from "lucide-react";

const GameReviewBoard = dynamic(
  () => import("@/components/board/GameReviewBoard").then((m) => m.GameReviewBoard),
  { ssr: false }
);

// Demonstration game matching screenshot #1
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

1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. d3 Nf6 5. Nc3 d6 6. Bg5 Bg4 7. Nd5 Nd4 8. Nxf6+ gxf6 9. Bh4 Bxf3 10. gxf3 Qe7 11. c3 Ne6 12. Qb3 O-O-O 13. O-O-O Rhg8 14. Rhg1 Rg6 15. Rxg6 fxg6 16. Bxe6+ Kb8 17. Bd5 c6 18. Bxc6 g5 19. Bg3 h5 20. h4 gxh4 21. Bxh4 Bxf2 22. Bxf2 h4 23. Bxh4 Rh8 24. Bxf6 0-1`;

export default function GamePage() {
  const [pgn, setPgn] = useState(DEMO_PGN);
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPgnInput, setShowPgnInput] = useState(false);

  async function handleLoadUrl() {
    if (!url.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const lichessMatch = url.match(/lichess\.org\/([a-zA-Z0-9]{8})/);
      if (lichessMatch) {
        const gameId = lichessMatch[1];
        const res = await fetch(`https://lichess.org/game/export/${gameId}?clocks=true&evals=false`);
        if (!res.ok) throw new Error("Could not fetch game from Lichess");
        const text = await res.text();
        setPgn(text);
        return;
      }

      const chesscomMatch = url.match(/chess\.com\/(?:analysis\/)?game\/(?:live|daily)\/(\d+)/);
      if (chesscomMatch) {
        const gameId = chesscomMatch[1];
        const res = await fetch(`https://api.chess.com/pub/game/${gameId}/pgn`);
        if (!res.ok) throw new Error("Could not fetch game from Chess.com");
        const text = await res.text();
        setPgn(text);
        return;
      }

      throw new Error("Enter a valid Lichess or Chess.com game URL");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="p-4 lg:p-8 max-w-[1400px] mx-auto">
      {/* Top Header & Quick Loader Bar */}
      <div className="bg-[#262421] rounded-xl p-4 border border-[#38352f] mb-6 flex flex-col md:flex-row items-center justify-between gap-4 shadow-lg">
        <div>
          <h1 className="text-xl font-black text-white flex items-center gap-2">
            <span className="w-6 h-6 rounded bg-[#81b64c] flex items-center justify-center text-xs text-white font-black">
              ★
            </span>
            Game Review & Engine Evaluation
          </h1>
          <p className="text-xs text-[#8b8987] mt-0.5">
            Instant move-by-move Stockfish evaluation, accuracy scores, and blunder highlights.
          </p>
          <div className="inline-flex items-center gap-1.5 mt-2 px-2 py-1 rounded-md bg-[#f0c15c]/10 border border-[#f0c15c]/30 text-[#f0c15c] text-[10px] font-bold uppercase tracking-wide">
            ⏳ Accuracy scores &amp; full review — Coming Soon
          </div>
        </div>

        {/* Input Bar */}
        <div className="flex items-center gap-2 w-full md:w-auto">
          <div className="relative flex-1 md:w-80">
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="Paste Lichess or Chess.com game URL..."
              className="w-full bg-[#21201d] border border-[#38352f] px-3 py-2 rounded-lg text-xs text-white placeholder-[#8b8987] outline-none focus:border-[#81b64c]"
            />
          </div>
          <button
            onClick={handleLoadUrl}
            disabled={loading || !url.trim()}
            className="px-4 py-2 chess-btn-green text-xs font-bold disabled:opacity-50 shrink-0"
          >
            {loading ? "Loading..." : "Load Game"}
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
            value={pgn}
            onChange={(e) => setPgn(e.target.value)}
            rows={5}
            className="w-full bg-[#21201d] border border-[#38352f] rounded-lg p-2.5 text-xs text-white font-mono outline-none"
          />
        </div>
      )}

      {error && (
        <div className="mb-6 p-3 bg-[#fa412d]/10 border border-[#fa412d]/30 rounded-lg flex items-center gap-2 text-xs text-[#fa412d]">
          <AlertCircle size={15} />
          <span>{error}</span>
        </div>
      )}

      {/* Main Review Board Layout */}
      <GameReviewBoard
        pgn={pgn}
        metadata={{
          white: { name: "SeeSusi", rating: 812, accuracy: 53.9 },
          black: { name: "markus2832", rating: 743, accuracy: 71.6 },
          result: "0-1",
          timeControl: "10:00",
        }}
      />
    </div>
  );
}
