// partsLOT — find the part through the problem.
//
// Funnel: car (make → model → year; trim/engine only once researched)
//   → symptom or system → component knowledge → where to buy.
// Data: data/partslot/*.json (reviewed, every fact sourced), mirrored into
// Supabase by scripts/partslot-seed-sql.mjs. Link health comes from the
// 48–72 h sweep (scripts/partslot-sweep.mjs).
import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowRight, ExternalLink, ShieldCheck, ShieldQuestion, Wrench } from "lucide-react";
import { cn } from "cn";
import { buttonVariants } from "@/components/ui/button";
import catalog from "../data/partslot/catalog.json";
import symptoms from "../data/partslot/symptoms.json";
import sources from "../data/partslot/sources.json";
import suppliers from "../data/partslot/suppliers.json";
import linkChecks from "../data/partslot/link-checks.json";
import {
  SEOHead, JsonLd, GuideHero, NotFound, GUIDE_CATALOG, slugify, getPrerenderData, formatDataDate,
  SITE_URL, ORG_ID, DEFAULT_SHARE_IMAGE, SITE_PUBLISHED,
} from "./App.jsx";
import { FeedbackPanel, FeedbackSummary, PartsSearch } from "./PartsFeedback.jsx";

// ---------- data helpers ----------
const SOURCE = Object.fromEntries(sources.map((s) => [s.id, s]));
const COMPONENT = Object.fromEntries(catalog.components.map((c) => [c.id, c]));
const ASSEMBLY = Object.fromEntries(catalog.assemblies.map((a) => [a.id, a]));
const SYSTEM = Object.fromEntries(catalog.systems.map((s) => [s.id, s]));
const PUBLISHED = catalog.components.filter((c) => c.published);
const SYMPTOMS = symptoms.filter((s) => s.published);
const systemOf = (c) => SYSTEM[ASSEMBLY[c.assembly_id].system_id];
const UPDATED = linkChecks.checkedAt ? linkChecks.checkedAt.slice(0, 10) : SITE_PUBLISHED;
const titleCase = (t) => t.replace(/\b([a-z])/g, (m) => m.toUpperCase()).replace(/\bCv\b/g, "CV");
const fitTitle = (main, brand = "partsLOT") => (`${main} | ${brand}`.length <= 60 ? `${main} | ${brand}` : main);

const SECTIONS = [
  ["symptom", "Symptoms"],
  ["noise", "Noises"],
  ["dtc", "Trouble codes"],
  ["cause", "Why it fails"],
  ["consequence", "If you keep driving"],
  ["diagnostic_step", "How to check it"],
];
const LIKELIHOOD = { 3: "Most common", 2: "Common", 1: "Less common" };

// Remembered car (per browser). Read after mount so prerendered HTML and the
// first client render match.
const CAR_KEY = "hl-parts-car";
function useSavedCar() {
  const [car, setCar] = useState(null);
  useEffect(() => {
    try { const v = JSON.parse(localStorage.getItem(CAR_KEY) || "null"); if (v?.make && v?.model) setCar(v); } catch {}
  }, []);
  const save = (v) => {
    setCar(v);
    try { v ? localStorage.setItem(CAR_KEY, JSON.stringify(v)) : localStorage.removeItem(CAR_KEY); } catch {}
  };
  return [car, save];
}
const carEntry = (car) => car && GUIDE_CATALOG.find((g) => slugify(g.make) === car.make && slugify(g.modelKey) === car.model);
const carLabel = (car) => { const g = carEntry(car); return g ? `${car.year ? `${car.year} ` : ""}${g.make} ${g.label}` : ""; };

// ---------- shared pieces ----------
function SectionRule({ n, title, id }) {
  return (
    <div className={cn("mb-3 flex items-baseline gap-3", n === 1 ? "mt-0" : "mt-10")}>
      <span className="font-mono text-[11px] tracking-widest text-primary-text">{String(n).padStart(2, "0")}</span>
      <h2 id={id} className="font-heading text-lg font-semibold text-foreground">{title}</h2>
      <span aria-hidden className="h-px flex-1 translate-y-[-3px] bg-border" />
    </div>
  );
}

