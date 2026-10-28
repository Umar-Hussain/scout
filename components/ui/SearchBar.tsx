"use client";

import { useState, FormEvent } from "react";
import { Search, Loader2 } from "lucide-react";

interface Props {
  onSearch: (username: string, source: "lichess" | "chesscom") => void;
  loading: boolean;
  placeholder?: string;
}

export function SearchBar({ onSearch, loading, placeholder = "Enter username..." }: Props) {
  const [username, setUsername] = useState("");
  const [source, setSource] = useState<"lichess" | "chesscom">("lichess");

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (username.trim()) onSearch(username.trim(), source);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col sm:flex-row gap-3 w-full"
    >
      {/* Platform selector */}
      <div className="flex bg-[#21201d] p-1 rounded-xl border border-[#38352f] shrink-0 text-xs font-bold">
        {(["lichess", "chesscom"] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setSource(s)}
            className={`px-3 py-2 rounded-lg transition-all ${
              source === s
                ? "bg-[#81b64c] text-white shadow"
                : "text-[#8b8987] hover:text-white"
            }`}
          >
            {s === "lichess" ? "Lichess" : "Chess.com"}
          </button>
        ))}
      </div>

      {/* Input Field */}
      <div className="relative flex-1">
        <Search
          size={16}
          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8b8987]"
        />
        <input
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder={placeholder}
          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#21201d] border border-[#38352f] text-sm text-white placeholder-[#8b8987] outline-none focus:border-[#81b64c] transition-colors"
        />
      </div>

      {/* Search Button */}
      <button
        type="submit"
        disabled={loading || !username.trim()}
        className="px-6 py-2.5 chess-btn-green text-sm flex items-center justify-center gap-2 disabled:opacity-50 shrink-0"
      >
        {loading ? <Loader2 size={16} className="animate-spin" /> : "Scout Repertoire"}
      </button>
    </form>
  );
}
