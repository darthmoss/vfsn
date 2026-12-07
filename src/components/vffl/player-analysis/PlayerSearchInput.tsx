"use client";

import { useEffect, useRef, useState } from "react";
import { ACCENT, INSET_BG, TEXT } from "./theme";

interface PlayerSearchInputProps {
  /** Current `q` search param from the server. */
  q: string;
  onSearch: (q: string) => void;
  debounceMs?: number;
}

export default function PlayerSearchInput({ q, onSearch, debounceMs = 350 }: PlayerSearchInputProps) {
  const [text, setText] = useState(q);
  const [syncedQ, setSyncedQ] = useState(q);
  const [pushedQ, setPushedQ] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync external `q` changes (e.g. position switch clears search) during render —
  // but never clobber in-progress typing with the echo of our own debounced push.
  if (q !== syncedQ) {
    setSyncedQ(q);
    if (q !== pushedQ) setText(q);
  }

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const schedule = (value: string, delay: number) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      const trimmed = value.trim();
      setPushedQ(trimmed);
      onSearch(trimmed);
    }, delay);
  };

  return (
    <div
      className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-[10px] border border-[var(--vfsn-border)] focus-within:border-[var(--nav-highlight,var(--vfsn-accent-1))] transition-colors"
      style={{ backgroundColor: INSET_BG, color: TEXT }}
    >
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0" style={{ color: ACCENT }}>
        <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2.5" />
        <path d="M20 20l-3.5-3.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      <input
        type="search"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          schedule(e.target.value, debounceMs);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") schedule(text, 0);
        }}
        placeholder="Search player or NFL team"
        aria-label="Search player or NFL team"
        className="w-full min-w-0 bg-transparent outline-none border-0 text-sm font-bold placeholder:opacity-50"
        style={{ color: TEXT }}
      />
    </div>
  );
}
