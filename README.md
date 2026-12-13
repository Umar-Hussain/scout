# ScoutChess

**Live:** https://scoutchess.vercel.app

Opponent scouting and personalised training for tournament chess players. ScoutChess pulls a player's games from **Lichess** and **Chess.com** and turns them into a scouting report, phase-by-phase insights, training positions and a full in-browser engine review with **Stockfish 19 (WASM)**.

## Features

| Module | Status | What it does |
|---|---|---|
| Opponent Scouting | Live | Repertoire breakdown as White and Black, win rates, where the opponent leaves theory, and counter recommendations, shown as an opening tree. |
| Player Insights | Live | Shows whether you lose games in the opening, middlegame or endgame, and how time pressure affects your play. |
| Personal Puzzles | Live (heuristic) | Picks critical positions from your own lost games for you to solve on the board. Positions are chosen heuristically, not engine-verified. |
| Game Review | Live | Paste a Lichess or Chess.com link (or raw PGN) and Stockfish analyses every position in your browser: evaluation bar and graph, best-move arrow, per-move labels (best, excellent, good, inaccuracy, mistake, blunder, missed win) and an accuracy score for each player. |

## Tech stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · chess.js · react-chessboard · Stockfish 19 lite (WASM, Web Worker) · Recharts · node:test · deployed on Vercel.

## How it works

- `app/api/games` and `app/api/scout` fetch games server-side from the Lichess and Chess.com public APIs (`lib/fetchGames.ts`).
- `lib/openingTree.ts` builds the opening tree and `lib/scoutReport.ts` turns it into a scouting report.
- `lib/insights.ts` groups mistakes by game phase and clock time; `lib/puzzles.ts` extracts puzzle candidates from your own lost games.
- Game Review runs Stockfish 19 lite compiled to WebAssembly in a Web Worker (`public/engine/`). Each position is searched to depth 16; scores are converted from side-to-move to White's point of view.
- `lib/review.ts` turns engine output into move labels and accuracy: a move is judged by how much winning chance (Lichess win% model) the mover gave away, and accuracy is the average of Lichess's per-move accuracy curve. Opening moves that lose little are labelled "book" (there is no opening database behind this).

## Run locally

```bash
git clone https://github.com/Umar-Hussain/scout.git
cd scout
npm install
npm run dev
```

Then open http://localhost:3000.

## Tests

```bash
npm test
```

Runs the unit tests for the review logic with Node's built-in test runner (Node 22.18+).

## Author

Built by [Umar Hussain](https://umarhussainportfolio.vercel.app) · [GitHub](https://github.com/Umar-Hussain) · [LinkedIn](https://www.linkedin.com/in/umar-hussain-2565b32b0)
