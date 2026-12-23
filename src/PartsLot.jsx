// partsLOT: find the part through the problem.
//
// Funnel: car (make → model → year; trim/engine only once researched)
//   → symptom or system → component knowledge → where to buy.
// Data: data/partslot/*.json (reviewed, every fact sourced), mirrored into
// Supabase by scripts/partslot-seed-sql.mjs. Link health comes from the
// 48–72 h sweep (scripts/partslot-sweep.mjs). The active car comes from the
// shared LOT garage (src/lot/garage.js). UI pieces come from src/lot/ui.jsx.
import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowRight, AudioWaveform, BookCheck, Bookmark, BookmarkCheck, Check, CircleDot, Cog, Disc3, ExternalLink, Layers, LifeBuoy, MoveVertical, Scale, Search, ShieldCheck, ShieldQuestion, Store, Wrench } from "lucide-react";
import { cn } from "cn";
import { track } from "./lot/track.js";
import { buttonVariants } from "@/components/ui/button";
import catalog from "../data/partslot/catalog.json";
import symptoms from "../data/partslot/symptoms.json";
import sources from "../data/partslot/sources.json";
import suppliers from "../data/partslot/suppliers.json";
import linkChecks from "../data/partslot/link-checks.json";
import {
  SEOHead, JsonLd, NotFound, GUIDE_CATALOG, slugify, getPrerenderData, formatDataDate,
  SITE_URL, ORG_ID, DEFAULT_SHARE_IMAGE, SITE_PUBLISHED,
} from "./App.jsx";
import { FeedbackPanel, FeedbackSummary, PartsSearch } from "./PartsFeedback.jsx";
import { garage, useActiveCar, useGarage } from "./lot/garage.js";
import { CarPicker, GarageSwitcher, carEntry, carLabel, fieldClass } from "./lot/Garage.jsx";
import { BarChart, FilterChips, Figure, Kicker, Matrix, Meter, Panel, SectionRule, StatusPill } from "./lot/ui.jsx";

export { CarPicker };

// ---------- data helpers ----------
const SOURCE = Object.fromEntries(sources.map((s) => [s.id, s]));
const COMPONENT = Object.fromEntries(catalog.components.map((c) => [c.id, c]));
const ASSEMBLY = Object.fromEntries(catalog.assemblies.map((a) => [a.id, a]));
const SYSTEM = Object.fromEntries(catalog.systems.map((s) => [s.id, s]));
const PUBLISHED = catalog.components.filter((c) => c.published);
const SYMPTOMS = symptoms.filter((s) => s.published);
const systemOf = (c) => SYSTEM[ASSEMBLY[c.assembly_id].system_id];
const SYSTEMS = catalog.systems.map((sys) => ({ ...sys, comps: PUBLISHED.filter((c) => systemOf(c).id === sys.id) })).filter((s) => s.comps.length);
const UPDATED = linkChecks.checkedAt ? linkChecks.checkedAt.slice(0, 10) : SITE_PUBLISHED;
const titleCase = (t) => t.replace(/\b([a-z])/g, (m) => m.toUpperCase()).replace(/\bCv\b/g, "CV");
const fitTitle = (main, brand = "partsLOT") => (`${main} | ${brand}`.length <= 60 ? `${main} | ${brand}` : main);
const SYSTEM_OF_AREA = Object.fromEntries(catalog.systems.flatMap((s) => s.nhtsa_areas.map((a) => [a, s])));

const SECTIONS = [
  ["symptom", "Symptoms"],
  ["noise", "Noises"],
  ["dtc", "Trouble codes"],
  ["cause", "Why it fails"],
  ["consequence", "If you keep driving"],
  ["diagnostic_step", "How to check it"],
];
const LIKELIHOOD = { 3: "Most common", 2: "Common", 1: "Less common" };

// ---------- shared pieces ----------
function Cite({ ids, order }) {
  const nums = ids.map((id) => order.indexOf(id) + 1).filter((n) => n > 0).sort((a, b) => a - b);
  if (!nums.length) return null;
  return (
    <sup className="ml-0.5 font-mono text-xs text-muted-foreground">
      {nums.map((n, i) => <a key={n} href={`#src-${n}`} className="no-underline hover:text-foreground">{i ? "," : ""}{n}</a>)}
    </sup>
  );
}

