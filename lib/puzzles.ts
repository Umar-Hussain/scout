/**
 * Puzzle extractor — finds positions where the player made a mistake
 * and the engine had a clear better move.
 */

import { Chess } from "chess.js";
import type { RawGame } from "./fetchGames";

export interface ChessPuzzle {
  id: string;
  fen: string;
  playerMove: string; // the move the player actually played
  bestMove: string;   // the correct move
  theme: string;
  fromGame: string;   // game id
  moveNumber: number;
  playerColor: "white" | "black";
}

/**
 * Extracts puzzle candidates from games.
 * In a real app these would be matched against engine analysis.
 * Here we flag positions before the last few moves in lost games.
 */
export function extractPuzzleCandidates(
  games: RawGame[],
  username: string,
  maxPuzzles = 20
): ChessPuzzle[] {
  const puzzles: ChessPuzzle[] = [];

  for (const game of games) {
    if (puzzles.length >= maxPuzzles) break;

    const isWhite = game.white.toLowerCase() === username.toLowerCase();
    const isBlack = game.black.toLowerCase() === username.toLowerCase();
    if (!isWhite && !isBlack) continue;

    // Only extract from losses (where mistakes matter most)
    const playerLost =
      (isWhite && game.result === "0-1") ||
      (isBlack && game.result === "1-0");
    if (!playerLost) continue;

    try {
      const chess = new Chess();
      chess.loadPgn(game.pgn);
      const history = chess.history({ verbose: true });

      if (history.length < 10) continue;

      // Pick positions around move 10-20 (middlegame transitions)
      const candidatePly = Math.min(
        Math.floor(history.length * 0.4),
        Math.max(10, history.length - 5)
      );

      // Replay to that position
      const replay = new Chess();
      for (let i = 0; i < candidatePly; i++) {
        replay.move(history[i].san);
      }

      const playerColor = replay.turn() === "w" ? "white" : "black";
      const actualMove = history[candidatePly]?.san ?? "?";

      // Themes based on piece types involved
      const theme =
        actualMove.includes("x")
          ? "Capture Decision"
          : actualMove.includes("+")
          ? "Check Response"
          : actualMove.includes("=")
          ? "Promotion"
          : "Positional Choice";

      puzzles.push({
        id: `${game.id}-${candidatePly}`,
        fen: replay.fen(),
        playerMove: actualMove,
        bestMove: "?", // Would be filled by Stockfish analysis
        theme,
        fromGame: game.id,
        moveNumber: Math.ceil(candidatePly / 2),
        playerColor,
      });
    } catch {
      /* skip */
    }
  }

  return puzzles;
}
