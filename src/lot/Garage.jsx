// Garage UI shared across LOT products: the car picker, the top-bar garage
// button, the active-car switcher and the /garage page.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Car, Download, Plus, Trash2 } from "lucide-react";
import { cn } from "cn";
import { buttonVariants } from "@/components/ui/button";
import catalog from "../../data/partslot/catalog.json";
import { SEOHead, GUIDE_CATALOG, slugify } from "../App.jsx";
import { garage, useGarage } from "./garage.js";
import { Kicker, Panel, StatusPill } from "./ui.jsx";

const COMPONENT = Object.fromEntries(catalog.components.filter((c) => c.published).map((c) => [c.id, c]));
export const carEntry = (car) => car && GUIDE_CATALOG.find((g) => slugify(g.make) === car.make && slugify(g.modelKey) === car.model);
export const carLabel = (car, { nickname = false } = {}) => {
  const g = carEntry(car);
  if (!g) return "";
  if (nickname && car.nickname) return car.nickname;
  return `${car.year ? `${car.year} ` : ""}${g.make} ${g.label}`;
};
export const fieldClass = "h-10 w-full rounded-md border border-[var(--field-border)] bg-background px-3 text-sm text-foreground disabled:opacity-50";

// Make → model → year. Trim and engine are asked for only once the catalog
// has them for that car (none researched yet), so the picker stays short.
// Without submitLabel it commits as soon as a model is picked.
export function CarPicker({ car, onChange, submitLabel, className }) {
  const makes = useMemo(() => [...new Set(GUIDE_CATALOG.map((g) => g.make))].sort(), []);
  const [make, setMake] = useState(car?.make || "");
  const [model, setModel] = useState(car?.model || "");
  const [year, setYear] = useState(car?.year || "");
  useEffect(() => { setMake(car?.make || ""); setModel(car?.model || ""); setYear(car?.year || ""); }, [car?.make, car?.model, car?.year]);
  const models = GUIDE_CATALOG.filter((g) => slugify(g.make) === make);
  const now = new Date().getFullYear();
  const years = Array.from({ length: 21 }, (_, i) => String(now + 1 - i));
  const commit = (next) => { if (!submitLabel && next.make && next.model) onChange(next); };
  return (
    <div className={cn("grid gap-2.5", submitLabel ? "sm:grid-cols-[1fr_1fr_0.8fr_auto] sm:items-end" : "sm:grid-cols-3", className)}>
      <label className="text-xs font-medium text-muted-foreground">Make
        <select className={cn(fieldClass, "mt-1")} value={make} onChange={(e) => { setMake(e.target.value); setModel(""); setYear(""); }}>
          <option value="">Choose make</option>
          {makes.map((m) => <option key={m} value={slugify(m)}>{m}</option>)}
        </select>
      </label>
      <label className="text-xs font-medium text-muted-foreground">Model
        <select className={cn(fieldClass, "mt-1")} value={model} disabled={!make} onChange={(e) => { setModel(e.target.value); commit({ make, model: e.target.value, year }); }}>
          <option value="">Choose model</option>
          {models.map((g) => <option key={g.modelKey} value={slugify(g.modelKey)}>{g.label}</option>)}
        </select>
      </label>
      <label className="text-xs font-medium text-muted-foreground">Year
        <select className={cn(fieldClass, "mt-1")} value={year} disabled={!model} onChange={(e) => { setYear(e.target.value); commit({ make, model, year: e.target.value }); }}>
          <option value="">Any year</option>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </label>
      {submitLabel && (
        <button type="button" disabled={!make || !model} onClick={() => onChange({ make, model, year })} className={cn(buttonVariants({ variant: "default" }), "h-10")}>{submitLabel}</button>
      )}
    </div>
  );
}

// Top-bar entry point, on every LOT page.
export function GarageButton() {
  const { cars, activeCar } = useGarage();
  return (
    <Link to="/garage" className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-2 no-underline")} title={activeCar ? `Active: ${carLabel(activeCar)}` : "Your garage"}>
      <Car size={15} aria-hidden />
      <span className="hidden sm:inline">Garage</span>
      <span className="sr-only sm:hidden">Garage</span>
      {cars.length > 0 && <span className="rounded bg-muted px-1 font-mono text-[11px] text-foreground">{cars.length}</span>}
    </Link>
  );
}

