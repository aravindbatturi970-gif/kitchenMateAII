export function LogoMark({ size = 40, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      role="img"
      aria-label="KitchenMate AI chef hat and pot logo"
    >
      <defs>
        <linearGradient id="km-logo-gradient" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1a7a4c" />
          <stop offset="1" stopColor="#0e5a37" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#km-logo-gradient)" />
      <path d="M20 30h24v9a7 7 0 0 1-7 7H27a7 7 0 0 1-7-7z" fill="#f6f2e8" />
      <path d="M17 30h30" stroke="#f6f2e8" strokeWidth="3" strokeLinecap="round" />
      <path d="M14 33h4M46 33h4" stroke="#c9e8d4" strokeWidth="3" strokeLinecap="round" />
      <path
        d="M25 23c-3-1-3-6 1-6 1-4 7-4 8 0 4 0 4 5 1 6"
        fill="none"
        stroke="#c9e8d4"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M26 39h12" stroke="#1a7a4c" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark size={compact ? 32 : 38} />
      <span className="flex flex-col leading-none">
        <span className="text-[1.02rem] font-bold tracking-tight text-ink">
          KitchenMate <span className="text-brand">AI</span>
        </span>
        {!compact && (
          <span className="mt-1 text-[0.6rem] font-semibold uppercase tracking-[0.16em] text-muted">
            Cook what you have
          </span>
        )}
      </span>
    </span>
  );
}
