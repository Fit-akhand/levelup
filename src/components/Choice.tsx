import { CheckIcon } from "./Icons";

interface ChoiceProps {
  label: string;
  hint?: string;
  badge?: string;
  selected: boolean;
  disabled?: boolean;
  compact?: boolean;
  multi?: boolean;
  onSelect: () => void;
}

export default function Choice({
  label,
  hint,
  badge,
  selected,
  disabled,
  compact,
  multi,
  onSelect,
}: ChoiceProps) {
  return (
    <button
      type="button"
      role={multi ? "checkbox" : "radio"}
      aria-checked={selected}
      disabled={disabled}
      onClick={onSelect}
      className={[
        "relative w-full rounded-xl border-[1.5px] px-4 py-3 transition active:scale-[0.99]",
        compact ? "text-center" : "text-left",
        selected
          ? "border-primary bg-primary-soft/70 text-foreground shadow-[inset_0_0_0_1px_var(--primary)]"
          : "border-line bg-surface text-foreground hover:border-line-strong",
        disabled ? "cursor-not-allowed opacity-35 hover:border-line" : "cursor-pointer",
      ].join(" ")}
    >
      {compact ? (
        <span className="block font-display text-base font-extrabold">{label}</span>
      ) : (
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold leading-snug text-foreground">{label}</span>
              {badge && (
                <span className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-muted">
                  {badge}
                </span>
              )}
            </div>
            {hint && <span className="mt-0.5 block text-xs leading-relaxed text-muted">{hint}</span>}
          </div>
          <span
            className={[
              "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border transition",
              multi ? "rounded-md" : "rounded-full",
              selected
                ? "border-primary bg-primary text-on-primary"
                : "border-line bg-surface-2 text-transparent",
            ].join(" ")}
          >
            <CheckIcon size={12} />
          </span>
        </div>
      )}
    </button>
  );
}
