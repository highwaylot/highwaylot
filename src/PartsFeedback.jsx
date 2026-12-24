// partsLOT evidence loop: structured owner reports, search misses, and the
// admin review page. Reports go to a private queue (sql/partslot_feedback.sql);
// only approved reports are counted on the site, and none of them change
// fitment or knowledge by themselves.
import React, { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowRight, Check, Search } from "lucide-react";
import { cn } from "cn";
import { buttonVariants } from "@/components/ui/button";
import { supabase } from "./lib/supabaseClient";
import { track } from "./lot/track.js";
import { TERMS_VERSION } from "./lot/legal.js";
import { AgreeNote } from "./lot/ui.jsx";
import catalog from "../data/partslot/catalog.json";
import symptoms from "../data/partslot/symptoms.json";
import suppliers from "../data/partslot/suppliers.json";
import { SEOHead, GUIDE_CATALOG, slugify } from "./App.jsx";

const COMPONENTS = catalog.components.filter((c) => c.published);
const COMPONENT = Object.fromEntries(COMPONENTS.map((c) => [c.id, c]));
const SYMPTOMS = symptoms.filter((s) => s.published);
const SUPPLIER = Object.fromEntries(suppliers.map((s) => [s.id, s]));
const field = "mt-1 h-10 w-full rounded-md border border-[var(--field-border)] bg-background px-3 text-sm text-foreground";
const sessionId = () => { try { return sessionStorage.getItem("hl_session_id") || null; } catch { return null; } };
const modelId = (car) => (car?.make && car?.model ? `${car.make}/${car.model}` : null);
const carName = (car) => {
  const g = car && GUIDE_CATALOG.find((x) => slugify(x.make) === car.make && slugify(x.modelKey) === car.model);
  return g ? `${car.year ? `${car.year} ` : ""}${g.make} ${g.label}` : "";
};
const clip = (v, n) => { const t = (v || "").trim(); return t ? t.slice(0, n) : null; };

async function submitFeedback(row) {
  const { error } = await supabase.from("partslot_feedback").insert({ ...row, terms_version: TERMS_VERSION, session_id: sessionId(), page: typeof location !== "undefined" ? location.pathname.slice(0, 200) : null });
  if (error) throw error;
}