function Cite({ ids, order }) {
  const nums = ids.map((id) => order.indexOf(id) + 1).filter((n) => n > 0).sort((a, b) => a - b);
  if (!nums.length) return null;
  return (
    <sup className="ml-0.5 font-mono text-[10px] text-muted-foreground">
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

function PartsBreadcrumb({ items }) {
  return (
    <>
      <Link to="/parts" className="underline underline-offset-2 hover:text-foreground">partsLOT</Link>
      {items.map(([label, to]) => (
        <React.Fragment key={label}> / {to ? <Link to={to} className="underline underline-offset-2 hover:text-foreground">{label}</Link> : label}</React.Fragment>
      ))}
    </>
  );
}

const breadcrumbLd = (items) => ({
  "@context": "https://schema.org", "@type": "BreadcrumbList",
  itemListElement: [["partsLOT", "/parts"], ...items].map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${SITE_URL}${path}` })),
});

// Make → model → year. Trim and engine are asked for only once the catalog
// has them for that car (none researched yet), so the picker stays short.
export function CarPicker({ car, onChange, compact }) {
  const makes = useMemo(() => [...new Set(GUIDE_CATALOG.map((g) => g.make))].sort(), []);
  const [make, setMake] = useState(car?.make || "");
  const [model, setModel] = useState(car?.model || "");
  const [year, setYear] = useState(car?.year || "");
  useEffect(() => { setMake(car?.make || ""); setModel(car?.model || ""); setYear(car?.year || ""); }, [car?.make, car?.model, car?.year]);
  const models = GUIDE_CATALOG.filter((g) => slugify(g.make) === make);
  const now = new Date().getFullYear();
  const years = Array.from({ length: 20 }, (_, i) => String(now - i));
  const field = "h-10 w-full rounded-md border border-[var(--field-border)] bg-background px-3 text-sm text-foreground disabled:opacity-50";
  const commit = (next) => { if (next.make && next.model) onChange(next); };
  return (
    <div className={cn("grid gap-2.5", compact ? "sm:grid-cols-3" : "sm:grid-cols-3")}>
      <label className="text-xs font-medium text-muted-foreground">Make
        <select className={cn(field, "mt-1")} value={make} onChange={(e) => { setMake(e.target.value); setModel(""); setYear(""); }}>
          <option value="">Choose make</option>
          {makes.map((m) => <option key={m} value={slugify(m)}>{m}</option>)}
        </select>
      </label>
      <label className="text-xs font-medium text-muted-foreground">Model
        <select className={cn(field, "mt-1")} value={model} disabled={!make} onChange={(e) => { setModel(e.target.value); commit({ make, model: e.target.value, year }); }}>
          <option value="">Choose model</option>
          {models.map((g) => <option key={g.modelKey} value={slugify(g.modelKey)}>{g.label}</option>)}
        </select>
      </label>
      <label className="text-xs font-medium text-muted-foreground">Year
        <select className={cn(field, "mt-1")} value={year} disabled={!model} onChange={(e) => { setYear(e.target.value); commit({ make, model, year: e.target.value }); }}>
          <option value="">Any year</option>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </label>
    </div>
  );
}

// ---------- where to buy ----------
function linkStatus(url) {
  return linkChecks.results?.[url];
}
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
      let url = s.homepage, how = "Opens the store's home page — search there";
      if (s.search_template) { url = s.search_template.replace("{q}", qs); how = "Opens a search for this part on your car"; }
      else if (s.vehicle_template && year) { url = s.vehicle_template.replace("{make}", slugify(g.make)).replace("{model}", g.label.toLowerCase().replace(/\s+/g, "+")).replace("{year}", year); how = "Opens your car's catalog — pick the engine, then the part"; }
      const check = linkStatus(s.search_template ? sampleOf(s.search_template) : s.vehicle_template && year ? sampleOf(s.vehicle_template) : s.homepage) || linkStatus(s.homepage);
      return { s, url, how, check, deep: url !== s.homepage };
    })
    .filter((l) => l.check?.status !== "broken");
}

function LinkHealth({ check }) {
  if (!check) return <span>Link not checked yet</span>;
  const date = formatDataDate(check.checkedAt.slice(0, 10));
  if (check.status === "ok" || check.status === "redirected") return <span>Link checked {date}</span>;
  if (check.status === "blocked") return <span>Store blocks automated checks · link unverified</span>;
  return <span>Last check failed ({date})</span>;
}

const KIND_LABEL = { oem_distributor: "Genuine (OEM)", chain_retailer: "Parts store", online_retailer: "Online store", specialist: "Specialist", manufacturer: "Manufacturer", salvage: "Used / salvage", marketplace: "Marketplace" };

function WhereToBuy({ car, setCar, component }) {
  const links = buildLinks(car, component);
  return (
    <div>
      {!carEntry(car) ? (
        <div className="rounded-lg border bg-card p-4">
          <p className="mb-3 text-sm text-foreground">Pick your car to get store links for {component ? `a ${component.name.toLowerCase()}` : "parts"} that open on your exact car.</p>
          <CarPicker car={car} onChange={setCar} />
        </div>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="text-foreground">For your <strong>{carLabel(car)}</strong></span>
            <button type="button" onClick={() => setCar(null)} className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground">Change car</button>
          </div>
          <FitNotice />
          <ul className="mt-3 divide-y rounded-lg border bg-card">
            {links.map(({ s, url, how, check, deep }) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-heading text-sm font-semibold text-foreground">{s.name}</span>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{KIND_LABEL[s.kind]}</span>
                  </div>
                  <div className="text-xs text-muted-foreground">{how} · <LinkHealth check={check} /></div>
                </div>
                <a href={url} rel="noopener nofollow" target="_blank" className={cn(buttonVariants({ variant: "outline", size: "sm" }), "shrink-0")}>
                  {deep ? "Check price" : "Visit store"} <ExternalLink size={13} aria-hidden />
                  <span className="sr-only">at {s.name} (opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted-foreground">Prices and stock live on each store's site; we don't copy them. Links are not paid placements.{component && <> Bought one? <a href="#k-report" className="underline underline-offset-2">Tell us how it went</a>.</>}</p>
        </>
      )}
    </div>
  );
}

const FIT_STATES = [
  ["confirmed", "Confirmed fit", "A listed source says this exact part number fits this car."],
  ["conditional", "Fits with a condition", "Only for certain production dates, options, sides or VIN ranges — the condition is shown."],
  ["interchange", "Interchangeable", "Not listed for this car, but documented as the same part as one that is."],
  ["superseded", "Superseded", "The original number was replaced by a newer one."],
  ["requires_mod", "Needs modification", "Fits only with changes, which are described."],
  ["unverified", "Not verified", "Reported or likely, but no source confirms it yet."],
];
function FitNotice() {
  return (
    <details className="group rounded-lg border border-dashed px-4 py-3 text-sm">
      <summary className="flex cursor-pointer list-none items-start gap-2 text-foreground">
        <ShieldQuestion size={16} className="mt-0.5 shrink-0 text-warn-foreground" aria-hidden />
        <span><strong>Fit: not verified by us yet.</strong> <span className="text-muted-foreground">Confirm with the store's fit checker or your VIN before buying. <span className="underline underline-offset-2 group-open:hidden">How fit is labeled</span></span></span>
      </summary>
      <dl className="mt-3 grid gap-2 sm:grid-cols-2">
        {FIT_STATES.map(([k, label, text]) => (
          <div key={k}>
            <dt className="flex items-center gap-1.5 text-xs font-semibold text-foreground">{k === "confirmed" ? <ShieldCheck size={13} className="text-good-foreground" aria-hidden /> : <span aria-hidden className="inline-block h-1.5 w-1.5 rounded-full bg-muted-foreground" />}{label}</dt>
            <dd className="text-xs text-muted-foreground">{text}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

// ---------- pages ----------
export function PartsHub() {
  const [car, setCar] = useSavedCar();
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
      <div className="relative overflow-hidden border-b bg-muted/40">
        <div aria-hidden className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:linear-gradient(var(--hl-ink)_1px,transparent_1px),linear-gradient(90deg,var(--hl-ink)_1px,transparent_1px)] [background-size:28px_28px]" />
        <div className="relative mx-auto max-w-4xl px-5 py-12 sm:py-16">
          <div className="mb-3 font-mono text-[11px] uppercase tracking-[0.2em] text-primary-text">partsLOT · symptom → cause → part</div>
          <h1 className="max-w-2xl font-heading text-4xl font-semibold leading-tight text-foreground sm:text-5xl">Find the part through the problem.</h1>
          <p className="mt-3 max-w-xl text-muted-foreground">Start with the noise or feeling, see what usually causes it and how to check, then find the part for your car. Every fact links to its source.</p>
          <div className="mt-7 max-w-2xl rounded-lg border bg-card p-4">
            <div className="mb-2.5 text-sm font-medium text-foreground">Your car <span className="font-normal text-muted-foreground">(optional, remembered on this device)</span></div>
            <CarPicker car={car} onChange={setCar} />
            {g && (
              <button type="button" onClick={() => navigate(`/parts/${car.make}/${car.model}`)} className={cn(buttonVariants({ variant: "default", size: "sm" }), "mt-3")}>
                See {g.make} {g.label} problem areas <ArrowRight size={14} aria-hidden />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-4xl px-5 py-10">
        <SectionRule n={1} title="What are you noticing?" />
        <div className="mb-4"><PartsSearch car={car} /></div>
        <ul className="grid gap-2.5 sm:grid-cols-2">
          {SYMPTOMS.map((s) => (
            <li key={s.id}>
              <Link to={`/parts/symptoms/${s.id}`} className="hl-listing-card group flex h-full items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3.5 no-underline">
                <span>
                  <span className="block font-heading text-sm font-semibold text-foreground">{s.title}</span>
                  <span className="block text-xs text-muted-foreground">{s.causes.length} likely {s.causes.length === 1 ? "cause" : "causes"}</span>
                </span>
                <ArrowRight size={16} className="shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>

        <SectionRule n={2} title="Or browse by system" />
        <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
          {catalog.systems.map((sys) => {
            const comps = PUBLISHED.filter((c) => systemOf(c).id === sys.id);
            if (!comps.length) return null;
            return (
              <div key={sys.id}>
                <h3 className="mb-1.5 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">{sys.name}</h3>
                <ul className="border-t">
                  {comps.map((c) => (
                    <li key={c.id} className="border-b">
                      <Link to={`/parts/components/${c.id}`} className="flex items-center justify-between py-2.5 text-sm text-foreground no-underline hover:text-primary-text">
                        {c.name}<ArrowRight size={14} className="text-muted-foreground" aria-hidden />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        <SectionRule n={3} title="How partsLOT works" />
        <div className="grid gap-4 text-sm leading-relaxed text-muted-foreground sm:grid-cols-3">
          <p><strong className="text-foreground">Sourced.</strong> Every symptom, cause and check cites a repair-information publisher, parts maker or regulator. Our own notes are labeled.</p>
          <p><strong className="text-foreground">Honest about fit.</strong> We say when fit is confirmed and when it isn't. Today it isn't verified by part number yet, so confirm with the store.</p>
          <p><strong className="text-foreground">Store-neutral.</strong> Links open each store's own search for your car. We check them every 2–3 days and say when a store blocks the check.</p>
        </div>
      </div>
    </div>
  );
}

export function PartsSymptom() {
  const { slug } = useParams();
  const s = SYMPTOMS.find((x) => x.id === slug);
  const [car, setCar] = useSavedCar();
  if (!s) return <NotFound />;
  const order = [...new Set(s.causes.flatMap((c) => c.sources))];
  const path = `/parts/symptoms/${s.id}`;
  const description = `${s.summary.split(". ")[0]}. See the likely causes, how to tell them apart and which part to check.`.slice(0, 158);
  return (
    <div>
      <SEOHead title={fitTitle(`${s.title}? Likely Causes`)} description={description} path={path} />
      <JsonLd data={[
        { "@context": "https://schema.org", "@type": "Article", headline: `${s.title}: likely causes`, description: s.summary, image: DEFAULT_SHARE_IMAGE, datePublished: SITE_PUBLISHED, dateModified: UPDATED, mainEntityOfPage: `${SITE_URL}${path}`, author: { "@id": ORG_ID }, publisher: { "@id": ORG_ID } },
        breadcrumbLd([["Symptoms", "/parts"], [s.title, path]]),
      ]} />
      <GuideHero eyebrow={<PartsBreadcrumb items={[["Symptoms", "/parts"], [s.title]]} />} title={s.title} subtitle={carEntry(car) ? `Likely causes on a ${carLabel(car)}, most common first.` : "Likely causes, most common first."} />
      <div className="mx-auto max-w-3xl px-5 py-10">
        <section aria-labelledby="hl-short-answer" className="mb-8 rounded-lg border border-primary/50 bg-card p-4">
          <h2 id="hl-short-answer" className="mb-1 text-xs font-semibold uppercase tracking-wide text-primary-text">Short answer</h2>
          <p className="leading-relaxed text-foreground">{s.summary}</p>
        </section>

        <SectionRule n={1} title="Likely causes" />
        <ol className="space-y-2.5">
          {s.causes.slice().sort((a, b) => b.likelihood - a.likelihood).map((c, i) => {
            const comp = COMPONENT[c.component];
            return (
              <li key={c.component} className="relative flex items-start gap-4 rounded-lg border bg-card p-4 transition-colors hover:border-primary/60">
                <span className="mt-0.5 font-mono text-xs text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <Link to={`/parts/components/${comp.id}`} className="font-heading font-semibold text-foreground no-underline after:absolute after:inset-0 hover:text-primary-text">{comp.name}</Link>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{LIKELIHOOD[c.likelihood]} · {systemOf(comp).name}</span>
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{c.tell}<span className="relative z-10"><Cite ids={c.sources} order={order} /></span></p>
                </div>
                <ArrowRight size={16} className="mt-1 shrink-0 text-muted-foreground" aria-hidden />
              </li>
            );
          })}
        </ol>
        <p className="mt-3 text-xs text-muted-foreground">These parts can sound alike. If you can't tell which it is, a mechanic can check them all in one inspection.</p>

        <SectionRule n={2} title="Find the part" />
        <p className="mb-3 text-sm text-muted-foreground">Open a cause above to see how to check it and where to buy it for your car.</p>
        {!carEntry(car) && <div className="rounded-lg border bg-card p-4"><CarPicker car={car} onChange={setCar} /></div>}

        <SectionRule n={3} title="Sources" />
        <SourceList order={order} />
      </div>
    </div>
  );
}

export function PartsComponent() {
  const { slug } = useParams();
  const c = PUBLISHED.find((x) => x.id === slug);
  const [car, setCar] = useSavedCar();
  if (!c) return <NotFound />;
  const order = [...new Set(c.knowledge.flatMap((k) => k.sources))];
  const path = `/parts/components/${c.id}`;
  const causedBy = SYMPTOMS.filter((s) => s.causes.some((x) => x.component === c.id));
  const sys = systemOf(c);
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
      <GuideHero eyebrow={<PartsBreadcrumb items={[[sys.name, "/parts"], [c.name]]} />} title={`Bad ${c.name.toLowerCase()}`} subtitle={c.summary} />
      <div className="mx-auto max-w-3xl px-5 py-10">
        {c.aka?.length > 0 && (
          <div className="mb-8 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="font-mono uppercase tracking-wider">Also called</span>
            {c.aka.map((a) => <span key={a} className="rounded border px-2 py-0.5 font-mono">{a}</span>)}
          </div>
        )}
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
            <SectionRule n={++n} title="Symptoms that point here" />
            <ul className="flex flex-wrap gap-2">
              {causedBy.map((s) => <li key={s.id}><Link to={`/parts/symptoms/${s.id}`} className="inline-block rounded-full border px-3 py-1.5 text-sm text-foreground no-underline hover:border-primary">{s.title}</Link></li>)}
            </ul>
          </section>
        )}

        {c.related?.length > 0 && (
          <section>
            <SectionRule n={++n} title="Often confused with" />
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
          <SectionRule n={++n} title={`Where to buy a ${c.name.toLowerCase()}`} />
          <WhereToBuy car={car} setCar={setCar} component={c} />
        </section>

        <section aria-labelledby="k-report">
          <SectionRule n={++n} title="Tell us what happened" id="k-report" />
          <FeedbackSummary componentId={c.id} car={carEntry(car) ? car : null} />
          <FeedbackPanel component={c} car={car} setCar={setCar} CarPicker={CarPicker} />
        </section>

        <section className="mt-10 border-t pt-5">
          <h2 className="mb-2 text-xs font-semibold text-foreground">Sources</h2>
          <SourceList order={order} />
          <p className="mt-3 text-xs text-muted-foreground">General guidance, not a diagnosis for your car. Steering, suspension and brake faults are safety issues: have them checked if you're unsure. Updated {formatDataDate(UPDATED)}.</p>
        </section>
      </div>
    </div>
  );
}

// Per-car page: which systems NHTSA owners complain about most, by model year.
export function PartsVehicle() {
  const { make: makeSlug, model: modelSlug } = useParams();
  const g = GUIDE_CATALOG.find((x) => slugify(x.make) === makeSlug && slugify(x.modelKey) === modelSlug);
  const key = `${makeSlug}/${modelSlug}`;
  const seeded = getPrerenderData().nhtsa?.[key] || null;
  const [history, setHistory] = useState(seeded);
  const [car, setCar] = useSavedCar();
  useEffect(() => {
    if (seeded || !g) return;
    let off = false;
    fetch(`/data/nhtsa/${key}.json`).then((r) => (r.ok ? r.json() : null)).then((d) => { if (!off) setHistory(d); }).catch(() => {});
    return () => { off = true; };
  }, [key]);
  if (!g) return <NotFound />;
  const name = `${g.make} ${g.label}`;
  const path = `/parts/${key}`;
  const thisCar = car?.make === makeSlug && car?.model === modelSlug ? car : { make: makeSlug, model: modelSlug, year: "" };

  // For each system, the model years where its NHTSA area ranked in that
  // year's top three complaint areas (counts are NHTSA's).
  const bySystem = catalog.systems.map((sys) => {
    const hits = (history?.years || []).flatMap((y) => (y.top || []).filter(([area]) => sys.nhtsa_areas.includes(area)).map(([, count]) => ({ year: y.year, count })));
    return { sys, hits, comps: PUBLISHED.filter((c) => systemOf(c).id === sys.id) };
  });
  const flagged = bySystem.filter((b) => b.hits.length);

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
      <GuideHero eyebrow={<PartsBreadcrumb items={[[name]]} />} title={`${name} parts`} subtitle="Problem areas from NHTSA owner complaints, and the parts behind them." />
      <div className="mx-auto max-w-3xl px-5 py-10">
        <SectionRule n={1} title="What owners report most" />
        {!history ? (
          <p className="text-sm text-muted-foreground">Loading NHTSA complaint data…</p>
        ) : flagged.length ? (
          <ul className="divide-y rounded-lg border bg-card">
            {flagged.map(({ sys, hits }) => (
              <li key={sys.id} className="px-4 py-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-heading text-sm font-semibold text-foreground">{sys.name}</span>
                  <span className="font-mono text-[11px] text-muted-foreground">top-3 complaint area in {hits.length} model {hits.length === 1 ? "year" : "years"}</span>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {hits.map((h) => <span key={h.year} className="rounded border px-1.5 py-0.5 font-mono text-[11px] text-foreground">{h.year} · {h.count.toLocaleString()}</span>)}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">None of the systems covered here ranked in NHTSA's top three complaint areas for any {name} model year we track.</p>
        )}
        <p className="mt-2 text-xs text-muted-foreground">Counts are owner complaints filed with <a href="https://www.nhtsa.gov/recalls" rel="noopener" className="underline underline-offset-2">NHTSA</a> for that model year and area. Full complaint history: <Link to={`/wikilot/${key}`} className="underline underline-offset-2">{name} on wikiLOT</Link>.</p>

        <SectionRule n={2} title="Parts by system" />
        <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
          {bySystem.filter((b) => b.comps.length).map(({ sys, comps, hits }) => (
            <div key={sys.id}>
              <h3 className="mb-1.5 flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">{sys.name}{hits.length > 0 && <span className="rounded bg-warn px-1 text-[10px] text-warn-foreground">reported</span>}</h3>
              <ul className="border-t">
                {comps.map((c) => (
                  <li key={c.id} className="border-b">
                    <Link to={`/parts/components/${c.id}`} onClick={() => { if (!(car?.make === makeSlug && car?.model === modelSlug)) setCar(thisCar); }} className="flex items-center justify-between py-2.5 text-sm text-foreground no-underline hover:text-primary-text">
                      {c.name}<ArrowRight size={14} className="text-muted-foreground" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <SectionRule n={3} title="Start from a symptom" />
        <ul className="flex flex-wrap gap-2">
          {SYMPTOMS.map((s) => <li key={s.id}><Link to={`/parts/symptoms/${s.id}`} onClick={() => { if (!(car?.make === makeSlug && car?.model === modelSlug)) setCar(thisCar); }} className="inline-block rounded-full border px-3 py-1.5 text-sm text-foreground no-underline hover:border-primary">{s.title}</Link></li>)}
        </ul>

        <SectionRule n={4} title={`Where to buy ${name} parts`} />
        <WhereToBuy car={car?.make === makeSlug && car?.model === modelSlug ? car : null} setCar={setCar} />
      </div>
    </div>
  );
}

export const PARTS_PAGES = [
  "/parts",
  ...SYMPTOMS.map((s) => `/parts/symptoms/${s.id}`),
  ...PUBLISHED.map((c) => `/parts/components/${c.id}`),
];
export { Wrench as PartsIcon };
