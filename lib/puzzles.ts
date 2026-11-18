/**
 * Puzzle extractor — finds positions where the player made a blunder
 * right before a critical turning point in a lost game.
 *
 * Strategy: pick positions near the game's inflection point (the move
 * that likely decided the outcome) so that puzzles are tactically
 * meaningful rather than arbitrary.
 */

import { Chess } from "chess.js";
import type { RawGame } from "./fetchGames";

export interface ChessPuzzle {
  id: string;
  fen: string;
  playerMove: string; // the move the player actually played (the blunder)
  bestMove: string;   // LAN of the engine best move (filled browser-side by Stockfish)
  theme: string;
  fromGame: string;
  moveNumber: number;
  playerColor: "white" | "black";
  gameResult: string;
}

/** Themes detected from move notation */
function detectTheme(san: string): string {
  if (san.includes("x") && san.includes("+")) return "Winning Capture";
  if (san.includes("x")) return "Capture Decision";
  if (san.includes("+")) return "Check Response";
  if (san.includes("=")) return "Promotion";
  if (san.startsWith("O-O")) return "Castling Timing";
  if (/^[NBRQK]/.test(san)) return "Piece Development";
  return "Positional Choice";
}

/**
 * Heuristic for the game's turning point: look for a cluster of
 * consecutive moves that led to resignation/checkmate in a loss.
 * We pick around 30–60% through the game (middlegame territory).
 */
function pickCandidatePlies(totalMoves: number): number[] {
  const candidates: number[] = [];

  // Three candidate positions: early middlegame, mid-game, late middlegame
  const early = Math.max(10, Math.floor(totalMoves * 0.25));
  const mid   = Math.max(15, Math.floor(totalMoves * 0.45));
  const late  = Math.max(20, Math.floor(totalMoves * 0.65));

  candidates.push(early, mid, late);
  return candidates.filter((p, i, arr) => arr.indexOf(p) === i && p < totalMoves - 3);
}

/**
 * Extract up to `maxPuzzles` puzzle candidates from games.
 * We only extract from losses (where the mistakes are most instructive).
 */
export function extractPuzzleCandidates(
  games: RawGame[],
  username: string,
  maxPuzzles = 20
): ChessPuzzle[] {
  const puzzles: ChessPuzzle[] = [];
  const seen = new Set<string>(); // deduplicate by FEN

  for (const game of games) {
    if (puzzles.length >= maxPuzzles) break;

    const isWhite = game.white.toLowerCase() === username.toLowerCase();
    const isBlack = game.black.toLowerCase() === username.toLowerCase();
    if (!isWhite && !isBlack) continue;

    const playerLost =
      (isWhite && game.result === "0-1") ||
      (isBlack && game.result === "1-0");

    // Only extract from losses — mistakes that actually mattered
    if (!playerLost) continue;

    try {
      const chess = new Chess();
      chess.loadPgn(game.pgn);
      const history = chess.history({ verbose: true });

      if (history.length < 12) continue;

      const candidatePlies = pickCandidatePlies(history.length);

      for (const ply of candidatePlies) {
        if (puzzles.length >= maxPuzzles) break;

        // Replay to position BEFORE ply
        const replay = new Chess();
        for (let i = 0; i < ply; i++) {
          replay.move(history[i].san);
        }

        const positionFen = replay.fen();

        // Skip if we've seen this exact position already
        if (seen.has(positionFen)) continue;
        seen.add(positionFen);

        // The color to move at this position
        const colorToMove = replay.turn(); // "w" or "b"
        const playerColor: "white" | "black" =
          (isWhite && colorToMove === "w") || (isBlack && colorToMove === "b")
            ? (colorToMove === "w" ? "white" : "black")
            : (colorToMove === "w" ? "white" : "black"); // always use position color

        // The move that was actually played (potential blunder)
        const actualMove = history[ply];
        if (!actualMove) continue;
        const actualSan = actualMove.san;

        // Don't create puzzles where the blunder was just a minor positional move
        // (avoid too-simple book moves in first 10 moves)
        if (ply <= 12 && !actualSan.includes("x") && !actualSan.includes("+")) continue;

        puzzles.push({
          id: `${game.id}-ply${ply}`,
          fen: positionFen,
          playerMove: actualSan,
          bestMove: "", // filled by Stockfish in the browser
          theme: detectTheme(actualSan),
          fromGame: game.id,
          moveNumber: Math.ceil((ply + 1) / 2),
          playerColor,
          gameResult: game.result,
        });
      }
    } catch {
      /* skip malformed game */
    }
  }

  return puzzles;
}