// ---------- search (hub) ----------
// Built to catch how people actually talk: owner wording mined from NHTSA
// complaints is in the index, everyday words map to the terms we use
// (whine → hum, thud → clunk, shake → vibration), and small typos still
// match ("wheel baring", "clunkk").
const STOP = new Set(["the", "my", "a", "an", "and", "or", "of", "on", "in", "when", "is", "it", "car", "bad", "noise", "sound", "what", "how", "to", "i", "from", "with", "at", "im", "its", "there", "this", "that", "makes", "making", "get", "gets", "getting", "like", "kind", "some", "very", "really", "now", "just", "up", "down", "go", "going", "over", "while", "after", "start", "started", "left", "right", "side"]);
const stem = (w) => w.replace(/(ing|ed|es|s|y)$/, "");
const SYN = {
  whin: ["hum", "whin"], howl: ["hum"], roar: ["hum"], drone: ["hum"], growl: ["hum"], wom: ["hum"], hum: ["hum"],
  thud: ["clunk"], knock: ["clunk", "knock"], bang: ["clunk"], pop: ["clunk", "pop"], clank: ["clunk"], thump: ["clunk"], clunk: ["clunk"], rattl: ["clunk", "rattl"],
  tick: ["click"], snap: ["click"], click: ["click"], crack: ["click"],
  squeak: ["squeal", "squeak"], screech: ["squeal"], squeal: ["squeal"], chirp: ["squeal"],
  grind: ["grind"], scrap: ["grind"], metal: ["grind", "metal"],
  shak: ["vibrat"], shimm: ["vibrat"], wobbl: ["vibrat", "loose"], vibrat: ["vibrat"], shudder: ["vibrat"],
  pull: ["pull", "wander"], drift: ["wander", "pull"], wander: ["wander"], loos: ["loose"], sloppy: ["loose"], play: ["loose", "play"],
  stop: ["brak"], pedal: ["brak"], brak: ["brak"],
  turn: ["turn"], corner: ["turn"], steer: ["steer", "turn"], uturn: ["turn"], park: ["turn"],
  bump: ["bump"], pothol: ["bump"], rough: ["bump"], speedbump: ["bump"], dip: ["bump"],
  accelerat: ["speed"], highway: ["speed"], faster: ["speed"], speed: ["speed"], mph: ["speed"],
  tire: ["wheel"], wheel: ["wheel"],
};
const raw = (q) => q.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 1 && !STOP.has(w));
const INDEX = [
  ...SYMPTOMS.map((s) => ({ kind: "Symptom", title: s.title, to: `/parts/symptoms/${s.id}`, hay: `${s.title} ${(s.owner_words?.phrases || []).join(" ")} ${s.summary} ${s.causes.map((c) => c.tell).join(" ")}`.toLowerCase(), strong: `${s.title} ${(s.owner_words?.phrases || []).join(" ")}`.toLowerCase() })),
  ...COMPONENTS.map((c) => ({ kind: "Part", title: c.name, to: `/parts/components/${c.id}`, hay: `${c.name} ${(c.aka || []).join(" ")} ${c.summary} ${c.knowledge.filter((k) => ["symptom", "noise"].includes(k.section)).map((k) => k.body).join(" ")}`.toLowerCase(), strong: `${c.name} ${(c.aka || []).join(" ")}`.toLowerCase() })),
];
// Every word in the index, so a misspelled query word can be matched to
// the nearest real one (one letter off for 4–6 letters, two for longer).
const VOCAB = new Set(INDEX.flatMap((it) => it.hay.split(/[^a-z0-9]+/)).filter((w) => w.length > 3));
function near(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return false;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      rowMin = Math.min(rowMin, cur[j]);
    }
    if (rowMin > max) return false;
    prev = cur;
  }
  return prev[b.length] <= max;
}
const variants = new Map();
// A query word becomes the set of index words it can stand for: itself
// (stemmed), its everyday synonyms, and, if it's not a real word in the
// index, the nearest real words by spelling.
function expand(r) {
  if (variants.has(r)) return variants.get(r);
  const w = stem(r);
  const out = new Set();
  let typo = false;
  if (r.length >= 4 && !VOCAB.has(r)) {
    const max = r.length > 6 ? 2 : 1;
    for (const v of VOCAB) if (near(r, v, max)) { out.add(stem(v)); typo = true; }
  }
  if (!typo && w) out.add(w);
  for (const [k, v] of Object.entries(SYN)) if (w.startsWith(k) || (k.startsWith(w) && w.length >= 4)) v.forEach((x) => out.add(x));
  if (!out.size && w) out.add(w);
  const list = [...out];
  variants.set(r, list);
  return list;
}
export function searchParts(q) {
  const rs = raw(q);
  if (!rs.length) return [];
  const sets = rs.map(expand);
  return INDEX
    .map((it) => {
      const strongText = it.strong || it.title.toLowerCase();
      const hits = sets.filter((vs) => vs.some((v) => it.hay.includes(v))).length;
      const strong = sets.filter((vs) => vs.some((v) => strongText.includes(v))).length;
      const base = hits === rs.length ? 2 + strong : hits / rs.length >= 0.5 ? hits / rs.length + strong : 0;
      // Plain-language queries usually describe a symptom: on a tie, the
      // symptom guide comes first.
      return { it, score: base && (base + (it.kind === "Symptom" ? 0.25 : 0)) };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map((r) => r.it);
}

export function PartsSearch({ car, big }) {
  const [q, setQ] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [logged, setLogged] = useState(false);
  // Results update as you type; pressing Search records the query.
  const live = q.trim().length >= 3 ? q.trim() : "";
  const shown = live || submitted;
  const results = useMemo(() => (shown ? searchParts(shown) : []), [shown]);
  const onSubmit = (e) => {
    e.preventDefault();
    const query = q.trim();
    if (!query) return;
    setSubmitted(query);
    setLogged(false);
    track("parts_search", { hits: searchParts(query).length });
    if (!searchParts(query).length) {
      // A search that finds nothing tells us what to research next.
      submitFeedback({ kind: "search_miss", search_query: query.slice(0, 120), model_id: modelId(car), year: car?.year ? Number(car.year) : null })
        .then(() => setLogged(true)).catch(() => {});
    }
  };
  return (
    <div>
      <form role="search" onSubmit={onSubmit} className="flex gap-2">
        <label htmlFor="parts-q" className="sr-only">Describe the problem or name the part</label>
        <div className="relative flex-1">
          <Search size={big ? 18 : 16} aria-hidden className={cn("pointer-events-none absolute top-1/2 -translate-y-1/2 text-muted-foreground", big ? "left-4" : "left-3")} />
          <input id="parts-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. clunk when I turn, or wheel bearing" className={cn(field, "mt-0", big ? "h-14 rounded-xl pl-11 text-base shadow-sm" : "pl-9")} autoComplete="off" />
        </div>
        <button type="submit" className={cn(buttonVariants({ variant: "default" }), big && "h-14 rounded-xl px-6 text-base")}>Search</button>
      </form>
      {shown && (
        <div aria-live="polite" className="mt-3">
          {results.length ? (
            <ul className="divide-y rounded-lg border bg-card">
              {results.map((r) => (
                <li key={r.to}>
                  <Link to={r.to} className="flex items-center justify-between gap-3 px-4 py-3 text-sm text-foreground no-underline hover:text-primary-text">
                    <span><span className="mr-2 rounded bg-muted px-1.5 py-0.5 text-xs text-foreground">{r.kind}</span>{r.title}</span>
                    <ArrowRight size={14} aria-hidden className="text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-lg border border-dashed bg-card px-4 py-3 text-sm text-muted-foreground">
              Nothing for “{shown}” yet. {logged ? "We've noted the search, so it helps decide what we cover next." : "We cover steering, suspension, brakes, axles and wheel bearings so far."} Try a symptom below.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

// ---------- one-tap questions ----------
// Small, anonymous data points that cost the visitor one tap: where they
// are with the problem, whether the page matched it, and (on symptom
// pages) which part it turned out to be. Stored as anonymous events, no
// car details beyond make/model/year, nothing typed.
const QUICK = {
  match: ["Is this your problem?", [["yes", "Sounds like it"], ["unsure", "Not sure"], ["no", "No, something else"]]],
  stage: ["Where are you with it?", [["noticed", "Just noticed it"], ["checking", "Getting it checked"], ["buying", "Buying the part"], ["fixed", "Already fixed"]]],
  diy: ["Who's doing the work?", [["diy", "Me"], ["shop", "A shop"], ["undecided", "Not decided"]]],
};
const QUICK_KEY = "hl-quick";
const readQuick = () => { try { return JSON.parse(sessionStorage.getItem(QUICK_KEY) || "{}"); } catch { return {}; } };

export function QuickAsk({ page, questions, car, extra }) {
  // Answers are remembered for the visit only, after first render, so the
  // prerendered HTML and hydration match.
  const [done, setDone] = useState({});
  useEffect(() => setDone(readQuick()), []);
  const answer = (q, a) => {
    const next = { ...readQuick(), [`${page}:${q}`]: a };
    try { sessionStorage.setItem(QUICK_KEY, JSON.stringify(next)); } catch {}
    setDone(next);
    track("parts_quick", { page, q, a, make: car?.make || null, model: car?.model || null, year: car?.year ? Number(car.year) : null });
  };
  const rows = [...questions.map((q) => [q, ...QUICK[q]]), ...(extra ? [extra] : [])];
  return (
    <div className="divide-y rounded-xl border bg-card">
      {rows.map(([q, label, opts]) => {
        const picked = done[`${page}:${q}`];
        return (
          <div key={q} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5">
            <span className="min-w-40 text-sm font-medium text-foreground">{label}</span>
            {picked
              ? <span className="flex items-center gap-1.5 text-sm text-good-foreground"><Check size={14} aria-hidden />{opts.find(([k]) => k === picked)?.[1]} · thanks</span>
              : (
                <span role="group" aria-label={label} className="flex flex-wrap gap-1.5">
                  {opts.map(([k, t]) => <button key={k} type="button" onClick={() => answer(q, k)} className="min-h-9 rounded-full border px-3 text-sm text-foreground hover:border-primary hover:bg-primary/10">{t}</button>)}
                </span>
              )}
          </div>
        );
      })}
      <p className="px-4 py-2 text-xs text-muted-foreground">One tap, anonymous. It shows us what people run into, so we know what to cover next.</p>
    </div>
  );
}

// ---------- owner reports (component pages) ----------
const REPORTS = [
  ["install", "I installed one"],
  ["repair", "Did replacing it fix the problem?"],
  ["return", "I returned one"],
  ["longevity", "How long it lasted"],
  ["substitution", "I used a different part number"],
  ["store", "How the store did"],
];
const RETURN_REASONS = [["wrong_fit", "Didn't fit"], ["defective", "Defective"], ["wrong_item", "Wrong item sent"], ["not_needed", "Didn't need it"], ["other", "Other"]];

function YesNo({ label, value, onChange, name }) {
  return (
    <fieldset className="text-xs font-medium text-muted-foreground">
      <legend>{label}</legend>
      <div className="mt-1 flex gap-2">
        {[[true, "Yes"], [false, "No"]].map(([v, t]) => (
          <label key={t} className={cn("flex h-9 cursor-pointer items-center rounded-md border px-3 text-sm text-foreground", value === v && "border-primary bg-primary/10")}>
            <input type="radio" name={name} className="sr-only" checked={value === v} onChange={() => onChange(v)} />{t}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function PartFields({ f, set, prefix = "", label = "Part brand and number" }) {
  return (
    <div className="grid gap-2.5 sm:grid-cols-2">
      <label className="text-xs font-medium text-muted-foreground">{label.split(" and ")[0]}
        <input className={field} maxLength={60} value={f[`${prefix}brand`] || ""} onChange={(e) => set({ [`${prefix}brand`]: e.target.value })} placeholder="e.g. Moog" />
      </label>
      <label className="text-xs font-medium text-muted-foreground">Part number
        <input className={field} maxLength={40} value={f[`${prefix}number`] || ""} onChange={(e) => set({ [`${prefix}number`]: e.target.value })} placeholder="From the box or receipt" />
      </label>
    </div>
  );
}

export function FeedbackPanel({ component, car, CarPicker, setCar }) {
  const [type, setType] = useState("");
  const [f, setF] = useState({});
  const [state, setState] = useState("idle"); // idle | sending | sent | error
  const [msg, setMsg] = useState("");
  const set = (patch) => setF((x) => ({ ...x, ...patch }));
  const pointing = SYMPTOMS.filter((s) => s.causes.some((c) => c.component === component.id));
  const needsCar = type && type !== "store";

  const build = () => {
    const base = {
      component_id: component.id, model_id: modelId(car), year: car?.year ? Number(car.year) : null,
      trim_name: clip(f.trim, 60), engine: clip(f.engine, 60),
      vin_prefix: f.vin ? f.vin.trim().toUpperCase().slice(0, 11) || null : null,
      part_brand: clip(f.brand, 60), part_number: clip(f.number, 40), notes: clip(f.notes, 1000),
      supplier_id: f.supplier || null,
    };
    switch (type) {
      case "install":
        if (f.fit === undefined) return "Say whether it fit.";
        return { ...base, kind: f.fit ? "install_success" : "incompatible", fit_notes: clip(f.fitNotes, 300) };
      case "repair":
        if (f.fixed === undefined) return "Say whether it fixed the problem.";
        return { ...base, kind: "repair_confirmed", fixed: f.fixed, symptom_id: f.symptom || null };
      case "return":
        if (!f.reason) return "Pick a reason.";
        return { ...base, kind: "return", return_reason: f.reason };
      case "longevity": {
        const miles = f.miles ? Math.round(Number(String(f.miles).replace(/[^0-9.]/g, ""))) : null;
        const months = f.months ? Math.round(Number(f.months)) : null;
        if (!miles && !months) return "Enter miles or months.";
        if (miles > 500000 || months > 600) return "That number looks too high.";
        return { ...base, kind: "longevity", miles_on_part: miles, months_on_part: months };
      }
      case "substitution":
        if (!clip(f.subnumber, 40)) return "Enter the part number you used instead.";
        return { ...base, kind: "substitution", substitute_brand: clip(f.subbrand, 60), substitute_number: clip(f.subnumber, 40), fit_notes: clip(f.fitNotes, 300) };
      case "store":
        if (!f.supplier) return "Pick the store.";
        if ([f.onTime, f.correct, f.described].every((v) => v === undefined)) return "Answer at least one question.";
        return { ...base, kind: "supplier_fulfillment", on_time: f.onTime ?? null, correct_part: f.correct ?? null, as_described: f.described ?? null };
      default:
        return "Pick what you want to report.";
    }
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (f.website) { setState("sent"); return; } // honeypot
    if (needsCar && !modelId(car)) { setMsg("Pick your car first."); return; }
    if (f.vin && !/^[A-HJ-NPR-Z0-9]{8,11}$/i.test(f.vin.trim())) { setMsg("The VIN start should be 8–11 letters and numbers (no I, O or Q)."); return; }
    const row = build();
    if (typeof row === "string") { setMsg(row); return; }
    setState("sending"); setMsg("");
    try { await submitFeedback(row); setState("sent"); }
    catch (err) { setState("error"); setMsg(/Too many/.test(err?.message || "") ? err.message : "Couldn't send that just now. Please try again in a minute."); }
  };

  if (state === "sent") {
    return (
      <div className="flex items-start gap-3 rounded-lg border bg-card p-4 text-sm">
        <Check size={18} className="mt-0.5 text-good-foreground" aria-hidden />
        <div>
          <p className="font-medium text-foreground">Thanks — your report is in.</p>
          <p className="text-muted-foreground">We review every report before it counts. Owner reports help us spot problems, but they never mark a part as a confirmed fit on their own.</p>
          <button type="button" className="mt-2 text-xs underline underline-offset-2" onClick={() => { setState("idle"); setType(""); setF({}); }}>Report something else</button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="rounded-lg border bg-card p-4" noValidate>
      <p className="text-sm text-foreground"><strong className="font-semibold">Replaced or bought one?</strong> <span className="text-muted-foreground">Two minutes of what happened helps the next owner.</span></p>
      <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label="What are you reporting?">
        {REPORTS.map(([k, t]) => (
          <button key={k} type="button" role="radio" aria-checked={type === k} onClick={() => { setType(k); setMsg(""); }} className={cn("rounded-full border px-3 py-1.5 text-sm text-foreground", type === k ? "border-primary bg-primary/10" : "hover:border-primary/60")}>{t}</button>
        ))}
      </div>

      {type && (
        <div className="mt-4 space-y-4 border-t pt-4">
          {needsCar && (
            modelId(car)
              ? <p className="text-sm text-muted-foreground">Car: <strong className="text-foreground">{carName(car)}</strong> · <button type="button" onClick={() => setCar(null)} className="underline underline-offset-2">change</button></p>
              : <div><p className="mb-2 text-xs font-medium text-muted-foreground">Which car?</p><CarPicker car={car} onChange={setCar} /></div>
          )}

          {type === "install" && <>
            <YesNo name="fit" label="Did it fit without changes?" value={f.fit} onChange={(v) => set({ fit: v })} />
            <PartFields f={f} set={set} />
            <label className="block text-xs font-medium text-muted-foreground">{f.fit === false ? "What didn't fit?" : "Anything to know when fitting it? (optional)"}
              <input className={field} maxLength={300} value={f.fitNotes || ""} onChange={(e) => set({ fitNotes: e.target.value })} placeholder={f.fit === false ? "e.g. stud too short, wrong side" : "e.g. needed a longer bolt"} />
            </label>
          </>}

          {type === "repair" && <>
            <label className="block text-xs font-medium text-muted-foreground">What was the problem?
              <select className={field} value={f.symptom || ""} onChange={(e) => set({ symptom: e.target.value })}>
                <option value="">Choose (or leave for other)</option>
                {pointing.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
              </select>
            </label>
            <YesNo name="fixed" label={`Did replacing the ${component.name.toLowerCase()} fix it?`} value={f.fixed} onChange={(v) => set({ fixed: v })} />
            <PartFields f={f} set={set} />
          </>}

          {type === "return" && <>
            <label className="block text-xs font-medium text-muted-foreground">Why did you return it?
              <select className={field} value={f.reason || ""} onChange={(e) => set({ reason: e.target.value })}>
                <option value="">Choose a reason</option>
                {RETURN_REASONS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
              </select>
            </label>
            <PartFields f={f} set={set} />
          </>}

          {type === "longevity" && <>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <label className="text-xs font-medium text-muted-foreground">Miles it lasted
                <input className={field} inputMode="numeric" value={f.miles || ""} onChange={(e) => set({ miles: e.target.value })} placeholder="e.g. 45000" />
              </label>
              <label className="text-xs font-medium text-muted-foreground">or months
                <input className={field} inputMode="numeric" value={f.months || ""} onChange={(e) => set({ months: e.target.value })} placeholder="e.g. 30" />
              </label>
            </div>
            <PartFields f={f} set={set} />
          </>}

          {type === "substitution" && <>
            <PartFields f={f} set={set} label="Listed or original part brand and number" />
            <PartFields f={f} set={set} prefix="sub" label="Part you used instead brand and number" />
            <label className="block text-xs font-medium text-muted-foreground">How did it fit? (optional)
              <input className={field} maxLength={300} value={f.fitNotes || ""} onChange={(e) => set({ fitNotes: e.target.value })} placeholder="e.g. direct fit, same length" />
            </label>
          </>}

          {(type === "store" || type === "return" || type === "install") && (
            <label className="block text-xs font-medium text-muted-foreground">Store {type === "store" ? "" : "(optional)"}
              <select className={field} value={f.supplier || ""} onChange={(e) => set({ supplier: e.target.value })}>
                <option value="">Choose a store</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
          )}
          {type === "store" && (
            <div className="grid gap-3 sm:grid-cols-3">
              <YesNo name="ontime" label="Arrived on time?" value={f.onTime} onChange={(v) => set({ onTime: v })} />
              <YesNo name="correct" label="Correct part?" value={f.correct} onChange={(v) => set({ correct: v })} />
              <YesNo name="described" label="As described?" value={f.described} onChange={(v) => set({ described: v })} />
            </div>
          )}

          <details className="text-sm">
            <summary className="cursor-pointer text-xs text-muted-foreground underline underline-offset-2">Add trim, engine or VIN start (helps match the exact car)</summary>
            <div className="mt-2 grid gap-2.5 sm:grid-cols-3">
              <label className="text-xs font-medium text-muted-foreground">Trim<input className={field} maxLength={60} value={f.trim || ""} onChange={(e) => set({ trim: e.target.value })} placeholder="e.g. SE" /></label>
              <label className="text-xs font-medium text-muted-foreground">Engine<input className={field} maxLength={60} value={f.engine || ""} onChange={(e) => set({ engine: e.target.value })} placeholder="e.g. 2.5L 4-cyl" /></label>
              <label className="text-xs font-medium text-muted-foreground">First 10 of VIN<input className={field} maxLength={11} value={f.vin || ""} onChange={(e) => set({ vin: e.target.value })} placeholder="Not the full VIN" /></label>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">The first 10 characters identify the model, engine and year, not your car.</p>
          </details>

          <label className="block text-xs font-medium text-muted-foreground">Anything else? (optional)
            <textarea className={cn(field, "h-20 py-2")} maxLength={1000} value={f.notes || ""} onChange={(e) => set({ notes: e.target.value })} />
          </label>
          <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={f.website || ""} onChange={(e) => set({ website: e.target.value })} />

          {msg && <p role="alert" className="text-sm text-destructive">{msg}</p>}
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" disabled={state === "sending"} className={buttonVariants({ variant: "default" })}>{state === "sending" ? "Sending…" : "Send report"}</button>
            <span className="text-xs text-muted-foreground">No name or email needed. Reviewed before it counts.</span>
          </div>
          <AgreeNote action="sending a report" />
        </div>
      )}
    </form>
  );
}

// Approved-report counts for a component (optionally for one car).
export function FeedbackSummary({ componentId, car }) {
  const [rows, setRows] = useState(null);
  const model = modelId(car);
  useEffect(() => {
    let off = false;
    supabase.rpc("partslot_feedback_summary", { p_component: componentId, p_model: model })
      .then(({ data, error }) => { if (!off) setRows(error ? [] : data || []); }, () => { if (!off) setRows([]); });
    return () => { off = true; };
  }, [componentId, model]);
  if (!rows || !rows.length) return null;
  const by = Object.fromEntries(rows.map((r) => [r.kind, r]));
  const n = (k) => Number(by[k]?.reports || 0);
  const facts = [];
  if (n("install_success") || n("incompatible")) facts.push(`${n("install_success")} installed with a good fit, ${n("incompatible")} didn't fit`);
  if (n("repair_confirmed")) facts.push(`replacing it fixed the problem for ${by.repair_confirmed.fixed_yes} of ${n("repair_confirmed")}`);
  if (n("longevity")) facts.push(`typical replacement lasted ${by.longevity.median_miles ? `${by.longevity.median_miles.toLocaleString()} miles` : `${by.longevity.median_months} months`} (${n("longevity")} reports)`);
  if (n("return")) facts.push(`${n("return")} returns reported`);
  if (!facts.length) return null;
  return (
    <p className="mb-3 rounded-lg border border-dashed px-4 py-3 text-sm text-muted-foreground">
      <strong className="text-foreground">Owner reports{model ? ` for the ${carName(car).replace(/^\d{4} /, "")}` : ""}:</strong> {facts.join("; ")}. Reviewed by us, but owner experience, not verified fitment.
    </p>
  );
}

// ---------- admin: /admin/parts/:secret ----------
const KIND_TEXT = { install_success: "Fit OK", incompatible: "Didn't fit", return: "Return", repair_confirmed: "Repair", longevity: "Longevity", supplier_fulfillment: "Store", search_miss: "Search miss", substitution: "Substitution" };
const yn = (v) => (v === true ? "yes" : v === false ? "no" : null);
function describe(r) {
  const bits = [
    r.part_brand || r.part_number ? `part: ${[r.part_brand, r.part_number].filter(Boolean).join(" ")}` : null,
    r.substitute_number ? `used instead: ${[r.substitute_brand, r.substitute_number].filter(Boolean).join(" ")}` : null,
    r.fixed != null ? `fixed: ${yn(r.fixed)}` : null,
    r.symptom_id ? `symptom: ${r.symptom_id}` : null,
    r.return_reason ? `reason: ${r.return_reason}` : null,
    r.miles_on_part ? `${r.miles_on_part.toLocaleString()} mi` : null,
    r.months_on_part ? `${r.months_on_part} mo` : null,
    r.supplier_id ? `store: ${SUPPLIER[r.supplier_id]?.name || r.supplier_id}` : null,
    r.on_time != null ? `on time: ${yn(r.on_time)}` : null,
    r.correct_part != null ? `correct: ${yn(r.correct_part)}` : null,
    r.as_described != null ? `as described: ${yn(r.as_described)}` : null,
    r.fit_notes ? `fit: “${r.fit_notes}”` : null,
    r.search_query ? `searched: “${r.search_query}”` : null,
  ];
  return bits.filter(Boolean).join(" · ");
}

export function PartsAdmin() {
  const { secret } = useParams();
  return (
    <div className="mx-auto max-w-5xl px-5 py-8">
      <SEOHead title="LOT admin" description="LOT products admin." path="/admin/parts" noindex />
      <h1 className="font-heading text-2xl font-semibold text-foreground">partsLOT & Garage</h1>
      <LotAdminPanel secret={secret} />
    </div>
  );
}

const EVENT_TEXT = {
  page_view: "Page views", parts_search: "partsLOT searches", parts_store_click: "Store clicks",
  garage_car_added: "Cars added to garages", garage_log_added: "Service log entries", garage_part_saved: "Parts saved",
  valuation_submitted: "Valuations", quiz_complete: "Quiz completions", parts_quick: "One-tap answers",
};
const TOP_TEXT = { store: "Stores clicked", store_part: "Parts behind store clicks", store_car: "Cars behind store clicks", garage_car: "Cars added to garages", saved_part: "Parts saved", log_kind: "Service log entries", search: "Searches", page: "Most viewed LOT pages", quick: "One-tap answers", quick_cause: "Parts that fixed a symptom" };

function Stat({ label, value, note, tone }) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={cn("mt-1 font-heading text-2xl font-semibold tabular-nums", tone === "bad" ? "text-bad-foreground" : tone === "warn" ? "text-warn-foreground" : "text-foreground")}>{value ?? "—"}</div>
      {note && <div className="mt-0.5 text-xs text-muted-foreground">{note}</div>}
    </div>
  );
}
const ago = (iso) => {
  if (!iso) return "never";
  const d = Math.round((Date.now() - new Date(iso).getTime()) / 86400000);
  return d <= 0 ? "today" : d === 1 ? "1 day ago" : `${d} days ago`;
};

// Every LOT data stream in one place. Used on /admin/parts/:secret and as a
// tab of the main admin dashboard; both use the partsLOT admin secret.
export function LotAdminPanel({ secret }) {
  const [tab, setTab] = useState("overview");
  const [days, setDays] = useState(30);
  const [status, setStatus] = useState("checking");
  const [reports, setReports] = useState([]);
  const [misses, setMisses] = useState([]);
  const [changes, setChanges] = useState([]);
  const [activity, setActivity] = useState(null);
  const [top, setTop] = useState(null);
  const [health, setHealth] = useState(null);
  const [kind, setKind] = useState("");
  const [view, setView] = useState("pending");

  const load = async () => {
    const [a, b, c, d, e] = await Promise.all([
      supabase.rpc("partslot_admin_feedback", { p_secret: secret, p_state: view, p_limit: 500 }),
      supabase.rpc("partslot_admin_search_misses", { p_secret: secret, p_days: days }),
      supabase.rpc("partslot_admin_pending_changes", { p_secret: secret }),
      supabase.rpc("lot_admin_activity", { p_secret: secret, p_days: days }),
      supabase.rpc("lot_admin_top", { p_secret: secret, p_days: days }),
    ]);
    if (a.error) { setStatus(/not authorized/.test(a.error.message) ? "denied" : "error"); return; }
    setReports(a.data || []); setMisses(b.data || []); setChanges(c.data || []);
    setActivity(d.error ? null : d.data || []); setTop(e.error ? null : e.data || []);
    setStatus("ready");
  };
  useEffect(() => { load(); }, [secret, view, days]);
  useEffect(() => { fetch("/data-health.json").then((r) => (r.ok ? r.json() : null)).then(setHealth, () => setHealth(null)); }, []);

  const review = async (id, state) => {
    const { error } = await supabase.rpc("partslot_admin_review_feedback", { p_secret: secret, p_id: id, p_state: state, p_note: null });
    if (!error) setReports((rs) => rs.filter((r) => r.id !== id));
  };
  const reviewChange = async (id, state) => {
    const { error } = await supabase.rpc("partslot_admin_review_change", { p_secret: secret, p_id: id, p_state: state, p_note: null });
    if (!error) setChanges((cs) => cs.filter((r) => r.id !== id));
  };

  const shown = reports.filter((r) => !kind || r.kind === kind);
  const counts = reports.reduce((m, r) => ((m[r.kind] = (m[r.kind] || 0) + 1), m), {});
  const totals = (activity || []).reduce((m, r) => ((m[r.type] = (m[r.type] || 0) + Number(r.n)), m), {});
  const byProduct = (activity || []).filter((r) => r.type === "page_view").reduce((m, r) => ((m[r.product] = (m[r.product] || 0) + Number(r.n)), m), {});
  const topBy = (metric) => (top || []).filter((r) => r.metric === metric).slice(0, 8);
  const label = (metric, key) => (["store"].includes(metric) ? SUPPLIER[key]?.name || key : ["store_part", "saved_part"].includes(metric) ? COMPONENT[key]?.name || key : key);
  const h = health;

  return (
    <div>
      {status === "checking" && <p className="mt-4 text-sm text-muted-foreground">Checking…</p>}
      {status === "denied" && <p className="mt-4 text-sm text-destructive">Wrong secret for partsLOT. Use the secret stored in private.partslot_admin.</p>}
      {status === "error" && <p className="mt-4 text-sm text-destructive">Couldn't load. Have sql/partslot_schema.sql, partslot_feedback.sql and lot_admin_activity.sql been run in Supabase?</p>}
      {status === "ready" && <>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-2 border-b">
          <div className="flex flex-wrap gap-1 text-sm">
            {[["overview", "Overview"], ["reports", `Owner reports (${reports.length})`], ["misses", `Search misses (${misses.length})`], ["stores", "Store clicks"], ["changes", `Link changes (${changes.length})`]].map(([k, t]) => (
              <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)} className={cn("-mb-px border-b-2 px-3 py-2", tab === k ? "border-primary font-semibold text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>{t}</button>
            ))}
          </div>
          <label className="mb-1.5 flex items-center gap-2 text-xs text-muted-foreground">Period
            <select className="h-8 rounded border bg-background px-2 text-foreground" value={days} onChange={(e) => setDays(Number(e.target.value))}>
              {[7, 30, 90, 365].map((d) => <option key={d} value={d}>Last {d} days</option>)}
            </select>
          </label>
        </div>

        {tab === "overview" && <div className="mt-5 space-y-8">
          <section>
            <h2 className="mb-2 font-heading text-base font-semibold text-foreground">Use, last {days} days</h2>
            {activity == null ? <p className="text-sm text-muted-foreground">Activity needs sql/lot_admin_activity.sql run in Supabase.</p> : (
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {Object.entries(EVENT_TEXT).map(([k, t]) => <Stat key={k} label={t} value={(totals[k] || 0).toLocaleString()} />)}
              </div>
            )}
            {activity && Object.keys(byProduct).length > 0 && (
              <p className="mt-2 text-xs text-muted-foreground">Page views by product: {Object.entries(byProduct).sort((a, b) => b[1] - a[1]).map(([p, n]) => `${p} ${n.toLocaleString()}`).join(" · ")}</p>
            )}
          </section>
          <section>
            <h2 className="mb-2 font-heading text-base font-semibold text-foreground">Needs you</h2>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Stat label="Owner reports waiting" value={view === "pending" ? reports.length : "—"} tone={reports.length && view === "pending" ? "warn" : null} />
              <Stat label="Searches with no results" value={misses.reduce((a, m) => a + Number(m.searches), 0)} note={`${misses.length} different searches`} />
              <Stat label="Link changes to review" value={changes.length} tone={changes.length ? "warn" : null} />
              <Stat label="Store or source links failing" value={h?.links.failed} tone={h?.links.failed ? "bad" : null} note={h ? `of ${h.links.total} checked ${ago(h.links.checkedAt)}` : null} />
            </div>
          </section>
          <section>
            <h2 className="mb-2 font-heading text-base font-semibold text-foreground">Data health</h2>
            {!h ? <p className="text-sm text-muted-foreground">No data-health.json in this build.</p> : (
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <Stat label="NHTSA data refreshed" value={ago(h.nhtsa.updatedAt)} tone={h.nhtsa.updatedAt && Date.now() - new Date(h.nhtsa.updatedAt) > 10 * 86400000 ? "warn" : null} note={`${h.nhtsa.models} models, ${h.nhtsa.modelYears} model years`} />
                <Stat label="Model years with no complaint data" value={h.nhtsa.yearsWithoutComplaints} tone={h.nhtsa.yearsWithoutComplaints ? "warn" : null} note="Shown as missing on the site, never zero" />
                <Stat label="Used-car price trend" value={h.market?.yoyPct != null ? `${h.market.yoyPct}%` : null} note={h.market?.period ? `BLS, ${h.market.period}` : null} />
                <Stat label="Link sweep" value={ago(h.links.checkedAt)} note={`${h.links.ok} ok · ${h.links.blocked} block checks`} />
                <Stat label="Published parts" value={h.parts.components} note={`${h.parts.systems} systems`} />
                <Stat label="Symptom guides" value={h.parts.symptoms} note={`${h.parts.symptomsWithOwnerWords} with owner wording`} />
                <Stat label="Sources" value={h.parts.sources} note={`${h.parts.suppliers} stores`} />
                <Stat label="Site built" value={ago(h.builtAt)} />
              </div>
            )}
          </section>
          {top && <section>
            <h2 className="mb-2 font-heading text-base font-semibold text-foreground">What people use</h2>
            <div className="grid gap-3 md:grid-cols-2">
              {Object.entries(TOP_TEXT).map(([m, t]) => {
                const rows = topBy(m);
                return (
                  <div key={m} className="rounded-lg border bg-card p-4">
                    <div className="text-sm font-medium text-foreground">{t}</div>
                    {!rows.length ? <p className="mt-1 text-xs text-muted-foreground">None yet.</p> : (
                      <ul className="mt-2 space-y-1 text-sm">{rows.map((r) => <li key={r.key} className="flex justify-between gap-3"><span className="min-w-0 truncate text-foreground">{label(m, r.key)}</span><span className="tabular-nums text-muted-foreground">{Number(r.n).toLocaleString()}</span></li>)}</ul>
                    )}
                  </div>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Garage data itself stays on people's devices. These are anonymous counts of actions, with no notes, mileage or VINs.</p>
          </section>}
        </div>}

        {tab === "stores" && (
          top == null ? <p className="mt-4 text-sm text-muted-foreground">Store clicks need sql/lot_admin_activity.sql run in Supabase.</p> : (
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              {["store", "store_part", "store_car"].map((m) => (
                <div key={m} className="rounded-lg border bg-card p-4">
                  <div className="text-sm font-medium text-foreground">{TOP_TEXT[m]}</div>
                  {!topBy(m).length ? <p className="mt-1 text-xs text-muted-foreground">None yet.</p> : <ul className="mt-2 space-y-1 text-sm">{(top || []).filter((r) => r.metric === m).map((r) => <li key={r.key} className="flex justify-between gap-3"><span className="min-w-0 truncate">{label(m, r.key)}</span><span className="tabular-nums text-muted-foreground">{Number(r.n)}</span></li>)}</ul>}
                </div>
              ))}
              <p className="text-xs text-muted-foreground md:col-span-3">Clicks on store links from partsLOT. Use this when applying to affiliate programs; sales are only reported by the networks.</p>
            </div>
          )
        )}
        {tab === "reports" && <>
          <div className="my-3 flex flex-wrap items-center gap-2 text-xs">
            <select className="h-8 rounded border bg-background px-2" value={view} onChange={(e) => setView(e.target.value)}>
              {["pending", "approved", "rejected"].map((v) => <option key={v}>{v}</option>)}
            </select>
            <button type="button" onClick={() => setKind("")} className={cn("rounded-full border px-2.5 py-1", !kind && "border-primary")}>All</button>
            {Object.entries(counts).map(([k, n]) => <button key={k} type="button" onClick={() => setKind(k)} className={cn("rounded-full border px-2.5 py-1", kind === k && "border-primary")}>{KIND_TEXT[k]} {n}</button>)}
          </div>
          {!shown.length ? <p className="text-sm text-muted-foreground">Nothing here.</p> : (
            <ul className="divide-y rounded-lg border bg-card text-sm">
              {shown.map((r) => (
                <li key={r.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap gap-x-2 text-foreground">
                      <span className="text-[11px] text-primary-text">{KIND_TEXT[r.kind]}</span>
                      <strong>{COMPONENT[r.component_id]?.name || r.component_id || ""}</strong>
                      <span className="text-muted-foreground">{[r.year, r.model_id, r.trim_name, r.engine, r.vin_prefix && `VIN ${r.vin_prefix}`].filter(Boolean).join(" · ")}</span>
                    </div>
                    <div className="text-muted-foreground">{describe(r)}</div>
                    {r.notes && <div className="mt-1 whitespace-pre-wrap text-foreground">“{r.notes}”</div>}
                    <div className="mt-1 font-mono text-xs text-muted-foreground">#{r.id} · {new Date(r.created_at).toLocaleString()} · {r.page} · session {r.session_id?.slice(0, 8) || "–"}</div>
                  </div>
                  {view === "pending" && (
                    <div className="flex gap-2">
                      <button type="button" onClick={() => review(r.id, "approved")} className={buttonVariants({ variant: "default", size: "sm" })}>Approve</button>
                      <button type="button" onClick={() => review(r.id, "rejected")} className={buttonVariants({ variant: "outline", size: "sm" })}>Reject</button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-xs text-muted-foreground">Approving counts a report in the public tallies. It never changes fitment: record a confirmed fit or substitution in the catalog, citing a source, and link the report as supporting evidence.</p>
        </>}

        {tab === "misses" && (
          !misses.length ? <p className="mt-4 text-sm text-muted-foreground">No search misses in this period.</p> : (
            <table className="mt-4 w-full text-sm">
              <thead><tr className="text-left text-xs text-muted-foreground"><th className="py-2">Search (no results)</th><th>Times</th><th>Last</th></tr></thead>
              <tbody>{misses.map((m) => <tr key={m.query} className="border-t"><td className="py-2 text-foreground">{m.query}</td><td>{m.searches}</td><td className="text-muted-foreground">{new Date(m.last_seen).toLocaleDateString()}</td></tr>)}</tbody>
            </table>
          )
        )}

        {tab === "changes" && (
          !changes.length ? <p className="mt-4 text-sm text-muted-foreground">No pending catalog changes.</p> : (
            <ul className="mt-4 divide-y rounded-lg border bg-card text-sm">
              {changes.map((c) => (
                <li key={c.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1"><strong className="text-foreground">{c.kind}</strong> <span className="text-muted-foreground">{c.entity} · {c.entity_id} · {c.origin}</span><pre className="mt-1 overflow-x-auto text-xs text-muted-foreground">{JSON.stringify(c.proposed)}</pre></div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => reviewChange(c.id, "approved")} className={buttonVariants({ variant: "default", size: "sm" })}>Approve</button>
                    <button type="button" onClick={() => reviewChange(c.id, "rejected")} className={buttonVariants({ variant: "outline", size: "sm" })}>Reject</button>
                  </div>
                </li>
              ))}
            </ul>
          )
        )}
      </>}
    </div>
  );
}
