// LOT design system: shared building blocks for partsLOT, wikiLOT, valueLOT
// and future LOT products. They're built only from the site's tokens
// (src/index.css): shadcn Nova grays, Geist, the brand yellow as the one
// accent (bg-primary for fills, text-primary-text for type), and the
// good/warn/bad status tints. No new colors, so light and dark both work.
// See docs/design-system.md.
import React from "react";
import { cn } from "cn";
import { Link } from "react-router-dom";

// Small mono label above a heading or panel ("OWNER REPORTS").
export function Kicker({ children, className }) {
  return <div className={cn("font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground", className)}>{children}</div>;
}

// Numbered section heading with a hairline, used down long reference pages.
export function SectionRule({ n, title, id, lede, className }) {
  return (
    <div className={cn("mb-3", n === 1 ? "mt-0" : "mt-12", className)}>
      <div className="flex items-baseline gap-3">
        {n != null && <span className="font-mono text-[11px] tracking-widest text-primary-text">{String(n).padStart(2, "0")}</span>}
        <h2 id={id} className="scroll-mt-24 font-heading text-lg font-semibold text-foreground sm:text-xl">{title}</h2>
        <span aria-hidden className="h-px flex-1 translate-y-[-3px] bg-border" />
      </div>
      {lede && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{lede}</p>}
    </div>
  );
}

// Bordered surface with an optional kicker row.
export function Panel({ kicker, aside, title, children, className, id, labelledBy }) {
  return (
    <section id={id} aria-labelledby={labelledBy} className={cn("scroll-mt-24 rounded-lg border bg-card p-4 sm:p-5", className)}>
      {(kicker || aside) && (
        <div className="mb-3 flex items-center justify-between gap-3">
          {kicker ? <Kicker>{kicker}</Kicker> : <span />}
          {aside && <div className="text-xs text-muted-foreground">{aside}</div>}
        </div>
      )}
      {title && <h3 id={labelledBy} className="mb-2 font-heading text-lg font-semibold leading-tight text-foreground">{title}</h3>}
      {children}
    </section>
  );
}

// Status pill. Tones map to the existing status tints only.
const TONES = {
  good: "bg-good text-good-foreground border-transparent",
  warn: "bg-warn text-warn-foreground border-transparent",
  bad: "bg-bad text-bad-foreground border-transparent",
  accent: "bg-primary text-primary-foreground border-transparent",
  neutral: "bg-muted text-foreground border-transparent",
  outline: "bg-transparent text-muted-foreground border-border",
};
export function StatusPill({ tone = "neutral", children, className, dot = true }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded border px-1.5 py-0.5 text-[11px] font-medium leading-4", TONES[tone], className)}>
      {dot && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />}
      {children}
    </span>
  );
}

// Horizontal bar chart. rows: [{ key, label, value, note }]. With onSelect
// each row is a toggle button. The selected row is drawn in the accent.
export function BarChart({ rows, caption, unit = "", selected, onSelect, format = (v) => v.toLocaleString(), className }) {
  const max = Math.max(1, ...rows.map((r) => r.value || 0));
  // value null = no data (drawn as an empty track and a dash, never as zero)
  return (
    <figure className={cn("m-0", className)}>
      {caption && <figcaption className="sr-only">{caption}</figcaption>}
      <ol className="space-y-1.5">
        {rows.map((r) => {
          const on = selected != null && r.key === selected;
          const body = (
            <>
              <span className={cn("w-11 shrink-0 text-left font-mono text-xs", on ? "font-semibold text-foreground" : "text-muted-foreground")}>{r.label}</span>
              <span className="relative h-3.5 flex-1 overflow-hidden rounded-sm bg-muted">
                {r.value != null && <span className={cn("absolute inset-y-0 left-0 rounded-sm transition-[width]", on ? "bg-primary" : "bg-[var(--chart-3)] dark:bg-[var(--chart-2)]")} style={{ width: `${Math.max(2, (r.value / max) * 100)}%` }} />}
              </span>
              <span className={cn("w-12 shrink-0 text-right font-mono text-xs tabular-nums", on ? "font-semibold text-foreground" : "text-foreground")}>{r.value == null ? "—" : format(r.value)}</span>
              {r.note != null && <span className="hidden w-14 shrink-0 text-right font-mono text-[11px] text-muted-foreground sm:block">{r.note}</span>}
            </>
          );
          const aria = `${r.label}: ${r.value == null ? "no data" : `${format(r.value)}${unit ? ` ${unit}` : ""}`}${r.noteLong ? `, ${r.noteLong}` : ""}`;
          return (
            <li key={r.key}>
              {onSelect ? (
                <button type="button" aria-pressed={on} aria-label={aria} onClick={() => onSelect(r.key)} className="flex w-full items-center gap-2.5 rounded px-1 py-0.5 hover:bg-muted/60">{body}</button>
              ) : (
                <div aria-label={aria} className="flex items-center gap-2.5 px-1 py-0.5">{body}</div>
              )}
            </li>
          );
        })}
      </ol>
    </figure>
  );
}

