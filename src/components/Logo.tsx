// Geometric athletic mark: high-contrast ink frame with ascending signal-vermilion steps.
export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
      <rect width="32" height="32" rx="7" fill="var(--foreground)" />
      <path d="M7 22h5v-4H7v4Zm6.5 0h5v-8.5h-5V22Zm6.5 0h5V9h-5v13Z" fill="var(--background)" />
      <circle cx="22.5" cy="6.5" r="2" fill="var(--primary)" />
    </svg>
  );
}

export default function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark size={30} />
      <span className="font-display text-lg font-black uppercase tracking-tight text-foreground">
        Level<span className="text-accent">Up</span>
      </span>
    </span>
  );
}