// Home page strip: helpful context, never a gate in front of browsing.
// The server snapshot is empty, so the first render is always the
// no-car version and hydration matches; the active car appears after.
export function HomeGarageStrip({ className }) {
  const { cars, activeCar } = useGarage();
  return (
    <section aria-labelledby="home-garage" className={cn("flex flex-wrap items-center justify-between gap-4 rounded-lg border bg-muted px-5 py-4", className)}>
      <div className="min-w-0">
        <h2 id="home-garage" className="font-heading text-base font-semibold text-foreground">Garage</h2>
        <p className="mt-0.5 text-sm text-foreground">
          {activeCar ? <>Active car: <strong className="font-medium">{carLabel(activeCar, { nickname: true })}</strong>{cars.length > 1 ? ` · ${cars.length} saved` : ""}.</> : "Your saved cars, service log and parts."}
          {" "}Saved on this device.
        </p>
      </div>
      <Link to="/garage" className={cn(buttonVariants({ variant: "outline" }), "min-h-11 no-underline")}>Open garage</Link>
    </section>
  );
}

// Chips to switch between saved cars (shown where a car matters).
export function GarageSwitcher({ className, onPick }) {
  const { cars, active } = useGarage();
  if (cars.length < 2) return null;
  return (
    <div className={cn("flex flex-wrap gap-1.5", className)} role="group" aria-label="Switch car">
      {cars.map((c) => (
        <button key={c.id} type="button" aria-pressed={c.id === active} onClick={() => { garage.setActive(c.id); onPick?.(c); }}
          className={cn("h-8 rounded-md border px-2.5 text-xs font-medium", c.id === active ? "border-foreground bg-foreground text-background" : "text-muted-foreground hover:text-foreground")}>
          {carLabel(c, { nickname: true })}
        </button>
      ))}
    </div>
  );
}

const LOG_KINDS = [["service", "Service"], ["repair", "Repair"], ["inspection", "Inspection"], ["mileage", "Mileage reading"], ["note", "Note"]];
const today = () => new Date().toISOString().slice(0, 10);

function CarCard({ car, active, savedCount, logCount }) {
  const g = carEntry(car);
  const [editing, setEditing] = useState(false);
  const [nick, setNick] = useState(car.nickname || "");
  const [miles, setMiles] = useState(car.mileage || "");
  if (!g) return null;
  const key = `${car.make}/${car.model}`;
  const save = () => {
    const m = String(miles).replace(/[^0-9]/g, "");
    garage.update(car.id, { nickname: nick.trim().slice(0, 40), mileage: m ? Number(m) : "", mileageDate: m && Number(m) !== car.mileage ? today() : car.mileageDate });
    setEditing(false);
  };
  return (
    <li className={cn("rounded-lg border bg-card p-4", active && "border-foreground/60 ring-1 ring-foreground/20")}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          {active ? <StatusPill tone="accent">Active</StatusPill> : <button type="button" onClick={() => garage.setActive(car.id)} className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground">Make active</button>}
          <h3 className="mt-1.5 font-heading text-lg font-semibold leading-tight text-foreground">{car.nickname || `${g.make} ${g.label}`}</h3>
          <p className="text-sm text-muted-foreground">{car.year ? `${car.year} ` : "Year not set · "}{g.make} {g.label}</p>
        </div>
        <button type="button" onClick={() => { if (confirm(`Remove ${carLabel(car)} and its log from this browser?`)) garage.remove(car.id); }} className={buttonVariants({ variant: "ghost", size: "icon" })} aria-label={`Remove ${carLabel(car)}`}><Trash2 size={15} /></button>
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-2 border-t pt-3 text-xs">
        <div><dt className="text-muted-foreground">Mileage</dt><dd className="font-mono text-foreground">{car.mileage ? car.mileage.toLocaleString() : "—"}</dd>{car.mileageDate && <dd className="text-xs text-muted-foreground">you reported {car.mileageDate}</dd>}</div>
        <div><dt className="text-muted-foreground">Log entries</dt><dd className="font-mono text-foreground">{logCount}</dd></div>
        <div><dt className="text-muted-foreground">Saved parts</dt><dd className="font-mono text-foreground">{savedCount}</dd></div>
      </dl>
      {editing ? (
        <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <label className="text-xs font-medium text-muted-foreground">Nickname<input className={cn(fieldClass, "mt-1")} value={nick} maxLength={40} onChange={(e) => setNick(e.target.value)} placeholder="e.g. Work truck" /></label>
          <label className="text-xs font-medium text-muted-foreground">Current mileage<input className={cn(fieldClass, "mt-1")} inputMode="numeric" value={miles} onChange={(e) => setMiles(e.target.value)} /></label>
          <button type="button" onClick={save} className={cn(buttonVariants({ variant: "default" }), "h-10")}>Save</button>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <Link to={`/parts/${key}`} onClick={() => garage.setActive(car.id)} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "no-underline")}>Parts & problem areas</Link>
          <Link to={`/wikilot/${key}`} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "no-underline")}>Value by year</Link>
          <button type="button" onClick={() => setEditing(true)} className={buttonVariants({ variant: "ghost", size: "sm" })}>Edit</button>
        </div>
      )}
    </li>
  );
}