// Grid table: rows × columns, each cell a value or null. Cells shade by
// value within the table, using the accent at stepped opacity.
export function Matrix({ caption, rowHeader, rows, cols, cell, selectedCol, empty = "·" }) {
  const values = rows.flatMap((r) => cols.map((c) => cell(r, c)?.value ?? 0));
  const max = Math.max(1, ...values);
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[420px] border-separate border-spacing-[3px] text-xs">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col" className="text-left font-mono text-xs font-normal uppercase tracking-wider text-muted-foreground">{rowHeader}</th>
            {cols.map((c) => <th key={c.key} scope="col" className={cn("font-mono text-xs font-normal text-muted-foreground", c.key === selectedCol && "text-foreground underline decoration-primary decoration-2 underline-offset-4")}>{c.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key}>
              <th scope="row" className="whitespace-nowrap pr-2 text-left font-medium text-foreground">{r.label}</th>
              {cols.map((c) => {
                const v = cell(r, c);
                const step = v ? Math.ceil((v.value / max) * 4) : 0;
                return (
                  <td key={c.key} title={v?.title} className={cn("h-7 min-w-9 rounded-sm text-center font-mono tabular-nums", !v && "text-muted-foreground/60",
                    step === 1 && "bg-primary/20 text-foreground", step === 2 && "bg-primary/40 text-foreground", step === 3 && "bg-primary/65 text-primary-foreground", step === 4 && "bg-primary text-primary-foreground",
                    !v && "bg-muted/50")}>
                    {v ? v.value.toLocaleString() : empty}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Toggle-button filter row. options: [[value, label, count?]].
export function FilterChips({ label, options, value, onChange, className }) {
  return (
    <div role="group" aria-label={label} className={cn("flex flex-wrap gap-1.5", className)}>
      {options.map(([v, text, count]) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}
          className={cn("inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors",
            value === v ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground")}>
          {text}{count != null && <span className="font-mono text-xs opacity-70">{count}</span>}
        </button>
      ))}
    </div>
  );
}

// Big figure with a label, for summary strips.
export function Figure({ label, value, note, className }) {
  return (
    <div className={cn("min-w-0", className)}>
      <Kicker>{label}</Kicker>
      <div className="mt-1 font-heading text-2xl font-semibold leading-none text-foreground tabular-nums">{value}</div>
      {note && <div className="mt-1 text-xs text-muted-foreground">{note}</div>}
    </div>
  );
}

// Three-step meter (likelihood, confidence). level 1–3.
export function Meter({ level, max = 3, label }) {
  return (
    <span role="img" aria-label={label} className="inline-flex gap-0.5 align-middle">
      {Array.from({ length: max }, (_, i) => <span key={i} className={cn("h-2 w-3.5 rounded-[2px]", i < level ? "bg-primary" : "bg-muted")} />)}
    </span>
  );
}

// Shown right next to any button that sends us something. Browsing needs
// no agreement; sending data does, so the notice sits where that happens.
export function AgreeNote({ action = "sending", className }) {
  return (
    <p className={cn("text-xs text-muted-foreground", className)}>
      By {action}, you agree to our <Link to="/terms" className="underline underline-offset-2 hover:text-foreground">Terms</Link> and <Link to="/privacy" className="underline underline-offset-2 hover:text-foreground">Privacy Policy</Link>.
    </p>
  );
}
