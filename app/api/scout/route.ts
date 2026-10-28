import { fetchGames } from "@/lib/fetchGames";
import { buildScoutReport } from "@/lib/scoutReport";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const username = searchParams.get("username")?.trim();
  const source = (searchParams.get("source") ?? "lichess") as
    | "lichess"
    | "chesscom";

  if (!username) {
    return NextResponse.json({ error: "username required" }, { status: 400 });
  }

  try {
    const games = await fetchGames(username, source, { max: 100 });
    if (games.length === 0) {
      return NextResponse.json(
        { error: "No games found for this user on " + source },
        { status: 404 }
      );
    }
    const report = buildScoutReport(games, username, source);
    return NextResponse.json({
      ...report,
      games,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
