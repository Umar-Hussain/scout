"use client";

import type { OpeningLine, ScoutReport, SuggestedLine } from "@/lib/scoutReport";
import { Target, AlertTriangle, ShieldCheck, Zap, ChevronRight } from "lucide-react";

interface Props {
  report: ScoutReport;
}

export function ScoutReportView({ report }: Props) {
  return (
    <div className="space-y-6">
      {/* Overview Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Total Games", value: report.totalGames, color: "#ffffff" },
          {
            label: "Games As White",
            value: report.asWhite.reduce((s, l) => s + l.games, 0),
            color: "#ffffff",
          },
          {
            label: "Games As Black",
            value: report.asBlack.reduce((s, l) => s + l.games, 0),
            color: "#ffffff",
          },
          {
            label: "Openings Tested",
            value: report.asWhite.length + report.asBlack.length,
            color: "#81b64c",
          },
        ].map((card) => (
          <div
            key={card.label}
            className="p-4 bg-[#262421] rounded-xl border border-[#38352f] shadow-md"
          >
            <div className="text-xs text-[#8b8987] font-semibold">{card.label}</div>
            <div
              className="text-2xl font-black mt-1"
              style={{ color: card.color }}
            >
              {card.value}
            </div>
          </div>
        ))}
      </div>

      {/* Suggested Exploit Lines */}
      {report.suggestedLines.length > 0 && (
        <div className="p-5 bg-[#262421] rounded-2xl border border-[#81b64c]/40 shadow-xl space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-white font-black text-base">
              <span className="w-6 h-6 rounded bg-[#81b64c] flex items-center justify-center text-black text-xs font-black">
                🎯
              </span>
              <span>Recommended Target Lines Against {report.username}</span>
            </div>
            <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-[#81b64c]/20 text-[#81b64c]">
              High Exploitation Value
            </span>
          </div>
          <p className="text-xs text-[#8b8987]">
            Based on historical match results, steer the game into these setups where your opponent consistently falters.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            {report.suggestedLines.map((s, idx) => (
              <div
                key={idx}
                className="p-3 bg-[#21201d] rounded-xl border border-[#38352f] flex items-start gap-3"
              >
                <div className="w-8 h-8 rounded-lg bg-[#81b64c]/15 text-[#81b64c] flex items-center justify-center font-bold text-sm shrink-0">
                  {s.playAs === "white" ? "♔" : "♚"}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-white truncate">
                      Play {s.suggestion} ({s.playAs === "white" ? "as White" : "as Black"})
                    </span>
                    <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-[#fa412d]/20 text-[#fa412d]">
                      {s.opponentWinRate}% Opponent Win Rate
                    </span>
                  </div>
                  <p className="text-[11px] text-[#8b8987] mt-0.5">{s.reason}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Two Column Openings: White vs Black */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* White Openings */}
        <div className="p-5 bg-[#262421] rounded-2xl border border-[#38352f] shadow-lg space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-[#38352f]">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded bg-white text-black font-black text-xs flex items-center justify-center">
                ♔
              </span>
              <h3 className="font-bold text-white text-sm">When Playing As White</h3>
            </div>
            <span className="text-xs text-[#8b8987]">
              {report.asWhite.length} lines found
            </span>
          </div>

          <OpeningList lines={report.asWhite} />
        </div>

        {/* Black Openings */}
        <div className="p-5 bg-[#262421] rounded-2xl border border-[#38352f] shadow-lg space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-[#38352f]">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded bg-[#363431] text-white font-black text-xs flex items-center justify-center border border-[#48443e]">
                ♚
              </span>
              <h3 className="font-bold text-white text-sm">When Playing As Black</h3>
            </div>
            <span className="text-xs text-[#8b8987]">
              {report.asBlack.length} lines found
            </span>
          </div>

          <OpeningList lines={report.asBlack} />
        </div>
      </div>

      {/* Danger Zones / Blunder Openings */}
      {report.blunderOpenings.length > 0 && (
        <div className="p-5 bg-[#262421] rounded-2xl border border-[#fa412d]/40 shadow-lg space-y-3">
          <div className="flex items-center gap-2 text-[#fa412d] font-bold text-sm">
            <AlertTriangle size={18} />
            <span>Danger Openings (Win Rate &lt; 35%)</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {report.blunderOpenings.map((b, i) => (
              <div
                key={i}
                className="p-3 bg-[#21201d] rounded-xl border border-[#fa412d]/20 flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-bold text-white">{b.name}</div>
                  <div className="font-mono text-[11px] text-[#8b8987] mt-0.5">{b.moves}</div>
                </div>
                <div className="text-right">
                  <div className="font-black text-sm text-[#fa412d]">{b.winRate}%</div>
                  <div className="text-[10px] text-[#8b8987]">{b.games} games</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function OpeningList({ lines }: { lines: OpeningLine[] }) {
  if (lines.length === 0) {
    return <div className="text-xs text-[#8b8987] py-4 text-center">No games recorded.</div>;
  }

  return (
    <div className="space-y-3 divide-y divide-[#312e2b]">
      {lines.map((l, idx) => {
        const total = l.games;
        const winPct = l.winRate;
        const lossPct = Math.round((l.losses / total) * 100);
        const drawPct = 100 - winPct - lossPct;

        return (
          <div key={idx} className="pt-2 first:pt-0">
            <div className="flex items-center justify-between text-xs mb-1">
              <div className="min-w-0 pr-2">
                <div className="font-bold text-white truncate">{l.name}</div>
                <div className="font-mono text-[10px] text-[#8b8987] truncate">
                  {l.moves}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] text-[#8b8987]">{l.games}g</span>
                <span
                  className="px-2 py-0.5 rounded text-xs font-black"
                  style={{
                    backgroundColor:
                      winPct >= 55 ? "rgba(129,182,76,0.2)" : "rgba(250,65,45,0.2)",
                    color: winPct >= 55 ? "#81b64c" : "#fa412d",
                  }}
                >
                  {winPct}%
                </span>
              </div>
            </div>

            {/* Tri-color Win/Draw/Loss Bar */}
            <div className="h-2 rounded-full overflow-hidden flex bg-[#1a1917]">
              <div style={{ width: `${winPct}%` }} className="bg-[#81b64c]" title={`Wins: ${l.wins}`} />
              <div style={{ width: `${drawPct}%` }} className="bg-[#8b8987]" title={`Draws: ${l.draws}`} />
              <div style={{ width: `${lossPct}%` }} className="bg-[#fa412d]" title={`Losses: ${l.losses}`} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