function LogForm({ car }) {
  const [f, setF] = useState({ date: today(), kind: "service", component: "", mileage: "", note: "" });
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const [msg, setMsg] = useState("");
  const add = (e) => {
    e.preventDefault();
    if (!f.note.trim() && !f.component && f.kind !== "mileage") { setMsg("Say what was done, or pick a part."); return; }
    const m = String(f.mileage).replace(/[^0-9]/g, "");
    if (f.kind === "mileage" && !m) { setMsg("Enter the mileage."); return; }
    garage.addLog({ carId: car.id, date: f.date || today(), kind: f.kind, component: f.component || null, mileage: m ? Number(m) : null, note: f.note.trim().slice(0, 500) });
    if (m && (!car.mileage || Number(m) >= car.mileage)) garage.update(car.id, { mileage: Number(m), mileageDate: f.date || today() });
    setF({ date: today(), kind: "service", component: "", mileage: "", note: "" }); setMsg("");
  };
  return (
    <form onSubmit={add} className="grid gap-2.5 sm:grid-cols-6">
      <label className="text-xs font-medium text-muted-foreground sm:col-span-2">Date<input type="date" className={cn(fieldClass, "mt-1")} value={f.date} max={today()} onChange={(e) => set({ date: e.target.value })} /></label>
      <label className="text-xs font-medium text-muted-foreground sm:col-span-2">Type<select className={cn(fieldClass, "mt-1")} value={f.kind} onChange={(e) => set({ kind: e.target.value })}>{LOG_KINDS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
      <label className="text-xs font-medium text-muted-foreground sm:col-span-2">Mileage<input className={cn(fieldClass, "mt-1")} inputMode="numeric" value={f.mileage} onChange={(e) => set({ mileage: e.target.value })} placeholder="Optional" /></label>
      <label className="text-xs font-medium text-muted-foreground sm:col-span-2">Part<select className={cn(fieldClass, "mt-1")} value={f.component} onChange={(e) => set({ component: e.target.value })}><option value="">None / other</option>{Object.values(COMPONENT).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label className="text-xs font-medium text-muted-foreground sm:col-span-4">What was done<input className={cn(fieldClass, "mt-1")} maxLength={500} value={f.note} onChange={(e) => set({ note: e.target.value })} placeholder="e.g. Replaced front pads, shop: Main St Auto" /></label>
      {msg && <p role="alert" className="text-sm text-destructive sm:col-span-6">{msg}</p>}
      <div className="sm:col-span-6"><button type="submit" className={buttonVariants({ variant: "default", size: "sm" })}><Plus size={14} aria-hidden /> Add to log</button></div>
    </form>
  );
}

export function GaragePage() {
  const g = useGarage();
  const [adding, setAdding] = useState(false);
  const car = g.activeCar;
  const log = car ? g.log.filter((l) => l.carId === car.id).sort((a, b) => (b.date || "").localeCompare(a.date || "")) : [];
  const saved = car ? g.saved.filter((s) => s.carId === car.id && COMPONENT[s.component]) : [];
  const download = () => {
    const blob = new Blob([garage.export()], { type: "application/json" });
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `highwaylot-garage-${today()}.json` });
    a.click(); URL.revokeObjectURL(a.href);
  };
  return (
    <div className="mx-auto max-w-4xl px-5 py-10">
      <SEOHead title="Your garage | HIGHWAYLOT" description="Your saved cars, service log and saved parts, kept in this browser." path="/garage" noindex />
      <Kicker>Your garage</Kicker>
      <h1 className="mt-1 font-heading text-3xl font-semibold text-foreground sm:text-4xl">Your cars, in one place.</h1>
      <p className="mt-2 max-w-xl text-muted-foreground">Save the cars you drive, keep a dated service log and save parts to look into. Every LOT page uses the active car.</p>
      <p className="mt-2 text-xs text-muted-foreground">Stored only in this browser. No account, nothing sent to us. Clearing site data deletes it, so export a copy if it matters.</p>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-heading text-lg font-semibold text-foreground">Cars <span className="font-mono text-sm text-muted-foreground">{g.cars.length}</span></h2>
        {!adding && <button type="button" onClick={() => setAdding(true)} className={buttonVariants({ variant: g.cars.length ? "outline" : "default", size: "sm" })}><Plus size={14} aria-hidden /> Add a car</button>}
      </div>
      {(adding || !g.cars.length) && (
        <div className="mt-3 rounded-lg border bg-card p-4">
          <CarPicker submitLabel="Add to garage" onChange={(c) => { garage.upsert(c); setAdding(false); }} />
        </div>
      )}
      {g.cars.length > 0 && (
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {g.cars.map((c) => <CarCard key={c.id} car={c} active={c.id === g.active} logCount={g.log.filter((l) => l.carId === c.id).length} savedCount={g.saved.filter((s) => s.carId === c.id).length} />)}
        </ul>
      )}

      {car && <>
        <h2 className="mt-12 font-heading text-lg font-semibold text-foreground">Service log · {carLabel(car, { nickname: true })}</h2>
        <p className="mb-3 text-xs text-muted-foreground">Your own record: dates and mileage are what you enter, not verified.</p>
        <Panel><LogForm car={car} /></Panel>
        {log.length > 0 && (
          <ol className="mt-4 border-l pl-5">
            {log.map((l) => (
              <li key={l.id} className="relative mb-4">
                <span aria-hidden className="absolute -left-[25px] top-1.5 h-2 w-2 rounded-full bg-primary ring-4 ring-background" />
                <div className="flex flex-wrap items-baseline gap-x-2 text-sm">
                  <span className="font-mono text-xs text-muted-foreground">{l.date}</span>
                  <span className="font-medium text-foreground">{LOG_KINDS.find(([v]) => v === l.kind)?.[1]}</span>
                  {l.component && COMPONENT[l.component] && <Link to={`/parts/components/${l.component}`} className="text-sm underline underline-offset-2">{COMPONENT[l.component].name}</Link>}
                  {l.mileage && <span className="font-mono text-xs text-muted-foreground">{l.mileage.toLocaleString()} mi</span>}
                  <button type="button" onClick={() => garage.removeLog(l.id)} className="ml-auto text-xs text-muted-foreground underline underline-offset-2">Delete</button>
                </div>
                {l.note && <p className="text-sm text-muted-foreground">{l.note}</p>}
              </li>
            ))}
          </ol>
        )}

        <h2 className="mt-12 font-heading text-lg font-semibold text-foreground">Saved parts</h2>
        {saved.length ? (
          <ul className="mt-3 divide-y rounded-lg border bg-card">
            {saved.map((s) => (
              <li key={s.component} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <Link to={`/parts/components/${s.component}`} className="text-foreground underline-offset-2 hover:underline">{COMPONENT[s.component].name}</Link>
                <span className="flex items-center gap-3"><span className="font-mono text-[11px] text-muted-foreground">saved {s.savedAt}</span><button type="button" onClick={() => garage.toggleSaved(car.id, s.component)} className="text-xs text-muted-foreground underline underline-offset-2">Remove</button></span>
              </li>
            ))}
          </ul>
        ) : <p className="mt-2 text-sm text-muted-foreground">Use “Save to garage” on any part page to keep it here.</p>}
      </>}

      {g.cars.length > 0 && (
        <div className="mt-12 flex flex-wrap gap-2 border-t pt-5">
          <button type="button" onClick={download} className={buttonVariants({ variant: "outline", size: "sm" })}><Download size={14} aria-hidden /> Export garage (JSON)</button>
          <button type="button" onClick={() => { if (confirm("Delete every car, log entry and saved part from this browser?")) garage.clear(); }} className={buttonVariants({ variant: "ghost", size: "sm" })}>Clear garage</button>
        </div>
      )}
    </div>
  );
}

// Cross-product strip for a model page (wikiLOT, and future LOT products):
// save the car to the garage, and jump to the same car in partsLOT.
export function LotCarStrip({ make, model, label, className }) {
  const { cars, active } = useGarage();
  const saved = cars.find((c) => c.make === make && c.model === model);
  return (
    <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border bg-card px-4 py-3 text-sm", className)}>
      <Kicker>Own one?</Kicker>
      {saved ? (
        saved.id === active ? <span className="text-good-foreground">In your garage (active)</span>
          : <button type="button" onClick={() => garage.setActive(saved.id)} className="underline underline-offset-2">Make it your active car</button>
      ) : <button type="button" onClick={() => garage.upsert({ make, model, year: "" })} className={buttonVariants({ variant: "outline", size: "sm" })}><Plus size={14} aria-hidden /> Save to garage</button>}
      <Link to={`/parts/${make}/${model}`} className="ml-auto inline-flex items-center gap-1 text-sm font-medium text-foreground underline underline-offset-2">{label} parts & problem areas on partsLOT</Link>
    </div>
  );
}
