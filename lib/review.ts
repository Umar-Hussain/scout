/**
 * Pure helpers for Game Review: turning raw Stockfish output into
 * evaluations, move classifications and accuracy scores.
 *
 * Kept free of React and browser APIs so it can be unit tested with `node --test`.
 */

export type ReviewClassification =
  | "best"
  | "excellent"
  | "good"
  | "book"
  | "inaccuracy"
  | "mistake"
  | "blunder"
  | "missed";

/** Centipawn value used for forced mates, so win% saturates. */
export const MATE_CP = 10000;

/** Side to move ("w" | "b") from a FEN string. */
export function sideToMove(fen: string): "w" | "b" {
  return fen.split(" ")[1] === "b" ? "b" : "w";
}

/**
 * Parse the score from a UCI `info` line.
 * Returns centipawns from the side-to-move's point of view, or null if the line has no score.
 * `mate 0` means the side to move is already mated.
 */
export function parseUciScore(line: string): number | null {
  const cp = line.match(/\bscore cp (-?\d+)/);
  if (cp) return parseInt(cp[1], 10);
  const mate = line.match(/\bscore mate (-?\d+)/);
  if (mate) {
    const n = parseInt(mate[1], 10);
    return n > 0 ? MATE_CP : -MATE_CP;
  }
  return null;
}

/** Stockfish reports scores for the side to move; convert to White's point of view. */
export function toWhitePerspective(cpForSideToMove: number, fen: string): number {
  return sideToMove(fen) === "w" ? cpForSideToMove : -cpForSideToMove;
}

/** Winning chances (0–100) for White given a White-perspective centipawn score (Lichess model). */
export function winPercent(cpWhite: number): number {
  const cp = Math.max(-MATE_CP, Math.min(MATE_CP, cpWhite));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

/** Winning chances lost by the player who moved (0 = no loss). */
export function winPercentLoss(cpBefore: number, cpAfter: number, mover: "w" | "b"): number {
  const before = winPercent(cpBefore);
  const after = winPercent(cpAfter);
  const loss = mover === "w" ? before - after : after - before;
  return Math.max(0, loss);
}

/** Per-move accuracy (0–100) from the winning chances lost, using Lichess's published curve. */
export function moveAccuracy(winLoss: number): number {
  const acc = 103.1668100711649 * Math.exp(-0.04354415386753951 * winLoss) - 3.166924740191411;
  return Math.max(0, Math.min(100, acc));
}

export interface ClassifyInput {
  /** Position evaluation before the move, White's perspective, centipawns. */
  cpBefore: number;
  /** Position evaluation after the move, White's perspective, centipawns. */
  cpAfter: number;
  mover: "w" | "b";
  /** 1-based half-move number. */
  ply: number;
  /** Move actually played, in UCI/LAN form (e.g. "e2e4"). */
  playedLAN: string;
  /** Engine's best move in the position before the move. */
  engineBestLAN?: string;
  /** Classification of the opponent's previous move, used to detect missed chances. */
  previousClassification?: ReviewClassification;
}

/**
 * Classify a move by how much winning chance it gave away.
 * Opening moves (first 10 plies) that lose little are labelled "book"; there is no opening
 * database behind this, it only means "a reasonable opening move".
 */
export function classifyMove(input: ClassifyInput): ReviewClassification {
  const loss = winPercentLoss(input.cpBefore, input.cpAfter, input.mover);

  if (input.engineBestLAN && input.playedLAN === input.engineBestLAN) {
    return "best";
  }
  if (input.ply <= 10 && loss <= 5) return "book";

  const opponentErred =
    input.previousClassification === "mistake" || input.previousClassification === "blunder";
  if (opponentErred && loss >= 10) return "missed";

  if (loss <= 2) return "excellent";
  if (loss <= 5) return "good";
  if (loss <= 10) return "inaccuracy";
  if (loss <= 20) return "mistake";
  return "blunder";
}

export interface ReviewedMoveLike {
  ply: number;
  color: "w" | "b";
  /** Win% lost on this move, or undefined if not analysed yet. */
  winLoss?: number;
}

/** Average per-move accuracy for one side, rounded; null until at least one move is analysed. */
export function gameAccuracy(moves: ReviewedMoveLike[], color: "w" | "b"): number | null {
  const scored = moves.filter((m) => m.ply > 0 && m.color === color && m.winLoss !== undefined);
  if (scored.length === 0) return null;
  const total = scored.reduce((sum, m) => sum + moveAccuracy(m.winLoss as number), 0);
  return Math.round((total / scored.length) * 10) / 10;
}
