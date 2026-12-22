import type { LevelInfo } from "@/lib/gamification";

export default function XpBar({ info, inverted = false }: { info: LevelInfo; inverted?: boolean }) {
  const pct = Math.round(info.progress * 100);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={[
              "rounded px-2 py-0.5 font-mono text-xs font-bold uppercase tracking-wider",
              inverted ? "bg-primary text-on-primary" : "bg-foreground text-background",
            ].join(" ")}
          >
            LV {String(info.level).padStart(2, "0")}
          </span>
          <span className="font-display text-lg font-extrabold tracking-tight">{info.title}</span>
        </div>
        <p
          className={[
            "font-mono text-xs font-semibold",
            inverted ? "text-surface-ink-muted" : "text-muted",
          ].join(" ")}
        >
          {info.xpIntoLevel} / {info.xpForNext} XP
        </p>
      </div>
      <div
        className={[
          "mt-2.5 h-2.5 overflow-hidden rounded-full",
          inverted ? "bg-white/15" : "bg-surface-2",
        ].join(" ")}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-label="XP progress to next level"
      >
        <div
          className="h-full rounded-full bg-primary transition-all duration-500"
          style={{ width: `${Math.max(pct, info.xpIntoLevel > 0 ? 4 : 0)}%` }}
        />
      </div>
    </div>
  );
}
