import { useRef, type ReactNode, type MouseEvent } from 'react';

/** Card with a cursor-following spotlight (`.spot` in index.css). */
export function Spot({
  children,
  className = '',
  ...rest
}: { children: ReactNode; className?: string } & React.HTMLAttributes<HTMLDivElement>) {
  const ref = useRef<HTMLDivElement>(null);
  const onMove = (e: MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - r.left}px`);
    el.style.setProperty('--my', `${e.clientY - r.top}px`);
  };
  return (
    <div ref={ref} onMouseMove={onMove} className={`spot ${className}`} {...rest}>
      {children}
    </div>
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="eyebrow">{children}</p>;
}

export function SectionHead({
  eyebrow,
  title,
  sub,
  right,
}: {
  eyebrow: string;
  title: string;
  sub?: string;
  right?: ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <Eyebrow>{eyebrow}</Eyebrow>
        <h2 className="mt-2 font-[family-name:var(--font-display)] text-[clamp(1.6rem,3.4vw,2.6rem)] font-semibold leading-[1.1] tracking-tight">
          {title}
        </h2>
        {sub && <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--muted)]">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

const ROLE_STYLE: Record<string, string> = {
  owner: 'border-[rgb(var(--accent)/0.5)] bg-[rgb(var(--accent)/0.12)] text-[rgb(var(--accent))]',
  admin: 'border-[rgb(var(--accent-2)/0.45)] bg-[rgb(var(--accent-2)/0.1)] text-[rgb(var(--accent-2))]',
  dev: 'border-[var(--line-2)] bg-[var(--surface-2)] text-[var(--ink)]',
  mod: 'border-[var(--line-2)] bg-[var(--surface-2)] text-[var(--muted)]',
  designer: 'border-[var(--line-2)] bg-[var(--surface-2)] text-[var(--muted)]',
  member: 'border-[var(--line)] bg-[var(--surface-2)] text-[var(--muted)]',
};

export function RoleChip({ role }: { role: string }) {
  return (
    <span
      className={`rounded-full border px-2 py-[2px] font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.14em] ${
        ROLE_STYLE[role] ?? ROLE_STYLE.member
      }`}
    >
      {role}
    </span>
  );
}

export function Presence({ status }: { status: string }) {
  const map: Record<string, string> = {
    online: 'bg-[rgb(var(--accent))]',
    idle: 'bg-amber-400',
    offline: 'bg-[var(--faint)]',
  };
  return (
    <span className="inline-flex items-center gap-1.5 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">
      <span className={`size-1.5 rounded-full ${map[status] ?? map.offline}`} />
      {status}
    </span>
  );
}

export function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div>
      <dt className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.16em] text-[var(--faint)]">
        {label}
      </dt>
      <dd className="mt-1 font-[family-name:var(--font-display)] text-lg font-semibold tabular-nums">
        {value}
      </dd>
      {hint && <p className="mt-0.5 text-[11px] text-[var(--faint)]">{hint}</p>}
    </div>
  );
}
