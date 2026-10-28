import { fetchGames } from "@/lib/fetchGames";
import { buildInsightReport } from "@/lib/insights";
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
    const games = await fetchGames(username, source);
    const report = buildInsightReport(games, username);
    return NextResponse.json(report);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