function SourceList({ order }) {
  return (
    <ol className="space-y-1.5 text-xs leading-relaxed text-muted-foreground">
      {order.map((id, i) => {
        const s = SOURCE[id];
        return (
          <li key={id} id={`src-${i + 1}`} className="flex gap-2">
            <span className="w-5 shrink-0 font-mono">{i + 1}.</span>
            <span>
              {s.kind === "internal"
                ? <>HIGHWAYLOT note: a plain fact about how the part works, not taken from a source.</>
                : <><a href={s.url} rel="noopener" className="underline underline-offset-2 hover:text-foreground">{s.title}</a> — {s.publisher}, accessed {formatDataDate(s.accessed_at)}</>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Breadcrumb({ items }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-3 text-xs tracking-wide text-muted-foreground">
      <Link to="/parts" className="underline underline-offset-2 hover:text-foreground">partsLOT</Link>
      {items.map(([label, to]) => (
        <React.Fragment key={label}> / {to ? <Link to={to} className="underline underline-offset-2 hover:text-foreground">{label}</Link> : label}</React.Fragment>
      ))}
    </nav>
  );
}

const breadcrumbLd = (items) => ({
  "@context": "https://schema.org", "@type": "BreadcrumbList",
  itemListElement: [["partsLOT", "/parts"], ...items].map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${SITE_URL}${path}` })),
});

// Page header band shared by symptom, component and vehicle pages.
function PartsHeader({ crumbs, kicker, title, lede, aside, children }) {
  return (
    <header className="border-b bg-muted/40">
      <div className="mx-auto max-w-5xl px-5 pb-8 pt-6 sm:pb-10">
        <Breadcrumb items={crumbs} />
        <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="min-w-0">
            {kicker && <Kicker className="mb-2">{kicker}</Kicker>}
            <h1 className="font-heading text-3xl font-semibold leading-[1.1] tracking-tight text-foreground sm:text-4xl">{title}</h1>
            {lede && <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">{lede}</p>}
            {children}
          </div>
          {aside}
        </div>
      </div>
    </header>
  );
}

// The active car, shown wherever a page depends on it.
function ActiveCarBar({ car, setCar, prompt = "Pick your car to tailor store links and problem areas." }) {
  const [open, setOpen] = useState(false);
  if (carEntry(car) && !open) {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border bg-card px-4 py-3 text-sm">
        <Kicker>Your vehicle</Kicker>
        <strong className="font-heading text-foreground">{carLabel(car)}</strong>
        <StatusPill tone="warn">Fit not verified by part number</StatusPill>
        <span className="ml-auto flex gap-3 text-xs">
          <Link to={`/parts/${car.make}/${car.model}`} className="underline underline-offset-2">Vehicle reference</Link>
          <button type="button" onClick={() => setOpen(true)} className="text-muted-foreground underline underline-offset-2 hover:text-foreground">Change</button>
        </span>
        <GarageSwitcher className="basis-full" />
      </div>
    );
  }
  return (
    <div className="rounded-lg border bg-card p-4">
      <p className="mb-3 text-sm text-foreground">{prompt}</p>
      <CarPicker car={car} onChange={(c) => { setCar(c); setOpen(false); }} />
      <GarageSwitcher className="mt-3" onPick={() => setOpen(false)} />
    </div>
  );
}

// ---------- retailer directory ----------
const KIND_LABEL = { oem_distributor: "Genuine (OEM)", chain_retailer: "Parts store", online_retailer: "Online store", specialist: "Specialist", manufacturer: "Manufacturer", salvage: "Used / salvage", marketplace: "Marketplace" };
const linkStatus = (url) => linkChecks.results?.[url];

function buildLinks(car, component) {
  const g = carEntry(car);
  if (!g) return [];
  const year = car.year || "";
  const words = [year, g.make, g.label, component?.name].filter(Boolean).join(" ").replace(/&/g, "and");
  const qs = encodeURIComponent(words).replace(/%20/g, "+");
  const sampleOf = (t) => t.replace(/\{(\w+)\}/g, (_, k) => ({ q: "2019+toyota+camry+brake+pads", make: "toyota", year: "2019", model: "camry" })[k] ?? "");
  return suppliers
    .filter((s) => !s.makes || s.makes.includes(g.make))
    .map((s) => {
      let url = s.homepage, how = "Store home page: search there", linkType = "Home page";
      if (s.search_template) { url = s.search_template.replace("{q}", qs); how = "Search for this part on your car"; linkType = "Part search"; }
      else if (s.vehicle_template && year) { url = s.vehicle_template.replace("{make}", slugify(g.make)).replace("{model}", g.label.toLowerCase().replace(/\s+/g, "+")).replace("{year}", year); how = "Your car's catalog: pick the engine, then the part"; linkType = "Vehicle catalog"; }
      const check = linkStatus(s.search_template ? sampleOf(s.search_template) : s.vehicle_template && year ? sampleOf(s.vehicle_template) : s.homepage) || linkStatus(s.homepage);
      return { s, url, how, linkType, check, deep: url !== s.homepage };
    })
    .filter((l) => l.check?.status !== "broken");
}

const linkState = (check) => (!check ? "unchecked" : check.status === "ok" || check.status === "redirected" ? "checked" : check.status === "blocked" ? "blocked" : "failed");
function LinkPill({ check }) {
  const st = linkState(check);
  const date = check ? formatDataDate(check.checkedAt.slice(0, 10)) : "";
  if (st === "checked") return <StatusPill tone="good">Link checked {date}</StatusPill>;
  if (st === "blocked") return <StatusPill tone="outline">Link not checked (store blocks checks)</StatusPill>;
  if (st === "failed") return <StatusPill tone="bad">Link unavailable {date}</StatusPill>;
  return <StatusPill tone="outline">Not checked yet</StatusPill>;
}

const FIT_STATES = [
  ["confirmed", "Fit verified", "A listed source says this exact part number fits this car.", "good"],
  ["conditional", "Fits with a condition", "Only for certain production dates, options, sides or VIN ranges. The condition is shown.", "warn"],
  ["interchange", "Interchangeable", "Not listed for this car, but documented as the same part as one that is.", "neutral"],
  ["superseded", "Superseded", "The original number was replaced by a newer one.", "neutral"],
  ["requires_mod", "Needs modification", "Fits only with changes, which are described.", "warn"],
  ["unverified", "Fit not verified", "Reported or likely, but no source confirms it yet.", "outline"],
];
function FitNotice() {
  return (
    <details className="group rounded-lg border border-dashed px-4 py-3 text-sm">
      <summary className="flex cursor-pointer list-none items-start gap-2 text-foreground">
        <ShieldQuestion size={16} className="mt-0.5 shrink-0 text-warn-foreground" aria-hidden />
        <span><strong>Fit: not verified by us yet.</strong> <span className="text-muted-foreground">Confirm with the store's fit checker or your VIN before buying. <span className="underline underline-offset-2 group-open:hidden">How fit is labeled</span></span></span>
      </summary>
      <dl className="mt-3 grid gap-2.5 sm:grid-cols-2">
        {FIT_STATES.map(([k, label, text, tone]) => (
          <div key={k}>
            <dt>{k === "confirmed" ? <StatusPill tone={tone}><ShieldCheck size={11} aria-hidden className="-ml-0.5" />{label}</StatusPill> : <StatusPill tone={tone}>{label}</StatusPill>}</dt>
            <dd className="mt-0.5 text-xs text-muted-foreground">{text}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

function RetailerDirectory({ car, setCar, component }) {
  const [channel, setChannel] = useState("all");
  const [health, setHealth] = useState("all");
  if (!carEntry(car)) return <ActiveCarBar car={car} setCar={setCar} prompt={`Pick your car to get store links${component ? ` for a ${component.name.toLowerCase()}` : ""} that open on your exact car.`} />;
  const links = buildLinks(car, component);
  const kinds = [...new Set(links.map((l) => l.s.kind))];
  const shown = links.filter((l) => (channel === "all" || l.s.kind === channel) && (health === "all" || linkState(l.check) === health));
  return (
    <div className="space-y-3">
      <ActiveCarBar car={car} setCar={setCar} />
      <FitNotice />
      <p className="text-sm text-foreground">Stores are listed the same way whether or not they pay us.</p>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <FilterChips label="Filter by store type" value={channel} onChange={setChannel}
          options={[["all", "All", links.length], ...kinds.map((k) => [k, KIND_LABEL[k], links.filter((l) => l.s.kind === k).length])]} />
        <FilterChips label="Filter by link check" value={health} onChange={setHealth}
          options={[["all", "Any link"], ["checked", "Link checked"], ["blocked", "Link not checked"]]} />
      </div>
      <div className="overflow-hidden rounded-lg border bg-card">
        <div className="hidden grid-cols-[1.4fr_1fr_1fr_auto] gap-3 border-b bg-muted/50 px-4 py-2 font-mono text-[11px] uppercase tracking-wider text-foreground md:grid">
          <span>Retailer</span><span>Link</span><span>Status</span><span className="w-28" />
        </div>
        {shown.length ? (
          <ul className="divide-y">
            {shown.map(({ s, url, how, linkType, check, deep }) => (
              <li key={s.id} className="grid gap-x-3 gap-y-1.5 px-4 py-3 md:grid-cols-[1.4fr_1fr_1fr_auto] md:items-center">
                <div className="min-w-0">
                  <div className="font-heading text-sm font-semibold text-foreground">{s.name}</div>
                  <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">{KIND_LABEL[s.kind]}</div>
                </div>
                <div className="text-xs text-muted-foreground"><span className="text-foreground">{linkType}</span><span className="block">{how}</span></div>
                <div className="flex flex-wrap gap-1"><StatusPill tone="outline">Fit not verified</StatusPill><LinkPill check={check} /></div>
                <a href={url} rel="noopener nofollow" target="_blank" onClick={() => track("parts_store_click", { supplier: s.id, component: component?.id || null, make: car.make, model: car.model, year: car.year ? Number(car.year) : null, link: deep ? "deep" : "search" })} className={cn(buttonVariants({ variant: deep ? "default" : "outline", size: "sm" }), "w-full shrink-0 md:w-28")}>
                  {deep ? "Check price" : "Visit store"} <ExternalLink size={13} aria-hidden />
                  <span className="sr-only">at {s.name} (opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        ) : <p className="px-4 py-6 text-sm text-muted-foreground">No stores match those filters.</p>}
      </div>
      <p className="text-xs text-muted-foreground">Prices and stock live on each store's site; we don't copy them. Links are not paid placements. Every link is re-checked every 2–3 days; stores that block automated checks are shown as unverified, not broken.{component && <> Bought one? <a href="#k-report" className="underline underline-offset-2">Tell us how it went</a>.</>}</p>
    </div>
  );
}

// ---------- symptom explorer ----------
// Which symptoms name a part as a cause, for the systems tool.
const SYMPTOMS_OF = {};
for (const s of SYMPTOMS) for (const c of s.causes) (SYMPTOMS_OF[c.component] ||= []).push(s);
const SYSTEM_ICON = { brakes: Disc3, steering: LifeBuoy, suspension: MoveVertical, drivetrain: Cog, wheels: CircleDot };
const SYSTEM_BLURB = {
  brakes: "Squeal, grind, pulsing pedal, longer stops.",
  steering: "Wander, play in the wheel, clunks when you turn.",
  suspension: "Clunks over bumps, sway, a loose or bouncy ride.",
  drivetrain: "Clicks on tight turns, vibration as you speed up.",
  wheels: "A hum or growl that rises with speed.",
};

function SymptomExplorer({ car, compact }) {
  const [sel, setSel] = useState(SYMPTOMS[0]?.id);
  const s = SYMPTOMS.find((x) => x.id === sel) || SYMPTOMS[0];
  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.4fr)]">
      <div className="flex flex-col gap-1.5" role="tablist" aria-label="Choose a symptom" aria-orientation="vertical">
        {SYMPTOMS.map((x) => (
          <button key={x.id} type="button" role="tab" aria-selected={s.id === x.id} aria-controls="symptom-result" onClick={() => setSel(x.id)}
            className={cn("flex min-h-12 items-center gap-3 rounded-lg border px-3.5 py-2.5 text-left text-sm font-medium transition-colors",
              s.id === x.id ? "border-primary bg-primary/10 text-foreground" : "bg-card text-foreground hover:border-foreground/40")}>
            <AudioWaveform size={16} aria-hidden className={cn("shrink-0", s.id === x.id ? "text-primary-text" : "text-muted-foreground")} />
            <span className="min-w-0 flex-1">{x.title}</span>
            <span className="text-xs text-muted-foreground">{x.causes.length} causes</span>
          </button>
        ))}
      </div>
      <div id="symptom-result" role="tabpanel" aria-live="polite" className="rounded-xl border bg-card p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-heading text-lg font-semibold text-foreground">{s.title}</h3>
          {carEntry(car) && <span className="text-xs text-muted-foreground">{carLabel(car)}</span>}
        </div>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{s.summary}</p>
        <ol className="mt-4 divide-y border-y">
          {s.causes.slice().sort((a, b) => b.likelihood - a.likelihood).map((c) => (
            <li key={c.component}>
              <Link to={`/parts/components/${c.component}`} className="group grid grid-cols-[auto_1fr_auto] items-center gap-3 py-3 no-underline">
                <Meter level={c.likelihood} label={LIKELIHOOD[c.likelihood]} />
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-foreground group-hover:underline">{COMPONENT[c.component].name}</span>
                  {!compact && <span className="block text-xs text-muted-foreground">{c.tell}</span>}
                </span>
                <ArrowRight size={14} aria-hidden className="text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ol>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-sm text-xs text-muted-foreground">Common causes from repair publishers, not a diagnosis.</p>
          <Link to={`/parts/symptoms/${s.id}`} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "no-underline")}>Full guide with sources <ArrowRight size={14} aria-hidden /></Link>
        </div>
      </div>
    </div>
  );
}

// ---------- systems index ----------
// The parts map: every system as a full card, every part with what it does
// and the symptoms that point to it. Static on purpose, so it reads whole.
function SystemsIndex({ flagged = {}, onPick }) {
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const match = (c) => !needle || `${c.name} ${(c.aka || []).join(" ")} ${c.summary} ${(SYMPTOMS_OF[c.id] || []).map((s) => s.title).join(" ")}`.toLowerCase().includes(needle);
  const systems = SYSTEMS.map((s) => ({ ...s, shown: s.comps.filter(match) })).filter((s) => s.shown.length);
  return (
    <div>
      <label className="relative mb-4 block max-w-md">
        <span className="sr-only">Filter parts</span>
        <Search size={15} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Filter ${PUBLISHED.length} parts by name or symptom`} className={cn(fieldClass, "pl-9")} />
      </label>
      {systems.length ? (
        <div className="gap-4 md:columns-2">
          {systems.map((sys) => {
            const Icon = SYSTEM_ICON[sys.id] || Layers;
            return (
              <div key={sys.id} className="mb-4 break-inside-avoid overflow-hidden rounded-xl border bg-card">
                <div className="flex items-center gap-3 border-b bg-muted/50 px-4 py-3.5">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary text-[#1B2431]"><Icon size={20} aria-hidden /></span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <h3 className="font-heading text-base font-semibold text-foreground">{sys.name}</h3>
                      <span className="text-xs text-muted-foreground">{sys.comps.length} {sys.comps.length === 1 ? "part" : "parts"}</span>
                    </span>
                    <span className="block text-xs text-muted-foreground">{SYSTEM_BLURB[sys.id]}</span>
                  </span>
                  {flagged[sys.id] > 0 && <StatusPill tone="warn">Owner reports · {flagged[sys.id]} yr</StatusPill>}
                </div>
                <ul className="divide-y">
                  {sys.shown.map((c) => (
                    <li key={c.id}>
                      <Link to={`/parts/components/${c.id}`} onClick={onPick} className="group flex items-start gap-3 px-4 py-3 no-underline hover:bg-muted/40">
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold text-foreground group-hover:underline">{c.name}</span>
                          <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{c.summary}</span>
                          {SYMPTOMS_OF[c.id]?.length > 0 && (
                            <span className="mt-1.5 flex flex-wrap gap-1">
                              {SYMPTOMS_OF[c.id].map((s) => <span key={s.id} className="rounded border px-1.5 py-0.5 text-[11px] text-foreground/80">{s.title}</span>)}
                            </span>
                          )}
                        </span>
                        <ArrowRight size={15} aria-hidden className="mt-0.5 shrink-0 text-muted-foreground" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      ) : <p className="text-sm text-muted-foreground">No part matches “{q}”. Try the search above, or a symptom.</p>}
    </div>
  );
}

// ---------- pages ----------
export function PartsHub() {
  const [car, setCar] = useActiveCar();
  const navigate = useNavigate();
  const g = carEntry(car);
  return (
    <div>
      <SEOHead
        title="Car Parts by Symptom: Find the Part You Need | partsLOT"
        description="Describe the noise or problem, see which part usually causes it and how to check, then compare where to buy it for your car. Free, sourced, no guesswork."
        path="/parts"
      />
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "CollectionPage", name: "partsLOT", url: `${SITE_URL}/parts`, publisher: { "@id": ORG_ID },
        mainEntity: { "@type": "ItemList", itemListElement: [...SYMPTOMS.map((s) => [s.title, `/parts/symptoms/${s.id}`]), ...PUBLISHED.map((c) => [c.name, `/parts/components/${c.id}`])].map(([name, p], i) => ({ "@type": "ListItem", position: i + 1, name, url: `${SITE_URL}${p}` })) },
      }} />

      {/* Header: the question people actually arrive with, and the search
          box to answer it, front and center. */}
      <div className="border-b bg-muted/40">
        <div className="mx-auto max-w-3xl px-5 py-12 text-center sm:py-16">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border bg-background px-3 py-1 text-xs font-medium text-foreground">
            <span className="h-2 w-2 rounded-full bg-primary" aria-hidden />partsLOT
          </div>
          <h1 className="font-heading text-4xl font-semibold leading-[1.05] tracking-tight text-foreground sm:text-6xl">What's your car doing?</h1>
          <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-muted-foreground">Describe the noise or feeling in your own words. We'll show the part that usually causes it, how to check it, and where to buy it. Every fact is sourced, and we don't sell parts.</p>
          <div className="mx-auto mt-7 max-w-xl text-left"><PartsSearch car={car} big /></div>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {SYMPTOMS.slice(0, 4).map((s) => (
              <Link key={s.id} to={`/parts/symptoms/${s.id}`} className="rounded-full border bg-background px-3 py-1.5 text-xs text-foreground no-underline hover:border-foreground/40">{s.title}</Link>
            ))}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-5">
        {/* The vehicle: centered, on its own, everything below follows it. */}
        <section aria-labelledby="hub-car" className="mx-auto -mt-6 max-w-2xl rounded-xl border-2 border-primary bg-card p-5 text-center shadow-sm sm:p-6">
          <div className="text-xs font-medium text-primary-text">Your car</div>
          <h2 id="hub-car" className="mt-1 font-heading text-2xl font-semibold text-foreground">{g ? carLabel(car) : "Start with what you drive"}</h2>
          <p className="mt-1 text-xs text-muted-foreground">{g ? "Saved in your garage on this device. Fit is checked separately." : "Optional. Tailors problem areas and store links. Saved on this device."}</p>
          <div className="mx-auto mt-4 max-w-xl text-left">
            <CarPicker car={car} onChange={setCar} />
            <GarageSwitcher className="mt-2.5" />
          </div>
          {g && (
            <div className="mt-4 flex flex-wrap justify-center gap-2 border-t pt-4">
              <button type="button" onClick={() => navigate(`/parts/${car.make}/${car.model}`)} className={buttonVariants({ variant: "default" })}>Open {g.make} {g.label} reference <ArrowRight size={14} aria-hidden /></button>
              <Link to="/garage" className={cn(buttonVariants({ variant: "outline" }), "no-underline")}>Garage</Link>
            </div>
          )}
        </section>

        <div className="py-12">
          <section id="systems" className="scroll-mt-6">
            <div className="mb-5 text-center">
              <h2 className="font-heading text-2xl font-semibold text-foreground sm:text-3xl">Explore by system</h2>
              <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground">Every part we cover, grouped the way a mechanic thinks about the car. Each part page covers symptoms, noises, trouble codes, causes, what happens if you keep driving, and how to check it.</p>
            </div>
            <SystemsIndex />
          </section>

          <section id="symptoms" className="mt-14 scroll-mt-6">
            <div className="mb-5 text-center">
              <h2 className="font-heading text-2xl font-semibold text-foreground sm:text-3xl">Or start from what you notice</h2>
              <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground">Pick a symptom to see the parts that usually cause it, most common first.</p>
            </div>
            <SymptomExplorer car={car} />
          </section>

          <section aria-labelledby="how" className="mt-14 rounded-xl border bg-muted/40 p-5 sm:p-8">
            <h2 id="how" className="text-center font-heading text-2xl font-semibold text-foreground">How partsLOT works</h2>
            <ol className="mt-6 grid gap-4 md:grid-cols-3">
              {[
                [AudioWaveform, "Describe it", "Search in your own words or pick a symptom. We match how owners actually describe problems."],
                [Wrench, "See the likely part", "Causes ranked most common first, with how to check each one before you buy."],
                [Store, "Compare stores", "Links open each store's own search for your car. We don't sell parts."],
              ].map(([Icon, title, text], i) => (
                <li key={title} className="rounded-lg border bg-card p-4">
                  <div className="flex items-center gap-3">
                    <span className="grid h-9 w-9 place-items-center rounded-full bg-primary text-sm font-semibold text-[#1B2431]">{i + 1}</span>
                    <Icon size={18} aria-hidden className="text-muted-foreground" />
                  </div>
                  <h3 className="mt-3 font-heading text-base font-semibold text-foreground">{title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{text}</p>
                </li>
              ))}
            </ol>
            <ul className="mt-6 grid gap-3 border-t pt-5 text-sm md:grid-cols-3">
              {[
                [BookCheck, "Sourced", "Every symptom, cause and check cites a repair publisher, parts maker or regulator."],
                [ShieldQuestion, "Honest about fit", "We say when fit is confirmed and when it isn't. Confirm with the store."],
                [Scale, "Store-neutral", "Stores are listed the same way whether or not they pay us. Links are checked every 2–3 days."],
              ].map(([Icon, title, text]) => (
                <li key={title} className="flex gap-3">
                  <Icon size={18} aria-hidden className="mt-0.5 shrink-0 text-primary-text" />
                  <span><strong className="text-foreground">{title}.</strong> <span className="text-muted-foreground">{text}</span></span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}

export function PartsSymptom() {
  const { slug } = useParams();
  const s = SYMPTOMS.find((x) => x.id === slug);
  const [car, setCar] = useActiveCar();
  if (!s) return <NotFound />;
  const order = [...new Set([...s.causes.flatMap((c) => c.sources), ...(s.owner_words ? [s.owner_words.source] : [])])];
  const path = `/parts/symptoms/${s.id}`;
  const description = `${s.summary.split(". ")[0]}. See the likely causes, how to tell them apart and which part to check.`.slice(0, 158);
  const causes = s.causes.slice().sort((a, b) => b.likelihood - a.likelihood);
  return (
    <div>
      <SEOHead title={fitTitle(`${s.title}? Likely Causes`)} description={description} path={path} />
      <JsonLd data={[
        { "@context": "https://schema.org", "@type": "Article", headline: `${s.title}: likely causes`, description: s.summary, image: DEFAULT_SHARE_IMAGE, datePublished: SITE_PUBLISHED, dateModified: UPDATED, mainEntityOfPage: `${SITE_URL}${path}`, author: { "@id": ORG_ID }, publisher: { "@id": ORG_ID } },
        breadcrumbLd([["Symptoms", "/parts"], [s.title, path]]),
      ]} />
      <PartsHeader crumbs={[["Symptoms", "/parts#symptoms"], [s.title]]} kicker="Symptom guide" title={s.title}
        lede={carEntry(car) ? `Likely causes on a ${carLabel(car)}, most common first.` : "Likely causes, most common first."}>
        <div className="mt-5 flex flex-wrap gap-6">
          <Figure label="Likely causes" value={causes.length} />
          <Figure label="Systems" value={new Set(causes.map((c) => systemOf(COMPONENT[c.component]).id)).size} />
          <Figure label="Sources" value={order.length} />
        </div>
      </PartsHeader>
      <div className="mx-auto max-w-3xl px-5 py-10">
        <section aria-labelledby="hl-short-answer" className="mb-8 rounded-lg border border-primary/50 bg-card p-4">
          <h2 id="hl-short-answer" className="mb-1 text-xs font-semibold uppercase tracking-wide text-primary-text">Short answer</h2>
          <p className="leading-relaxed text-foreground">{s.summary}</p>
        </section>

        {s.owner_words && (
          <section aria-labelledby="hl-owner-words" className="mb-8">
            <h2 id="hl-owner-words" className="font-heading text-sm font-semibold text-foreground">How owners describe it</h2>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {s.owner_words.phrases.map((p) => <li key={p} className="rounded-md border bg-card px-2.5 py-1 text-sm text-foreground">{p}</li>)}
            </ul>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Common wording in {s.owner_words.sample} NHTSA owner complaints we read for this guide. It shows how people put it, not how often the problem happens.
              <Cite ids={[s.owner_words.source]} order={order} />
            </p>
          </section>
        )}

        <SectionRule n={1} title="Likely causes" lede="Ranked by how often repair publishers name them for this symptom. Use the tell to narrow it down." />
        <ol className="space-y-2.5">
          {causes.map((c, i) => {
            const comp = COMPONENT[c.component];
            return (
              <li key={c.component} className="relative flex items-start gap-4 rounded-lg border bg-card p-4 transition-colors hover:border-foreground/40">
                <span className="mt-0.5 font-mono text-xs text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <Link to={`/parts/components/${comp.id}`} className="font-heading font-semibold text-foreground no-underline after:absolute after:inset-0 hover:underline">{comp.name}</Link>
                    <span className="flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-muted-foreground"><Meter level={c.likelihood} label={LIKELIHOOD[c.likelihood]} />{LIKELIHOOD[c.likelihood]} · {systemOf(comp).name}</span>
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground"><span className="font-medium text-foreground">The tell: </span>{c.tell}<span className="relative z-10"><Cite ids={c.sources} order={order} /></span></p>
                </div>
                <ArrowRight size={16} className="mt-1 shrink-0 text-muted-foreground" aria-hidden />
              </li>
            );
          })}
        </ol>
        <p className="mt-3 text-sm text-foreground">A noise can have more than one cause. A likely cause here doesn't confirm the part has failed.</p>
        <p className="mt-1 text-xs text-muted-foreground">These parts can sound alike. If you can't tell which it is, a mechanic can check them all in one inspection.</p>
        {causes.some((c) => ["brakes", "steering"].includes(systemOf(COMPONENT[c.component]).id)) && (
          <p role="note" className="mt-3 rounded-lg border border-bad-border bg-bad px-4 py-3 text-sm text-bad-foreground">
            If braking, steering or control is affected, stop driving when it is safe to do so and get qualified help.
          </p>
        )}

        <SectionRule n={2} title="Your car" lede="Open a cause above to see how to check it and where to buy it for your car." />
        <ActiveCarBar car={car} setCar={setCar} />

        <SectionRule n={3} title="Other symptoms" />
        <ul className="flex flex-wrap gap-2">
          {SYMPTOMS.filter((x) => x.id !== s.id).map((x) => <li key={x.id}><Link to={`/parts/symptoms/${x.id}`} className="inline-block rounded-md border bg-card px-3 py-1.5 text-sm text-foreground no-underline hover:border-foreground/40">{x.title}</Link></li>)}
        </ul>

        <SectionRule n={4} title="Sources" />
        <SourceList order={order} />
      </div>
    </div>
  );
}

export function PartsComponent() {
  const { slug } = useParams();
  const c = PUBLISHED.find((x) => x.id === slug);
  const [car, setCar] = useActiveCar();
  const { activeCar, saved } = useGarage();
  if (!c) return <NotFound />;
  const order = [...new Set(c.knowledge.flatMap((k) => k.sources))];
  const path = `/parts/components/${c.id}`;
  const causedBy = SYMPTOMS.filter((s) => s.causes.some((x) => x.component === c.id));
  const sys = systemOf(c);
  const present = SECTIONS.filter(([key]) => c.knowledge.some((k) => k.section === key));
  const isSaved = activeCar && saved.some((s) => s.carId === activeCar.id && s.component === c.id);
  const toc = [...present.map(([key, t]) => [`k-${key}`, t]), causedBy.length && ["k-symptoms", "Symptoms that point here"], c.related?.length && ["k-related", "Often confused with"], ["k-buy", "Where to buy"], ["k-report", "Tell us what happened"], ["k-sources", "Sources"]].filter(Boolean);
  let n = 0;
  return (
    <div>
      <SEOHead
        title={fitTitle(`Bad ${titleCase(c.name)}: Symptoms, Noises & Causes`)}
        description={`Signs of a failing ${c.name.toLowerCase()}: the symptoms and noises, why it fails, what happens if you keep driving, and how to check it — with sources.`.slice(0, 158)}
        path={path}
      />
      <JsonLd data={[
        { "@context": "https://schema.org", "@type": "Article", headline: `Bad ${c.name.toLowerCase()}: symptoms, noises & causes`, description: c.summary, image: DEFAULT_SHARE_IMAGE, datePublished: SITE_PUBLISHED, dateModified: UPDATED, mainEntityOfPage: `${SITE_URL}${path}`, author: { "@id": ORG_ID }, publisher: { "@id": ORG_ID }, about: { "@type": "Thing", name: c.name } },
        breadcrumbLd([[sys.name, "/parts"], [c.name, path]]),
      ]} />
      <PartsHeader crumbs={[[sys.name, "/parts#systems"], [c.name]]} kicker={`${sys.name} · ${ASSEMBLY[c.assembly_id].name}`} title={`Bad ${c.name.toLowerCase()}`} lede={c.summary}
        aside={activeCar ? (
          <button type="button" aria-pressed={!!isSaved} onClick={() => garage.toggleSaved(activeCar.id, c.id)} className={buttonVariants({ variant: isSaved ? "secondary" : "outline", size: "sm" })}>
            {isSaved ? <BookmarkCheck size={14} aria-hidden /> : <Bookmark size={14} aria-hidden />}{isSaved ? "Saved to garage" : "Save to garage"}
          </button>
        ) : null}>
        {c.aka?.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <Kicker>Also called</Kicker>
            {c.aka.map((a) => <span key={a} className="rounded border bg-background px-2 py-0.5 font-mono">{a}</span>)}
          </div>
        )}
        <div className="mt-5 flex flex-wrap gap-6">
          <Figure label="Sections" value={present.length} />
          <Figure label="Sources" value={order.filter((id) => SOURCE[id].kind !== "internal").length} />
          <Figure label="Symptoms" value={causedBy.length} />
        </div>
      </PartsHeader>

      <div className="mx-auto grid max-w-5xl gap-10 px-5 py-10 lg:grid-cols-[180px_minmax(0,1fr)]">
        <nav aria-label="On this page" className="hidden lg:block">
          <div className="sticky top-6">
            <Kicker className="mb-2">On this page</Kicker>
            <ol className="space-y-1.5 border-l text-sm">
              {toc.map(([id, t]) => <li key={id}><a href={`#${id}`} className="-ml-px block border-l border-transparent pl-3 text-muted-foreground no-underline hover:border-foreground hover:text-foreground">{t}</a></li>)}
            </ol>
          </div>
        </nav>

        <div className="min-w-0 max-w-3xl">
          {SECTIONS.map(([key, title]) => {
            const items = c.knowledge.filter((k) => k.section === key);
            if (!items.length) return null;
            n += 1;
            return (
              <section key={key} aria-labelledby={`k-${key}`}>
                <SectionRule n={n} title={title} id={`k-${key}`} />
                <ul className="space-y-2">
                  {items.map((k, i) => (
                    <li key={i} className="flex gap-3 text-[15px] leading-relaxed text-foreground">
                      <span aria-hidden className="mt-[0.7em] h-px w-3 shrink-0 bg-primary" />
                      <span>{k.body}{k.basis === "internal" && <span className="ml-1 text-xs text-muted-foreground">(our note)</span>}<Cite ids={k.sources} order={order} /></span>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}

          {causedBy.length > 0 && (
            <section>
              <SectionRule n={++n} title="Symptoms that point here" id="k-symptoms" />
              <ul className="flex flex-wrap gap-2">
                {causedBy.map((s) => {
                  const lk = s.causes.find((x) => x.component === c.id).likelihood;
                  return <li key={s.id}><Link to={`/parts/symptoms/${s.id}`} className="inline-flex items-center gap-2 rounded-md border bg-card px-3 py-1.5 text-sm text-foreground no-underline hover:border-foreground/40"><Meter level={lk} label={LIKELIHOOD[lk]} />{s.title}</Link></li>;
                })}
              </ul>
            </section>
          )}

          {c.related?.length > 0 && (
            <section>
              <SectionRule n={++n} title="Often confused with" id="k-related" />
              <ul className="grid gap-2.5 sm:grid-cols-2">
                {c.related.map((r) => (
                  <li key={r.id}>
                    <Link to={`/parts/components/${r.id}`} className="hl-listing-card block h-full rounded-lg border bg-card p-3.5 no-underline">
                      <span className="block font-heading text-sm font-semibold text-foreground">{COMPONENT[r.id].name}</span>
                      <span className="block text-xs text-muted-foreground">{r.reason}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section>
            <SectionRule n={++n} title={`Where to buy a ${c.name.toLowerCase()}`} id="k-buy" />
            <RetailerDirectory car={car} setCar={setCar} component={c} />
          </section>

          <section aria-labelledby="k-report">
            <SectionRule n={++n} title="Tell us what happened" id="k-report" />
            <FeedbackSummary componentId={c.id} car={carEntry(car) ? car : null} />
            <FeedbackPanel component={c} car={car} setCar={setCar} CarPicker={CarPicker} />
          </section>

          <section className="mt-12 border-t pt-5">
            <h2 id="k-sources" className="mb-2 scroll-mt-24 text-xs font-semibold text-foreground">Sources</h2>
            <SourceList order={order} />
            <p className="mt-3 text-xs text-muted-foreground">General guidance, not a diagnosis for your car. Steering, suspension and brake faults are safety issues: have them checked if you're unsure. Updated {formatDataDate(UPDATED)}.</p>
          </section>
        </div>
      </div>
    </div>
  );
}

// Per-car reference: the car is the centerpiece; NHTSA owner complaints by
// model year, which of our systems show up, parts, symptoms and stores.
export function PartsVehicle() {
  const { make: makeSlug, model: modelSlug } = useParams();
  const g = GUIDE_CATALOG.find((x) => slugify(x.make) === makeSlug && slugify(x.modelKey) === modelSlug);
  const key = `${makeSlug}/${modelSlug}`;
  const seeded = getPrerenderData().nhtsa?.[key] || null;
  const [history, setHistory] = useState(seeded);
  const { cars } = useGarage();
  const [activeCar, setCar] = useActiveCar();
  const savedHere = cars.find((c) => c.make === makeSlug && c.model === modelSlug) || null;
  const [localYear, setLocalYear] = useState("");
  const year = savedHere?.year || localYear;
  useEffect(() => {
    if (seeded || !g) return;
    let off = false;
    fetch(`/data/nhtsa/${key}.json`).then((r) => (r.ok ? r.json() : null)).then((d) => { if (!off) setHistory(d); }).catch(() => {});
    return () => { off = true; };
  }, [key]);
  if (!g) return <NotFound />;
  const name = `${g.make} ${g.label}`;
  const path = `/parts/${key}`;
  const thisCar = { make: makeSlug, model: modelSlug, year };
  const isActive = activeCar?.make === makeSlug && activeCar?.model === modelSlug;
  const setYear = (y) => (savedHere ? garage.update(savedHere.id, { year: y }) : setLocalYear(y));
  const adopt = () => { if (!isActive) setCar(thisCar); };

  const years = (history?.years || []).map((y) => ({ ...y, complaints: y.complaints > 0 ? Number(y.complaints) : null, recalls: Number(y.recalls) || 0 })).sort((a, b) => a.year - b.year);
  const missing = years.filter((y) => y.complaints == null).map((y) => y.year);
  const yearRows = years.map((y) => ({ key: String(y.year), label: String(y.year), value: y.complaints, note: String(y.recalls), noteLong: `${y.recalls} recalls` }));
  const pick = years.find((y) => String(y.year) === String(year)) || null;
  // For each system, the model years where its NHTSA area ranked in that
  // year's top three complaint areas (counts are NHTSA's).
  const hitsFor = (sys) => years.flatMap((y) => (y.top || []).filter(([area]) => sys.nhtsa_areas.includes(area)).map(([, count]) => ({ year: y.year, count })));
  const flagged = Object.fromEntries(SYSTEMS.map((s) => [s.id, hitsFor(s).length]));
  const totals = { complaints: years.reduce((a, y) => a + (y.complaints || 0), 0), recalls: years.reduce((a, y) => a + (y.recalls || 0), 0) };
  const peak = years.reduce((m, y) => (y.complaints != null && (!m || y.complaints > m.complaints) ? y : m), null);

  const tabs = [["overview", "Overview"], ["systems", "Parts by system"], ["symptoms", "Symptoms"], ["retailers", "Retailer directory"]];

  return (
    <div>
      <SEOHead
        title={fitTitle(`${name} Parts: Common Problems by System`)}
        description={`Which ${name} systems owners report most to NHTSA by model year, the parts behind common noises and problems, and where to buy them.`.slice(0, 158)}
        path={path}
      />
      <JsonLd data={[
        { "@context": "https://schema.org", "@type": "CollectionPage", name: `${name} parts`, url: `${SITE_URL}${path}`, publisher: { "@id": ORG_ID } },
        breadcrumbLd([[name, path]]),
      ]} />
      <PartsHeader crumbs={[[name]]} kicker="Vehicle reference" title={`${name} parts`}
        lede="Problem areas from NHTSA owner complaints, the parts behind them, and where to source them."
        aside={
          <div className="w-full rounded-lg border bg-card p-4 lg:w-72">
            <Kicker>Your vehicle</Kicker>
            <div className="mt-1 font-heading text-lg font-semibold text-foreground">{year ? `${year} ` : ""}{name}</div>
            <label className="mt-2 block text-xs font-medium text-muted-foreground">Model year
              <select className={cn(fieldClass, "mt-1")} value={year} onChange={(e) => setYear(e.target.value)}>
                <option value="">Choose year</option>
                {Array.from({ length: 21 }, (_, i) => String(new Date().getFullYear() + 1 - i)).map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </label>
            <div className="mt-2"><StatusPill tone="warn">Fit not verified by part number</StatusPill></div>
            <div className="mt-3 flex flex-wrap gap-2">
              {savedHere ? (
                isActive ? <span className="inline-flex items-center gap-1 text-xs text-good-foreground"><Check size={13} aria-hidden /> Active in your garage</span>
                  : <button type="button" onClick={() => garage.setActive(savedHere.id)} className={buttonVariants({ variant: "outline", size: "sm" })}>Make active</button>
              ) : <button type="button" onClick={() => garage.upsert(thisCar)} className={buttonVariants({ variant: "default", size: "sm" })}>Save to garage</button>}
              <Link to="/parts" className="self-center text-xs text-muted-foreground underline underline-offset-2">Change vehicle</Link>
            </div>
          </div>
        } />

      <nav aria-label="Vehicle sections" className="sticky top-0 z-20 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl gap-5 overflow-x-auto px-5">
          {tabs.map(([id, t]) => <a key={id} href={`#${id}`} className="whitespace-nowrap border-b-2 border-transparent py-3 text-sm font-medium text-muted-foreground no-underline hover:border-foreground hover:text-foreground">{t}</a>)}
        </div>
      </nav>

      <div className="mx-auto max-w-5xl px-5 py-10">
        <section id="overview" aria-labelledby="ov-h" className="scroll-mt-16">
          <SectionRule n={1} id="ov-h" title="What owners report" lede={`Complaints filed with NHTSA for each ${name} model year. ${year ? `Your ${year} is highlighted. ` : ""}Pick a year to see its top problem areas.`} />
          {!history ? (
            <p className="text-sm text-muted-foreground">Loading NHTSA complaint data…</p>
          ) : !years.length ? (
            <p className="text-sm text-muted-foreground">No NHTSA complaint data for this model yet.</p>
          ) : (
            <>
              <div className="mb-4 flex flex-wrap gap-x-8 gap-y-3">
                <Figure label="Complaints" value={totals.complaints.toLocaleString()} note={`${years[0].year}–${years[years.length - 1].year} model years${missing.length ? `, ${missing.length} without data` : ""}`} />
                <Figure label="Recall campaigns" value={totals.recalls.toLocaleString()} note="counted per model year" />
                {peak && <Figure label="Most reported year" value={peak.year} note={`${peak.complaints.toLocaleString()} complaints`} />}
              </div>
              <div className="grid gap-3 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
                <Panel kicker="Owner complaints by model year" aside={<span className="font-mono">NHTSA</span>}>
                  <div className="mb-2 hidden justify-end gap-2.5 pr-1 font-mono text-xs uppercase tracking-wider text-muted-foreground sm:flex"><span className="w-12 text-right">Filed</span><span className="w-16 text-right">Recalls</span></div>
                  <BarChart rows={yearRows} caption={`${name} NHTSA owner complaints by model year`} unit="complaints" selected={year || null} onSelect={(k) => setYear(year === k ? "" : k)} />
                  <p className="mt-3 text-xs text-muted-foreground">Counts are complaints owners filed, not failure rates. Older and more common models collect more.{missing.length > 0 && <> A dash means NHTSA returned no complaints for that year when we last checked ({missing.join(", ")}), so treat it as missing data, not as zero problems.</>}</p>
                </Panel>
                <Panel kicker={pick ? `${pick.year} model year` : "Pick a model year"}>
                  {pick ? (
                    <>
                      <div className="flex gap-6"><Figure label="Complaints" value={pick.complaints == null ? "—" : pick.complaints.toLocaleString()} note={pick.complaints == null ? "no data returned" : null} /><Figure label="Recalls" value={pick.recalls} /></div>
                      <Kicker className="mb-1.5 mt-4">Top complaint areas</Kicker>
                      {!(pick.top || []).length && <p className="text-sm text-muted-foreground">No complaint breakdown for this year.</p>}
                      <ol className="divide-y border-y text-sm">
                        {(pick.top || []).map(([area, count], i) => {
                          const sys = SYSTEM_OF_AREA[area];
                          return (
                            <li key={area} className="flex items-center justify-between gap-3 py-2">
                              <span className="min-w-0"><span className="mr-2 font-mono text-xs text-muted-foreground">{i + 1}</span><span className="text-foreground">{area}</span>
                                {sys && SYSTEMS.some((s) => s.id === sys.id) ? <a href="#systems" className="ml-2 text-xs underline underline-offset-2">{sys.name} parts</a> : <span className="ml-2 text-xs text-muted-foreground">not covered yet</span>}
                              </span>
                              <span className="font-mono text-xs tabular-nums text-foreground">{count.toLocaleString()}</span>
                            </li>
                          );
                        })}
                      </ol>
                      <p className="mt-2 text-xs text-muted-foreground">Recall details: <a href="https://www.nhtsa.gov/recalls" rel="noopener" className="underline underline-offset-2">NHTSA recalls lookup</a>. Check your VIN there.</p>
                    </>
                  ) : <p className="text-sm text-muted-foreground">Select a bar, or set your model year, to see that year's top three complaint areas and the parts behind them.</p>}
                </Panel>
              </div>
              <Panel kicker="Where our systems appear" className="mt-3" aside="top-3 area that year">
                <Matrix caption={`Model years where each system was one of ${name}'s top three NHTSA complaint areas`} rowHeader="System"
                  rows={SYSTEMS.map((s) => ({ key: s.id, label: s.name, sys: s }))}
                  cols={years.map((y) => ({ key: String(y.year), label: `'${String(y.year).slice(2)}`, y }))}
                  selectedCol={year || null}
                  cell={(r, c) => { const hit = (c.y.top || []).find(([area]) => r.sys.nhtsa_areas.includes(area)); return hit ? { value: hit[1], title: `${c.y.year}: ${hit[0]}, ${hit[1]} complaints` } : null; }} />
                <p className="mt-2 text-xs text-muted-foreground">A number means that system's NHTSA area was one of that year's top three, with its complaint count. A dot means it wasn't in the top three (NHTSA's count for it isn't shown here). Full history: <Link to={`/wikilot/${key}`} className="underline underline-offset-2">{name} on wikiLOT</Link>.</p>
              </Panel>
            </>
          )}
        </section>

        <section id="systems" className="scroll-mt-16">
          <SectionRule n={2} title="Parts by system" lede={`Systems flagged “owner reports” were a top-three NHTSA complaint area in at least one ${name} model year.`} />
          <SystemsIndex flagged={flagged} onPick={adopt} />
        </section>

        <section id="symptoms" className="scroll-mt-16">
          <SectionRule n={3} title="What are you noticing?" />
          <div onClickCapture={(e) => { if (e.target.closest("a")) adopt(); }}>
            <SymptomExplorer car={thisCar} compact />
          </div>
        </section>

        <section id="retailers" className="scroll-mt-16">
          <SectionRule n={4} title="Retailer directory" lede={`Stores that sell ${name} parts, with what each link opens and whether we could check it.`} />
          <RetailerDirectory car={isActive ? activeCar : thisCar} setCar={setCar} />
        </section>
      </div>
    </div>
  );
}

export const PARTS_PAGES = [
  "/parts",
  ...SYMPTOMS.map((s) => `/parts/symptoms/${s.id}`),
  ...PUBLISHED.map((c) => `/parts/components/${c.id}`),
];
