import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MATE_CP,
  classifyMove,
  gameAccuracy,
  moveAccuracy,
  parseUciScore,
  sideToMove,
  toWhitePerspective,
  winPercent,
  winPercentLoss,
} from "../lib/review.ts";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const AFTER_E4 = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";

test("sideToMove reads the FEN", () => {
  assert.equal(sideToMove(START), "w");
  assert.equal(sideToMove(AFTER_E4), "b");
});

test("parseUciScore handles cp, mate and lines without a score", () => {
  assert.equal(parseUciScore("info depth 14 seldepth 20 score cp 34 nodes 1000 pv e2e4 e7e5"), 34);
  assert.equal(parseUciScore("info depth 14 score cp -120 upperbound pv d7d5"), -120);
  assert.equal(parseUciScore("info depth 9 score mate 3 pv h5f7"), MATE_CP);
  assert.equal(parseUciScore("info depth 9 score mate -2 pv g8h8"), -MATE_CP);
  assert.equal(parseUciScore("info depth 0 score mate 0"), -MATE_CP);
  assert.equal(parseUciScore("info string NNUE evaluation enabled"), null);
});

test("scores are flipped to White's view when Black is to move", () => {
  assert.equal(toWhitePerspective(50, START), 50);
  // Black to move and Stockfish says +50 for Black => -50 for White
  assert.equal(toWhitePerspective(50, AFTER_E4), -50);
  // Black to move and Black is mated => White is winning
  assert.equal(toWhitePerspective(-MATE_CP, AFTER_E4), MATE_CP);
});

test("winPercent is 50 at equality and symmetric", () => {
  assert.equal(winPercent(0), 50);
  assert.ok(Math.abs(winPercent(300) + winPercent(-300) - 100) < 1e-9);
  assert.ok(winPercent(MATE_CP) > 99.9);
});

test("winPercentLoss is measured from the mover's side and never negative", () => {
  assert.ok(winPercentLoss(0, -300, "w") > 20);
  assert.equal(winPercentLoss(0, -300, "b"), 0);
  assert.ok(winPercentLoss(0, 300, "b") > 20);
});

test("moveAccuracy is ~100 for no loss and falls with bigger losses", () => {
  assert.ok(moveAccuracy(0) > 99.9);
  assert.ok(moveAccuracy(10) < moveAccuracy(5));
  assert.equal(moveAccuracy(100), 0);
});

test("classifyMove", () => {
  const base = { mover: "w", ply: 20, playedLAN: "e2e4" };
  assert.equal(classifyMove({ ...base, cpBefore: 30, cpAfter: 30, engineBestLAN: "e2e4" }), "best");
  assert.equal(classifyMove({ ...base, cpBefore: 30, cpAfter: 20, engineBestLAN: "d2d4" }), "excellent");
  assert.equal(classifyMove({ ...base, cpBefore: 0, cpAfter: -400, engineBestLAN: "d2d4" }), "blunder");
  assert.equal(classifyMove({ ...base, cpBefore: 0, cpAfter: -100, engineBestLAN: "d2d4" }), "inaccuracy");
  assert.equal(classifyMove({ ...base, cpBefore: 0, cpAfter: -200, engineBestLAN: "d2d4" }), "mistake");
  // Black gaining from White's view is a loss for Black
  assert.equal(
    classifyMove({ mover: "b", ply: 21, playedLAN: "a7a6", cpBefore: 0, cpAfter: 400, engineBestLAN: "e7e5" }),
    "blunder"
  );
  // Quiet opening move
  assert.equal(classifyMove({ ...base, ply: 3, cpBefore: 30, cpAfter: 25, engineBestLAN: "g1f3" }), "book");
  // Failing to punish the opponent's blunder
  assert.equal(
    classifyMove({ ...base, cpBefore: 500, cpAfter: 0, engineBestLAN: "d1h5", previousClassification: "blunder" }),
    "missed"
  );
});

test("gameAccuracy averages analysed moves per side", () => {
  const moves = [
    { ply: 0, color: "w" },
    { ply: 1, color: "w", winLoss: 0 },
    { ply: 2, color: "b", winLoss: 30 },
    { ply: 3, color: "w", winLoss: 0 },
    { ply: 4, color: "b" },
  ];
  assert.ok(gameAccuracy(moves, "w") > 99);
  assert.ok(gameAccuracy(moves, "b") < 30);
  assert.equal(gameAccuracy([{ ply: 0, color: "w" }], "w"), null);
});
