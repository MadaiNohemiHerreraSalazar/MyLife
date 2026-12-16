import type { ReactNode } from "react";

/** Browser-window style card: green dotted title bar + cream body (see reference #1). */
export function Window({
  title,
  action,
  children,
  className = "",
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`cozy-card overflow-hidden ${className}`}>
      <header className="dotted-bar flex items-center justify-between bg-leaf px-4 py-2 text-cream-50">
        <h2 className="font-display text-base">{title}</h2>
        {action}
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}

/** Soft pastel section heading, like "today's habits" in the Notion reference. */
export function Band({
  children,
  tone = "pink",
  className = "",
}: {
  children: ReactNode;
  tone?: "pink" | "gray";
  className?: string;
}) {
  const colors = tone === "pink" ? "bg-[#f3e1dc] text-[#9a6a52]" : "bg-stone-200/70 text-stone-500";
  return <h2 className={`rounded-xl px-3 py-2 font-display text-xl ${colors} ${className}`}>{children}</h2>;
}

export function ProgressBar({ value, max, color = "bg-leaf" }: { value: number; max: number; color?: string }) {
  const pct = max === 0 ? 0 : Math.min(100, Math.round((value / max) * 100));
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-cream-200">
      <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
    </div>
  );
}