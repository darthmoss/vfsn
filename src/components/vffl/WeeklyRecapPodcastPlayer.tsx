"use client";

import { useRef, useState } from "react";
import type { PodcastRow } from "@/app/vffl/weekly-recaps/mockData";

interface WeeklyRecapPodcastPlayerProps {
  podcast: PodcastRow | null;
  episodeTitle?: string | null;
  seasonYear: number;
  week: number;
}

const PLAYBACK_RATES = [1, 1.25, 1.5, 2] as const;

export function formatMmSs(totalSeconds: number | null | undefined): string {
  if (
    totalSeconds === null ||
    totalSeconds === undefined ||
    Number.isNaN(totalSeconds) ||
    !Number.isFinite(totalSeconds) ||
    totalSeconds < 0
  ) {
    return "00:00";
  }
  const rounded = Math.floor(totalSeconds);
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function WeeklyRecapPodcastPlayer({
  podcast,
  episodeTitle,
}: WeeklyRecapPodcastPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [loadedDuration, setLoadedDuration] = useState<number | null>(null);
  const [rateIndex, setRateIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(false);

  if (!podcast) {
    return null;
  }

  const dbDuration =
    podcast.durationSeconds && podcast.durationSeconds > 0
      ? podcast.durationSeconds
      : 0;
  const effectiveDuration =
    dbDuration > 0
      ? dbDuration
      : loadedDuration && loadedDuration > 0
        ? loadedDuration
        : 0;

  const progressPct =
    effectiveDuration > 0
      ? Math.min(100, Math.max(0, (currentTime / effectiveDuration) * 100))
      : 0;

  const currentRate = PLAYBACK_RATES[rateIndex];

  const handleTogglePlay = async () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (audio.paused) {
      try {
        audio.playbackRate = currentRate;
        await audio.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  };

  const handleSkip = (deltaSeconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const maxTime =
      audio.duration && Number.isFinite(audio.duration)
        ? audio.duration
        : effectiveDuration;
    const nextTime = Math.max(
      0,
      maxTime > 0
        ? Math.min(maxTime, audio.currentTime + deltaSeconds)
        : audio.currentTime + deltaSeconds
    );
    audio.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextTime = Number.parseFloat(e.target.value);
    if (Number.isNaN(nextTime)) return;
    setCurrentTime(nextTime);
    if (audioRef.current) {
      audioRef.current.currentTime = nextTime;
    }
  };

  const handleCycleRate = () => {
    const nextIndex = (rateIndex + 1) % PLAYBACK_RATES.length;
    const nextRate = PLAYBACK_RATES[nextIndex];
    setRateIndex(nextIndex);
    if (audioRef.current) {
      audioRef.current.playbackRate = nextRate;
    }
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (audioRef.current) {
      audioRef.current.muted = nextMuted;
    }
  };

  const displayTitle = episodeTitle?.trim() || podcast.title;

  return (
    <div
      className="w-full lg:w-auto lg:min-w-[540px] lg:max-w-[760px] flex-1 rounded-[12px] border border-[var(--vfsn-border)] px-4 py-3 shadow-[0_4px_20px_rgba(0,0,0,0.25)] transition-colors duration-300 flex flex-col gap-2.5"
      style={{
        backgroundColor: "var(--nav-background, var(--vfsn-surface))",
        color: "var(--nav-text, var(--vfsn-text))",
      }}
      role="region"
      aria-label={`Weekly Recap Podcast: ${displayTitle}`}
    >
      {/* Hidden HTML5 Audio Element - preload="none" ensures audio does not start or auto-stream until Play is clicked */}
      <audio
        ref={audioRef}
        src={podcast.url}
        preload="none"
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          const dur = e.currentTarget.duration;
          if (Number.isFinite(dur) && dur > 0) {
            setLoadedDuration(Math.round(dur));
          }
        }}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => {
          setIsPlaying(false);
          setCurrentTime(0);
        }}
      />

      {/* Top Row: Episode Badge, Title, and Total Duration Pill */}
      <div className="flex items-center justify-between gap-3 min-w-0">
        <div className="flex items-center gap-2.5 min-w-0">
          {podcast.episodeNumber !== null &&
            podcast.episodeNumber !== undefined && (
              <span
                className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border border-[var(--vfsn-border)] text-[10px] font-black uppercase tracking-[0.16em] tabular-nums"
                style={{
                  backgroundColor: "rgba(0, 0, 0, 0.28)",
                  color: "var(--nav-highlight, var(--vfsn-accent-1))",
                }}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isPlaying ? "animate-ping" : ""
                  }`}
                  style={{
                    backgroundColor:
                      "var(--nav-highlight, var(--vfsn-accent-1))",
                  }}
                />
                EP. {podcast.episodeNumber}
              </span>
            )}

          <h2
            className="text-sm sm:text-[15px] font-black tracking-tight truncate m-0"
            style={{ color: "var(--nav-text, var(--vfsn-text))" }}
            title={displayTitle}
          >
            {displayTitle}
          </h2>
        </div>

        {/* Duration Badge (mm:ss) */}
        <span
          className="shrink-0 px-2 py-0.5 rounded-md border border-[var(--vfsn-border)] text-[11px] font-extrabold tabular-nums tracking-wider"
          style={{
            backgroundColor: "rgba(0, 0, 0, 0.22)",
            color: "var(--nav-highlight, var(--vfsn-accent-1))",
          }}
          title="Episode Duration"
        >
          {formatMmSs(dbDuration || effectiveDuration)}
        </span>
      </div>

      {/* Bottom Row: Transport Controls + Scrubbable Progress Track + Speed & Mute */}
      <div className="flex items-center gap-3">
        {/* Skip Back 15s */}
        <button
          type="button"
          onClick={() => handleSkip(-15)}
          aria-label="Rewind 15 seconds"
          title="Rewind 15s"
          className="shrink-0 px-2 py-1 rounded-lg border border-[var(--vfsn-border)] text-[10px] font-extrabold uppercase tracking-wider tabular-nums cursor-pointer transition-opacity opacity-80 hover:opacity-100"
          style={{
            backgroundColor: "rgba(0, 0, 0, 0.25)",
            color: "var(--nav-text, var(--vfsn-text))",
          }}
        >
          -15s
        </button>

        {/* Primary Play / Pause Button */}
        <button
          type="button"
          onClick={handleTogglePlay}
          aria-label={isPlaying ? "Pause Podcast" : "Play Podcast"}
          title={isPlaying ? "Pause" : "Play"}
          className="shrink-0 w-9 h-9 rounded-lg border border-[var(--vfsn-border)] flex items-center justify-center cursor-pointer transition-transform active:scale-95 shadow-sm"
          style={{
            backgroundColor: "var(--nav-highlight, var(--vfsn-accent-1))",
            color: "var(--nav-background, var(--vfsn-surface))",
          }}
        >
          {isPlaying ? (
            <svg
              className="w-4 h-4"
              fill="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <rect x="6" y="5" width="4" height="14" rx="1" />
              <rect x="14" y="5" width="4" height="14" rx="1" />
            </svg>
          ) : (
            <svg
              className="w-4 h-4 ml-0.5"
              fill="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path d="M7 5.5v13l11-6.5-11-6.5z" />
            </svg>
          )}
        </button>

        {/* Skip Forward 15s */}
        <button
          type="button"
          onClick={() => handleSkip(15)}
          aria-label="Fast-forward 15 seconds"
          title="Forward 15s"
          className="shrink-0 px-2 py-1 rounded-lg border border-[var(--vfsn-border)] text-[10px] font-extrabold uppercase tracking-wider tabular-nums cursor-pointer transition-opacity opacity-80 hover:opacity-100"
          style={{
            backgroundColor: "rgba(0, 0, 0, 0.25)",
            color: "var(--nav-text, var(--vfsn-text))",
          }}
        >
          +15s
        </button>

        {/* Elapsed Time */}
        <span
          className="shrink-0 text-[11px] font-bold tabular-nums opacity-85 min-w-[36px] text-right"
          style={{ color: "var(--nav-text, var(--vfsn-text))" }}
        >
          {formatMmSs(currentTime)}
        </span>

        {/* Scrubbable Progress Bar */}
        <div className="relative flex-1 h-5 flex items-center min-w-[80px]">
          <div
            className="w-full h-2 rounded-full overflow-hidden border border-[var(--vfsn-border)]"
            style={{ backgroundColor: "rgba(0, 0, 0, 0.35)" }}
          >
            <div
              className="h-full rounded-full transition-[width] duration-100"
              style={{
                width: `${progressPct}%`,
                backgroundColor: "var(--nav-highlight, var(--vfsn-accent-1))",
              }}
            />
          </div>
          <input
            type="range"
            min={0}
            max={effectiveDuration || 100}
            step={1}
            value={Math.min(currentTime, effectiveDuration || 100)}
            onChange={handleSeek}
            aria-label="Seek podcast timeline"
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer m-0"
          />
        </div>

        {/* Total Duration */}
        <span
          className="shrink-0 text-[11px] font-bold tabular-nums opacity-65 min-w-[36px]"
          style={{ color: "var(--nav-text, var(--vfsn-text))" }}
        >
          {formatMmSs(effectiveDuration)}
        </span>

        {/* Playback Rate Cycle Button */}
        <button
          type="button"
          onClick={handleCycleRate}
          aria-label={`Playback speed ${currentRate}x`}
          title="Cycle playback speed"
          className="shrink-0 px-2 py-1 rounded-lg border border-[var(--vfsn-border)] text-[10px] font-black uppercase tabular-nums cursor-pointer transition-opacity opacity-85 hover:opacity-100 min-w-[42px] text-center"
          style={{
            backgroundColor: "rgba(0, 0, 0, 0.25)",
            color:
              currentRate !== 1
                ? "var(--nav-highlight, var(--vfsn-accent-1))"
                : "var(--nav-text, var(--vfsn-text))",
          }}
        >
          {currentRate}x
        </button>

        {/* Mute / Unmute Button */}
        <button
          type="button"
          onClick={handleToggleMute}
          aria-label={isMuted ? "Unmute audio" : "Mute audio"}
          title={isMuted ? "Unmute" : "Mute"}
          className="shrink-0 p-1.5 rounded-lg border border-[var(--vfsn-border)] cursor-pointer transition-opacity opacity-80 hover:opacity-100"
          style={{
            backgroundColor: "rgba(0, 0, 0, 0.25)",
            color: isMuted
              ? "var(--nav-highlight, var(--vfsn-accent-1))"
              : "var(--nav-text, var(--vfsn-text))",
          }}
        >
          {isMuted ? (
            <svg
              className="w-3.5 h-3.5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2.2}
                d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2.2}
                d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2"
              />
            </svg>
          ) : (
            <svg
              className="w-3.5 h-3.5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2.2}
                d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"
              />
            </svg>
          )}
        </button>
      </div>
    </div>
  );
}
