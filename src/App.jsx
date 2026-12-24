import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  Search, MapPin, Gauge, Fuel, Calendar, X, Plus, ChevronLeft, ChevronRight,
  ShieldCheck, Phone, SlidersHorizontal, Car as CarIcon, Check, Star,
  TrendingUp, TrendingDown, Zap, BarChart3, Building2, Camera, Lock, LockOpen, RotateCcw, FileText, DollarSign, Info, BookOpen, TriangleAlert, Wrench
} from "lucide-react";
import { Routes, Route, Navigate, useNavigate, useParams, useLocation, useSearchParams, Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { supabase } from "./lib/supabaseClient";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Badge as UiBadge } from "@/components/ui/badge";
import { cn } from "cn";
import { PartsHub, PartsSymptom, PartsComponent, PartsVehicle } from "./PartsLot.jsx";
import { PartsAdmin, LotAdminPanel } from "./PartsFeedback.jsx";
import { trackPageView } from "./lot/track.js";
import { AgreeNote } from "./lot/ui.jsx";
import { TERMS_UPDATED } from "./lot/legal.js";
import { GarageButton, GaragePage, LotCarStrip, HomeGarageStrip } from "./lot/Garage.jsx";

// Category URL slugs — explicit map for body types (not naive lowercasing,
// since "Van/Minivan" has a slash that isn't a valid URL path segment on its
// own). Make names are open-ended, so those get resolved against real
// listing data by CategoryPage itself rather than a fixed map.
const BODY_SLUGS = { Sedan: "sedan", Coupe: "coupe", Hatchback: "hatchback", SUV: "suv", Truck: "truck", "Van/Minivan": "van-minivan", Convertible: "convertible" };
const BODY_SLUGS_REVERSE = Object.fromEntries(Object.entries(BODY_SLUGS).map(([k, v]) => [v, k]));
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

// NHTSA model data baked into a prerendered page at build time
// (scripts/prerender.mjs), so wikiLOT pages ship complete HTML instead of
// waiting on a client fetch. The server sets it per page; the browser reads
// the copy embedded in that page. Keyed by make / model slug, so client-side
// navigation to any other page still fetches live.
let prerenderData = (typeof window !== "undefined" && window.__HL_DATA__) || {};
export function setPrerenderData(data) { prerenderData = data || {}; }
export function getPrerenderData() { return prerenderData; }

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function formatDataDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return `${MONTHS_SHORT[m - 1]} ${d}, ${y}`;
}

// BLS used-car price index, year over year — pulled at build time.
function MarketTrend({ className }) {
  const m = prerenderData.market;
  if (!m) return null;
  const dir = m.yoyPct > 0 ? "up" : m.yoyPct < 0 ? "down" : "flat";
  const Icon = m.yoyPct < 0 ? TrendingDown : TrendingUp;
  return (
    <p className={cn("flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground", className)}>
      <Icon size={14} className="mt-0.5 shrink-0" />
      <span>
        Used car &amp; truck prices are {dir}{dir !== "flat" && <> <strong className="font-semibold text-foreground">{Math.abs(m.yoyPct)}%</strong></>} from a year ago (U.S. Bureau of Labor Statistics, {m.period}).
      </span>
    </p>
  );
}
function categoryToPath(category) {
  const stateSlug = slugify(category.state);
  if (category.kind === "make") return `/category/make/${slugify(category.make)}/${stateSlug}`;
  return `/category/body/${BODY_SLUGS[category.body] || slugify(category.body)}/${stateSlug}`;
}

// Scrolls to top on every route change — without this, navigating to a new
// page keeps whatever scroll position the previous page was at, which reads
// as broken.
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); trackPageView(pathname); }, [pathname]);
  return null;
}

// Explicit column list, deliberately excluding manage_token — every query
// against listings uses this instead of '*', since manage_token's SELECT
// privilege is revoked for the public role in the database itself (see
// schema.sql). Using '*' would actually error for that reason, which is
// the point: even a bypass of this app's own code can't read the token.
const LISTING_COLUMNS = "id,year,make,model,trim,price,mileage,city,state,fuel,trans,color,seller,verified,featured,body,condition,loan_status,loan_balance,damage_points,issues,description,phone,photos,created_at,status,price_updated_at,sold_at,source,vin";

function generateToken() {
  if (window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0, v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// ---------- Design tokens ----------
// Theme-aware: each value is a CSS variable (src/index.css) so inline styles
// follow light/dark mode. Only the brand yellow is a fixed literal.
const C = {
  ink: "var(--hl-ink)", paper: "var(--background)", yellow: "#F5B700", yellowDark: "var(--warn-foreground)",
  steel: "var(--muted-foreground)", line: "var(--hl-line)", green: "var(--good-foreground)", greenBg: "var(--good)", card: "var(--card)",
  // "The Highway" redesign tokens — steel fails contrast on ink (~2.6:1), so
  // ink surfaces use paper at reduced opacity instead of steel for any
  // secondary text, border, or panel fill. Never use C.steel on C.ink.
  note: "rgba(250,250,246,0.72)", dim: "rgba(250,250,246,0.56)",
  hair: "rgba(250,250,246,0.14)", field: "rgba(250,250,246,0.22)", panel: "rgba(250,250,246,0.045)",
};
// Everything uses the self-hosted Geist (src/index.css) — no third-party fonts.
const FONT_HEAD = "'Geist Variable', system-ui, sans-serif";
const FONT_BODY = "'Geist Variable', system-ui, sans-serif";

const US_STATES = ["Alabama","Alaska","Arizona","Arkansas","California","Colorado","Connecticut","Delaware","District of Columbia","Florida","Georgia","Hawaii","Idaho","Illinois","Indiana","Iowa","Kansas","Kentucky","Louisiana","Maine","Maryland","Massachusetts","Michigan","Minnesota","Mississippi","Missouri","Montana","Nebraska","Nevada","New Hampshire","New Jersey","New Mexico","New York","North Carolina","North Dakota","Ohio","Oklahoma","Oregon","Pennsylvania","Rhode Island","South Carolina","South Dakota","Tennessee","Texas","Utah","Vermont","Virginia","Washington","West Virginia","Wisconsin","Wyoming"];
// Newest first, one year ahead of today's calendar year to cover early
// next-model-year listings (a 2027 model can legitimately show up in late 2026).
const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: CURRENT_YEAR + 1 - 1980 + 1 }, (_, i) => CURRENT_YEAR + 1 - i);
const STATE_ABBR = { Alabama:"AL",Alaska:"AK",Arizona:"AZ",Arkansas:"AR",California:"CA",Colorado:"CO",Connecticut:"CT",Delaware:"DE","District of Columbia":"DC",Florida:"FL",Georgia:"GA",Hawaii:"HI",Idaho:"ID",Illinois:"IL",Indiana:"IN",Iowa:"IA",Kansas:"KS",Kentucky:"KY",Louisiana:"LA",Maine:"ME",Maryland:"MD",Massachusetts:"MA",Michigan:"MI",Minnesota:"MN",Mississippi:"MS",Missouri:"MO",Montana:"MT",Nebraska:"NE",Nevada:"NV","New Hampshire":"NH","New Jersey":"NJ","New Mexico":"NM","New York":"NY","North Carolina":"NC","North Dakota":"ND",Ohio:"OH",Oklahoma:"OK",Oregon:"OR",Pennsylvania:"PA","Rhode Island":"RI","South Carolina":"SC","South Dakota":"SD",Tennessee:"TN",Texas:"TX",Utah:"UT",Vermont:"VT",Virginia:"VA",Washington:"WA","West Virginia":"WV",Wisconsin:"WI",Wyoming:"WY" };
const stateAbbr = (s) => STATE_ABBR[s] || s;
const MAKE_COLORS = { Ford:"#2B4C7E",Toyota:"#7E2B2B",Honda:"#2B7E4C",Chevrolet:"#7E6A2B",Jeep:"#3E4D2B",Tesla:"#3A3A3A",Subaru:"#2B577E",Ram:"#5A2B7E",GMC:"#7E4B2B",Nissan:"#2B7E7A",BMW:"#2B3A7E",Dodge:"#7E2B4A",Hyundai:"#1F6B5E",Kia:"#7E1F5E",Mazda:"#8E2A2A",Volkswagen:"#2A5A8E",Lexus:"#5E5E2A",Audi:"#2A2A5E",Acura:"#4A2A6E",Cadillac:"#6E4A2A",Buick:"#3A5A5A","Mercedes-Benz":"#2A3A3A",Chrysler:"#5A2A2A",Mitsubishi:"#7E4A1F",Volvo:"#1F4A6E" };

let seed = [
  { year:2021, make:"Ford", model:"F-150", trim:"XLT SuperCrew", price:34900, mileage:28500, city:"Austin", state:"Texas", fuel:"Gas", trans:"Automatic", color:"Oxford White", seller:"Dealer", verified:true, posted:"2 days ago", body:"Truck", desc:"One-owner F-150 with tow package, backup camera, and clean Carfax.", featured:true },
  { year:2019, make:"Toyota", model:"Camry", trim:"SE", price:17200, mileage:41200, city:"Sacramento", state:"California", fuel:"Gas", trans:"Automatic", color:"Celestial Silver", seller:"Private", verified:false, posted:"5 hours ago", body:"Sedan", desc:"Well-maintained Camry, single owner, always garaged.", featured:false },
  { year:2022, make:"Honda", model:"Civic", trim:"Sport", price:21400, mileage:15300, city:"Orlando", state:"Florida", fuel:"Gas", trans:"Manual", color:"Rallye Red", seller:"Private", verified:true, posted:"1 day ago", body:"Sedan", desc:"Manual transmission Civic Sport, fun to drive and cheap on gas.", featured:false },
  { year:2020, make:"Chevrolet", model:"Silverado 1500", trim:"LT Trail Boss", price:32800, mileage:36700, city:"Buffalo", state:"New York", fuel:"Gas", trans:"Automatic", color:"Black", seller:"Dealer", verified:true, posted:"3 days ago", body:"Truck", desc:"Lifted Trail Boss trim, off-road package, tow hitch.", featured:true },
  { year:2018, make:"Jeep", model:"Wrangler", trim:"Rubicon", price:28900, mileage:52100, city:"Chicago", state:"Illinois", fuel:"Gas", trans:"Manual", color:"Firecracker Red", seller:"Private", verified:false, posted:"6 days ago", body:"SUV", desc:"Rubicon with soft top and hard top included.", featured:false },
  { year:2023, make:"Tesla", model:"Model 3", trim:"Long Range", price:38500, mileage:9800, city:"Columbus", state:"Ohio", fuel:"Electric", trans:"Automatic", color:"Pearl White", seller:"Private", verified:true, posted:"12 hours ago", body:"Sedan", desc:"Like-new Model 3 Long Range, full self-driving capable.", featured:false },
  { year:2019, make:"Subaru", model:"Outback", trim:"Premium", price:19700, mileage:47300, city:"Atlanta", state:"Georgia", fuel:"Gas", trans:"Automatic", color:"Wilderness Green", seller:"Private", verified:false, posted:"4 days ago", body:"Wagon", desc:"AWD Outback, great for road trips.", featured:false },
  { year:2021, make:"Ram", model:"1500", trim:"Big Horn", price:33200, mileage:24100, city:"Seattle", state:"Washington", fuel:"Gas", trans:"Automatic", color:"Granite Crystal", seller:"Dealer", verified:true, posted:"1 day ago", body:"Truck", desc:"Big Horn crew cab, leather seats, sunroof.", featured:false },
  { year:2020, make:"Honda", model:"CR-V", trim:"EX-L", price:24600, mileage:31500, city:"Phoenix", state:"Arizona", fuel:"Gas", trans:"Automatic", color:"Modern Steel", seller:"Dealer", verified:true, posted:"8 hours ago", body:"SUV", desc:"CR-V EX-L with leather, sunroof, and Honda Sensing.", featured:true },
  { year:2022, make:"Toyota", model:"RAV4", trim:"XLE", price:27800, mileage:18200, city:"Philadelphia", state:"Pennsylvania", fuel:"Hybrid", trans:"Automatic", color:"Blueprint", seller:"Private", verified:true, posted:"2 days ago", body:"SUV", desc:"Hybrid RAV4, excellent fuel economy.", featured:false },
  { year:2016, make:"Ford", model:"Mustang", trim:"GT Premium", price:23900, mileage:44800, city:"Charlotte", state:"North Carolina", fuel:"Gas", trans:"Manual", color:"Race Red", seller:"Private", verified:false, posted:"3 days ago", body:"Coupe", desc:"5.0 GT with manual gearbox.", featured:false },
  { year:2019, make:"Chevrolet", model:"Tahoe", trim:"LT", price:36700, mileage:39400, city:"Detroit", state:"Michigan", fuel:"Gas", trans:"Automatic", color:"Black", seller:"Dealer", verified:true, posted:"5 days ago", body:"SUV", desc:"Third-row Tahoe LT, tow package, captains chairs.", featured:false },
  { year:2018, make:"Nissan", model:"Altima", trim:"SV", price:15300, mileage:58600, city:"Nashville", state:"Tennessee", fuel:"Gas", trans:"Automatic", color:"Gun Metallic", seller:"Private", verified:false, posted:"4 days ago", body:"Sedan", desc:"Reliable commuter car, recent inspection.", featured:false },
  { year:2021, make:"BMW", model:"3 Series", trim:"330i", price:31900, mileage:22700, city:"Las Vegas", state:"Nevada", fuel:"Gas", trans:"Automatic", color:"Alpine White", seller:"Dealer", verified:true, posted:"6 hours ago", body:"Sedan", desc:"330i with premium package, heated seats.", featured:false },
  { year:2020, make:"Dodge", model:"Charger", trim:"R/T", price:29400, mileage:27900, city:"Portland", state:"Oregon", fuel:"Gas", trans:"Automatic", color:"Octane Red", seller:"Private", verified:false, posted:"2 days ago", body:"Sedan", desc:"5.7 HEMI Charger R/T, strong and quick.", featured:false },
];
seed = seed.map((c, i) => ({ ...c, id: i + 1 }));

const fmtPrice = (n) => "$" + n.toLocaleString("en-US");
const fmtMiles = (n) => n.toLocaleString("en-US") + " mi";

// Compares a listing's price against real comps already on the site (same
// make/model, within 2 model years). Needs at least 2 comps to say anything —
// otherwise it honestly shows nothing rather than a guess.
function estimateFairness(listing, allListings) {
  const comps = allListings.filter((c) => c.id !== listing.id && c.make === listing.make && c.model === listing.model && Math.abs(c.year - listing.year) <= 2);
  if (comps.length < 2) return null;
  const avg = comps.reduce((s, c) => s + c.price, 0) / comps.length;
  const diffPct = (listing.price - avg) / avg;
  let verdict, tone;
  if (diffPct <= -0.07) { verdict = "Good deal"; tone = "verified"; }
  else if (diffPct >= 0.07) { verdict = "Above market"; tone = "yellow"; }
  else { verdict = "Fair price"; tone = "neutral"; }
  return { verdict, tone, diffPct, compCount: comps.length, avg };
}

function FairnessBadge({ fairness, size = "small" }) {
  if (!fairness) return null;
  const Icon = fairness.diffPct <= -0.07 ? TrendingDown : fairness.diffPct >= 0.07 ? TrendingUp : Info;
  return <Badge tone={fairness.tone}><Icon size={11} />{fairness.verdict}</Badge>;
}

// Credibility score — real signals only, no guessing beyond what's in the
// data. Flags: price way below comps combined with no reported damage and
// good/excellent condition (the actual signature of a bait listing), a
// likely duplicate elsewhere on the site, or a near-empty description.
function computeCredibility(listing, allListings) {
  const flags = [];
  if (listing.fairness && listing.fairness.diffPct <= -0.4) {
    const hasNoDamageDisclosed = !listing.issues || !Object.values(listing.issues).some((v) => v === "Broken" || v === "Major" || v === true);
    const noIssuesReported = hasNoDamageDisclosed && ["Excellent", "Good"].includes(listing.condition);
    if (noIssuesReported) flags.push({ weight: 40, label: "Priced far below similar listings with no reported issues" });
    else flags.push({ weight: 15, label: "Priced notably below similar listings" });
  }
  const duplicate = allListings.some((c) => c.id !== listing.id && c.year === listing.year && c.make === listing.make && c.model === listing.model && Math.abs(c.mileage - listing.mileage) < 500);
  if (duplicate) flags.push({ weight: 25, label: "Matches another listing's year, make, model, and mileage closely" });
  if (!listing.desc || listing.desc.trim().length < 20 || listing.desc === "No additional description provided.") {
    flags.push({ weight: 10, label: "Little to no description provided" });
  }
  const totalWeight = flags.reduce((s, f) => s + f.weight, 0);
  const level = totalWeight >= 40 ? "red" : totalWeight >= 15 ? "yellow" : "green";
  return { level, flags };
}
function CredibilityDot({ credibility }) {
  if (!credibility) return null;
  const colors = { green: "#3B9E5F", yellow: C.yellow, red: "#E24B4A" };
  const titles = { green: "No issues detected", yellow: "Worth a closer look before contacting", red: "Multiple red flags — verify carefully" };
  const tooltip = credibility.flags.length > 0 ? credibility.flags.map((f) => f.label).join(". ") : titles[credibility.level];
  return (
    <span title={tooltip} style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11.5, color: C.steel }}>
      <span style={{ width: 9, height: 9, borderRadius: "50%", background: colors[credibility.level], flexShrink: 0 }} />
      {titles[credibility.level]}
    </span>
  );
}

// ---------- Analytics ----------
// Every call writes a real row into Supabase's `events` table. Fire-and-forget:
// we don't block the UI on it, and we don't read it back (no public read policy
// on this table — see schema.sql).
// QR/flyer attribution — captured once, the moment someone lands from a
// tagged link (?src=flyer-keywest), then attached to every event for the
// rest of that browser session. sessionStorage is the right tool here —
// this is a real deployed site, not the sandboxed artifact preview where
// browser storage is off-limits.
// Plain client-side CSV export — no library needed for something this
// simple. Wraps any field containing a comma/quote/newline in quotes,
// doubling internal quotes, which is the actual CSV escaping rule.
// Compresses a photo before it ever leaves the browser — real storage means
// real bandwidth and quota now, not just a throwaway blob URL. Resizes to a
// reasonable max width and re-encodes as JPEG; a typical phone photo goes
// from several MB down to a few hundred KB with no visible quality loss at
// the sizes this site actually displays images.
function compressImage(file, maxWidth = 1600, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Couldn't read the file"));
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = () => reject(new Error("Couldn't read the image"));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => { if (blob) resolve(blob); else reject(new Error("Compression failed")); }, "image/jpeg", quality);
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

function downloadCSV(filename, rows, columns) {
  const escape = (val) => {
    const s = val === null || val === undefined ? "" : String(val);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = columns.map((c) => escape(c.label)).join(",");
  const body = rows.map((row) => columns.map((c) => escape(typeof c.value === "function" ? c.value(row) : row[c.value])).join(",")).join("\n");
  const blob = new Blob([header + "\n" + body], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function captureAttribution() {
  try {
    const params = new URLSearchParams(window.location.search);
    const src = params.get("src");
    if (src) {
      const isNew = sessionStorage.getItem("hl_src") !== src;
      sessionStorage.setItem("hl_src", src);
      // A real per-visit id, only generated for QR-tagged sessions — this is
      // what lets admin group one anonymous visitor's actions together
      // (their valuation, their quiz result, what they browsed) without
      // ever tying it to a name or contact info.
      if (!sessionStorage.getItem("hl_session_id")) {
        const id = (crypto && crypto.randomUUID) ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        sessionStorage.setItem("hl_session_id", id);
      }
      return { src, isNew };
    }
    return { src: sessionStorage.getItem("hl_src") || null, isNew: false };
  } catch { return { src: null, isNew: false }; }
}
// For attaching attribution to a real database row (valuations, quiz
// responses, listings) at the moment it's submitted — separate from the
// event-logging path below, since these go into their own tables, not events.
function getAttribution() {
  try {
    return { source: sessionStorage.getItem("hl_src") || null, session_id: sessionStorage.getItem("hl_session_id") || null };
  } catch { return { source: null, session_id: null }; }
}

// ---------- Turnstile (CAPTCHA on write forms) ----------
// Site key is public by design (Cloudflare docs) — safe to ship in the
// bundle. Set VITE_TURNSTILE_SITE_KEY in Vercel's env vars once you have a
// Turnstile site. The matching secret key stays server-side only, read by
// api/verify-turnstile.js — never put it here.
const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || "";

// Shipping-referral leads: built and ready, deliberately shipped OFF.
// jev-tested spec — shipping-only (financing/insurance excluded), opt-in,
// buyer-initiated, flat cost-per-lead, neutral pass-through language, never
// touches money — but still tested as real, if reduced, liability exposure
// (0.51 noul on eroding the passive-host model). Do not flip this to true
// until that's actually been reviewed by a lawyer. Flipping it on alone
// doesn't "activate" a real partner either — there's no partner integration
// wired up, this only starts capturing opt-in leads into our own DB.
const SHIPPING_REFERRAL_ENABLED = false;

let turnstileScriptPromise = null;
function loadTurnstileScript() {
  if (turnstileScriptPromise) return turnstileScriptPromise;
  turnstileScriptPromise = new Promise((resolve, reject) => {
    if (window.turnstile) { resolve(window.turnstile); return; }
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(window.turnstile);
    script.onerror = () => reject(new Error("Turnstile script failed to load"));
    document.head.appendChild(script);
  });
  return turnstileScriptPromise;
}

// Renders a Turnstile challenge and hands the solved token to the caller via
// onVerify. If VITE_TURNSTILE_SITE_KEY isn't set yet (e.g. local dev before
// the Cloudflare site exists), it shows a note instead of a broken widget —
// forms treat "not configured" as "can't submit" rather than silently
// skipping the check.
function TurnstileWidget({ onVerify, onExpire, size = "normal" }) {
  const containerRef = useRef(null);
  const widgetId = useRef(null);
  const [failed, setFailed] = useState(false);
  const fail = () => { setFailed(true); onExpire && onExpire(); };

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY) return;
    let cancelled = false;
    loadTurnstileScript().then((turnstile) => {
      if (cancelled || !containerRef.current || !turnstile) return;
      widgetId.current = turnstile.render(containerRef.current, {
        sitekey: TURNSTILE_SITE_KEY,
        size,
        callback: onVerify,
        "expired-callback": () => onExpire && onExpire(),
        "error-callback": fail,
      });
    }).catch(fail);
    return () => {
      cancelled = true;
      if (widgetId.current != null && window.turnstile) window.turnstile.remove(widgetId.current);
    };
  }, []);

  if (!TURNSTILE_SITE_KEY) {
    return <div style={{ fontSize: 12, color: C.steel, padding: "8px 0" }}>CAPTCHA isn't configured yet (missing VITE_TURNSTILE_SITE_KEY) — this form is disabled until it is.</div>;
  }
  return (
    <div>
      <div ref={containerRef} />
      {failed && <div role="alert" style={{ fontSize: 12.5, color: "var(--bad-foreground)", padding: "6px 0" }}>The quick check didn't load. Try turning off ad or script blockers, or reload the page.</div>}
    </div>
  );
}

// Re-checks the token server-side (api/verify-turnstile.js calls Cloudflare's
// siteverify with the secret key) — the client-side "solved" callback alone
// can't be trusted since it's just JS running in the requester's browser.
async function verifyTurnstileToken(token) {
  if (!token) return false;
  try {
    const res = await fetch("/api/verify-turnstile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });
    if (!res.ok) return false;
    const data = await res.json();
    return !!data.success;
  } catch { return false; }
}

function useAnalytics() {
  const log = (type, payload = {}) => {
    let src = null, sessionId = null;
    try { src = sessionStorage.getItem("hl_src"); sessionId = sessionStorage.getItem("hl_session_id"); } catch {}
    const extra = {};
    if (src) extra.src = src;
    if (sessionId) extra.session_id = sessionId;
    supabase.from("events").insert({ type, payload: Object.keys(extra).length ? { ...payload, ...extra } : payload }).then(({ error }) => {
      if (error) console.error("event log failed:", error.message);
    });
  };
  return { log };
}

// ---------- Shared UI ----------
function CarThumb({ make, body, size = "normal" }) {
  const bg = MAKE_COLORS[make] || C.steel;
  const h = size === "large" ? 340 : size === "hero" ? 220 : 160;
  return (
    <div style={{ background: bg, height: h, borderRadius: size === "large" ? 8 : "6px 6px 0 0", display: "flex", alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden" }}>
      <CarIcon size={size === "large" ? 96 : size === "hero" ? 72 : 52} color="rgba(255,255,255,0.28)" strokeWidth={1.25} />
      <div style={{ position: "absolute", bottom: 10, left: 12, fontFamily: FONT_HEAD, fontSize: 12, letterSpacing: 1, color: "rgba(255,255,255,0.75)", textTransform: "uppercase" }}>{body}</div>
    </div>
  );
}
const SITE_URL = "https://www.highwaylot.com";

// Per-page <title>/description/canonical/OG tags — without this every route
// in this SPA inherits the same static tags from index.html, which means
// Google sees duplicate titles across listings/categories and shared links
// show the generic homepage preview instead of the actual car.
// Non-production builds (Vercel previews) are never indexable — set in
// vite.config.js from VERCEL_ENV, so production is the only copy Google sees.
const HOLD_INDEX = typeof __HL_HOLD_INDEX__ !== "undefined" && __HL_HOLD_INDEX__;
const DEFAULT_SHARE_IMAGE = `${SITE_URL}/og.png`;
const ORG_ID = `${SITE_URL}/#org`;
// First published date for the guide/tool pages (the site's relaunch).
const SITE_PUBLISHED = "2026-10-26";
function JsonLd({ data }) {
  return <Helmet><script type="application/ld+json">{JSON.stringify(data).replace(/</g, "\\u003c")}</script></Helmet>;
}
// Titles stay within ~60 characters: the brand suffix is dropped before
// the words people search for are.
const fitTitle = (main, brand) => (`${main} | ${brand}`.length <= 60 ? `${main} | ${brand}` : main);

function SEOHead({ title, description, path, image, noindex }) {
  const canonicalUrl = path ? `${SITE_URL}${path}` : undefined;
  return (
    <Helmet>
      {title && <title>{title}</title>}
      {title && <meta property="og:title" content={title} />}
      {description && <meta name="description" content={description} />}
      {description && <meta property="og:description" content={description} />}
      {canonicalUrl && <link rel="canonical" href={canonicalUrl} />}
      {canonicalUrl && <meta property="og:url" content={canonicalUrl} />}
      <meta property="og:site_name" content="HIGHWAYLOT" />
      <meta property="og:image" content={image || DEFAULT_SHARE_IMAGE} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="robots" content={noindex || HOLD_INDEX ? "noindex, nofollow" : "index, follow"} />
    </Helmet>
  );
}

function Badge({ children, tone = "neutral" }) {
  const tones = { neutral: { bg: "var(--muted)", color: C.steel }, verified: { bg: C.greenBg, color: C.green }, yellow: { bg: "var(--warn)", color: C.yellowDark }, danger: { bg: "var(--bad)", color: "var(--bad-foreground)" } };
  const t = tones[tone];
  return <span style={{ background: t.bg, color: t.color, fontSize: 12, fontWeight: 600, padding: "3px 9px", borderRadius: 4, display: "inline-flex", alignItems: "center", gap: 4 }}>{children}</span>;
}
function OptionalTag() {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11.5, fontWeight: 700, color: C.steel, border: `1.5px dashed ${C.line}`, borderRadius: 20, padding: "3px 10px", letterSpacing: 0.3, textTransform: "uppercase" }}>
      Optional — skip if unsure
    </span>
  );
}
const POPULAR_MAKES = ["Ford", "Toyota", "Honda", "Chevrolet", "Jeep", "Ram", "GMC", "Nissan", "Hyundai", "Kia", "Subaru", "Volkswagen", "BMW", "Mercedes-Benz", "Audi", "Lexus", "Mazda", "Dodge", "Chrysler", "Buick", "Cadillac", "Tesla", "Mitsubishi", "Volvo", "Acura"];

// Active QR/flyer campaigns — each src tag matches the ?src= value baked
// into that location's printed QR code. Add a new entry here whenever a new
// flyer goes out so it gets its own tab in the admin QR results view;
// nothing else needs to change for a new source to start showing up.
const QR_SOURCES = [
  { key: "flyer-keywest", label: "Key West" },
  { key: "flyer-rockledge", label: "Rockledge" },
  { key: "flyer-orlando", label: "Orlando" },
  { key: "flyer-melbourne", label: "Melbourne" },
  { key: "flyer-cocoabeach", label: "Cocoa Beach" },
];

// Best-effort body-style guess from a model name, so picking a model can
// autofill body style instead of making the user pick it twice. Keyword-based
// on purpose — covers the shapes people actually sell most, in an order that
// resolves the couple of real overlaps (e.g. "Civic Hatchback" vs. plain
// "Civic"). Anything it doesn't recognize just leaves body style on its
// existing default for the user to change manually, same as before — this
// can only save a click, never lock in a wrong answer silently.
const BODY_GUESS_RULES = [
  { body: "Truck", keywords: ["f-150", "f150", "f-250", "f250", "f-350", "f350", "silverado", "sierra", "1500", "2500", "3500", "tacoma", "tundra", "frontier", "titan", "ridgeline", "colorado", "canyon", "ranger", "maverick", "gladiator"] },
  { body: "Van/Minivan", keywords: ["odyssey", "sienna", "town and country", "grand caravan", "transit", "sprinter", "carnival", "pacifica"] },
  { body: "Coupe", keywords: ["mustang", "camaro", "challenger", "corvette", "brz", " 86", "supra", "370z", "miata", "mx-5"] },
  { body: "Convertible", keywords: ["convertible", "roadster", "spider", "cabriolet", "boxster"] },
  { body: "Hatchback", keywords: ["hatchback", "golf", "impreza", "veloster", " fit", "yaris"] },
  { body: "SUV", keywords: ["wrangler", "tahoe", "suburban", "yukon", "explorer", "expedition", "4runner", "highlander", "pilot", "cr-v", "crv", "rav4", "rogue", "murano", "pathfinder", "traverse", "equinox", "blazer", "grand cherokee", "cherokee", "durango", "telluride", "palisade", "santa fe", "tucson", "outback", "forester", "ascent", "atlas", "model x", "model y", "bronco", "escalade", "xt5", "xt6"] },
  { body: "Sedan", keywords: ["camry", "accord", "civic", "altima", "sentra", "corolla", "elantra", "sonata", "malibu", "impala", "fusion", "jetta", "passat", "3 series", "model 3", "model s", "a4", "a6", " es", " is"] },
];
function guessBodyStyle(model) {
  if (!model) return null;
  const m = ` ${model.toLowerCase()} `;
  for (const rule of BODY_GUESS_RULES) {
    if (rule.keywords.some((k) => m.includes(k))) return rule.body;
  }
  return null;
}

// NHTSA's BodyClass field is freeform manufacturer text ("Pickup", "Sport
// Utility Vehicle", "Sedan/Saloon", etc.), not our canonical list — maps it
// down to the same 7 body styles used everywhere else. Unrecognized text
// returns null rather than guessing, same fallback philosophy as
// guessBodyStyle above.
const NHTSA_BODY_CLASS_MAP = [
  { body: "Truck", keywords: ["pickup"] },
  { body: "Van/Minivan", keywords: ["van", "minivan"] },
  { body: "Convertible", keywords: ["convertible", "cabriolet", "roadster"] },
  { body: "Coupe", keywords: ["coupe"] },
  { body: "Hatchback", keywords: ["hatchback"] },
  { body: "SUV", keywords: ["suv", "sport utility", "crossover"] },
  { body: "Sedan", keywords: ["sedan", "saloon"] },
];
function mapNhtsaBodyClass(bodyClass) {
  if (!bodyClass) return null;
  const b = bodyClass.toLowerCase();
  const hit = NHTSA_BODY_CLASS_MAP.find((rule) => rule.keywords.some((k) => b.includes(k)));
  return hit ? hit.body : null;
}

// Free NHTSA vPIC decode (same API already used for the model dropdown) —
// entirely optional, sits alongside the manual picker rather than replacing
// it (jev-tested, 98% confidence). A bad/incomplete VIN just shows an error
// and leaves the manual fields untouched; nothing here is ever required.
// Controlled by the parent (vin/onVinChange) so the typed VIN itself
// persists in the parent's form state regardless of whether decode ever
// runs or succeeds — PostAd needs to actually save it with the listing,
// not just use it as a one-shot autofill trigger.
function VinDecoder({ vin, onVinChange, onDecode, ink }) {
  const style = ink ? inkInputStyle : inputStyle;
  const [status, setStatus] = useState("idle"); // idle | loading | error

  const decode = async () => {
    const clean = (vin || "").trim().toUpperCase();
    if (clean.length !== 17) { setStatus("error"); return; }
    setStatus("loading");
    try {
      const res = await fetch(`https://vpic.nhtsa.dot.gov/api/vehicles/decodevinvalues/${encodeURIComponent(clean)}?format=json`);
      const data = await res.json();
      const r = data.Results && data.Results[0];
      if (!r || !r.Make || !r.ModelYear) { setStatus("error"); return; }
      onDecode({ year: r.ModelYear, make: r.Make, model: r.Model, body: mapNhtsaBodyClass(r.BodyClass) });
      setStatus("idle");
    } catch {
      setStatus("error");
    }
  };

  return (
    <div style={{ marginBottom: 18, background: ink ? C.panel : "var(--muted)", border: `1px solid ${ink ? C.hair : C.line}`, borderRadius: 6, padding: 12 }}>
      <label htmlFor="hl-vin" style={{ display: "block", fontSize: 12.5, fontWeight: 600, color: ink ? C.paper : C.ink, marginBottom: 2 }}>VIN (optional)</label>
      <div id="hl-vin-hint" style={{ fontSize: 12, color: ink ? C.note : C.ink, opacity: ink ? 1 : 0.8, marginBottom: 6 }}>Have it handy? Auto-fill year, make, and model below.</div>
      <div style={{ display: "flex", gap: 8 }}>
        <input id="hl-vin" aria-describedby="hl-vin-hint" value={vin || ""} onChange={(e) => { onVinChange(e.target.value.toUpperCase()); setStatus("idle"); }} placeholder="17 characters" maxLength={17} style={{ ...style, flex: 1, minWidth: 0 }} />
        <button type="button" onClick={decode} disabled={status === "loading"} style={{ background: C.yellow, color: "#1B2431", border: "none", borderRadius: 4, padding: "0 16px", fontFamily: FONT_HEAD, fontSize: 13, cursor: status === "loading" ? "default" : "pointer" }}>{status === "loading" ? "…" : "Auto-fill"}</button>
      </div>
      {status === "error" && <div role="alert" style={{ fontSize: 11.5, color: "var(--bad-foreground)", marginTop: 6 }}>Couldn't decode that VIN — double-check it, or just fill in the fields below manually.</div>}
    </div>
  );
}

// Make list is curated (the common ones people actually sell). Models are
// fetched live from NHTSA's free public vPIC API for whichever make is
// picked — real data, no maintenance on our end. "Other" always available
// as an escape hatch on both fields so nobody's ever blocked from listing.
// Models come from vPIC's per-vehicle-type lists for the chosen year (car,
// truck, SUV, van — exact make only, no trailers or chassis), and each pick
// reports NHTSA's body type so the form can set the body style. A make or
// model set from outside (VIN decode, ?make= links) that isn't in the lists
// is matched ignoring case, or shown in the type-it-in field.
function MakeModelPicker({ make, model, year, onMakeChange, onModelChange, errors, clearError, ink }) {
  const style = ink ? inkInputStyle : inputStyle;
  const [customMake, setCustomMake] = useState(false);
  const [customModel, setCustomModel] = useState(false);
  const [bodyByModel, setBodyByModel] = useState({});
  const [loadedFor, setLoadedFor] = useState(null);
  const models = Object.keys(bodyByModel).sort();
  const listMake = POPULAR_MAKES.find((m) => m.toLowerCase() === (make || "").toLowerCase());
  const isCustomMake = customMake || (Boolean(make) && !listMake);
  const loadKey = `${listMake}|${year}`;
  const loadingModels = Boolean(listMake) && loadedFor !== loadKey;
  const listModel = models.find((m) => m.toLowerCase() === (model || "").toLowerCase());
  const isCustomModel = isCustomMake || customModel || (Boolean(model) && !loadingModels && !listModel);

  useEffect(() => {
    if (make && listMake && make !== listMake) onMakeChange(listMake);
  }, [make, listMake]);

  useEffect(() => {
    if (!listMake) { setBodyByModel({}); return; }
    let cancelled = false;
    classifyGuideBodyTypes(listMake, year ? Number(year) : undefined)
      .then((map) => { if (!cancelled) { setBodyByModel(map); setLoadedFor(loadKey); } });
    return () => { cancelled = true; };
  }, [listMake, year]);

  useEffect(() => {
    if (model && listModel && model !== listModel) onModelChange(listModel, bodyByModel[listModel]);
  }, [model, listModel]);

  const smallBtn = { fontSize: 11.5, background: "transparent", border: `1px solid ${ink ? C.field : C.line}`, borderRadius: 4, padding: "0 10px", cursor: "pointer", color: ink ? C.note : C.steel, whiteSpace: "nowrap" };

  return (
    <>
      <Field label="Make" id="hl-make" required error={errors.make} ink={ink}>
        {!isCustomMake ? (
          <select id="hl-make" value={listMake || ""} onChange={(e) => { if (e.target.value === "__other__") { setCustomMake(true); onMakeChange(""); } else { onMakeChange(e.target.value); setCustomModel(false); onModelChange(""); clearError && clearError("make"); } }} style={style}>
            <option value="">Select make</option>
            {POPULAR_MAKES.map((m) => <option key={m} value={m}>{m}</option>)}
            <option value="__other__">Other (type it in)</option>
          </select>
        ) : (
          <div style={{ display: "flex", gap: 6 }}>
            <input id="hl-make" value={make} onChange={(e) => { onMakeChange(e.target.value); clearError && clearError("make"); }} placeholder="e.g. Saab" style={style} />
            <button type="button" onClick={() => { setCustomMake(false); onMakeChange(""); }} style={smallBtn}>Use list</button>
          </div>
        )}
      </Field>
      <Field label="Model" id="hl-model" required error={errors.model} ink={ink}>
        {!isCustomModel ? (
          <select
            id="hl-model"
            value={listModel || ""}
            onChange={(e) => { if (e.target.value === "__other__") { setCustomModel(true); onModelChange(""); } else { onModelChange(e.target.value, bodyByModel[e.target.value]); clearError && clearError("model"); } }}
            style={style}
            disabled={!make || loadingModels}
          >
            <option value="">{loadingModels ? "Loading models…" : make ? "Select model" : "Pick a make first"}</option>
            {models.map((m) => <option key={m} value={m}>{m}</option>)}
            <option value="__other__">Other (type it in)</option>
          </select>
        ) : (
          <div style={{ display: "flex", gap: 6 }}>
            <input id="hl-model" value={model} onChange={(e) => { onModelChange(e.target.value); clearError && clearError("model"); }} placeholder="e.g. 9-3" style={style} />
            {!isCustomMake && <button type="button" onClick={() => { setCustomModel(false); onModelChange(""); }} style={smallBtn}>Use list</button>}
          </div>
        )}
      </Field>
    </>
  );
}

const selectStyle = { border: `1.5px solid var(--field-border)`, borderRadius: 5, padding: "9px 12px", fontSize: 14.5, color: C.ink, background: "var(--card)", fontFamily: FONT_BODY, cursor: "pointer" };
const inputStyle = { width: "100%", border: `1.5px solid var(--field-border)`, borderRadius: 5, padding: "11px 12px", fontSize: 15, color: C.ink, fontFamily: FONT_BODY, boxSizing: "border-box", background: "var(--card)" };

function ListingCard({ listing, onOpen }) {
  const photo = listing.photos && listing.photos.length ? listing.photos[0] : null;
  return (
    <div className="hl-listing-card" onClick={() => onOpen(listing.id)} style={{ background: C.card, border: listing.featured ? `2px solid ${C.yellow}` : `1.5px solid ${C.line}`, borderRadius: 6, cursor: "pointer", overflow: "hidden" }}>
      {photo ? (
        <img src={photo} alt={`${listing.year} ${listing.make} ${listing.model}`} style={{ width: "100%", height: 200, objectFit: "cover", display: "block" }} />
      ) : (
        <CarThumb make={listing.make} body={listing.body} />
      )}
      <div style={{ padding: "14px 14px 16px" }}>
        {listing.featured && <div style={{ marginBottom: 6 }}><Badge tone="yellow"><Star size={11} />Featured</Badge></div>}
        <div style={{ fontFamily: FONT_HEAD, fontSize: 17, color: C.ink, lineHeight: 1.25 }}>{listing.year} {listing.make} {listing.model}</div>
        <div style={{ fontSize: 13, color: C.steel, marginTop: 2 }}>{listing.trim}</div>
        <div style={{ fontFamily: FONT_HEAD, fontWeight: 700, fontSize: 26, color: C.ink, marginTop: 8 }}>{fmtPrice(listing.price)}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 8, fontSize: 14, fontWeight: 600, color: C.ink }}>
          <span style={{ display: "flex", alignItems: "center", gap: 4 }}><Gauge size={14} />{fmtMiles(listing.mileage)}</span>
          <span style={{ display: "flex", alignItems: "center", gap: 4, fontWeight: 400, color: C.steel, fontSize: 12.5 }}><MapPin size={13} />{listing.city}, {stateAbbr(listing.state)}</span>
        </div>
        <div style={{ fontSize: 11.5, color: C.steel, marginTop: 4 }}>Listed {listing.posted}</div>
        <div style={{ marginTop: 6 }}><CredibilityDot credibility={listing.credibility} /></div>
        <div style={{ marginTop: 10, display: "flex", gap: 6, flexWrap: "wrap" }}>
          {listing.verified && <Badge tone="verified"><ShieldCheck size={11} />Verified</Badge>}
          <Badge tone="neutral">{listing.seller}</Badge>
          <FairnessBadge fairness={listing.fairness} />
        </div>
      </div>
    </div>
  );
}

function FeaturedStrip({ listings, onOpen }) {
  const featured = listings.filter((c) => c.featured);
  if (featured.length === 0) return null;
  return (
    <div style={{ maxWidth: 1120, margin: "0 auto", padding: "24px 20px 0" }}>
      <div style={{ fontFamily: FONT_HEAD, fontSize: 14, color: C.steel, letterSpacing: 0.5, marginBottom: 10, display: "flex", alignItems: "center", gap: 6 }}>
        <Star size={14} color={C.yellow} fill={C.yellow} /> FEATURED LISTINGS
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16 }}>
        {featured.slice(0, 3).map((c) => (
          <div key={c.id} onClick={() => onOpen(c.id)} style={{ cursor: "pointer", border: `2px solid ${C.yellow}`, borderRadius: 6, overflow: "hidden", background: "#fff" }}>
            {c.photos && c.photos.length ? (
              <img src={c.photos[0]} alt={`${c.year} ${c.make} ${c.model}`} style={{ width: "100%", height: 220, objectFit: "cover", display: "block" }} />
            ) : (
              <CarThumb make={c.make} body={c.body} size="hero" />
            )}
            <div style={{ padding: "12px 14px" }}>
              <div style={{ fontFamily: FONT_HEAD, fontSize: 16, color: C.ink }}>{c.year} {c.make} {c.model}</div>
              <div style={{ fontFamily: FONT_HEAD, fontSize: 20, color: C.ink, marginTop: 4 }}>{fmtPrice(c.price)}</div>
              <div style={{ fontSize: 12.5, color: C.steel, marginTop: 4 }}>{c.city}, {stateAbbr(c.state)}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Homepage subfeed, not its own page — social proof for a first-time
// visitor without exposing real sale volume. Never shows sold_price (it's
// private, and this component never even receives it — the data passed in
// only ever has public fields). Capped upstream at 10, always, regardless
// of how many cars have actually sold.
function RecentlySold({ listings, onOpen }) {
  if (!listings || listings.length === 0) return null;
  return (
    <div style={{ maxWidth: 1120, margin: "0 auto", padding: "24px 20px 0" }}>
      <div style={{ fontFamily: FONT_HEAD, fontSize: 14, color: C.steel, letterSpacing: 0.5, marginBottom: 10, display: "flex", alignItems: "center", gap: 6 }}>
        <Check size={14} color={C.green} /> RECENTLY SOLD
      </div>
      <div style={{ display: "flex", gap: 12, overflowX: "auto", paddingBottom: 4 }}>
        {listings.map((c) => (
          <div key={c.id} onClick={() => onOpen(c.id)} style={{ cursor: "pointer", border: `1.5px solid ${C.line}`, borderRadius: 6, overflow: "hidden", background: "#fff", flex: "0 0 180px", opacity: 0.9 }}>
            <div style={{ position: "relative" }}>
              {c.photos && c.photos.length ? (
                <img src={c.photos[0]} alt={`${c.year} ${c.make} ${c.model}`} style={{ width: "100%", height: 110, objectFit: "cover", display: "block", filter: "grayscale(30%)" }} />
              ) : (
                <CarThumb make={c.make} body={c.body} />
              )}
              <div style={{ position: "absolute", top: 6, left: 6, background: C.ink, color: "#fff", fontSize: 10, fontWeight: 600, padding: "2px 7px", borderRadius: 3 }}>SOLD</div>
            </div>
            <div style={{ padding: "8px 10px" }}>
              <div style={{ fontFamily: FONT_HEAD, fontSize: 13, color: C.ink }}>{c.year} {c.make} {c.model}</div>
              <div style={{ fontSize: 11, color: C.steel, marginTop: 2 }}>{c.city}, {stateAbbr(c.state)} · {timeAgo(c.sold_at)}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Auto-generated "Zillow method" landing pages — built from the data itself,
// not hand-written. In a real deployment each of these becomes its own
// crawlable URL (e.g. /trucks-for-sale/texas); here they're simulated as
// in-app pages so you can see the concept before we rebuild the routing.
function PopularSearches({ listings, onOpenCategory }) {
  const combos = useMemo(() => {
    const bodyMap = {}, makeMap = {};
    listings.forEach((c) => {
      const bKey = `${c.body}|${c.state}`;
      bodyMap[bKey] = (bodyMap[bKey] || 0) + 1;
      const mKey = `${c.make}|${c.state}`;
      makeMap[mKey] = (makeMap[mKey] || 0) + 1;
    });
    const bodyCombos = Object.entries(bodyMap).map(([key, count]) => { const [body, state] = key.split("|"); return { kind: "body", body, state, count }; });
    const makeCombos = Object.entries(makeMap).map(([key, count]) => { const [make, state] = key.split("|"); return { kind: "make", make, state, count }; });
    return [...bodyCombos, ...makeCombos].sort((a, b) => b.count - a.count).slice(0, 8);
  }, [listings]);

  return (
    <div style={{ maxWidth: 1120, margin: "0 auto", padding: "28px 20px 0" }}>
      <div style={{ fontFamily: FONT_HEAD, fontSize: 14, color: C.steel, letterSpacing: 0.5, marginBottom: 10 }}>POPULAR SEARCHES</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {combos.map((c, i) => (
          <button key={i} onClick={() => onOpenCategory(c)} style={{ border: `1px solid ${C.line}`, background: "#fff", borderRadius: 20, padding: "8px 14px", fontSize: 13, color: C.ink, cursor: "pointer" }}>
            {c.kind === "body" ? `${c.body}s for sale in ${c.state}` : `${c.make}s for sale in ${c.state}`} ({c.count})
          </button>
        ))}
      </div>
    </div>
  );
}

function CategoryPage({ listings, openListing }) {
  const { kind, value, state: stateSlug } = useParams();
  const stateName = US_STATES.find((s) => slugify(s) === stateSlug) || stateSlug.replace(/-/g, " ");
  const bodyLabel = kind === "body" ? (BODY_SLUGS_REVERSE[value] || value) : null;

  const matches = listings.filter((c) => {
    if (slugify(c.state) !== stateSlug) return false;
    if (kind === "make") return slugify(c.make) === value;
    return c.body === bodyLabel;
  });
  const avgPrice = matches.length ? Math.round(matches.reduce((s, c) => s + c.price, 0) / matches.length) : 0;
  const noun = kind === "make" ? (matches[0]?.make || value) : (bodyLabel || value);
  const title = `${noun}s for sale in ${stateName}`;

  return (
    <div style={{ maxWidth: 1120, margin: "0 auto", padding: "28px 20px 60px" }}>
      <SEOHead
        title={`${title} | HIGHWAYLOT`}
        description={`${matches.length} ${noun.toLowerCase()}${matches.length === 1 ? "" : "s"} for sale in ${stateName}, averaging ${fmtPrice(avgPrice)}. Browse real listings from private sellers, no dealer markups.`}
        path={`/category/${kind}/${value}/${stateSlug}`}
        noindex={matches.length === 0}
      />
      <Link to="/" style={{ display: "inline-flex", alignItems: "center", gap: 4, color: C.steel, fontSize: 13.5, cursor: "pointer", marginBottom: 16, textDecoration: "none" }}><ChevronLeft size={15} /> Back to all listings</Link>
      <h1 style={{ fontFamily: FONT_HEAD, fontSize: 28, color: C.ink, margin: "0 0 8px" }}>{title}</h1>
      <p style={{ color: C.steel, fontSize: 14.5, maxWidth: 640, marginBottom: 24 }}>
        {matches.length} {noun.toLowerCase()}{matches.length === 1 ? "" : "s"} currently listed in {stateName}, averaging {fmtPrice(avgPrice)}. Updated automatically as sellers post and sell — this page is generated straight from live listing data.
      </p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 16 }}>
        {matches.map((c) => <ListingCard key={c.id} listing={c} onOpen={openListing} />)}
      </div>
      <div style={{ marginTop: 24, padding: 14, background: "var(--muted)", borderRadius: 6, fontSize: 12.5, color: C.steel }}>
        This page lives at its own real address, so it can show up directly in Google search results — every combination gets one automatically as inventory grows. Read-only view of listings already public on the browse page.
      </div>
    </div>
  );
}

// ---------- Top nav ----------
// The dashboard headlight symbol: off (outline) in light mode, on (lit lamp
// and low beams) in dark mode, since dark mode is "driving at night".
function Headlights({ size = 18, on = false, className }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden className={className} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 5.5h1.5c4.4 0 7.5 2.6 7.5 6.5s-3.1 6.5-7.5 6.5H11z" fill={on ? "currentColor" : "none"} />
      <g opacity={on ? 1 : 0.45}>
        <path d="M2.5 8.5 8 7.5" /><path d="M2.5 12 8 11" /><path d="M2.5 15.5 8 14.5" />
      </g>
    </svg>
  );
}

// Light/dark switch. The theme lives on <html class="dark">, set before
// first paint by the inline script in index.html; the icons swap by CSS
// alone, so prerendered HTML and hydration never disagree about it.
function ThemeToggle({ className }) {
  const toggle = () => {
    const dark = document.documentElement.classList.toggle("dark");
    try { localStorage.setItem("hl-theme", dark ? "dark" : "light"); } catch {}
  };
  return (
    <button type="button" onClick={toggle} aria-label="Toggle dark mode" title="Headlights: dark mode"
      className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "text-muted-foreground hover:text-foreground", className)}>
      <Headlights size={19} className="dark:hidden" />
      <Headlights size={19} on className="hidden text-primary dark:block" />
    </button>
  );
}

function TopBar() {
  const { pathname } = useLocation();
  return (
    <header className="flex min-h-16 items-center border-b bg-background py-2 sm:py-0">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-5">
        <Link to="/" aria-label="HIGHWAYLOT home" className="flex items-center gap-2 no-underline">
          <svg viewBox="0 0 32 34" className="h-7 w-[26px] shrink-0">
            <path d="M 16 1 L 30 6.5 L 30 17 Q 30 27 16 33 Q 2 27 2 17 L 2 6.5 Z" fill="#F5B700" stroke="#1B2431" strokeWidth={2} />
            <path d="M 16 6 L 16 28" stroke="#1B2431" strokeWidth={1.5} strokeDasharray="4,3" opacity={0.5} />
          </svg>
          <span className="font-heading text-lg font-semibold text-foreground">HIGHWAYLOT</span>
        </Link>
        <nav aria-label="Main" className="flex flex-wrap gap-5">
          <NavLink label="valueLOT" to="/value" active={pathname === "/value"} />
          <NavLink label="wikiLOT" to="/wikilot" active={pathname.startsWith("/wikilot")} />
          <NavLink label="partsLOT" to="/parts" active={pathname.startsWith("/parts")} />
        </nav>
        <div className="ml-auto flex items-center gap-1.5">
          <GarageButton />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
function NavLink({ label, to, active }) {
  return (
    <Link
      to={to}
      className={cn(
        "flex items-center border-b-2 py-2 text-sm no-underline whitespace-nowrap",
        active ? "border-primary font-semibold text-primary-text" : "border-transparent font-medium text-muted-foreground hover:text-foreground"
      )}
      aria-current={active ? "page" : undefined}
    >
      {label}
    </Link>
  );
}

// ---------- Hero + filters ----------
// jev-tested: hero deserved a real follow-up pass once cards were done
// (77% "meaningful first-impression impact"). Scoped to: an entrance
// animation so the page feels alive on load, real focus/hover feedback on
// the search bar (it had none before), and an actually-functional Search
// button — it previously had no onClick at all; filtering already happens
// live as you type, but clicking a button that visibly does nothing reads
// as broken, so it now scrolls to the results.
function Hero({ filters, setFilters, log }) {
  const scrollToResults = () => {
    if (filters.query) log("search", { query: filters.query });
    document.getElementById("hl-results")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  return (
    <div style={{ background: C.ink }}>
      <style dangerouslySetInnerHTML={{ __html: `
        .hl-hero-fade { animation: hl-hero-fade-in 480ms ease both; }
        @keyframes hl-hero-fade-in { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        .hl-search-bar { transition: box-shadow 160ms ease; }
        .hl-search-bar:focus-within { box-shadow: 0 0 0 3px rgba(245,183,0,0.45); }
        .hl-search-btn { transition: transform 120ms ease, background 120ms ease; }
        .hl-search-btn:hover { transform: translateY(-1px); background: #ffc61a; }
      ` }} />
      <div className="hl-hero-fade" style={{ maxWidth: 1120, margin: "0 auto", padding: "44px 20px 24px" }}>
        <div style={{ maxWidth: 640, margin: "0 auto", textAlign: "center" }}>
          <h1 style={{ fontFamily: FONT_HEAD, fontWeight: 700, fontSize: "clamp(26px, 6vw, 38px)", color: "#fff", margin: "0 auto", lineHeight: 1.1 }}>Buy and sell cars, coast to coast.</h1>
          <p style={{ color: "rgba(255,255,255,0.65)", fontSize: 15, marginTop: 10 }}>{seed.length.toLocaleString()}+ listings from private sellers and dealers across the United States.</p>
          <div className="hl-search-bar" style={{ background: "#fff", borderRadius: 6, marginTop: 22, padding: 12, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", textAlign: "left" }}>
            <div style={{ flex: "2 1 220px", display: "flex", alignItems: "center", gap: 8, borderRight: `1px solid ${C.line}`, paddingRight: 10 }}>
              <Search size={16} color={C.steel} />
              <input placeholder="Search make or model" value={filters.query}
                onChange={(e) => { setFilters({ ...filters, query: e.target.value }); }}
                onKeyDown={(e) => { if (e.key === "Enter") scrollToResults(); }}
                onBlur={(e) => e.target.value && log("search", { query: e.target.value })}
                style={{ border: "none", outline: "none", fontSize: 14, width: "100%", color: C.ink, fontFamily: FONT_BODY }} />
            </div>
            <select value={filters.state} onChange={(e) => { setFilters({ ...filters, state: e.target.value }); log("filter_state", { state: e.target.value }); }} style={{ border: "none", outline: "none", fontSize: 14, color: C.ink, background: "transparent", flex: "1 1 140px" }}>
              <option value="">All states</option>
              {US_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <button className="hl-search-btn" onClick={scrollToResults} style={{ background: C.yellow, color: C.ink, border: "none", borderRadius: 4, padding: "10px 22px", fontFamily: FONT_HEAD, fontSize: 14.5, cursor: "pointer" }}>Search</button>
          </div>
          <div style={{ marginTop: 10, fontSize: 12.5, color: "rgba(255,255,255,0.5)" }}>Available in the United States only.</div>
        </div>
      </div>
    </div>
  );
}

function PriceSlider({ value, onChange, log }) {
  const MAX = 100000;
  const current = value ? Number(value) : MAX;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 220 }}>
      <span style={{ fontSize: 12.5, color: C.steel, whiteSpace: "nowrap" }}>Up to {current >= MAX ? "any price" : fmtPrice(current)}</span>
      <input
        type="range" min={5000} max={MAX} step={1000} value={current}
        onChange={(e) => onChange(e.target.value)}
        onMouseUp={() => log("filter_price", { max: current >= MAX ? "" : current })}
        onTouchEnd={() => log("filter_price", { max: current >= MAX ? "" : current })}
        style={{ flex: 1, minWidth: 100 }}
      />
    </div>
  );
}

function FilterBar({ filters, setFilters, count, sort, setSort, log }) {
  const makes = Array.from(new Set(seed.map((c) => c.make))).sort();
  return (
    <div id="hl-results" style={{ borderBottom: `1px solid ${C.line}`, background: C.paper, position: "sticky", top: 0, zIndex: 5 }}>
      <div style={{ maxWidth: 1120, margin: "0 auto", padding: "14px 20px", display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, color: C.steel, fontSize: 13 }}><SlidersHorizontal size={14} /> Filters</div>
        <select value={filters.make} onChange={(e) => { setFilters({ ...filters, make: e.target.value }); log("filter_make", { make: e.target.value }); }} style={selectStyle}>
          <option value="">Any make</option>{makes.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
        <PriceSlider value={filters.price} onChange={(v) => setFilters({ ...filters, price: v === String(100000) ? "" : v })} log={log} />
        <select value={filters.mileage} onChange={(e) => { setFilters({ ...filters, mileage: e.target.value }); log("filter_mileage", { max: e.target.value }); }} style={selectStyle}>
          <option value="">Any mileage</option>
          <option value="30000">Under 30,000 mi</option>
          <option value="60000">Under 60,000 mi</option>
          <option value="100000">Under 100,000 mi</option>
          <option value="150000">Under 150,000 mi</option>
        </select>
        <select value={filters.seller} onChange={(e) => setFilters({ ...filters, seller: e.target.value })} style={selectStyle}>
          <option value="">Any seller</option><option value="Private">Private party</option><option value="Dealer">Dealer</option>
        </select>
        <select value={filters.age} onChange={(e) => { setFilters({ ...filters, age: e.target.value }); log("filter_age", { age: e.target.value }); }} style={selectStyle}>
          <option value="">Listed anytime</option>
          <option value="1">Last 24 hours</option>
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
        </select>
        {(filters.query || filters.state || filters.make || filters.price || filters.mileage || filters.seller || filters.age) && (
          <button onClick={() => setFilters({ query: "", state: "", make: "", price: "", mileage: "", seller: "", age: "" })} style={{ ...selectStyle, cursor: "pointer", color: C.steel, display: "flex", alignItems: "center", gap: 4 }}><X size={13} /> Clear</button>
        )}
        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ fontSize: 13, color: C.steel }}>{count} results</span>
          <select value={sort} onChange={(e) => setSort(e.target.value)} style={selectStyle}>
            <option value="new">Newest</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option><option value="miles">Lowest mileage</option>
          </select>
        </div>
      </div>
    </div>
  );
}

// ---------- Home ----------
function Home({ allListings, recentlySold, log, openListing }) {
  const navigate = useNavigate();
  const [filters, setFilters] = useState({ query: "", state: "", make: "", price: "", mileage: "", seller: "", age: "" });
  const [sort, setSort] = useState("new");
  const filtered = useMemo(() => {
    let list = allListings.filter((c) => {
      if (filters.query && !(`${c.make} ${c.model} ${c.trim}`.toLowerCase().includes(filters.query.toLowerCase()))) return false;
      if (filters.state && c.state !== filters.state) return false;
      if (filters.make && c.make !== filters.make) return false;
      if (filters.price && c.price > Number(filters.price)) return false;
      if (filters.mileage && c.mileage > Number(filters.mileage)) return false;
      if (filters.seller && c.seller !== filters.seller) return false;
      if (filters.age) {
        const days = (Date.now() - new Date(c.created_at).getTime()) / 86400000;
        if (days > Number(filters.age)) return false;
      }
      return true;
    });
    if (sort === "low") list = [...list].sort((a, b) => a.price - b.price);
    if (sort === "high") list = [...list].sort((a, b) => b.price - a.price);
    if (sort === "miles") list = [...list].sort((a, b) => a.mileage - b.mileage);
    return list;
  }, [allListings, filters, sort]);
  // Once someone's actively searching/filtering, featured/recently-sold/
  // popular-searches are noise between them and their actual results — real
  // reported behavior: searching "honda" still showed an unrelated featured
  // Kia before any real matches. Hide all three while a search is active.
  const hasActiveFilters = Boolean(filters.query || filters.state || filters.make || filters.price || filters.mileage || filters.seller || filters.age);

  return (
    <div>
      <SEOHead path="/" />
      <Hero filters={filters} setFilters={setFilters} log={log} />
      {!hasActiveFilters && (
        <>
          <FeaturedStrip listings={allListings} onOpen={openListing} />
          <RecentlySold listings={recentlySold} onOpen={openListing} />
          <PopularSearches listings={allListings} onOpenCategory={(cat) => { log("category_view", cat); navigate(categoryToPath(cat)); }} />
        </>
      )}
      <FilterBar filters={filters} setFilters={setFilters} count={filtered.length} sort={sort} setSort={setSort} log={log} />
      <SavedSearchPrompt filters={filters} log={log} />
      <div style={{ maxWidth: 1120, margin: "0 auto", padding: "24px 20px 60px" }}>
        {filtered.length === 0 ? (
          <div style={{ textAlign: "center", padding: "60px 0", color: C.steel }}>
            <div style={{ fontFamily: FONT_HEAD, fontSize: 20, color: C.ink, marginBottom: 6 }}>{allListings.length === 0 ? "No listings yet" : "No matches"}</div>
            {allListings.length === 0 ? "Be the first to post a car." : "Try widening your search or clearing a filter."}
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 16 }}>
            {filtered.map((c) => <ListingCard key={c.id} listing={c} onOpen={openListing} />)}
          </div>
        )}
      </div>
    </div>
  );
}

function SavedSearchPrompt({ filters, log }) {
  const [email, setEmail] = useState("");
  const [saved, setSaved] = useState(false);
  const hasFilters = filters.make || filters.state || filters.price || filters.mileage;

  const submit = () => {
    if (!email.trim() || !email.includes("@")) return;
    supabase.from("saved_searches").insert({ email: email.trim(), make: filters.make || null, state: filters.state || null, max_price: filters.price ? Number(filters.price) : null }).then(({ error }) => {
      if (error) console.error("saved search failed:", error.message);
    });
    log("saved_search_created", { email, make: filters.make, state: filters.state, price: filters.price });
    setSaved(true);
  };

  if (!hasFilters) return null;
  return (
    <div style={{ maxWidth: 1120, margin: "0 auto", padding: "0 20px" }}>
      <div style={{ background: "var(--muted)", borderRadius: 6, padding: "12px 16px", display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", marginTop: 4 }}>
        {saved ? (
          <span style={{ fontSize: 13.5, color: C.ink, display: "flex", alignItems: "center", gap: 6 }}><Check size={15} color={C.green} /> You're on the list for this search.</span>
        ) : (
          <>
            <span style={{ fontSize: 13.5, color: C.ink }}>Get emailed when new matches like this show up:</span>
            <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@email.com" style={{ ...inputStyle, width: 200 }} />
            <button onClick={submit} style={{ background: C.yellow, border: "none", borderRadius: 4, padding: "8px 14px", fontFamily: FONT_HEAD, fontSize: 13, cursor: "pointer" }}>Notify me</button>
            <span style={{ fontSize: 11, color: C.steel, width: "100%" }}>Email alerts aren't sending yet — we're saving your spot now, delivery is coming.</span>
          </>
        )}
      </div>
    </div>
  );
}


// ---------- Listing detail + boost ----------
function PhotoCarousel({ photos, alt }) {
  const [index, setIndex] = useState(0);
  const go = (dir) => setIndex((i) => (i + dir + photos.length) % photos.length);
  return (
    <div>
      <div style={{ position: "relative" }}>
        <img src={photos[index]} alt={alt} style={{ width: "100%", height: 340, objectFit: "cover", borderRadius: 8, display: "block" }} />
        {photos.length > 1 && (
          <>
            <button onClick={go.bind(null, -1)} aria-label="Previous photo" style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", background: "rgba(27,36,49,0.65)", color: "#fff", border: "none", borderRadius: "50%", width: 36, height: 36, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><ChevronLeft size={20} /></button>
            <button onClick={go.bind(null, 1)} aria-label="Next photo" style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", background: "rgba(27,36,49,0.65)", color: "#fff", border: "none", borderRadius: "50%", width: 36, height: 36, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><ChevronRight size={20} /></button>
            <div style={{ position: "absolute", bottom: 10, right: 10, background: "rgba(27,36,49,0.65)", color: "#fff", fontSize: 11.5, padding: "3px 8px", borderRadius: 20 }}>{index + 1} / {photos.length}</div>
          </>
        )}
      </div>
      {photos.length > 1 && (
        <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
          {photos.map((p, i) => (
            <img
              key={i} src={p} alt="" onClick={() => setIndex(i)}
              style={{ width: 64, height: 48, objectFit: "cover", borderRadius: 4, cursor: "pointer", border: i === index ? `2px solid ${C.yellow}` : `2px solid transparent`, opacity: i === index ? 1 : 0.7 }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ListingDetail({ allListings, log }) {
  const { id: idParam } = useParams();
  const id = Number(idParam);
  const navigate = useNavigate();
  const [revealed, setRevealed] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [fetchedListing, setFetchedListing] = useState(null);
  const [fetchState, setFetchState] = useState("idle"); // idle | loading | notfound
  const listing = allListings.find((c) => c.id === id) || fetchedListing;

  // If this listing isn't in the already-loaded list — a shared link opened
  // in a fresh tab, a direct visit, a refresh — go get it directly instead
  // of assuming it'll show up.
  useEffect(() => {
    if (listing || fetchState !== "idle") return;
    setFetchState("loading");
    supabase.from("listings").select(LISTING_COLUMNS).eq("id", id).is("deleted_at", null).single().then(({ data, error }) => {
      if (error || !data) { setFetchState("notfound"); return; }
      setFetchedListing(rowToListing(data));
      setFetchState("idle");
    });
  }, [id, listing, fetchState]);

  if (!listing && fetchState === "loading") {
    return <div style={{ textAlign: "center", padding: "80px 20px", color: C.steel }}>Loading listing…</div>;
  }
  if (!listing) {
    return (
      <div style={{ maxWidth: 480, margin: "0 auto", padding: "80px 20px", textAlign: "center" }}>
        <div style={{ fontFamily: FONT_HEAD, fontSize: 22, color: C.ink, marginBottom: 8 }}>Listing not found</div>
        <p style={{ color: C.steel, fontSize: 14 }}>It may have been removed or the link's incorrect.</p>
        <Link to="/" style={{ display: "inline-block", marginTop: 16, background: C.ink, color: "#fff", border: "none", borderRadius: 4, padding: "10px 20px", fontFamily: FONT_HEAD, textDecoration: "none" }}>Back to HIGHWAYLOT</Link>
      </div>
    );
  }
  const photos = listing.photos && listing.photos.length ? listing.photos : null;
  const isListable = listing.status === "active" && !getExpiryInfo(listing).expired;
  const seoTitle = `${listing.year} ${listing.make} ${listing.model}${listing.trim ? ` ${listing.trim}` : ""} — ${fmtPrice(listing.price)} | HIGHWAYLOT`;
  const seoDescription = `${listing.year} ${listing.make} ${listing.model} for sale in ${listing.city}, ${listing.state}. ${fmtMiles(listing.mileage)} miles, ${listing.trans}, ${listing.fuel}. ${fmtPrice(listing.price)}.`;
  // Vehicle structured data — lets Google show price/mileage/location directly
  // in search results instead of just a link. https://schema.org/Vehicle
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Vehicle",
    name: seoTitle,
    vehicleModelDate: String(listing.year),
    brand: listing.make,
    model: listing.model,
    mileageFromOdometer: { "@type": "QuantitativeValue", value: listing.mileage, unitCode: "SMI" },
    fuelType: listing.fuel,
    vehicleTransmission: listing.trans,
    color: listing.color,
    ...(photos ? { image: photos } : {}),
    offers: {
      "@type": "Offer",
      price: listing.price,
      priceCurrency: "USD",
      availability: isListable ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      areaServed: `${listing.city}, ${listing.state}`,
    },
  };
  return (
    <div style={{ maxWidth: 1120, margin: "0 auto", padding: "24px 20px 60px" }}>
      <SEOHead
        title={seoTitle}
        description={seoDescription}
        path={`/listing/${listing.id}`}
        image={photos ? photos[0] : undefined}
        noindex={!isListable}
      />
      <Helmet>
        <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
      </Helmet>
      <span onClick={() => navigate(-1)} style={{ display: "inline-flex", alignItems: "center", gap: 4, color: C.steel, fontSize: 13.5, cursor: "pointer", marginBottom: 16 }}><ChevronLeft size={15} /> Back</span>
      {listing.status === "sold" && (
        <div style={{ background: "var(--muted)", border: `1px solid ${C.line}`, borderRadius: 6, padding: "12px 16px", marginBottom: 16, fontSize: 13.5, color: C.steel }}>This car has been marked sold — no longer available.</div>
      )}
      {listing.status === "active" && getExpiryInfo(listing).expired && (
        <div style={{ background: "var(--muted)", border: `1px solid ${C.line}`, borderRadius: 6, padding: "12px 16px", marginBottom: 16, fontSize: 13.5, color: C.steel }}>This listing has expired and is no longer active.</div>
      )}
      <div className="hl-detail-grid">
        <div>
          {photos ? (
            <PhotoCarousel photos={photos} alt={`${listing.year} ${listing.make} ${listing.model}`} />
          ) : (
            <CarThumb make={listing.make} body={listing.body} size="large" />
          )}
          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            {listing.featured && <Badge tone="yellow"><Star size={11} />Featured</Badge>}
            {listing.verified && <Badge tone="verified"><ShieldCheck size={11} />Verified seller</Badge>}
            <Badge tone="neutral">{listing.seller}</Badge>
          </div>
          <div style={{ marginTop: 26, borderTop: `1px solid ${C.line}`, paddingTop: 20 }}>
            <div style={{ fontFamily: FONT_HEAD, fontSize: 16, color: C.ink, marginBottom: 12 }}>Vehicle details</div>
            <div className="hl-spec-grid">
              <Spec icon={<Calendar size={14} />} label="Year" value={listing.year} />
              <Spec icon={<Gauge size={14} />} label="Mileage" value={fmtMiles(listing.mileage)} />
              <Spec icon={<Fuel size={14} />} label="Fuel type" value={listing.fuel} />
              <Spec label="Transmission" value={listing.trans} />
              <Spec label="Exterior color" value={listing.color} />
              <Spec label="Body style" value={listing.body} />
              <Spec label="Ownership" value={listing.loan_status || "Paid off"} />
              {listing.loan_status === "Still financed (loan payoff needed)" && listing.loan_balance && (
                <Spec label="Loan balance" value={fmtPrice(listing.loan_balance)} />
              )}
              {listing.vin && <Spec label="VIN" value={listing.vin} />}
            </div>
          </div>
          <div style={{ marginTop: 26, borderTop: `1px solid ${C.line}`, paddingTop: 20 }}>
            <div style={{ fontFamily: FONT_HEAD, fontSize: 16, color: C.ink, marginBottom: 8 }}>Description</div>
            <p style={{ fontSize: 14.5, color: "var(--foreground)", lineHeight: 1.6, margin: 0 }}>{listing.desc}</p>
          </div>
          {listing.issues && Object.keys(listing.issues).length > 0 && (
            <div style={{ marginTop: 26, borderTop: `1px solid ${C.line}`, paddingTop: 20 }}>
              <div style={{ fontFamily: FONT_HEAD, fontSize: 16, color: C.ink, marginBottom: 12 }}>Condition disclosed by seller</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px 16px" }}>
                {getIssuesSummary(listing.issues).map((row, i) => (
                  <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5, gap: 10 }}>
                    <span style={{ color: C.steel }}>{row.label}</span>
                    <span style={{ color: row.positive ? C.green : C.ink, fontWeight: 500 }}>{row.statusText}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
        <div>
          <div style={{ border: `1px solid ${C.line}`, borderRadius: 6, padding: 20 }}>
            <div style={{ fontFamily: FONT_HEAD, fontSize: 15, color: C.steel }}>{listing.year} {listing.make} {listing.model}</div>
            <div style={{ fontSize: 13, color: C.steel, marginTop: 2 }}>{listing.trim}</div>
            <div style={{ fontFamily: FONT_HEAD, fontWeight: 700, fontSize: "clamp(24px, 7vw, 30px)", color: C.ink, marginTop: 10 }}>{fmtPrice(listing.price)}</div>
            {listing.fairness && (
              <div style={{ marginTop: 6 }}>
                <FairnessBadge fairness={listing.fairness} />
                <div style={{ fontSize: 11.5, color: C.steel, marginTop: 4 }}>
                  {Math.abs(Math.round(listing.fairness.diffPct * 100))}% {listing.fairness.diffPct < 0 ? "below" : "above"} the average of {listing.fairness.compCount} similar {listing.fairness.compCount === 1 ? "listing" : "listings"} on HIGHWAYLOT
                </div>
              </div>
            )}
            <div style={{ display: "flex", alignItems: "center", gap: 5, marginTop: 8, fontSize: 13, color: C.steel }}><MapPin size={13} /> {listing.city}, {stateAbbr(listing.state)}</div>
            <div style={{ fontSize: 12, color: C.steel, marginTop: 4 }}>Listed {listing.posted}</div>
            {listing.credibility && (
              <div style={{ marginTop: 8 }}>
                <CredibilityDot credibility={listing.credibility} />
                {listing.credibility.flags.length > 0 && (
                  <ul style={{ margin: "4px 0 0", paddingLeft: 16, fontSize: 11.5, color: C.steel }}>
                    {listing.credibility.flags.map((f, i) => <li key={i}>{f.label}</li>)}
                  </ul>
                )}
              </div>
            )}
            <div style={{ marginTop: 18, paddingTop: 16, borderTop: `1px solid ${C.line}` }}>
              {!revealed ? (
                <button onClick={() => { setRevealed(true); log("contact_reveal", { listingId: listing.id }); }} style={{ width: "100%", background: C.yellow, color: C.ink, border: "none", borderRadius: 4, padding: "12px 0", fontFamily: FONT_HEAD, fontSize: 14.5, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}><Phone size={15} /> Contact seller</button>
              ) : (
                <div style={{ background: "var(--muted)", borderRadius: 4, padding: "12px 14px", fontSize: 14 }}>
                  {/* Fixed a real bug: this used to show a fake number computed
                      from the listing ID, labeled "relayed — real number stays
                      private" — a masking/relay claim that wasn't actually true,
                      since no relay system exists. Shows the seller's real
                      number now, honestly labeled, until an actual masked-relay
                      system is built (a real infra project, not a copy fix). */}
                  <div style={{ display: "flex", alignItems: "center", gap: 5, color: C.steel, fontSize: 11.5, marginBottom: 4 }}><Phone size={11} /> Seller's phone number</div>
                  <div style={{ color: C.ink, fontWeight: 600 }}>{listing.phone || "Not provided"}</div>
                </div>
              )}
              {SHIPPING_REFERRAL_ENABLED && revealed && <ShippingReferralPrompt listing={listing} log={log} />}
              <div style={{ fontSize: 11, color: C.steel, marginTop: 8, lineHeight: 1.5 }}>
                Meet in a public place. HIGHWAYLOT doesn't handle payments or verify vehicles between buyers and sellers — see our <Link to="/terms" style={{ textDecoration: "underline", color: "inherit" }}>terms</Link>.
              </div>
            </div>
            <button onClick={() => setShowReport(true)} style={{ width: "100%", marginTop: 8, background: "transparent", color: C.steel, border: "none", fontSize: 12, cursor: "pointer", textDecoration: "underline" }}>Report this listing</button>
          </div>
        </div>
      </div>
      {showReport && <ReportModal listing={listing} log={log} onClose={() => setShowReport(false)} />}
    </div>
  );
}
// Opt-in only — never auto-shown, never pre-filled, buyer has to actively
// click in. Captures straight into our own shipping_leads table; there's no
// partner API call here, since no partner integration exists yet. That's
// intentional — this is the capture plumbing, not a live referral.
function ShippingReferralPrompt({ listing, log }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", destination_zip: "" });
  const [sent, setSent] = useState(false);
  const [error, setError] = useState(null);
  const set = (k) => (e) => setForm((prev) => ({ ...prev, [k]: e.target.value }));

  const submit = () => {
    if (!form.email.trim() || !form.destination_zip.trim()) { setError("Email and destination ZIP are required."); return; }
    setError(null);
    supabase.from("shipping_leads").insert({ listing_id: listing.id, name: form.name.trim() || null, email: form.email.trim(), destination_zip: form.destination_zip.trim(), ...getAttribution() }).then(({ error: err }) => {
      if (err) { console.error("shipping lead save failed:", err.message); setError("Couldn't submit right now — try again in a bit."); return; }
      log("shipping_lead_submitted", { listingId: listing.id });
      setSent(true);
    });
  };

  if (sent) {
    return (
      <div style={{ marginTop: 10, background: C.greenBg, borderRadius: 4, padding: "10px 12px", fontSize: 12.5, color: C.green }}>
        Got it — a shipping partner will reach out with a quote.
      </div>
    );
  }

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} style={{ width: "100%", marginTop: 8, background: "transparent", color: C.steel, border: `1px dashed ${C.line}`, borderRadius: 4, padding: "9px 0", fontSize: 12.5, cursor: "pointer" }}>
        Want a shipping quote for this car?
      </button>
    );
  }

  return (
    <div style={{ marginTop: 8, background: "var(--muted)", border: `1px solid ${C.line}`, borderRadius: 6, padding: 14 }}>
      <div style={{ fontSize: 12.5, color: C.steel, marginBottom: 10 }}>We'll pass your email and destination ZIP to a shipping partner for a quote — nothing else, and only if you submit this.</div>
      <input placeholder="Name (optional)" value={form.name} onChange={set("name")} style={{ ...inputStyle, marginBottom: 8 }} />
      <input placeholder="Email" value={form.email} onChange={set("email")} style={{ ...inputStyle, marginBottom: 8 }} />
      <input placeholder="Destination ZIP" value={form.destination_zip} onChange={set("destination_zip")} style={{ ...inputStyle, marginBottom: 8 }} />
      {error && <div style={{ fontSize: 12, color: "var(--bad-foreground)", marginBottom: 8 }}>{error}</div>}
      <div style={{ display: "flex", gap: 8 }}>
        <button onClick={submit} style={{ flex: 1, background: C.yellow, color: C.ink, border: "none", borderRadius: 4, padding: "9px 0", fontFamily: FONT_HEAD, fontSize: 13, cursor: "pointer" }}>Request quote</button>
        <button onClick={() => setOpen(false)} style={{ background: "transparent", color: C.steel, border: `1px solid ${C.line}`, borderRadius: 4, padding: "9px 14px", fontSize: 13, cursor: "pointer" }}>Cancel</button>
      </div>
    </div>
  );
}

function ReportModal({ listing, log, onClose }) {
  const [reason, setReason] = useState("");
  const [sent, setSent] = useState(false);
  const submit = () => {
    if (!reason.trim()) return;
    supabase.from("reports").insert({ listing_id: listing.id, reason: reason.trim() }).then(({ error }) => {
      if (error) console.error("report save failed:", error.message);
    });
    log("listing_reported", { listingId: listing.id });
    setSent(true);
  };
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(27,36,49,0.55)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50 }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: "#fff", borderRadius: 8, padding: 24, width: 380, maxWidth: "90vw" }}>
        {sent ? (
          <>
            <div style={{ fontFamily: FONT_HEAD, fontSize: 18, color: C.ink, marginBottom: 6 }}>Thanks — we've got it</div>
            <p style={{ fontSize: 13.5, color: C.steel, marginBottom: 16 }}>Your report's been logged for review. There's no automated moderation yet, so this goes into a queue we check manually.</p>
            <button onClick={onClose} style={{ background: C.ink, color: "#fff", border: "none", borderRadius: 4, padding: "10px 20px", fontFamily: FONT_HEAD, cursor: "pointer" }}>Close</button>
          </>
        ) : (
          <>
            <div style={{ fontFamily: FONT_HEAD, fontSize: 18, color: C.ink, marginBottom: 4 }}>Report this listing</div>
            <p style={{ fontSize: 13, color: C.steel, marginBottom: 12 }}>What seems wrong with it?</p>
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={4} placeholder="e.g. Price seems fake, photos don't match description, seller won't respond..." style={{ ...inputStyle, resize: "vertical" }} />
            <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
              <button onClick={onClose} style={{ flex: 1, background: "transparent", border: `1px solid ${C.line}`, borderRadius: 4, padding: "10px 0", fontFamily: FONT_HEAD, cursor: "pointer" }}>Cancel</button>
              <button onClick={submit} style={{ flex: 1, background: C.yellow, border: "none", borderRadius: 4, padding: "10px 0", fontFamily: FONT_HEAD, cursor: "pointer" }}>Submit report</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
function Spec({ icon, label, value }) {
  return <div><div style={{ fontSize: 11.5, color: C.steel, display: "flex", alignItems: "center", gap: 4 }}>{icon}{label}</div><div style={{ fontSize: 14, color: C.ink, fontWeight: 500, marginTop: 2 }}>{value}</div></div>;
}

// BoostModal removed in v15 — see shelved-boost-feature.jsx. It was granting
// free boosts with no actual payment step, a real bug, not just unfinished.

// ---------- Post an ad (with photo requirement) ----------
function PostAd({ onSubmit, existingListings, log }) {
  const navigate = useNavigate();
  const location = useLocation();
  const prefill = location.state?.prefill;
  const [form, setForm] = useState({ year:"", make:"", model:"", trim:"", price:"", mileage:"", city:"", state:"", fuel:"Gas", trans:"Automatic", color:"", seller:"Private", body:"", condition:"Good", loan_status:"Paid off", loan_balance:"", desc:"", phone:"", vin:"", ...prefill });
  const [photos, setPhotos] = useState([]);
  const [issues, setIssues] = useState({});
  const [confirmDuplicate, setConfirmDuplicate] = useState(false);
  const [honeypot, setHoneypot] = useState(""); // bots fill this; real users never see it
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [captchaToken, setCaptchaToken] = useState(null);
  const set = (k) => (e) => { const val = e.target.value; setForm((prev) => ({ ...prev, [k]: val })); setErrors((prev) => (prev[k] ? { ...prev, [k]: false } : prev)); };
  // For number-only fields (price, mileage, loan balance) — strips anything
  // that isn't a digit as it's typed, so a letter or stray comma literally
  // can't end up in the field rather than being caught after the fact.
  const setNumeric = (k) => (e) => { const val = e.target.value.replace(/[^0-9]/g, ""); setForm((prev) => ({ ...prev, [k]: val })); setErrors((prev) => (prev[k] ? { ...prev, [k]: false } : prev)); };

  const [photoError, setPhotoError] = useState(null);
  const addPhotos = async (fileList) => {
    setPhotoError(null);
    const files = Array.from(fileList).slice(0, 8 - photos.length);
    try {
      const compressed = await Promise.all(files.map(async (f) => {
        const blob = await compressImage(f);
        return { blob, previewUrl: URL.createObjectURL(blob) };
      }));
      setPhotos((prev) => [...prev, ...compressed]);
    } catch (err) {
      setPhotoError("One of those photos couldn't be processed — try a different file.");
    }
  };
  const removePhoto = (i) => {
    URL.revokeObjectURL(photos[i].previewUrl);
    setPhotos(photos.filter((_, idx) => idx !== i));
  };

  const possibleDuplicate = useMemo(() => {
    if (!form.year || !form.make || !form.model || !form.mileage) return null;
    return (existingListings || []).find((c) =>
      c.year === Number(form.year) && c.make === form.make && c.model === form.model && Math.abs(c.mileage - Number(form.mileage)) < 500
    ) || null;
  }, [form.year, form.make, form.model, form.mileage, existingListings]);

  const submit = async () => {
    if (honeypot.trim() !== "") return; // bot filled the hidden field — silently drop, no error shown
    setSubmitError(null);
    const req = ["year","make","model","price","mileage","city","state","phone","body"];
    const errs = {}; req.forEach((k) => { if (!String(form[k]).trim()) errs[k] = true; });
    if (photos.length < 3) errs.photos = true;
    if (possibleDuplicate && !confirmDuplicate) errs.duplicate = true;
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    if (possibleDuplicate) log("listing_duplicate_confirmed", { matchedId: possibleDuplicate.id });
    if (TURNSTILE_SITE_KEY && !(await verifyTurnstileToken(captchaToken))) {
      setSubmitError("CAPTCHA verification failed — please complete the challenge and try again.");
      return;
    }
    setSubmitting(true);

    // Real upload, not a throwaway blob URL — this is what actually fixes
    // photos disappearing on reload. If any single upload fails, stop and
    // say so on screen rather than publishing a listing with some photos
    // silently missing.
    const photoUrls = [];
    for (const p of photos) {
      const path = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.jpg`;
      const { error: uploadError } = await supabase.storage.from("listing-photos").upload(path, p.blob, { contentType: "image/jpeg" });
      if (uploadError) {
        setSubmitting(false);
        setSubmitError(`Photo upload failed: ${uploadError.message}`);
        return;
      }
      const { data: urlData } = supabase.storage.from("listing-photos").getPublicUrl(path);
      photoUrls.push(urlData.publicUrl);
    }

    const errMsg = await onSubmit({ ...form, year: Number(form.year), price: Number(form.price), mileage: Number(form.mileage), loan_balance: form.loan_status === "Still financed (loan payoff needed)" && form.loan_balance ? Number(form.loan_balance) : null, verified: false, featured: false, photos: photoUrls, issues, desc: form.desc || "No additional description provided.", vin: form.vin.trim() ? form.vin.trim().toUpperCase() : null });
    setSubmitting(false);
    if (errMsg) setSubmitError(errMsg);
  };

  return (
    <div>
      <ForSaleSignHero />
      <div style={{ maxWidth: 720, margin: "0 auto", padding: "24px 20px 70px" }}>
      <Link to="/" style={{ display: "inline-flex", alignItems: "center", gap: 4, color: C.steel, fontSize: 13.5, marginBottom: 16, textDecoration: "none" }}><ChevronLeft size={15} /> Cancel</Link>
      {prefill && (
        <div style={{ background: C.greenBg, color: C.green, fontSize: 12.5, padding: "8px 12px", borderRadius: 6, marginBottom: 18 }}>
          Carried over from your Value My Car estimate — double-check everything before posting.
        </div>
      )}

      <input
        type="text" name="company_website" value={honeypot} onChange={(e) => setHoneypot(e.target.value)}
        tabIndex={-1} autoComplete="off" aria-hidden="true"
        style={{ position: "absolute", left: "-9999px", width: 1, height: 1, opacity: 0 }}
      />

      <Field label="Photos" required error={errors.photos}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
          {photos.map((p, i) => (
            <div key={i} style={{ position: "relative", width: 84, height: 84 }}>
              <img src={p.previewUrl} alt="" style={{ width: 84, height: 84, objectFit: "cover", borderRadius: 4, border: `1px solid ${C.line}` }} />
              <button onClick={() => removePhoto(i)} style={{ position: "absolute", top: -6, right: -6, background: C.ink, color: "#fff", border: "none", borderRadius: "50%", width: 20, height: 20, cursor: "pointer", fontSize: 11, display: "flex", alignItems: "center", justifyContent: "center" }}><X size={12} /></button>
            </div>
          ))}
          {photos.length < 8 && (
            <label style={{ width: 84, height: 84, border: `1px dashed ${C.line}`, borderRadius: 4, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", color: C.steel, gap: 4 }}>
              <Camera size={18} /><span style={{ fontSize: 10.5 }}>Add photo</span>
              <input type="file" accept="image/*" multiple style={{ display: "none" }} onChange={(e) => addPhotos(e.target.files)} />
            </label>
          )}
        </div>
        {photoError && <div style={{ fontSize: 12, color: "var(--bad-foreground)", marginBottom: 6 }}>{photoError}</div>}
        <div style={{ fontSize: 12, color: C.steel }}>{photos.length} of 3 minimum added.</div>
      </Field>

      <VinDecoder
        vin={form.vin}
        onVinChange={(v) => setForm((prev) => ({ ...prev, vin: v }))}
        onDecode={(d) => {
          setForm((prev) => ({
            ...prev,
            ...(d.year ? { year: String(d.year) } : {}),
            ...(d.make ? { make: d.make } : {}),
            ...(d.model ? { model: d.model } : {}),
            ...(d.body ? { body: d.body } : {}),
          }));
          setErrors((prev) => ({ ...prev, year: false, make: false, model: false }));
        }}
      />

      <div className="hl-form-grid" style={{ marginTop: 18 }}>
        <Field label="Year" required error={errors.year}>
          <select value={form.year} onChange={set("year")} style={inputStyle}><option value="">Select year</option>{YEARS.map((y) => <option key={y} value={y}>{y}</option>)}</select>
        </Field>
        <MakeModelPicker make={form.make} model={form.model} year={form.year} onMakeChange={(v) => setForm((prev) => ({ ...prev, make: v }))} onModelChange={(v) => setForm((prev) => { const guess = guessBodyStyle(v); return { ...prev, model: v, ...(guess ? { body: guess } : {}) }; })} errors={errors} clearError={(k) => setErrors((prev) => ({ ...prev, [k]: false }))} />
        <Field label="Trim"><input value={form.trim} onChange={set("trim")} placeholder="XLT" style={inputStyle} /></Field>
        <Field label="Price (USD)" required error={errors.price}><input value={form.price} onChange={setNumeric("price")} inputMode="numeric" placeholder="24999" style={inputStyle} /></Field>
        <Field label="Mileage" required error={errors.mileage}><input value={form.mileage} onChange={setNumeric("mileage")} inputMode="numeric" placeholder="42000" style={inputStyle} /></Field>
        <Field label="City" required error={errors.city}><input value={form.city} onChange={set("city")} placeholder="Austin" style={inputStyle} /></Field>
        <Field label="State" required error={errors.state}>
          <select value={form.state} onChange={set("state")} style={inputStyle}><option value="">Select state</option>{US_STATES.map((s) => <option key={s} value={s}>{s}</option>)}</select>
        </Field>
        <Field label="Seller type"><select value={form.seller} onChange={set("seller")} style={inputStyle}><option>Private</option><option>Dealer</option></select></Field>
        <Field label="Contact phone" required error={errors.phone}><input value={form.phone} onChange={set("phone")} placeholder="(555) 019-1234" style={inputStyle} /></Field>
        <Field label="Body style" required error={errors.body}>
          <select value={form.body} onChange={set("body")} style={inputStyle}><option value="">Select body style</option><option>Sedan</option><option>Coupe</option><option>Hatchback</option><option>SUV</option><option>Truck</option><option>Van/Minivan</option><option>Convertible</option></select>
        </Field>
        <Field label="Condition"><select value={form.condition} onChange={set("condition")} style={inputStyle}><option>Excellent</option><option>Good</option><option>Fair</option><option>Needs work</option></select></Field>
        <Field label="Ownership status"><select value={form.loan_status} onChange={set("loan_status")} style={inputStyle}><option>Paid off</option><option>Still financed (loan payoff needed)</option></select></Field>
        {form.loan_status === "Still financed (loan payoff needed)" && (
          <Field label="Remaining loan balance ($)"><input value={form.loan_balance} onChange={setNumeric("loan_balance")} inputMode="numeric" placeholder="8500" style={inputStyle} /></Field>
        )}
      </div>

      {possibleDuplicate && (
        <div style={{ marginTop: 16, padding: 14, background: "var(--warn)", borderRadius: 6, border: `1px solid ${C.yellow}` }}>
          <div style={{ fontSize: 13.5, color: C.yellowDark, fontWeight: 600, marginBottom: 4 }}>This looks like it might already be listed</div>
          <div style={{ fontSize: 12.5, color: "#6B4F00", marginBottom: 8 }}>
            A {possibleDuplicate.year} {possibleDuplicate.make} {possibleDuplicate.model} with ~{fmtMiles(possibleDuplicate.mileage)} is already on HIGHWAYLOT ({possibleDuplicate.posted}). If this is a different car, just confirm below.
          </div>
          <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, color: "#6B4F00", cursor: "pointer" }}>
            <input type="checkbox" checked={confirmDuplicate} onChange={(e) => setConfirmDuplicate(e.target.checked)} />
            This is a different vehicle — continue anyway
          </label>
          {errors.duplicate && <div style={{ fontSize: 11.5, color: "var(--bad-foreground)", marginTop: 4 }}>Please confirm before continuing.</div>}
        </div>
      )}

      <div style={{ marginTop: 14 }}><Field label="Description"><textarea value={form.desc} onChange={set("desc")} rows={4} style={{ ...inputStyle, resize: "vertical" }} /></Field></div>

      <div style={{ marginTop: 18 }}>
        <IssuesGate issues={issues} onChange={setIssues} />
      </div>
      <div style={{ fontSize: 11.5, color: C.steel, marginTop: 10 }}>
        We only share your phone number with buyers who request it, and it's never posted publicly. No ID or real name required to list.
      </div>
      {submitError && (
        <div style={{ marginTop: 14, padding: 12, background: "var(--bad)", border: "1px solid #E24B4A", borderRadius: 6, fontSize: 13, color: "var(--bad-foreground)" }}>
          Couldn't publish your listing: {submitError}. Nothing was lost — fix this and try again.
        </div>
      )}
      <div style={{ marginTop: 18 }}><TurnstileWidget onVerify={setCaptchaToken} onExpire={() => setCaptchaToken(null)} /></div>
      <button onClick={submit} disabled={submitting || (!!TURNSTILE_SITE_KEY && !captchaToken)} style={{ marginTop: 12, background: C.yellow, color: C.ink, border: "none", borderRadius: 4, padding: "13px 26px", fontFamily: FONT_HEAD, fontSize: 15, cursor: (submitting || (!!TURNSTILE_SITE_KEY && !captchaToken)) ? "default" : "pointer", opacity: (submitting || (!!TURNSTILE_SITE_KEY && !captchaToken)) ? 0.7 : 1 }}>{submitting ? "Publishing…" : "Publish listing"}</button>
    </div>
      </div>
  );
}
function Field({ label, required, error, children, ink, id }) {
  return <div><label htmlFor={id} style={{ fontSize: 12.5, color: error ? "var(--bad-foreground)" : ink ? C.dim : C.steel, display: "block", marginBottom: 4 }}>{label}{required && " *"}{error && " — required"}</label>{children}</div>;
}
const inkInputStyle = { width: "100%", border: `1px solid ${C.field}`, borderRadius: 6, padding: "11px 12px", fontSize: 15, color: C.paper, fontFamily: FONT_BODY, boxSizing: "border-box", background: C.panel, height: 46 };

function Success() {
  const location = useLocation();
  const navigate = useNavigate();
  const { listingId, manageLink } = location.state || {};
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(manageLink).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); });
  };

  // This screen only makes sense right after a real submission — if someone
  // refreshes or visits it directly, that transient data is gone. Send them
  // somewhere useful instead of showing a broken confirmation.
  useEffect(() => {
    if (!listingId) navigate("/", { replace: true });
  }, [listingId, navigate]);
  if (!listingId) return null;

  return (
    <div style={{ maxWidth: 480, margin: "0 auto", padding: "60px 20px", textAlign: "center" }}>
      <div style={{ width: 52, height: 52, borderRadius: "50%", background: C.greenBg, color: C.green, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px" }}><Check size={26} /></div>
      <h2 style={{ fontFamily: FONT_HEAD, fontSize: 24, color: C.ink, margin: "0 0 8px" }}>Your ad is live</h2>
      <p style={{ color: C.steel, fontSize: 14.5, marginBottom: 20 }}>Buyers across the country can now see your listing.</p>

      {manageLink && (
        <div style={{ background: "var(--warn)", border: `1px solid ${C.yellow}`, borderRadius: 8, padding: 18, textAlign: "left", marginBottom: 24 }}>
          <div style={{ fontFamily: FONT_HEAD, fontSize: 14.5, color: C.yellowDark, marginBottom: 4 }}>Save this link — it's the only way to edit or delete this listing</div>
          <div style={{ fontSize: 12, color: "#6B4F00", marginBottom: 10 }}>There's no login, so this exact link is what proves it's yours. We can't recover it if you lose it.</div>
          <div style={{ display: "flex", gap: 8 }}>
            <input readOnly value={manageLink} onClick={(e) => e.target.select()} style={{ ...inputStyle, fontSize: 12, background: "#fff" }} />
            <button onClick={copy} style={{ background: C.ink, color: "#fff", border: "none", borderRadius: 4, padding: "0 16px", fontFamily: FONT_HEAD, cursor: "pointer", whiteSpace: "nowrap" }}>{copied ? "Copied" : "Copy"}</button>
          </div>
        </div>
      )}

      <Link to={`/listing/${listingId}`} style={{ background: C.ink, color: "#fff", border: "none", borderRadius: 4, padding: "11px 22px", fontFamily: FONT_HEAD, cursor: "pointer", marginRight: 10, textDecoration: "none", display: "inline-block" }}>View listing</Link>
      <Link to="/" style={{ background: "transparent", color: C.ink, border: `1px solid ${C.line}`, borderRadius: 4, padding: "11px 22px", fontFamily: FONT_HEAD, textDecoration: "none", display: "inline-block" }}>Back to browse</Link>
    </div>
  );
}

// ---------- Quiz (expanded, categorized, archetype result) ----------
const QUIZ_STATEMENTS = [
  { key: "haul", text: "I need a car that can haul stuff." },
  { key: "speed", text: "Speed matters more to me than saving gas money." },
  { key: "fun", text: "Driving is fun for me." },
  { key: "people", text: "I like having people in the car with me." },
  { key: "dirt", text: "A little dirt never hurt." },
  { key: "identity", text: "My car feels like an extension of me." },
  { key: "notice", text: "I want people to notice my car." },
  { key: "whim", text: "I could buy a car on a whim." },
  { key: "tradehp", text: "I'd trade horsepower for better gas mileage." },
  { key: "opinion", text: "I'd be embarrassed showing up in a beat-up car." },
];

// Each archetype's ideal answer (1-5) on every statement above. Scoring
// compares a real person's answers against all 10 of these and picks
// whichever is numerically closest — a similarity match, not a rigid
// binary/16-type system, since 10 archetypes don't divide cleanly into one.
const ARCHETYPE_PROFILES = {
  "Soccer Mom Mode": { haul: 5, speed: 1, fun: 2, people: 5, dirt: 4, identity: 2, notice: 1, whim: 1, tradehp: 4, opinion: 2 },
  "Midlife Crisis": { haul: 2, speed: 5, fun: 5, people: 2, dirt: 2, identity: 5, notice: 5, whim: 5, tradehp: 1, opinion: 4 },
  "Dad Truck Energy": { haul: 5, speed: 3, fun: 3, people: 3, dirt: 5, identity: 3, notice: 2, whim: 2, tradehp: 2, opinion: 2 },
  "Broke College Energy": { haul: 3, speed: 2, fun: 3, people: 4, dirt: 5, identity: 1, notice: 1, whim: 1, tradehp: 3, opinion: 1 },
  "Main Character Energy": { haul: 1, speed: 3, fun: 4, people: 3, dirt: 1, identity: 5, notice: 5, whim: 4, tradehp: 1, opinion: 5 },
  "Beach Cruiser": { haul: 3, speed: 1, fun: 4, people: 4, dirt: 5, identity: 2, notice: 1, whim: 3, tradehp: 4, opinion: 1 },
  "Frat Row Special": { haul: 2, speed: 4, fun: 5, people: 5, dirt: 5, identity: 3, notice: 4, whim: 4, tradehp: 1, opinion: 2 },
  "Grandma's Sunday Car": { haul: 2, speed: 1, fun: 1, people: 3, dirt: 1, identity: 2, notice: 1, whim: 1, tradehp: 5, opinion: 3 },
  "Pedal to the Metal": { haul: 1, speed: 5, fun: 5, people: 2, dirt: 2, identity: 3, notice: 2, whim: 4, tradehp: 1, opinion: 2 },
  "CEO Commute": { haul: 1, speed: 3, fun: 2, people: 1, dirt: 1, identity: 4, notice: 4, whim: 1, tradehp: 3, opinion: 3 },
};
const ARCHETYPE_BLURBS = {
  "Soccer Mom Mode": "Hauls the kids, the gear, and the snacks, and doesn't care what it looks like doing it.",
  "Midlife Crisis": "Top down, radio up, making up for lost time.",
  "Dad Truck Energy": "Practical, proud of it, and always ready to tow something.",
  "Broke College Energy": "Runs on hope and duct tape, and that's fine by them.",
  "Main Character Energy": "The car's a whole personality, and it's playing the lead.",
  "Beach Cruiser": "Windows down, no rush, vibes over horsepower.",
  "Frat Row Special": "Loud, a little chaotic, always got a full car.",
  "Grandma's Sunday Car": "Barely driven, perfectly kept, zero drama.",
  "Pedal to the Metal": "Horsepower over everything, gas mileage be damned.",
  "CEO Commute": "Sleek, efficient, no time to waste getting there.",
};
// Loose body-style pairing per archetype, used only to surface relevant
// listings on the results page — not part of the scoring itself.
const ARCHETYPE_BODY = {
  "Soccer Mom Mode": "Van/Minivan", "Midlife Crisis": "Convertible", "Dad Truck Energy": "Truck",
  "Broke College Energy": "Sedan", "Main Character Energy": "Coupe", "Beach Cruiser": "Convertible",
  "Frat Row Special": "SUV", "Grandma's Sunday Car": "Sedan", "Pedal to the Metal": "Coupe", "CEO Commute": "Sedan",
};

function scoreQuiz(answers) {
  const distances = Object.entries(ARCHETYPE_PROFILES).map(([name, profile]) => {
    const dist = QUIZ_STATEMENTS.reduce((sum, s) => sum + Math.pow((answers[s.key] || 3) - profile[s.key], 2), 0);
    return { name, dist };
  }).sort((a, b) => a.dist - b.dist);

  let [best, second] = distances;
  // Tie-breaker: when the top two are nearly even, defer to whichever
  // archetype matches the person's single most extreme (least neutral)
  // answer — rooted in something they actually felt strongly about,
  // not an arbitrary pick.
  if (second && (second.dist - best.dist) < 2) {
    let mostExtremeKey = null, maxDeviation = -1;
    QUIZ_STATEMENTS.forEach((s) => {
      const deviation = Math.abs((answers[s.key] || 3) - 3);
      if (deviation > maxDeviation) { maxDeviation = deviation; mostExtremeKey = s.key; }
    });
    const userVal = answers[mostExtremeKey];
    const bestDiff = Math.abs(userVal - ARCHETYPE_PROFILES[best.name][mostExtremeKey]);
    const secondDiff = Math.abs(userVal - ARCHETYPE_PROFILES[second.name][mostExtremeKey]);
    if (secondDiff < bestDiff) best = second;
  }
  // Runner-up is whichever wasn't picked as best, from the original top two —
  // shown quietly on the results page, not part of the tie-break logic above.
  const runnerUpEntry = distances.find((d) => d.name !== best.name);
  const gap = runnerUpEntry ? runnerUpEntry.dist - best.dist : 999;
  return {
    name: best.name,
    blurb: ARCHETYPE_BLURBS[best.name],
    runnerUp: runnerUpEntry ? { name: runnerUpEntry.name } : null,
    matchStrength: gap < 4 ? "close" : "strong",
  };
}

function Quiz({ log, onComplete }) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState({});
  const [captchaToken, setCaptchaToken] = useState(null);
  const s = QUIZ_STATEMENTS[step];
  const progress = Math.round((step / QUIZ_STATEMENTS.length) * 100);

  const choose = (val) => {
    const next = { ...answers, [s.key]: val };
    setAnswers(next);
    log("quiz_answer", { question: s.key, answer: val });
    if (step + 1 < QUIZ_STATEMENTS.length) setStep(step + 1);
    else { log("quiz_complete", next); onComplete(next, captchaToken); }
  };

  // Gated up front rather than per-answer — one challenge for the whole
  // quiz, not five, and it keeps the response insert (on the last answer)
  // covered without interrupting the flow mid-quiz.
  if (TURNSTILE_SITE_KEY && !captchaToken) {
    return (
      <div style={{ maxWidth: 520, margin: "0 auto", padding: "48px 20px", textAlign: "center" }}>
        <h2 style={{ fontFamily: FONT_HEAD, fontSize: 25, color: C.ink, margin: "0 0 12px" }}>Quick check before we start</h2>
        <p style={{ color: C.steel, fontSize: 14, marginBottom: 20 }}>Confirm you're not a robot, then the quiz will start.</p>
        <div style={{ display: "flex", justifyContent: "center" }}>
          <TurnstileWidget onVerify={setCaptchaToken} onExpire={() => setCaptchaToken(null)} />
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 520, margin: "0 auto", padding: "48px 20px" }}>
      <div style={{ height: 5, background: "var(--muted)", borderRadius: 3, marginBottom: 20, overflow: "hidden" }}>
        <div style={{ height: "100%", width: `${progress}%`, background: C.yellow, transition: "width 200ms" }} />
      </div>
      <div style={{ fontSize: 12, color: C.steel, letterSpacing: 0.4, textTransform: "uppercase", marginBottom: 6 }}>{step + 1} of {QUIZ_STATEMENTS.length}</div>
      <h2 style={{ fontFamily: FONT_HEAD, fontSize: 25, color: C.ink, margin: "0 0 24px", lineHeight: 1.35 }}>{s.text}</h2>
      <div style={{ display: "flex", gap: 8 }}>
        {[1, 2, 3, 4, 5].map((v) => (
          <button key={v} onClick={() => choose(v)} style={{ flex: 1, padding: "20px 0", border: `1.5px solid ${C.line}`, borderRadius: 8, background: "#fff", fontFamily: FONT_HEAD, fontWeight: 700, fontSize: 19, color: C.ink, cursor: "pointer" }}>{v}</button>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8, fontSize: 11.5, color: C.steel }}>
        <span>Disagree</span><span>Neutral</span><span>Agree</span>
      </div>
    </div>
  );
}

function QuizResults({ allListings, openListing }) {
  const location = useLocation();
  const navigate = useNavigate();
  const answers = location.state?.answers;

  useEffect(() => {
    if (!answers) navigate("/quiz", { replace: true });
  }, [answers, navigate]);
  if (!answers) return null;

  const archetype = scoreQuiz(answers);
  const bodyPref = ARCHETYPE_BODY[archetype.name] || "Sedan";
  const matches = allListings.filter((c) => c.body === bodyPref).sort((a, b) => a.price - b.price).slice(0, 6);

  // "Share my result" scrapped in v16 — reported broken, root cause never
  // confirmed after two rounds of tracing (code checked out clean on
  // inspection both times). Not worth guessing at a fix with no repro
  // evidence. If revisited: the old implementation used navigator.share()
  // with a clipboard-copy fallback, pointing at the plain /quiz URL.
  return (
    <div style={{ maxWidth: 1000, margin: "0 auto", padding: "48px 20px 60px" }}>
      <div style={{ textAlign: "center", marginBottom: 30 }}>
        <div style={{ fontSize: 13, color: C.steel }}>Your result</div>
        <h2 style={{ fontFamily: FONT_HEAD, fontSize: 32, color: C.ink, margin: "6px 0" }}>You're a {archetype.name}</h2>
        <p style={{ color: C.steel, fontSize: 14.5, maxWidth: 440, margin: "0 auto 8px" }}>{archetype.blurb}</p>
        <div style={{ marginBottom: 4 }}>
          <Badge tone={archetype.matchStrength === "close" ? "yellow" : "verified"}>{archetype.matchStrength === "close" ? "Close call between two types" : "Strong match"}</Badge>
        </div>
        {archetype.runnerUp && (
          <div style={{ fontSize: 12, color: C.steel, marginBottom: 16 }}>with a bit of {archetype.runnerUp.name} in you</div>
        )}
      </div>
      {matches.length === 0 ? (
        <div style={{ textAlign: "center", color: C.steel }}>No matching listings right now — try browsing all listings.</div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 16 }}>
          {matches.map((c) => <ListingCard key={c.id} listing={c} onOpen={openListing} />)}
        </div>
      )}
      <div style={{ textAlign: "center", marginTop: 26 }}>
        <Link to="/quiz" style={{ background: "transparent", border: `1px solid ${C.line}`, borderRadius: 4, padding: "10px 20px", fontFamily: FONT_HEAD, textDecoration: "none", display: "inline-block", color: C.ink }}>Retake quiz</Link>
      </div>
    </div>
  );
}

// ---------- Dealer subscription ----------
function DealerPage({ log }) {
  const tiers = [
    { name: "1–10 listings", price: 49, features: ["Up to 10 active listings", "Standard placement", "Basic dealer badge"] },
    { name: "11–30 listings", price: 129, highlight: true, features: ["Up to 30 active listings", "Always-featured placement", "Priority in search results", "Cheaper per-listing than boosting individually"] },
    { name: "31+ listings", price: 279, features: ["Unlimited listings", "Everything in the mid tier", "Homepage banner rotation", "Monthly regional market report"] },
  ];
  return (
    <div style={{ maxWidth: 1000, margin: "0 auto", padding: "48px 20px 70px" }}>
      <div style={{ textAlign: "center", marginBottom: 34 }}>
        <Building2 size={28} color={C.ink} style={{ marginBottom: 8 }} />
        <h2 style={{ fontFamily: FONT_HEAD, fontSize: 30, color: C.ink, margin: "0 0 6px" }}>Dealer subscriptions</h2>
        <p style={{ color: C.steel, fontSize: 14, maxWidth: 480, margin: "0 auto" }}>Priced by how many active listings you run — always cheaper than boosting each one individually.</p>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16 }}>
        {tiers.map((t) => (
          <div key={t.name} style={{ border: t.highlight ? `2px solid ${C.yellow}` : `1px solid ${C.line}`, borderRadius: 8, padding: 22, background: "#fff" }}>
            {t.highlight && <div style={{ marginBottom: 8 }}><Badge tone="yellow">Best value</Badge></div>}
            <div style={{ fontFamily: FONT_HEAD, fontSize: 18, color: C.ink }}>{t.name}</div>
            <div style={{ fontFamily: FONT_HEAD, fontSize: 30, color: C.ink, margin: "8px 0" }}>${t.price}<span style={{ fontSize: 13, color: C.steel }}>/mo</span></div>
            <div style={{ marginTop: 12 }}>
              {t.features.map((f, i) => <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 13.5, color: "var(--foreground)", marginBottom: 8 }}><Check size={14} color={C.green} style={{ marginTop: 2, flexShrink: 0 }} />{f}</div>)}
            </div>
            <button onClick={() => log("dealer_plan_click", { plan: t.name })} style={{ width: "100%", marginTop: 12, background: t.highlight ? C.yellow : "transparent", border: t.highlight ? "none" : `1px solid ${C.line}`, borderRadius: 4, padding: "10px 0", fontFamily: FONT_HEAD, cursor: "pointer" }}>Choose plan</button>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------- Value my car ----------
// Rough repair-cost ceilings per system — real shop quotes vary a lot by
// region and specific failure, so these are reasonable US-average ballparks,
// not a substitute for an actual mechanic's diagnosis.
const MECHANICAL_SYSTEMS = [
  { key: "engine", label: "Engine", max: 4000 },
  { key: "transmission", label: "Transmission", max: 2500 },
  { key: "body", label: "Body / frame", max: 2000 },
  { key: "suspension", label: "Suspension / axle", max: 1200 },
  { key: "electrical", label: "Electrical", max: 800 },
  { key: "ac", label: "AC / heating", max: 600 },
  { key: "brakes", label: "Brakes", max: 500 },
];
const STATUS_OPTIONS = [
  { key: "Fixed", tone: "verified", weight: 0 },
  { key: "Ongoing", tone: "yellow", weight: 0.35 },
  { key: "Broken", tone: "danger", weight: 1 },
];

// Cosmetic damage doesn't have a "fixed" state the way a mechanical system
// does — a dent isn't "broken," it just is or isn't there. These use their
// own severity language and weights (no zero-cost tier, since selecting any
// tier means real damage was reported; skipping the category entirely is
// what represents "no damage").
const COSMETIC_SYSTEMS = [
  { key: "paint", label: "Paint / exterior (fading, chips, clear coat)", max: 1000 },
  { key: "dents", label: "Dents & scratches", max: 1200 },
];
const COSMETIC_OPTIONS = [
  { key: "Minor", tone: "verified", weight: 0.18 },
  { key: "Moderate", tone: "yellow", weight: 0.5 },
  { key: "Major", tone: "danger", weight: 1 },
];

// Burn marks scale by count, not severity — cost is driven by how many spots
// there are more than how bad any single one looks. Blended per-burn figure
// (fabric/vinyl/leather averaged, since we don't ask seat material) sourced
// from real repair-cost research: $50-$280/burn fabric, $75-$200 vinyl,
// $140-$420 leather. 4+ spots crosses into "just replace the panel" territory
// per that same research, so it's priced as a partial reupholstery job, not
// a per-burn multiple.
const BURN_TIERS = [
  { key: "1", label: "1 spot", cost: 150 },
  { key: "2-3", label: "2–3 spots", cost: 400 },
  { key: "4+", label: "4+ spots", cost: 1500 },
];
// Smoke/odor treatment is a flat detailing service, not brand-specific repair
// work — real cars, not annual-repair-rate territory — so only the regional
// labor adjustment applies here, not the brand multiplier.
const ODOR_TREATMENT_COST = 115; // midpoint of real $80-$150 range found

// Plain-language summary for public display — what's disclosed, not what it
// costs. Pricing logic stays internal; the fact of a disclosed issue is fine
// to show a buyer, the dollar breakdown isn't.
function getIssuesSummary(issues) {
  const rows = [];
  MECHANICAL_SYSTEMS.forEach((sys) => {
    const status = issues[sys.key];
    if (!status) return;
    const text = status === "Broken" ? "Not working" : status === "Ongoing" ? "Ongoing issue" : "Working fine";
    rows.push({ label: sys.label, statusText: text, positive: status === "Fixed" });
  });
  COSMETIC_SYSTEMS.forEach((sys) => {
    const status = issues[sys.key];
    if (!status) return;
    rows.push({ label: sys.label, statusText: status, positive: false });
  });
  if (issues.burnCount) {
    const tier = BURN_TIERS.find((t) => t.key === issues.burnCount);
    if (tier) rows.push({ label: "Burn marks", statusText: tier.label, positive: false });
  }
  if (issues.odorTreatment === true) rows.push({ label: "Smoke odor", statusText: "Present", positive: false });
  if (issues.odorTreatment === false) rows.push({ label: "Smoke odor", statusText: "None", positive: true });
  return rows;
}

// Real RepairPal average-annual-repair-cost-by-brand data (repairpal.com/reliability),
// checked September 2026. All-brand average is $652/yr — every brand's ceiling gets
// scaled by (brand figure ÷ 652). Brands not in this table (no RepairPal figure
// found/published, e.g. Tesla) fall back to a neutral 1.0 multiplier rather than a
// guess. This list should be refreshed periodically, same as the regional figure below.
const BRAND_REPAIR_COST = {
  Honda: 428, Acura: 501, Kia: 474, Hyundai: 468, Mazda: 462, Lexus: 551, Toyota: 441,
  Nissan: 500, Ford: 775, Chevrolet: 649, Jeep: 634, BMW: 968, "Mercedes-Benz": 908,
  Audi: 987, GMC: 744, Volkswagen: 676, Subaru: 617,
};
const ALL_BRAND_AVG_REPAIR_COST = 652;
// Hand-reasoned, deliberately general reputation notes — not a claim about
// any specific car or VIN, and not sourced from a recall/complaint database
// (that would need real NHTSA complaint data, which this isn't). Worded as
// "commonly reported" rather than fact, same honesty posture as the rest of
// this pricing data. Only covers brands with a genuinely common reputation
// point; brands without a clear one are left out rather than padded with a
// generic line.
// Only genuinely brand-wide claims — nothing here names a specific model,
// so it's honest to show on every model page for that brand (including
// uncurated ones). Anything that only applies to particular nameplates
// belongs in MODEL_SPECIFIC_NOTES below instead, scoped to just those
// models — a Ford Transit page showing an F-150 transmission complaint
// would be spillover, not information.
const BRAND_COMMON_NOTES = {
  Toyota: "Widely reported for going well past 150-200k miles with routine maintenance; strong resale is largely built on this reputation.",
  Honda: "Similar reliability reputation to Toyota; older V6 models across the lineup are commonly noted for timing-belt service being due around 100k miles.",
  BMW: "Commonly reported for higher-than-average maintenance costs once out of warranty, especially cooling-system and electronic components.",
  "Mercedes-Benz": "Similar pattern to BMW — strong when new, maintenance costs climb noticeably after the factory warranty period.",
  Audi: "Similar reputation to other German luxury brands for higher out-of-warranty maintenance costs, particularly electronics.",
  Subaru: "Head gasket issues are commonly reported on older (pre-2011) models across the lineup; newer generations are widely considered to have resolved this.",
  Volkswagen: "Electrical and infotainment issues are commonly reported across the lineup, along with turbocharged-engine maintenance costs on some models.",
  Mazda: "Generally strong reliability reputation; some 2016-2018 models across the lineup report suspension wear complaints.",
  Tesla: "Panel gaps and paint/build-quality issues are the most commonly discussed concern rather than drivetrain reliability.",
};

// Claims that only apply to specific nameplates — keyed [make][modelKey],
// only rendered on that exact model's guide page (curated or NHTSA-body-
// classified). A model with nothing here and nothing in BRAND_COMMON_NOTES
// gets no "what to check" section at all, rather than borrowing another
// model's issue.
const MODEL_SPECIFIC_NOTES = {
  Ford: {
    "f-150": "F-150s are commonly discussed for transmission and electrical issues in certain model years — check service history specifically.",
    explorer: "Explorers are commonly discussed for transmission and electrical issues in certain model years — check service history specifically.",
  },
  Chevrolet: {
    silverado: "Older Silverados have a reputation for simple, cheap-to-fix mechanicals, though electronics can be a weak point on newer model years.",
    tahoe: "Older Tahoes have a reputation for simple, cheap-to-fix mechanicals, though electronics can be a weak point on newer model years.",
    traverse: "Traverses have drawn more electronics/infotainment complaints than Chevy's truck-based models — a pre-purchase check is worth it.",
    blazer: "Blazers have drawn more electronics/infotainment complaints than Chevy's truck-based models — a pre-purchase check is worth it.",
    colorado: "Older Colorados have a reputation for simple, cheap-to-fix mechanicals, though electronics can be a weak point on newer model years.",
  },
  Jeep: {
    wrangler: "Wranglers are commonly discussed for electrical gremlins; heavy off-road use can also mean more wear than the mileage alone suggests.",
    "grand cherokee": "Grand Cherokees are commonly discussed for electrical gremlins in certain model years — a pre-purchase check is worth it.",
  },
  Nissan: {
    altima: "2013-2018 Altimas are commonly reported to have CVT transmission weak points — a service history check on the transmission is worth it.",
    rogue: "2013-2018 Rogues are commonly reported to have CVT transmission weak points — a service history check on the transmission is worth it.",
    sentra: "2013-2018 Sentras are commonly reported to have CVT transmission weak points — a service history check on the transmission is worth it.",
  },
  Hyundai: {
    sonata: "Certain Sonata model years (2011-2019) were subject to engine-related recalls/extended warranties (Theta II engine) — worth checking VIN-specific recall status.",
    "santa fe": "Certain Santa Fe model years (2011-2019) were subject to engine-related recalls/extended warranties (Theta II engine) — worth checking VIN-specific recall status.",
  },
  Kia: {
    k5: "Certain K5/Optima model years share Hyundai's Theta II engine recall history (2011-2019) — worth checking VIN-specific recall status.",
    sportage: "Certain turbocharged Sportage model years share some of the same engine concerns as Hyundai's Theta II recalls — worth checking VIN-specific recall status.",
  },
  Dodge: {
    charger: "Certain Charger model years (roughly 2012-2014) are commonly discussed for TIPM (power module) electrical issues and 8-speed automatic shudder complaints.",
    durango: "Certain Durango model years (roughly 2012-2014) are commonly discussed for TIPM (power module) electrical issues and 8-speed automatic shudder complaints.",
  },
  Chrysler: {
    pacifica: "Pacifica minivans have a mixed reliability reputation — transmission-related concerns are the most commonly discussed issue; check service history.",
  },
};
function getBrandMultiplier(make) {
  const cost = BRAND_REPAIR_COST[make];
  return cost ? cost / ALL_BRAND_AVG_REPAIR_COST : 1.0;
}

// National baseline for the regional multiplier — real per-state figures
// come from the state_labor_rates table in Supabase (fetched by ValueMyCar),
// same BLS OEWS May 2025 source. States not yet in that table fall back to
// this national figure (multiplier of 1.0) rather than guessing.
const NATIONAL_MEDIAN_WAGE = 50620;

function computeMechanicalDeduction(issues, make, regionalMultiplier = 1.0) {
  const brandMult = getBrandMultiplier(make);
  const breakdown = [];
  let total = 0;
  MECHANICAL_SYSTEMS.forEach((sys) => {
    const status = issues[sys.key];
    if (!status) return;
    const opt = STATUS_OPTIONS.find((o) => o.key === status);
    const adjustedMax = sys.max * brandMult * regionalMultiplier;
    const deduction = Math.round(adjustedMax * opt.weight);
    if (deduction > 0) { breakdown.push({ label: sys.label, status, deduction }); total += deduction; }
    else breakdown.push({ label: sys.label, status, deduction: 0 });
  });
  COSMETIC_SYSTEMS.forEach((sys) => {
    const status = issues[sys.key];
    if (!status) return;
    const opt = COSMETIC_OPTIONS.find((o) => o.key === status);
    const adjustedMax = sys.max * brandMult * regionalMultiplier;
    const deduction = Math.round(adjustedMax * opt.weight);
    breakdown.push({ label: sys.label, status, deduction });
    total += deduction;
  });
  if (issues.burnCount) {
    const tier = BURN_TIERS.find((t) => t.key === issues.burnCount);
    if (tier) {
      const deduction = Math.round(tier.cost * brandMult * regionalMultiplier);
      breakdown.push({ label: "Burn marks", status: tier.label, deduction });
      total += deduction;
    }
  }
  if (issues.odorTreatment) {
    // Regional labor adjustment only — this is a flat detailing service, not
    // brand-specific repair work, so the brand multiplier doesn't apply.
    const deduction = Math.round(ODOR_TREATMENT_COST * regionalMultiplier);
    breakdown.push({ label: "Smoke odor treatment", status: "Needed", deduction });
    total += deduction;
  }
  return { total, breakdown, brandMult, hasBrandData: Boolean(BRAND_REPAIR_COST[make]) };
}

function MechanicalChecklist({ issues, onChange, ink }) {
  const rowBorder = `1px solid ${ink ? C.hair : C.line}`;
  const labelColor = ink ? C.paper : C.ink;
  const inactiveBg = ink ? C.panel : "var(--card)";
  const inactiveBorder = `1px solid ${ink ? C.field : C.line}`;
  const inactiveColor = ink ? C.note : C.steel;
  return (
    <div>
      {MECHANICAL_SYSTEMS.map((sys) => (
        <div key={sys.key} role="group" aria-labelledby={`hl-issue-${sys.key}`} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 0", borderBottom: rowBorder, gap: 10, flexWrap: "wrap" }}>
          <span id={`hl-issue-${sys.key}`} style={{ fontSize: 13.5, color: labelColor }}>{sys.label}</span>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {STATUS_OPTIONS.map((opt) => {
              const active = issues[sys.key] === opt.key;
              const activeColors = { verified: { bg: C.greenBg, color: C.green }, yellow: { bg: "var(--warn)", color: C.yellowDark }, danger: { bg: "var(--bad)", color: "var(--bad-foreground)" } };
              const c = activeColors[opt.tone];
              return (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChange({ ...issues, [sys.key]: active ? undefined : opt.key })}
                  style={{
                    fontSize: 11.5, padding: "5px 10px", borderRadius: 4, cursor: "pointer",
                    border: active ? "none" : inactiveBorder,
                    background: active ? c.bg : inactiveBg, color: active ? c.color : inactiveColor, fontWeight: active ? 600 : 400,
                  }}
                >{active && <Check size={11} aria-hidden="true" style={{ display: "inline", marginRight: 3, verticalAlign: -1 }} />}{opt.key === "Ongoing" ? "Ongoing/okay" : opt.key}</button>
              );
            })}
          </div>
        </div>
      ))}

      {COSMETIC_SYSTEMS.map((sys) => (
        <div key={sys.key} role="group" aria-labelledby={`hl-issue-${sys.key}`} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 0", borderBottom: rowBorder, gap: 10, flexWrap: "wrap" }}>
          <span id={`hl-issue-${sys.key}`} style={{ fontSize: 13.5, color: labelColor }}>{sys.label}</span>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {COSMETIC_OPTIONS.map((opt) => {
              const active = issues[sys.key] === opt.key;
              const activeColors = { verified: { bg: C.greenBg, color: C.green }, yellow: { bg: "var(--warn)", color: C.yellowDark }, danger: { bg: "var(--bad)", color: "var(--bad-foreground)" } };
              const c = activeColors[opt.tone];
              return (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChange({ ...issues, [sys.key]: active ? undefined : opt.key })}
                  style={{
                    fontSize: 11.5, padding: "5px 10px", borderRadius: 4, cursor: "pointer",
                    border: active ? "none" : inactiveBorder,
                    background: active ? c.bg : inactiveBg, color: active ? c.color : inactiveColor, fontWeight: active ? 600 : 400,
                  }}
                >{active && <Check size={11} aria-hidden="true" style={{ display: "inline", marginRight: 3, verticalAlign: -1 }} />}{opt.key}</button>
              );
            })}
          </div>
        </div>
      ))}

      {/* Burn marks — counted, not rated by severity, since cost scales with how many there are */}
      <div role="group" aria-labelledby="hl-issue-burn" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 0", borderBottom: rowBorder, gap: 10, flexWrap: "wrap" }}>
        <span id="hl-issue-burn" style={{ fontSize: 13.5, color: labelColor }}>Burn marks (seats, carpet)</span>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {BURN_TIERS.map((tier) => {
            const active = issues.burnCount === tier.key;
            return (
              <button
                key={tier.key}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ ...issues, burnCount: active ? undefined : tier.key })}
                style={{
                  fontSize: 11.5, padding: "5px 10px", borderRadius: 4, cursor: "pointer",
                  border: active ? "none" : inactiveBorder,
                  background: active ? "var(--bad)" : inactiveBg, color: active ? "var(--bad-foreground)" : inactiveColor, fontWeight: active ? 600 : 400,
                }}
              >{active && <Check size={11} aria-hidden="true" style={{ display: "inline", marginRight: 3, verticalAlign: -1 }} />}{tier.label}</button>
            );
          })}
        </div>
      </div>

      {/* Smoke odor — flat yes/no, it's one detailing service regardless of how bad it is */}
      <div role="group" aria-labelledby="hl-issue-odor" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 0", gap: 10, flexWrap: "wrap" }}>
        <span id="hl-issue-odor" style={{ fontSize: 13.5, color: labelColor }}>Smoked-in / lingering odor</span>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {[{ key: false, label: "No" }, { key: true, label: "Yes" }].map((opt) => {
            const active = Boolean(issues.odorTreatment) === opt.key;
            return (
              <button
                key={String(opt.key)}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ ...issues, odorTreatment: opt.key })}
                style={{
                  fontSize: 11.5, padding: "5px 14px", borderRadius: 4, cursor: "pointer",
                  border: active ? "none" : inactiveBorder,
                  background: active && opt.key ? "var(--bad)" : active ? C.greenBg : inactiveBg,
                  color: active && opt.key ? "var(--bad-foreground)" : active ? C.green : inactiveColor,
                  fontWeight: active ? 600 : 400,
                }}
              >{active && <Check size={11} aria-hidden="true" style={{ display: "inline", marginRight: 3, verticalAlign: -1 }} />}{opt.label}</button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// A clean, explicit confirmed-good state — all mechanical systems marked
// Fixed, odor explicitly marked absent. Cosmetic/burn categories stay unset,
// since "unset" already means "no damage reported" for those.
const NO_ISSUES_STATE = { engine: "Fixed", transmission: "Fixed", body: "Fixed", suspension: "Fixed", electrical: "Fixed", ac: "Fixed", brakes: "Fixed", odorTreatment: false };

// Replaces the old 2D damage pickers. A clear yes/no decision up front —
// makes the shift into this optional section obvious, and produces a real
// data signal: "confirmed no issues" is meaningfully different from "skipped
// this section entirely," which a blank form can't tell apart.
function IssuesGate({ issues, onChange, context = "listing", ink }) {
  const [mode, setMode] = useState(null); // null | "none" | "some"
  const introText = context === "valuation"
    ? "Optional, takes about 10 seconds — but honest detail here gets you a more accurate estimate."
    : "Optional — but honest detail here builds more buyer trust than leaving it blank.";
  // Valuation gets a visually lighter entry card than the listing flow —
  // jev-tested: even opt-in, this section risked reading as invasive enough
  // to scare off a casual, uncommitted visitor before they'd gotten a
  // number (0.71 noul). Same content and buttons, just less weight up front.
  const lightweight = context === "valuation";

  if (mode === null) {
    return (
      <div style={lightweight
        ? { borderTop: `1px solid ${ink ? C.hair : C.line}`, paddingTop: 14 }
        : { background: ink ? C.panel : "var(--muted)", border: `1px solid ${ink ? C.hair : C.line}`, borderRadius: 8, padding: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
          {!lightweight && <div style={{ width: 4, height: 20, background: C.yellow, borderRadius: 2 }} />}
          <div style={{ fontFamily: FONT_HEAD, fontSize: lightweight ? 14 : 16, color: ink ? C.paper : C.ink }}>Any known issues?</div>
        </div>
        <p style={{ fontSize: 12.5, color: ink ? C.note : C.steel, marginBottom: 12 }}>{introText}</p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {/* On ink, a flat green fill reads as decoration rather than a
              genuine positive state (the spec reserves green for that) —
              this is just a selected-style choice, so it gets the same
              yellow-border-on-panel treatment as a selected form option. */}
          <button onClick={() => { onChange(NO_ISSUES_STATE); setMode("none"); }} style={ink
            ? { flex: "1 1 160px", background: C.panel, color: C.paper, border: `1px solid ${C.yellow}`, borderRadius: 6, padding: "12px 8px", fontFamily: FONT_HEAD, fontSize: 14, cursor: "pointer" }
            : { flex: "1 1 160px", background: C.greenBg, color: C.green, border: "none", borderRadius: 6, padding: "12px 8px", fontFamily: FONT_HEAD, fontSize: 14, cursor: "pointer" }}>No, it's in good shape</button>
          <button onClick={() => setMode("some")} style={{ flex: "1 1 160px", background: ink ? C.panel : "var(--card)", color: ink ? C.paper : C.ink, border: `1px solid ${ink ? C.field : C.line}`, borderRadius: 6, padding: "12px 8px", fontFamily: FONT_HEAD, fontSize: 14, cursor: "pointer" }}>Yes, let me note a few things</button>
        </div>
      </div>
    );
  }

  if (mode === "none") {
    return (
      <div style={ink
        ? { background: C.panel, border: `1px solid ${C.yellow}`, borderRadius: 8, padding: 16, display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }
        : { background: C.greenBg, border: `1px solid ${C.line}`, borderRadius: 8, padding: 16, display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
        <span style={{ fontSize: 13.5, color: ink ? C.paper : C.green, display: "flex", alignItems: "center", gap: 6 }}><Check size={15} /> Marked as no known issues</span>
        <button onClick={() => setMode("some")} style={{ background: "transparent", border: "none", color: ink ? C.note : C.steel, fontSize: 12.5, textDecoration: "underline", cursor: "pointer" }}>Actually, let me add something</button>
      </div>
    );
  }

  return (
    <div style={{ background: ink ? C.panel : "var(--muted)", border: `1px solid ${ink ? C.hair : C.line}`, borderRadius: 8, padding: 20 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
        <div style={{ width: 4, height: 20, background: C.yellow, borderRadius: 2 }} />
        <div style={{ fontFamily: FONT_HEAD, fontSize: 16, color: ink ? C.paper : C.ink }}>What's going on?</div>
      </div>
      <p style={{ fontSize: 12.5, color: ink ? C.note : C.steel, marginBottom: 12 }}>Only mark what applies — leave the rest blank.</p>
      <MechanicalChecklist issues={issues} onChange={onChange} ink={ink} />
    </div>
  );
}

// Depreciation-curve baseline, adjusted for mileage vs. expected mileage for
// the car's age, then blended with real comps from HIGHWAYLOT's own listings
// once there are enough of them. Confidence is shown honestly rather than
// presenting an early, comp-starved guess as certain.
//
// v20.2 recalibration — the old single flat curve (20% year one, 12%/year
// after, same for every car) was checked against real listings for a 2019
// Camry and a 2018 Wrangler Rubicon and landed ~44-45% under real asking
// prices on BOTH, in the same direction. That's not noise, it's a flat curve
// being wrong for an entire class of vehicle (trucks/SUVs/Jeeps hold value
// well above a sedan's rate). Fixed with three real changes below, not a
// tuning nudge:
//   1. Retention curve is now per body style, not one-size-fits-all.
//   2. Comps get weighted in faster (used to need 8 for max pull, now 4).
//   3. A missing "original price paid" no longer blocks an estimate — it
//      falls back to a typical-new-price-by-body-style anchor instead.
// These retention/typical-price figures are still a reasoned model, not a
// live-scraped one — worth periodically re-checking against real sales the
// same way this recalibration was found, not treated as exact forever.
const BODY_DEPRECIATION_CURVES = {
  // { year1: retained after year 1, after: retained per year after that, floor: minimum retained }
  Truck: { year1: 0.88, after: 0.94, floor: 0.30 },
  SUV: { year1: 0.86, after: 0.93, floor: 0.28 },
  "Van/Minivan": { year1: 0.80, after: 0.88, floor: 0.18 },
  Coupe: { year1: 0.80, after: 0.87, floor: 0.15 },
  Convertible: { year1: 0.80, after: 0.87, floor: 0.15 },
  Hatchback: { year1: 0.79, after: 0.87, floor: 0.15 },
  Sedan: { year1: 0.80, after: 0.88, floor: 0.15 },
};
// Used only as a last-resort fallback anchor — a car whose make isn't in
// MAKE_BASE_PRICE below (an obscure/custom-typed make) still needs some
// starting point. Comps (once there are any) still pull harder than any of
// these tiers the moment they exist.
const TYPICAL_NEW_PRICE_BY_BODY = {
  Sedan: 28000, Coupe: 32000, Hatchback: 24000, SUV: 38000, Truck: 45000, "Van/Minivan": 36000, Convertible: 40000,
};

// Reasoned brand resale-strength multiplier, checked September 2026 —
// applied to the depreciation curve above, which was body-style-only and
// treated a Camry and a 3 Series as retaining value identically. Same
// honesty pattern as BRAND_REPAIR_COST/MAKE_BASE_PRICE: hand-reasoned from
// general reliability/resale reputation, not live-scraped, worth periodically
// re-checking. Brands not listed get a neutral 1.0 rather than a guess.
// jev-tested: sequenced as a deliberate later pass, not bundled into the
// original make/model pricing-anchor fix.
const BRAND_RESALE_MULTIPLIER = {
  Toyota: 1.10, Honda: 1.08, Lexus: 1.06, Subaru: 1.05, Acura: 1.02, GMC: 1.03, Ram: 1.02, Mazda: 1.02,
  Chevrolet: 1.00, Tesla: 0.98, Hyundai: 0.98, Ford: 0.97, Kia: 0.97, Jeep: 0.96, Nissan: 0.95,
  Mitsubishi: 0.92, Volkswagen: 0.90, Buick: 0.92, Volvo: 0.90, Cadillac: 0.90, BMW: 0.88, Audi: 0.87,
  "Mercedes-Benz": 0.86, Dodge: 0.88, Chrysler: 0.85,
};

// Reasoned typical-new-price-by-make figures, checked September 2026 —
// hand-compiled from general market knowledge, not a live-scraped or
// licensed data feed (no budget for that pre-launk). Same honesty pattern as
// BRAND_REPAIR_COST above: worth periodically re-checking against real
// prices, not treated as exact forever. Covers the same makes as
// POPULAR_MAKES; anything typed in as a custom make falls through to the
// body-style number below instead.
const MAKE_BASE_PRICE = {
  Ford: 42000, Toyota: 32000, Honda: 29000, Chevrolet: 40000, Jeep: 38000, Ram: 48000, GMC: 46000,
  Nissan: 30000, Hyundai: 27000, Kia: 27000, Subaru: 30000, Volkswagen: 30000, BMW: 55000,
  "Mercedes-Benz": 58000, Audi: 52000, Lexus: 48000, Mazda: 28000, Dodge: 36000, Chrysler: 33000,
  Buick: 32000, Cadillac: 56000, Tesla: 45000, Mitsubishi: 26000, Volvo: 44000, Acura: 38000,
};

// Model-specific figures for the highest-volume models per make — expanded
// September 2026 to cover the Price Guide's per-model pages, not just the
// original valuation-tool anchor use. Still hand-reasoned, not live-scraped
// (same honesty pattern as MAKE_BASE_PRICE/BRAND_REPAIR_COST below), so
// worth periodically re-checking rather than treated as exact forever.
// Keys are lowercased for matching against whatever casing the model field
// (NHTSA-sourced or custom-typed) happens to have.
const MODEL_BASE_PRICE = {
  Toyota: { camry: 28000, corolla: 23000, rav4: 30000, highlander: 40000, tacoma: 34000, tundra: 44000, sienna: 42000, "4runner": 42000 },
  Honda: { civic: 25000, accord: 28000, "cr-v": 31000, crv: 31000, pilot: 40000, odyssey: 38000, ridgeline: 42000 },
  Ford: { "f-150": 45000, f150: 45000, explorer: 40000, escape: 30000, mustang: 32000, "bronco sport": 30000, expedition: 58000, edge: 38000 },
  Chevrolet: { silverado: 46000, equinox: 30000, malibu: 27000, tahoe: 56000, traverse: 37000, colorado: 38000, camaro: 34000, blazer: 36000 },
  Ram: { "1500": 48000, 1500: 48000, "2500": 58000, 2500: 58000 },
  Jeep: { "grand cherokee": 42000, wrangler: 38000, cherokee: 30000, compass: 28000, gladiator: 40000 },
  Nissan: { altima: 27000, rogue: 30000, sentra: 22000, pathfinder: 38000, frontier: 34000, murano: 36000 },
  Hyundai: { elantra: 22000, tucson: 29000, "santa fe": 33000, sonata: 28000, palisade: 40000, kona: 24000 },
  Kia: { forte: 22000, sportage: 29000, telluride: 40000, k5: 27000, optima: 27000, soul: 22000, seltos: 24000 },
  Subaru: { outback: 31000, forester: 29000, crosstrek: 26000, impreza: 24000, ascent: 36000 },
  Tesla: { "model 3": 42000, "model y": 47000, "model s": 78000 },
  GMC: { sierra: 50000, yukon: 62000, terrain: 32000 },
  BMW: { "3 series": 46000, "x5": 62000 },
  "Mercedes-Benz": { "c-class": 46000, glc: 48000 },
  Audi: { a4: 42000, q5: 46000 },
  Lexus: { rx: 50000, es: 44000 },
  Mazda: { "cx-5": 30000, "cx-9": 38000, mazda3: 26000 },
  Dodge: { charger: 34000, durango: 40000 },
  Chrysler: { pacifica: 38000 },
  Buick: { encore: 27000, enclave: 44000 },
  Cadillac: { escalade: 82000, xt5: 48000 },
  Mitsubishi: { outlander: 30000 },
  Volvo: { xc60: 48000 },
  Acura: { mdx: 52000, rdx: 44000 },
  Volkswagen: { jetta: 24000, tiguan: 30000 },
};

// NHTSA registers BMW Motorrad (motorcycles) under the same "BMW" make name
// as BMW Automobile — confirmed by inspecting a live getmodelsformake/BMW
// response, which returns things like "K1300S", "R1200GS", "G310R" mixed in
// with real cars. Filtered out of the Price Guide's BMW model list since
// this is a car marketplace; not a guess, a real data-source quirk. BMW is
// the only make in GUIDE_MAKES confirmed to have this problem as of
// September 2026 — worth re-checking if other dual-market makes are added.
const NON_CAR_MODEL_PATTERN = /^(K|R|F|G|C|S)\s?\d{2,4}|^HP\d|^M\s\d{3,4}|^(L7|K1|CE\s?0[24])$/i;
function isGuideCarModel(name) {
  return !NON_CAR_MODEL_PATTERN.test(name.trim());
}

// Resolves the anchor price for a valuation in tiers: model-specific first
// (most accurate, narrow coverage), then make-level (broad, less precise),
// then body-style (last resort for makes we don't have figures for at all).
// Returns which tier was actually used so the UI can be honest about it,
// same pattern as hasBrandData/hasStateData elsewhere in this tool.
function getPricingAnchor(make, model, body) {
  const modelTable = MODEL_BASE_PRICE[make];
  if (modelTable && model) {
    const modelKey = model.toLowerCase().trim();
    const hit = modelTable[modelKey] ?? Object.entries(modelTable).find(([k]) => modelKey.includes(k))?.[1];
    if (hit) return { price: hit, tier: "model" };
  }
  if (MAKE_BASE_PRICE[make]) return { price: MAKE_BASE_PRICE[make], tier: "make" };
  return { price: TYPICAL_NEW_PRICE_BY_BODY[body] || TYPICAL_NEW_PRICE_BY_BODY.Sedan, tier: "body" };
}

// Body style per model, for the guide pages' depreciation curve — not used
// by estimateValue (which takes body directly from the listing/form). Only
// needs to cover the same models as MODEL_BASE_PRICE.
const GUIDE_MODEL_BODY = {
  Toyota: { camry: "Sedan", corolla: "Sedan", rav4: "SUV", highlander: "SUV", tacoma: "Truck", tundra: "Truck", sienna: "Van/Minivan", "4runner": "SUV" },
  Honda: { civic: "Sedan", accord: "Sedan", "cr-v": "SUV", pilot: "SUV", odyssey: "Van/Minivan", ridgeline: "Truck" },
  Ford: { "f-150": "Truck", explorer: "SUV", escape: "SUV", mustang: "Coupe", "bronco sport": "SUV", expedition: "SUV", edge: "SUV" },
  Chevrolet: { silverado: "Truck", equinox: "SUV", malibu: "Sedan", tahoe: "SUV", traverse: "SUV", colorado: "Truck", camaro: "Coupe", blazer: "SUV" },
  Ram: { "1500": "Truck", "2500": "Truck" },
  Jeep: { "grand cherokee": "SUV", wrangler: "SUV", cherokee: "SUV", compass: "SUV", gladiator: "Truck" },
  Nissan: { altima: "Sedan", rogue: "SUV", sentra: "Sedan", pathfinder: "SUV", frontier: "Truck", murano: "SUV" },
  Hyundai: { elantra: "Sedan", tucson: "SUV", "santa fe": "SUV", sonata: "Sedan", palisade: "SUV", kona: "SUV" },
  Kia: { forte: "Sedan", sportage: "SUV", telluride: "SUV", k5: "Sedan", optima: "Sedan", soul: "Hatchback", seltos: "SUV" },
  Subaru: { outback: "SUV", forester: "SUV", crosstrek: "SUV", impreza: "Sedan", ascent: "SUV" },
  Tesla: { "model 3": "Sedan", "model y": "SUV", "model s": "Sedan" },
  GMC: { sierra: "Truck", yukon: "SUV", terrain: "SUV" },
  BMW: { "3 series": "Sedan", "x5": "SUV" },
  "Mercedes-Benz": { "c-class": "Sedan", glc: "SUV" },
  Audi: { a4: "Sedan", q5: "SUV" },
  Lexus: { rx: "SUV", es: "Sedan" },
  Mazda: { "cx-5": "SUV", "cx-9": "SUV", mazda3: "Sedan" },
  Dodge: { charger: "Sedan", durango: "SUV" },
  Chrysler: { pacifica: "Van/Minivan" },
  Buick: { encore: "SUV", enclave: "SUV" },
  Cadillac: { escalade: "SUV", xt5: "SUV" },
  Mitsubishi: { outlander: "SUV" },
  Volvo: { xc60: "SUV" },
  Acura: { mdx: "SUV", rdx: "SUV" },
  Volkswagen: { jetta: "Sedan", tiguan: "SUV" },
};
// De-duplicated (make, modelKey) pairs for the guide — MODEL_BASE_PRICE has
// a couple of aliases (f150/f-150, crv/cr-v, 1500 keyed twice) pointing at
// the same car, which would otherwise produce duplicate guide pages.
// Model names that aren't plain title case.
const MODEL_DISPLAY_NAMES = {
  rav4: "RAV4", "4runner": "4Runner", "cr-v": "CR-V", glc: "GLC", rx: "RX", es: "ES",
  "cx-5": "CX-5", "cx-9": "CX-9", xt5: "XT5", xc60: "XC60", mdx: "MDX", rdx: "RDX",
};
const GUIDE_CATALOG = Object.entries(MODEL_BASE_PRICE).flatMap(([make, models]) =>
  Object.keys(GUIDE_MODEL_BODY[make] || {}).map((modelKey) => ({ make, modelKey, label: MODEL_DISPLAY_NAMES[modelKey] ?? modelKey.replace(/(^|\s|-)\w/g, (c) => c.toUpperCase()) }))
);
// "an" before a vowel sound, including letters read aloud: an MDX, an F-150, an X5.
function indefiniteArticle(word) {
  if (/^[aeiou]/i.test(word)) return "an";
  return /^[FHLMNRSX](?=[A-Z0-9-])/.test(word) ? "an" : "a";
}
// NHTSA's GetModelsForMakeYear endpoint accepts a vehicletype filter
// ("car", "truck", "mpv" for SUVs, "van"/"bus" for minivans) — the "car"
// example is straight from vPIC's own API docs; the others are best-effort
// and just fail closed (empty result) if vPIC uses different wording, same
// as every other NHTSA fetch in this app. Used to give uncurated long-tail
// models a real depreciation curve instead of always defaulting to Sedan.
const NHTSA_VEHICLE_TYPE_TO_BODY = { car: "Sedan", truck: "Truck", mpv: "SUV", van: "Van/Minivan" };
// vPIC's make lookups match partial names ("Ford" also returns Cranford
// Radiator, Medford Steel, Stanford Customs…), so results are kept only when
// Make_Name is exactly the requested make, and motorcycle codes are dropped.
const isExactMake = (row, make) => String(row.Make_Name || "").toLowerCase() === make.toLowerCase();
// Commercial chassis and oddities vPIC files under consumer makes: Ford's
// F-450–F-750 and Ram's 4500/5500 chassis cabs, Hyundai's Xcient semi, and
// specialty entries named like "'34".
const NON_CONSUMER_MODEL = /^['"]|^F-?[4-7][05]0\b|^[45]500\b|xcient|cutaway|chassis|stripped/i;
async function classifyGuideBodyTypes(make, modelYear) {
  const year = modelYear || new Date().getFullYear() - 1; // default: last full model year — more complete than the current one
  const results = await Promise.all(
    Object.keys(NHTSA_VEHICLE_TYPE_TO_BODY).map(async (type) => {
      try {
        const r = await fetch(`https://vpic.nhtsa.dot.gov/api/vehicles/GetModelsForMakeYear/make/${encodeURIComponent(make)}/modelyear/${year}/vehicletype/${type}?format=json`);
        const data = await r.json();
        return { type, names: (data.Results || []).filter((m) => isExactMake(m, make) && isGuideCarModel(m.Model_Name) && !NON_CONSUMER_MODEL.test(m.Model_Name)).map((m) => m.Model_Name) };
      } catch {
        return { type, names: [] };
      }
    })
  );
  const bodyByModel = {};
  for (const { type, names } of results) {
    for (const name of names) if (!bodyByModel[name]) bodyByModel[name] = NHTSA_VEHICLE_TYPE_TO_BODY[type];
  }
  return bodyByModel;
}
// Same depreciation math as estimateValue's retained-value curve, but without
// mileage/condition/comps — this is a general reference table, not a
// personalized estimate (the real valuation tool at /value is for that).
// Only called for curated models, which all have a model price and body.
function guidePriceAtAge(make, modelKey, age) {
  const anchor = MODEL_BASE_PRICE[make]?.[modelKey] ?? MAKE_BASE_PRICE[make];
  const body = GUIDE_MODEL_BODY[make]?.[modelKey] || "Sedan";
  const curve = BODY_DEPRECIATION_CURVES[body] || BODY_DEPRECIATION_CURVES.Sedan;
  let retained = 1;
  for (let y = 0; y < age; y++) retained *= y === 0 ? curve.year1 : curve.after;
  retained = Math.max(retained, curve.floor);
  const brandMult = BRAND_RESALE_MULTIPLIER[make] ?? 1.0;
  retained = Math.min(Math.max(retained * brandMult, curve.floor), 1);
  return Math.round((anchor * retained) / 50) * 50;
}

function estimateValue(input, allListings, issues = {}) {
  const age = Math.max(new Date().getFullYear() - input.year, 0);
  const curve = BODY_DEPRECIATION_CURVES[input.body] || BODY_DEPRECIATION_CURVES.Sedan;
  let retained = 1;
  for (let y = 0; y < age; y++) retained *= y === 0 ? curve.year1 : curve.after;
  retained = Math.max(retained, curve.floor);
  // Brand resale strength nudges retention up/down from the body-style
  // baseline — clamped to [floor, 1] so a strong multiplier can't push a
  // brand-new car above 100% retained, and a weak one can't undercut the
  // body-style floor that already represents a real minimum.
  const brandResaleMult = BRAND_RESALE_MULTIPLIER[input.make] ?? 1.0;
  retained = Math.min(Math.max(retained * brandResaleMult, curve.floor), 1);

  const usedOriginalPrice = Boolean(input.originalPrice) && input.originalPrice > 0;
  const pricingAnchor = getPricingAnchor(input.make, input.model, input.body);
  const anchorPrice = usedOriginalPrice ? input.originalPrice : pricingAnchor.price;
  const basePrice = anchorPrice * retained;

  const expectedMileage = age * 12000;
  const mileageDelta = input.mileage - expectedMileage;
  const mileageAdjustment = -(mileageDelta / 12000) * 0.02 * basePrice; // ~2% of value per year-equivalent of extra/fewer miles

  const conditionMultiplier = { Excellent: 1.08, Good: 1.0, Fair: 0.88, "Needs work": 0.7 }[input.condition] ?? 1.0;

  let estimate = (basePrice + mileageAdjustment) * conditionMultiplier;

  // Comp-based blend: pull real same make/model listings within +/- 3 years.
  // Ramps to max pull at 4 comps now instead of 8 — a real comp is a better
  // signal than the formula, so it shouldn't take that many to matter most.
  // A sold comp's real sold_price is what it actually changed hands for —
  // a stronger signal than an active listing's asking price, which is just
  // what a seller hopes to get. Use it when available; a sold listing
  // without a recorded sold_price (seller skipped that field) still falls
  // back to its asking price rather than being dropped from the pool.
  const comps = allListings.filter((c) => c.make.toLowerCase() === input.make.toLowerCase() && c.model.toLowerCase() === input.model.toLowerCase() && Math.abs(c.year - input.year) <= 3);
  const compPrice = (c) => (c.status === "sold" && c.sold_price ? c.sold_price : c.price);
  let confidence = "Low";
  if (comps.length > 0) {
    const compAvg = comps.reduce((s, c) => s + compPrice(c), 0) / comps.length;
    const weight = Math.min(comps.length / 4, 0.75); // comps can pull up to 75% of the estimate once there are enough
    estimate = estimate * (1 - weight) + compAvg * weight;
    confidence = comps.length >= 4 ? "High" : comps.length >= 2 ? "Medium" : "Low";
  }

  const { total: mechanicalDeduction, breakdown, brandMult, hasBrandData } = computeMechanicalDeduction(issues, input.make, input.regionalMultiplier ?? 1.0);
  // Floor the final number so a pile of deductions can't push it to $0 or negative —
  // a car is worth at least scrap/parts value even in bad shape.
  const floor = Math.max(estimate * 0.1, 400);
  estimate = Math.max(estimate - mechanicalDeduction, floor);

  const roundedEstimate = Math.round(estimate / 100) * 100;
  // A range instead of one exposed number — jev-tested (0.79): this kills
  // both the formula-reverse-engineering risk and the "pick whichever
  // condition option gives the biggest number" gaming risk that showing
  // exact dollar/percentage breakdowns created. Width scales with
  // confidence (tighter once there are real comps backing it up, wider on
  // a formula-only guess) rather than a flat band, so the range itself is
  // honest about how sure this actually is. Rounded to $50 rather than a
  // round bracket, so it reads as computed, not bucketed.
  const rangePct = { High: 0.04, Medium: 0.07, Low: 0.12 }[confidence] ?? 0.12;
  const rangeLow = Math.round((roundedEstimate * (1 - rangePct)) / 50) * 50;
  const rangeHigh = Math.round((roundedEstimate * (1 + rangePct)) / 50) * 50;

  return {
    estimate: roundedEstimate, confidence, compCount: comps.length, mechanicalDeduction, breakdown, brandMult, hasBrandData, usedOriginalPrice, anchorTier: pricingAnchor.tier,
    rangeLow, rangeHigh, rangePct,
    // Qualitative only, on purpose — jev-tested (0.75): keep naming the
    // factors involved, but not the exact dollar/percentage coefficients
    // behind them, for the same reason the range replaced a flat number.
    calcBreakdown: {
      mileageDirection: mileageAdjustment > 200 ? "below" : mileageAdjustment < -200 ? "above" : "about",
      conditionEffect: conditionMultiplier > 1 ? "boosts" : conditionMultiplier < 1 ? "reduces" : "no real effect on",
      ageYears: age,
    },
  };
}

function prefersReducedMotion() {
  try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; }
}

const CONFETTI_COLORS = ["#fcb100", "#a75d00", "#1B2431", "#2F6B4F", "#E4DFCF"];
function ConfettiBurst() {
  const pieces = useMemo(() => Array.from({ length: 30 }, (_, i) => {
    const angle = (Math.PI * 2 * i) / 30 + (Math.random() - 0.5) * 0.5;
    const dist = 80 + Math.random() * 120;
    const size = 6 + Math.random() * 4;
    return {
      dx: Math.cos(angle) * dist * 1.4, dy: Math.sin(angle) * dist * 0.6 - 50,
      rot: Math.random() * 720 - 360, delay: Math.random() * 120,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length], size, round: i % 3 === 0,
    };
  }), []);
  return (
    <div aria-hidden="true" className="hl-confetti">
      {pieces.map((p, i) => (
        <span key={i} style={{
          "--dx": `${p.dx}px`, "--dy": `${p.dy}px`, "--rot": `${p.rot}deg`,
          background: p.color, width: p.size, height: p.round ? p.size : p.size * 0.45,
          borderRadius: p.round ? "50%" : 1, animationDelay: `${p.delay}ms`,
        }} />
      ))}
    </div>
  );
}

function RevealedRange({ low, high }) {
  const reduced = prefersReducedMotion();
  const lo = useCountUp(low, reduced ? 1 : 1100);
  const hi = useCountUp(high, reduced ? 1 : 1300);
  return <div className="my-2 whitespace-nowrap font-heading text-[clamp(1.6rem,8vw,3rem)] font-bold tabular-nums text-primary-text">{fmtPrice(lo)}–{fmtPrice(hi)}</div>;
}

const REVEAL_CSS = `
  .hl-unlock-ready { position: relative; overflow: hidden; animation: hl-glow 2.2s ease-in-out infinite; }
  .hl-unlock-ready::after { content: ""; position: absolute; inset: 0; pointer-events: none;
    background: linear-gradient(110deg, transparent 35%, rgba(255,255,255,0.6) 50%, transparent 65%);
    transform: translateX(-100%); animation: hl-shine 2.6s ease-in-out infinite; }
  @keyframes hl-glow { 0%, 100% { box-shadow: 0 0 0 0 rgba(252,177,0,0.5); } 50% { box-shadow: 0 0 0 7px rgba(252,177,0,0); } }
  @keyframes hl-shine { 0% { transform: translateX(-100%); } 55%, 100% { transform: translateX(100%); } }
  .hl-reveal-card { animation: hl-card-in 520ms cubic-bezier(.2,.9,.3,1.2) both; }
  @keyframes hl-card-in { from { opacity: 0; transform: translateY(16px) scale(0.96); } to { opacity: 1; transform: none; } }
  .hl-reveal-item { animation: hl-item-in 420ms ease-out both; }
  @keyframes hl-item-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
  .hl-pop { animation: hl-pop 560ms cubic-bezier(.2,1.6,.4,1) 120ms both; }
  @keyframes hl-pop { from { opacity: 0; transform: scale(0.3) rotate(-20deg); } to { opacity: 1; transform: none; } }
  .hl-confetti { position: absolute; left: 50%; top: 44px; width: 0; height: 0; pointer-events: none; z-index: 1; }
  .hl-confetti span { position: absolute; left: 0; top: 0; opacity: 0; animation: hl-confetti 1300ms cubic-bezier(.15,.7,.4,1) forwards; }
  @keyframes hl-confetti {
    0% { opacity: 1; transform: translate(0, 0) rotate(0) scale(0.6); }
    60% { opacity: 1; transform: translate(var(--dx), var(--dy)) rotate(var(--rot)) scale(1); }
    100% { opacity: 0; transform: translate(var(--dx), calc(var(--dy) + 70px)) rotate(var(--rot)) scale(1); }
  }
  @media (prefers-reduced-motion: reduce) {
    .hl-unlock-ready, .hl-unlock-ready::after, .hl-reveal-card, .hl-reveal-item, .hl-pop { animation: none !important; }
    .hl-confetti { display: none; }
  }
`;

function ValueMyCar({ log }) {
  const [form, setForm] = useState({ year: "", make: "", model: "", mileage: "", condition: "Good", originalPrice: "", body: "Sedan", state: "", loan_status: "Paid off", loan_balance: "", vin: "" });
  // Prefilled from a Price Guide link (/value?make=BMW&model=633csi) for a
  // model we don't have detailed guide pricing for — sends the visitor
  // straight into a real personalized estimate instead of a guide page that
  // would otherwise have to fake precision it doesn't have. Applied after
  // mount: the prerendered HTML has no query string, so reading it during
  // the first render would break hydration.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const prefill = Object.fromEntries(["make", "model", "body", "year"].filter((k) => q.get(k)).map((k) => [k, q.get(k)]));
    if (Object.keys(prefill).length) setForm((prev) => ({ ...prev, ...prefill }));
  }, []);
  const [issues, setIssues] = useState({});
  const [result, setResult] = useState(null);
  const resultRef = useRef(null);
  const [saveError, setSaveError] = useState(null);
  const [errors, setErrors] = useState({});
  const [captchaToken, setCaptchaToken] = useState(null);
  const [stateRates, setStateRates] = useState({}); // { "Florida": { multiplier: 0.95 }, ... } — only states we have real data for
  const set = (k) => (e) => { const val = e.target.value; setForm((prev) => ({ ...prev, [k]: val })); setErrors((prev) => (prev[k] ? { ...prev, [k]: false } : prev)); };
  const setNumeric = (k) => (e) => { const val = e.target.value.replace(/[^0-9]/g, ""); setForm((prev) => ({ ...prev, [k]: val })); setErrors((prev) => (prev[k] ? { ...prev, [k]: false } : prev)); };

  // Real state-by-state labor rate reference — only covers the states we've
  // actually pulled BLS figures for. Anything not in here falls back to the
  // national average honestly, rather than assuming Florida for everyone.
  useEffect(() => {
    supabase.from("state_labor_rates").select("state,multiplier").then(({ data, error }) => {
      if (error) { console.error("state labor rates fetch failed:", error.message); return; }
      const map = {};
      (data || []).forEach((row) => { map[row.state] = Number(row.multiplier); });
      setStateRates(map);
    });
  }, []);

  const hasStateData = form.state && stateRates[form.state] !== undefined;
  const regionalMultiplier = hasStateData ? stateRates[form.state] : 1.0;

  // Live dollar-bar preview — jev-tested spec: stays dormant through the
  // required fields (showing a number after just 1-2 fields tested as
  // gimmicky, 0.80 noul), activates the moment all 4 required fields are
  // filled, then sharpens further as optional fields fill in. This is a
  // local-only preview, never logged/saved — only the real submit() does that.
  const MAX_MILES = 500000;
  const mileageOff = form.mileage !== "" && (Number(form.mileage) < 1 || Number(form.mileage) > MAX_MILES);
  const requiredFilled = form.year && form.make && form.model && form.mileage && !mileageOff;
  // Only models with their own price get a number without "what you paid";
  // the brand-average fallback put a Corvette at $22k, so it's not shown.
  const hasPricePaid = Number(form.originalPrice) > 0;
  const unpriced = Boolean(requiredFilled) && !hasPricePaid && getPricingAnchor(form.make, form.model, form.body).tier !== "model";
  const priceInputRef = useRef(null);
  const liveEstimate = useMemo(() => {
    if (!requiredFilled || unpriced) return null;
    const input = { year: Number(form.year), make: form.make, model: form.model, mileage: Number(form.mileage), condition: form.condition, originalPrice: Number(form.originalPrice), body: form.body, regionalMultiplier };
    return estimateValue(input, [], issues);
  }, [requiredFilled, unpriced, form.year, form.make, form.model, form.mileage, form.condition, form.originalPrice, form.body, regionalMultiplier, issues]);

  useEffect(() => {
    if (!result) return;
    resultRef.current?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
  }, [result?.revealId]);

  const submit = async () => {
    const req = ["year", "make", "model", "mileage"]; // originalPrice is optional now — estimateValue() falls back to a typical-price-by-body-style anchor when it's blank
    const errs = {}; req.forEach((k) => { if (!String(form[k]).trim()) errs[k] = true; });
    if (mileageOff) errs.mileage = true;
    if (unpriced) errs.originalPrice = true;
    setErrors(errs);
    if (unpriced) priceInputRef.current?.focus();
    if (Object.keys(errs).length > 0) return;
    setSaveError(null);
    if (TURNSTILE_SITE_KEY && !(await verifyTurnstileToken(captchaToken))) {
      setSaveError("CAPTCHA verification failed — please complete the challenge and try again.");
      return;
    }

    const input = { year: Number(form.year), make: form.make, model: form.model, mileage: Number(form.mileage), condition: form.condition, originalPrice: Number(form.originalPrice), body: form.body, regionalMultiplier };
    const res = estimateValue(input, [], issues);
    const boosters = [
      { label: "Original price", done: Number(form.originalPrice) > 0 },
      { label: "Your state", done: Boolean(form.state) },
      { label: "Known issues", done: Object.keys(issues).length > 0 },
    ];
    setResult({ ...res, stateUsed: form.state, hasStateData, boosters, revealId: Date.now() });
    const loanBalance = form.loan_status === "Still financed (loan payoff needed)" && form.loan_balance ? Number(form.loan_balance) : null;
    log("valuation_submitted", { ...input, issues, body: form.body, loan_balance: loanBalance, state: form.state });
    const { regionalMultiplier: _rm, ...inputForDb } = input; // regionalMultiplier is calculation-only, no matching column
    supabase.from("valuations").insert({ ...inputForDb, estimate: res.estimate, confidence: res.confidence, issues, body: form.body, loan_status: form.loan_status, loan_balance: loanBalance, state: form.state, ...getAttribution() }).then(({ error }) => {
      if (error) { console.error("valuation save failed:", error.message); setSaveError(error.message); }
    });
  };

  // Rail panel 2's "so far" line — only the fields actually filled in,
  // never a placeholder for an unfilled one.
  const soFarParts = [
    form.mileage && `${Number(form.mileage).toLocaleString()} miles`,
    form.condition,
    form.body,
    form.loan_status === "Still financed (loan payoff needed)" ? "Financed" : form.loan_status,
  ].filter(Boolean);

  return (
    <div className={cn("bg-background", (liveEstimate || unpriced) && !result && "max-[900px]:pb-16")}>
      <SEOHead
        title="What's My Car Worth? Free Car Value Estimate | valueLOT"
        description="Free car value estimate for people who don't know cars. Enter year, make, model and mileage to see what your car is worth. No sign-up, no dealer pitch."
        path="/value"
      />
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "WebApplication",
        name: "valueLOT", url: `${SITE_URL}/value`,
        description: "Free car value estimate: enter year, make, model and mileage to see what your car is worth.",
        applicationCategory: "UtilitiesApplication", operatingSystem: "Any",
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        publisher: { "@id": ORG_ID },
      }} />
      <PriceTagHero />
      <style dangerouslySetInnerHTML={{ __html: REVEAL_CSS }} />
      <style dangerouslySetInnerHTML={{ __html: `
        @media (max-width: 900px) {
          .hl-value-grid { grid-template-columns: minmax(0, 1fr) !important; }
          .hl-value-rail { position: static !important; }
        }
      ` }} />
      <div className="hl-value-grid mx-auto grid max-w-5xl items-start gap-8 px-5 py-9" style={{ gridTemplateColumns: "1fr 340px" }}>
      <div>
      <VinDecoder
        vin={form.vin}
        onVinChange={(v) => setForm((prev) => ({ ...prev, vin: v }))}
        onDecode={(d) => {
          setForm((prev) => ({
            ...prev,
            ...(d.year ? { year: String(d.year) } : {}),
            ...(d.make ? { make: d.make } : {}),
            ...(d.model ? { model: d.model } : {}),
            ...(d.body ? { body: d.body } : {}),
          }));
          setErrors((prev) => ({ ...prev, year: false, make: false, model: false }));
        }}
      />

      <div className="hl-form-grid">
        <Field label="Year" id="hl-year" required error={errors.year}>
          <select id="hl-year" value={form.year} onChange={set("year")} style={inputStyle}><option value="">Select year</option>{YEARS.map((y) => <option key={y} value={y}>{y}</option>)}</select>
        </Field>
        <MakeModelPicker make={form.make} model={form.model} year={form.year} onMakeChange={(v) => setForm((prev) => ({ ...prev, make: v }))} onModelChange={(v, nhtsaBody) => setForm((prev) => { const body = GUIDE_MODEL_BODY[prev.make]?.[(v || "").toLowerCase()] || guessBodyStyle(v) || nhtsaBody; return { ...prev, model: v, ...(body ? { body } : {}) }; })} errors={errors} clearError={(k) => setErrors((prev) => ({ ...prev, [k]: false }))} />
        <Field label="Current mileage" id="hl-mileage" required error={errors.mileage && !mileageOff}>
          <input id="hl-mileage" value={form.mileage} onChange={setNumeric("mileage")} inputMode="numeric" placeholder="e.g. 52000" aria-describedby={mileageOff ? "hl-mileage-note" : undefined} aria-invalid={mileageOff || undefined} style={inputStyle} />
          {mileageOff && <div id="hl-mileage-note" role="alert" className="mt-1 text-xs text-bad-foreground">Mileage looks off — enter between 1 and {MAX_MILES.toLocaleString()}.</div>}
        </Field>
        <Field label={unpriced ? "Original price paid — needed for this model" : "Original price paid (optional — sharpens the estimate)"} id="hl-price" error={errors.originalPrice && !hasPricePaid}>
          <input id="hl-price" ref={priceInputRef} value={form.originalPrice} onChange={setNumeric("originalPrice")} inputMode="numeric" placeholder="e.g. 28000" aria-describedby={unpriced ? "hl-unpriced-note" : undefined} style={inputStyle} />
        </Field>
        <Field label="Overall condition" id="hl-condition"><select id="hl-condition" value={form.condition} onChange={set("condition")} style={inputStyle}><option>Excellent</option><option>Good</option><option>Fair</option><option>Needs work</option></select></Field>
        <Field label="Body style" id="hl-body"><select id="hl-body" value={form.body} onChange={set("body")} style={inputStyle}><option>Sedan</option><option>Coupe</option><option>Hatchback</option><option>SUV</option><option>Truck</option><option>Van/Minivan</option><option>Convertible</option></select></Field>
        <Field label="State" id="hl-state"><select id="hl-state" value={form.state} onChange={set("state")} style={inputStyle}><option value="">Select state</option>{US_STATES.map((s) => <option key={s} value={s}>{s}</option>)}</select></Field>
        <Field label="Ownership status" id="hl-loan"><select id="hl-loan" value={form.loan_status} onChange={set("loan_status")} style={inputStyle}><option>Paid off</option><option>Still financed (loan payoff needed)</option></select></Field>
        {form.loan_status === "Still financed (loan payoff needed)" && (
          <Field label="Remaining loan balance ($)" id="hl-loan-balance"><input id="hl-loan-balance" value={form.loan_balance} onChange={setNumeric("loan_balance")} inputMode="numeric" placeholder="e.g. 8500" style={inputStyle} /></Field>
        )}
      </div>

      <div className="mt-5">
        <IssuesGate issues={issues} onChange={setIssues} context="valuation" />
      </div>

      {/* Lighter/smaller than the post-ad CAPTCHA — jev-tested: this exact
          spot risked feeling like a fresh obstacle right after the dollar-bar
          momentum (score 2.36/3), so it stays put but reads as a quick,
          low-weight check rather than a wall before submit. */}
      <div className="mt-5">
        <div className="mb-1.5 text-[11.5px] text-muted-foreground">Quick check before we save this</div>
        <TurnstileWidget onVerify={setCaptchaToken} onExpire={() => setCaptchaToken(null)} size="compact" />
      </div>
      <Button onClick={submit} disabled={!!TURNSTILE_SITE_KEY && !captchaToken} className={cn("mt-3 w-full", liveEstimate && !result && "hl-unlock-ready")} size="lg">
        {result ? <><RotateCcw size={14} /> Update my breakdown</> : liveEstimate ? <><Lock size={14} /> Unlock my full breakdown</> : "Get my estimate"}
      </Button>
      <AgreeNote action="getting an estimate" className="mt-2 text-center" />
      {saveError && !result && (
        <div className="mt-3 rounded-md bg-bad px-3 py-2 text-xs text-bad-foreground">{saveError}</div>
      )}

      {result && (
        <div key={result.revealId} ref={resultRef} className="hl-reveal-card relative mt-7 scroll-mt-6 rounded-lg border border-primary/60 bg-card p-6 text-center shadow-[0_10px_30px_-12px_rgba(167,93,0,0.35)]">
          <ConfettiBurst />
          {saveError && (
            <div className="mb-3.5 rounded-md bg-bad px-3 py-2 text-left text-xs text-bad-foreground">
              Your estimate above is accurate, but this submission couldn't be saved on our end ({saveError}).
            </div>
          )}
          <div className="hl-pop mx-auto mb-3 flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <LockOpen size={20} />
          </div>
          <div className="text-xs text-muted-foreground">Breakdown unlocked · estimated value</div>
          {/* Range, not a flat number — jev-tested (0.79): avoids exposing
              exact formula output while still reading as sharper/more
              confident than the live preview's wider range. */}
          <RevealedRange low={result.rangeLow} high={result.rangeHigh} />

          <div className="hl-reveal-item mt-4 rounded-md bg-muted/60 px-4 py-3" style={{ animationDelay: "500ms" }}>
            <div className="mb-2 text-xs font-medium text-foreground">
              Accuracy boost · {result.boosters.filter((b) => b.done).length} of {result.boosters.length}
            </div>
            <div className="flex flex-wrap justify-center gap-1.5">
              {result.boosters.map((b, i) => (
                <span
                  key={b.label}
                  className={cn("hl-reveal-item inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs", b.done ? "border-good-foreground/25 bg-good text-good-foreground" : "border-dashed bg-background text-muted-foreground")}
                  style={{ animationDelay: `${650 + i * 120}ms` }}
                >
                  {b.done ? <Check size={12} /> : <Plus size={12} />}{b.label}
                </span>
              ))}
            </div>
            <div className="mt-2 text-[11.5px] text-muted-foreground">
              {result.boosters.every((b) => b.done)
                ? "You filled in everything — this is the tightest range we can give."
                : "Add the missing ones above and hit update for a tighter range."}
            </div>
          </div>

          <div className="hl-reveal-item mt-3 text-xs leading-relaxed text-muted-foreground" style={{ animationDelay: "800ms" }}>
            Based on real depreciation curves for this body style, adjusted for age, mileage and condition.
            {!result.usedOriginalPrice && (() => {
              const anchorDesc = result.anchorTier === "model" ? `a typical price for the ${form.make} ${form.model}` : result.anchorTier === "make" ? `a typical price for ${form.make} vehicles` : "a typical price for this body style";
              return ` You didn't enter what you paid, so this starts from ${anchorDesc} rather than your car's actual purchase price.`;
            })()}
          </div>

          {form.loan_status === "Still financed (loan payoff needed)" && form.loan_balance && (
            <div className="hl-reveal-item mt-4.5 border-t pt-4" style={{ animationDelay: "950ms" }}>
              <div className="text-xs text-muted-foreground">Estimated equity</div>
              <div className={cn("mt-1 font-heading text-2xl font-bold", (result.estimate - Number(form.loan_balance)) < 0 ? "text-bad-foreground" : "text-primary-text")}>
                {fmtPrice(result.estimate - Number(form.loan_balance))}
              </div>
              <div className="mt-1.5 text-[11.5px] text-muted-foreground">
                {(result.estimate - Number(form.loan_balance)) < 0
                  ? "You may owe more than the car's worth right now — this is what you'd pay out of pocket to close out the loan on a sale."
                  : "What you'd walk away with after paying off the remaining loan balance. This doesn't affect the value estimate above — what you owe doesn't change what the car's worth."}
              </div>
            </div>
          )}

          {/* Always shown, regardless of issues marked — the actual "unlock"
              the submit button promises. Qualitative on purpose (jev-tested,
              0.75/0.79): names the factors without exact dollar/percentage
              coefficients, so this can't be reverse-engineered into the
              formula or gamed by picking whichever answer shows the
              biggest number — that's also why the headline above is a
              range, not one flat exposed figure. */}
          <div className="mt-4.5 border-t pt-4 text-left">
            <div className="hl-reveal-item mb-2 text-center text-xs text-muted-foreground" style={{ animationDelay: "1050ms" }}>How we got this range</div>
            {[
              `Starting point: ${result.usedOriginalPrice ? "what you paid" : result.anchorTier === "model" ? `typical pricing for the ${form.make} ${form.model}` : result.anchorTier === "make" ? `typical pricing for ${form.make}` : "typical pricing for this body style"}.`,
              `Age: ${result.calcBreakdown.ageYears} ${result.calcBreakdown.ageYears === 1 ? "year" : "years"} old — factored into expected depreciation.`,
              `Mileage: ${result.calcBreakdown.mileageDirection} average for the car's age${result.calcBreakdown.mileageDirection !== "about" ? ` — pushes the range ${result.calcBreakdown.mileageDirection === "below" ? "up" : "down"}` : ""}.`,
              `Condition (${form.condition}): ${result.calcBreakdown.conditionEffect} the range.`,
            ].map((line, i) => (
              <div key={i} className="hl-reveal-item flex gap-2 py-0.5 text-xs text-muted-foreground" style={{ animationDelay: `${1150 + i * 110}ms` }}>
                <Check size={13} className="mt-px shrink-0 text-primary-text" />{line}
              </div>
            ))}
          </div>

          {result.mechanicalDeduction > 0 && (
            <div className="hl-reveal-item mt-4.5 border-t pt-4 text-left" style={{ animationDelay: "1650ms" }}>
              <div className="mb-2 text-center text-xs text-muted-foreground">
                <strong className="text-bad-foreground">-{fmtPrice(result.mechanicalDeduction)}</strong> knocked off for known issues
              </div>
              {result.breakdown.filter((b) => b.deduction > 0).map((b, i) => (
                <div key={i} className="flex justify-between py-0.5 text-xs text-muted-foreground">
                  <span>{b.label} — {b.status === "Broken" ? "not working" : b.status === "Ongoing" ? "ongoing issue" : b.status}</span>
                  <span className="text-bad-foreground">-{fmtPrice(b.deduction)}</span>
                </div>
              ))}
              <div className="mt-2 text-[11px] text-muted-foreground">
                {(() => {
                  const brandPart = result.hasBrandData ? `${form.make}'s typical repair costs` : null;
                  const regionPart = result.hasStateData ? `${result.stateUsed}'s real labor rates` : (result.stateUsed ? `the national average labor rate (real ${result.stateUsed} data isn't available yet)` : "the national average labor rate");
                  const parts = [brandPart, regionPart].filter(Boolean);
                  return `Adjusted for ${parts.join(" and ")}. Rough repair-cost estimates, not a mechanic's quote — actual costs vary by shop.`;
                })()}
              </div>
            </div>
          )}

          {MAKE_BASE_PRICE[form.make] && (
            <Link to={`/wikilot/${slugify(form.make)}`} className={cn(buttonVariants({ variant: "outline" }), "hl-reveal-item mt-5")} style={{ animationDelay: "1750ms" }}>
              <BookOpen size={14} /> See the {form.make} price guide
            </Link>
          )}
        </div>
      )}
      </div>

      <div className="hl-value-rail sticky top-6 flex flex-col gap-4">
        <div className="rounded-lg border bg-card p-5">
          <div className="mb-2 text-xs text-muted-foreground">Your estimate</div>
          <div aria-live="polite" aria-atomic="true">
            {liveEstimate ? (
              <>
                <div className="font-heading text-4xl font-bold leading-none tabular-nums text-primary-text">{fmtPrice(liveEstimate.rangeLow)}–{fmtPrice(liveEstimate.rangeHigh)}</div>
                <div className="mt-2 text-xs text-muted-foreground">Formula estimate — unlock the breakdown below for how it was worked out.</div>
              </>
            ) : unpriced ? (
              <div id="hl-unpriced-note">
                <div className="font-heading text-lg leading-snug text-foreground">We don't have pricing for the {form.make} {form.model} yet.</div>
                <button type="button" onClick={() => priceInputRef.current?.focus()} className="mt-2 text-sm font-semibold text-primary-text underline underline-offset-2">Enter what you paid to get an estimate</button>
              </div>
            ) : (
              <>
                <div className="font-heading text-4xl font-bold leading-none text-primary-text">$ —</div>
                <div className="mt-2 text-sm text-muted-foreground">Fill in year, make, model and mileage to see an estimate.</div>
              </>
            )}
          </div>
          <Link to="/how-we-calculate" className="mt-3 inline-block text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground">How we calculate</Link>
        </div>
        <div className="rounded-lg border bg-card p-5">
          <div className="mb-2 text-xs text-muted-foreground">So far</div>
          <div className="text-sm text-foreground">{soFarParts.length ? soFarParts.join(" · ") : "Fill in the form to see it summarized here."}</div>
          <div className="mt-2.5 text-xs text-muted-foreground">How it's worked out: real depreciation curves by body style, adjusted for age, mileage, condition and known issues.</div>
        </div>
      </div>
      </div>
      {(liveEstimate || unpriced) && !result && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 px-5 py-3 backdrop-blur min-[901px]:hidden" aria-hidden="true">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
            <span className="text-xs text-muted-foreground">Your estimate</span>
            {liveEstimate
              ? <span className="font-heading text-xl font-bold tabular-nums text-primary-text">{fmtPrice(liveEstimate.rangeLow)}–{fmtPrice(liveEstimate.rangeHigh)}</span>
              : <span className="text-right text-sm text-foreground">Add what you paid for this model</span>}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- Manage listing (token link, no login) ----------
// Whoever holds this exact URL can edit or delete this one listing — nothing
// else. The token is a long random string, never readable through the public
// API (revoked at the database column level, not just hidden in the UI), and
// every check happens through a narrow database function rather than a
// general-purpose open policy. It's "security by possession of a secret
// link," not identity-based login — a real, honest tradeoff for a site with
// no accounts, not a full substitute for one.
function ManagePage() {
  const { id: idParamRaw, token } = useParams();
  const idParam = Number(idParamRaw);
  const navigate = useNavigate();
  const [status, setStatus] = useState("checking"); // checking | denied | ready | deleted
  const [listing, setListing] = useState(null);
  const [price, setPrice] = useState("");
  const [desc, setDesc] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [showSoldForm, setShowSoldForm] = useState(false);
  const [soldPrice, setSoldPrice] = useState("");
  const [markingSold, setMarkingSold] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: ok, error: verifyErr } = await supabase.rpc("verify_listing_token", { p_id: idParam, p_token: token });
      if (verifyErr || !ok) { setStatus("denied"); return; }
      const { data, error } = await supabase.from("listings").select(LISTING_COLUMNS).eq("id", idParam).is("deleted_at", null).single();
      if (error || !data) { setStatus("denied"); return; }
      setListing(rowToListing(data));
      setPrice(String(data.price));
      setDesc(data.description || "");
      setStatus("ready");
    })();
  }, [idParam, token]);

  const goHome = () => navigate("/");

  const saveChanges = async () => {
    setSaving(true);
    const { data: ok } = await supabase.rpc("update_listing_with_token", { p_id: idParam, p_token: token, p_price: Number(price), p_description: desc });
    setSaving(false);
    if (ok) {
      // Refetch rather than assume — price_updated_at may or may not have
      // changed server-side depending on whether this crossed the 2.5%
      // threshold, and the countdown display needs the real value.
      const { data } = await supabase.from("listings").select(LISTING_COLUMNS).eq("id", idParam).is("deleted_at", null).single();
      if (data) setListing(rowToListing(data));
      setSaved(true); setTimeout(() => setSaved(false), 2500);
    }
  };

  const markSold = async () => {
    setMarkingSold(true);
    const priceVal = soldPrice.trim() ? Number(soldPrice) : null;
    const { data: ok } = await supabase.rpc("mark_listing_sold", { p_id: idParam, p_token: token, p_sold_price: priceVal });
    setMarkingSold(false);
    if (ok) setListing({ ...listing, status: "sold" });
  };

  const deleteListing = async () => {
    if (!window.confirm("Delete this listing? This can't be undone.")) return;
    const { data: ok } = await supabase.rpc("delete_listing_with_token", { p_id: idParam, p_token: token });
    if (ok) setStatus("deleted");
  };

  if (status === "checking") return <div style={{ textAlign: "center", padding: "80px 20px", color: C.steel }}>Checking your link…</div>;
  if (status === "denied") return (
    <div style={{ maxWidth: 480, margin: "0 auto", padding: "80px 20px", textAlign: "center" }}>
      <div style={{ fontFamily: FONT_HEAD, fontSize: 22, color: C.ink, marginBottom: 8 }}>This link isn't valid</div>
      <p style={{ color: C.steel, fontSize: 14 }}>Either the listing's already been removed, or this management link is incorrect.</p>
      <button onClick={goHome} style={{ marginTop: 16, background: C.ink, color: "#fff", border: "none", borderRadius: 4, padding: "10px 20px", fontFamily: FONT_HEAD, cursor: "pointer" }}>Back to HIGHWAYLOT</button>
    </div>
  );
  if (status === "deleted") return (
    <div style={{ maxWidth: 480, margin: "0 auto", padding: "80px 20px", textAlign: "center" }}>
      <div style={{ fontFamily: FONT_HEAD, fontSize: 22, color: C.ink, marginBottom: 8 }}>Listing deleted</div>
      <p style={{ color: C.steel, fontSize: 14 }}>It's no longer visible on HIGHWAYLOT.</p>
      <button onClick={goHome} style={{ marginTop: 16, background: C.ink, color: "#fff", border: "none", borderRadius: 4, padding: "10px 20px", fontFamily: FONT_HEAD, cursor: "pointer" }}>Back to HIGHWAYLOT</button>
    </div>
  );

  const expiry = listing ? getExpiryInfo(listing) : null;

  return (
    <div style={{ maxWidth: 560, margin: "0 auto", padding: "40px 20px 70px" }}>
      <div style={{ fontFamily: FONT_HEAD, fontSize: 24, color: C.ink, marginBottom: 4 }}>Manage your listing</div>
      <p style={{ color: C.steel, fontSize: 13.5, marginBottom: 8 }}>{listing.year} {listing.make} {listing.model} — only visible to whoever has this exact link.</p>

      {listing.status === "sold" && (
        <div style={{ background: C.greenBg, border: `1px solid ${C.line}`, borderRadius: 6, padding: "10px 14px", fontSize: 13, color: C.green, marginBottom: 16, display: "flex", alignItems: "center", gap: 6 }}>
          <Check size={14} /> Marked sold — no longer visible on HIGHWAYLOT
        </div>
      )}
      {listing.status === "active" && expiry && expiry.daysLeft <= 14 && !expiry.expired && (
        <div style={{ fontSize: 13, color: "var(--bad-foreground)", fontWeight: 600, marginBottom: 16 }}>
          Expires in {expiry.daysLeft} day{expiry.daysLeft === 1 ? "" : "s"} — update the price to keep it active.
        </div>
      )}
      {listing.status === "active" && expiry && expiry.expired && (
        <div style={{ fontSize: 13, color: "var(--bad-foreground)", fontWeight: 600, marginBottom: 16 }}>
          This listing has expired and is hidden from browse — update the price to bring it back.
        </div>
      )}

      <Field label="Price (USD)"><input value={price} onChange={(e) => setPrice(e.target.value)} style={inputStyle} disabled={listing.status === "sold"} /></Field>
      <div style={{ marginTop: 14 }}><Field label="Description"><textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={4} style={{ ...inputStyle, resize: "vertical" }} disabled={listing.status === "sold"} /></Field></div>
      {listing.status !== "sold" && (
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 16 }}>
          <button onClick={saveChanges} disabled={saving} style={{ background: C.yellow, border: "none", borderRadius: 4, padding: "11px 20px", fontFamily: FONT_HEAD, cursor: "pointer" }}>{saving ? "Saving…" : "Save changes"}</button>
          {saved && <span style={{ fontSize: 12.5, color: C.green, display: "flex", alignItems: "center", gap: 4 }}><Check size={14} /> Saved</span>}
        </div>
      )}

      {listing.status !== "sold" && (
        <div style={{ marginTop: 30, paddingTop: 20, borderTop: `1px solid ${C.line}` }}>
          <div style={{ fontFamily: FONT_HEAD, fontSize: 15, color: C.ink, marginBottom: 6 }}>Sold it?</div>
          {!showSoldForm ? (
            <button onClick={() => setShowSoldForm(true)} style={{ background: C.greenBg, color: C.green, border: "none", borderRadius: 4, padding: "10px 18px", fontFamily: FONT_HEAD, cursor: "pointer" }}>Mark as sold</button>
          ) : (
            <div>
              <label style={{ fontSize: 12.5, color: C.steel, display: "block", marginBottom: 4 }}>What did it sell for? (optional)</label>
              <input value={soldPrice} onChange={(e) => setSoldPrice(e.target.value.replace(/[^0-9]/g, ""))} inputMode="numeric" placeholder="e.g. 15500" style={inputStyle} />
              <div style={{ fontSize: 11.5, color: C.steel, marginTop: 6, lineHeight: 1.5 }}>
                This stays completely private — it's never shown on your listing or anywhere public. It just helps us understand how prices actually move so we can make our tools more accurate for everyone.
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                <button onClick={markSold} disabled={markingSold} style={{ background: C.green, color: "#fff", border: "none", borderRadius: 4, padding: "10px 18px", fontFamily: FONT_HEAD, cursor: "pointer" }}>{markingSold ? "Saving…" : "Confirm sold"}</button>
                <button onClick={() => setShowSoldForm(false)} style={{ background: "transparent", border: `1px solid ${C.line}`, borderRadius: 4, padding: "10px 18px", fontFamily: FONT_HEAD, cursor: "pointer" }}>Cancel</button>
              </div>
            </div>
          )}
        </div>
      )}

      {listing.status !== "sold" && (
        <div style={{ marginTop: 30, paddingTop: 20, borderTop: `1px solid ${C.line}` }}>
          <div style={{ fontFamily: FONT_HEAD, fontSize: 15, color: "var(--bad-foreground)", marginBottom: 6 }}>Danger zone</div>
          <button onClick={deleteListing} style={{ background: "var(--bad)", color: "var(--bad-foreground)", border: "none", borderRadius: 4, padding: "10px 18px", fontFamily: FONT_HEAD, cursor: "pointer" }}>Delete this listing</button>
        </div>
      )}
      <span onClick={goHome} style={{ display: "inline-block", marginTop: 24, color: C.steel, fontSize: 13, cursor: "pointer", textDecoration: "underline" }}>Back to HIGHWAYLOT</span>
    </div>
  );
}

// ---------- Terms ----------
// ---------- Admin dashboard (v17) ----------
// Secret-gated, not logged-in — see the admin RPC functions in schema.sql
// for how the actual secret check works (entirely server-side, never
// shipped in this bundle).
//
// v17.1 — added detailed per-category drill-down tabs (Listings, Quiz,
// Valuations), sold-price analytics, a data-coverage tracker for the
// repair estimator's brand/state tables, a simple two-dimension
// cross-reference tool, and inline report snippets instead of a dead link.
// Overview tab uses a responsive grid instead of full-width stacked cards.
function SimpleBarRow({ label, value, max, suffix = "" }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div style={{ marginBottom: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, color: C.ink, marginBottom: 3 }}>
        <span>{label}</span><span style={{ fontWeight: 600 }}>{value}{suffix}</span>
      </div>
      <div style={{ height: 8, background: "var(--muted)", borderRadius: 4, overflow: "hidden" }}>
        <div style={{ height: "100%", width: `${pct}%`, background: C.yellow }} />
      </div>
    </div>
  );
}
function AdminSection({ title, children, span }) {
  return (
    <div style={{ background: "#fff", border: `1px solid ${C.line}`, borderRadius: 8, padding: 20, gridColumn: span === "full" ? "1 / -1" : undefined }}>
      <div style={{ fontFamily: FONT_HEAD, fontSize: 16, color: C.ink, marginBottom: 14 }}>{title}</div>
      {children}
    </div>
  );
}
// The "signifier" — a small tag showing which flyer/QR source a listing,
// quiz, or valuation came from. Renders nothing for organic traffic.
function SourceBadge({ source }) {
  if (!source) return null;
  return <span style={{ fontSize: 9.5, background: C.yellow, color: C.ink, padding: "1px 6px", borderRadius: 10, marginLeft: 6, fontWeight: 600, whiteSpace: "nowrap", display: "inline-block" }}>{source}</span>;
}
// Simple, clean vertical bar chart — no charting library, just styled divs.
// Used in the QR Results scroll-carousel.
function MiniBarChart({ title, data }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div style={{ minWidth: 260, maxWidth: 260, scrollSnapAlign: "start", background: "#fff", border: `1px solid ${C.line}`, borderRadius: 8, padding: 16, flexShrink: 0 }}>
      <div style={{ fontSize: 12.5, fontWeight: 600, color: C.ink, marginBottom: 14 }}>{title}</div>
      {data.length === 0 ? <div style={{ fontSize: 12, color: C.steel }}>No data yet.</div> : (
        <div style={{ display: "flex", alignItems: "flex-end", gap: 8, height: 140 }}>
          {data.map((d) => (
            <div key={d.label} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", height: "100%", justifyContent: "flex-end" }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: C.ink, marginBottom: 4 }}>{d.value}</div>
              <div style={{ width: "100%", maxWidth: 36, height: `${Math.max(4, (d.value / max) * 100)}px`, background: C.yellow, borderRadius: "3px 3px 0 0" }} />
              <div style={{ fontSize: 9.5, color: C.steel, marginTop: 6, textAlign: "center", lineHeight: 1.2 }}>{d.label}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Real US state geometry (react-us-state-map, MIT/CC-BY-SA) — not a
// hand-drawn shape, so none of the risk that made the car icon hard. Each
// state gets colored via CSS targeting its two-letter class, which the
// package applies automatically; a hovered state's name+status shows in a
// small fixed label since the underlying SVG has no built-in tooltip.
const US_STATE_PATHS = {
  AK: "M161.1,453.7 l-0.3,85.4 1.6,1 3.1,0.2 1.5,-1.1 h2.6 l0.2,2.9 7,6.8 0.5,2.6 3.4,-1.9 0.6,-0.2 0.3,-3.1 1.5,-1.6 1.1,-0.2 1.9,-1.5 3.1,2.1 0.6,2.9 1.9,1.1 1.1,2.4 3.9,1.8 3.4,6 2.7,3.9 2.3,2.7 1.5,3.7 5,1.8 5.2,2.1 1,4.4 0.5,3.1 -1,3.4 -1.8,2.3 -1.6,-0.8 -1.5,-3.1 -2.7,-1.5 -1.8,-1.1 -0.8,0.8 1.5,2.7 0.2,3.7 -1.1,0.5 -1.9,-1.9 -2.1,-1.3 0.5,1.6 1.3,1.8 -0.8,0.8 c0,0 -0.8,-0.3 -1.3,-1 -0.5,-0.6 -2.1,-3.4 -2.1,-3.4 l-1,-2.3 c0,0 -0.3,1.3 -1,1 -0.6,-0.3 -1.3,-1.5 -1.3,-1.5 l1.8,-1.9 -1.5,-1.5 v-5 h-0.8 l-0.8,3.4 -1.1,0.5 -1,-3.7 -0.6,-3.7 -0.8,-0.5 0.3,5.7 v1.1 l-1.5,-1.3 -3.6,-6 -2.1,-0.5 -0.6,-3.7 -1.6,-2.9 -1.6,-1.1 v-2.3 l2.1,-1.3 -0.5,-0.3 -2.6,0.6 -3.4,-2.4 -2.6,-2.9 -4.8,-2.6 -4,-2.6 1.3,-3.2 v-1.6 l-1.8,1.6 -2.9,1.1 -3.7,-1.1 -5.7,-2.4 h-5.5 l-0.6,0.5 -6.5,-3.9 -2.1,-0.3 -2.7,-5.8 -3.6,0.3 -3.6,1.5 0.5,4.5 1.1,-2.9 1,0.3 -1.5,4.4 3.2,-2.7 0.6,1.6 -3.9,4.4 -1.3,-0.3 -0.5,-1.9 -1.3,-0.8 -1.3,1.1 -2.7,-1.8 -3.1,2.1 -1.8,2.1 -3.4,2.1 -4.7,-0.2 -0.5,-2.1 3.7,-0.6 v-1.3 l-2.3,-0.6 1,-2.4 2.3,-3.9 v-1.8 l0.2,-0.8 4.4,-2.3 1,1.3 h2.7 l-1.3,-2.6 -3.7,-0.3 -5,2.7 -2.4,3.4 -1.8,2.6 -1.1,2.3 -4.2,1.5 -3.1,2.6 -0.3,1.6 2.3,1 0.8,2.1 -2.7,3.2 -6.5,4.2 -7.8,4.2 -2.1,1.1 -5.3,1.1 -5.3,2.3 1.8,1.3 -1.5,1.5 -0.5,1.1 -2.7,-1 -3.2,0.2 -0.8,2.3 h-1 l0.3,-2.4 -3.6,1.3 -2.9,1 -3.4,-1.3 -2.9,1.9 h-3.2 l-2.1,1.3 -1.6,0.8 -2.1,-0.3 -2.6,-1.1 -2.3,0.6 -1,1 -1.6,-1.1 v-1.9 l3.1,-1.3 6.3,0.6 4.4,-1.6 2.1,-2.1 2.9,-0.6 1.8,-0.8 2.7,0.2 1.6,1.3 1,-0.3 2.3,-2.7 3.1,-1 3.4,-0.6 1.3,-0.3 0.6,0.5 h0.8 l1.3,-3.7 4,-1.5 1.9,-3.7 2.3,-4.5 1.6,-1.5 0.3,-2.6 -1.6,1.3 -3.4,0.6 -0.6,-2.4 -1.3,-0.3 -1,1 -0.2,2.9 -1.5,-0.2 -1.5,-5.8 -1.3,1.3 -1.1,-0.5 -0.3,-1.9 -4,0.2 -2.1,1.1 -2.6,-0.3 1.5,-1.5 0.5,-2.6 -0.6,-1.9 1.5,-1 1.3,-0.2 -0.6,-1.8 v-4.4 l-1,-1 -0.8,1.5 h-6.1 l-1.5,-1.3 -0.6,-3.9 -2.1,-3.6 v-1 l2.1,-0.8 0.2,-2.1 1.1,-1.1 -0.8,-0.5 -1.3,0.5 -1.1,-2.7 1,-5 4.5,-3.2 2.6,-1.6 1.9,-3.7 2.7,-1.3 2.6,1.1 0.3,2.4 2.4,-0.3 3.2,-2.4 1.6,0.6 1,0.6 h1.6 l2.3,-1.3 0.8,-4.4 c0,0 0.3,-2.9 1,-3.4 0.6,-0.5 1,-1 1,-1 l-1.1,-1.9 -2.6,0.8 -3.2,0.8 -1.9,-0.5 -3.6,-1.8 -5,-0.2 -3.6,-3.7 0.5,-3.9 0.6,-2.4 -2.1,-1.8 -1.9,-3.7 0.5,-0.8 6.8,-0.5 h2.1 l1,1 h0.6 l-0.2,-1.6 3.9,-0.6 2.6,0.3 1.5,1.1 -1.5,2.1 -0.5,1.5 2.7,1.6 5,1.8 1.8,-1 -2.3,-4.4 -1,-3.2 1,-0.8 -3.4,-1.9 -0.5,-1.1 0.5,-1.6 -0.8,-3.9 -2.9,-4.7 -2.4,-4.2 2.9,-1.9 h3.2 l1.8,0.6 4.2,-0.2 3.7,-3.6 1.1,-3.1 3.7,-2.4 1.6,1 2.7,-0.6 3.7,-2.1 1.1,-0.2 1,0.8 4.5,-0.2 2.7,-3.1 h1.1 l3.6,2.4 1.9,2.1 -0.5,1.1 0.6,1.1 1.6,-1.6 3.9,0.3 0.3,3.7 1.9,1.5 7.1,0.6 6.3,4.2 1.5,-1 5.2,2.6 2.1,-0.6 1.9,-0.8 4.8,1.9z m-115.1,28.9 2.1,5.3 -0.2,1 -2.9,-0.3 -1.8,-4 -1.8,-1.5 h-2.4 l-0.2,-2.6 1.8,-2.4 1.1,2.4 1.5,1.5z m-2.6,33.5 3.7,0.8 3.7,1 0.8,1 -1.6,3.7 -3.1,-0.2 -3.4,-3.6z m-20.7,-14.1 1.1,2.6 1.1,1.6 -1.1,0.8 -2.1,-3.1 v-1.9z m-13.7,73.1 3.4,-2.3 3.4,-1 2.6,0.3 0.5,1.6 1.9,0.5 1.9,-1.9 -0.3,-1.6 2.7,-0.6 2.9,2.6 -1.1,1.8 -4.4,1.1 -2.7,-0.5 -3.7,-1.1 -4.4,1.5 -1.6,0.3z m48.9,-4.5 1.6,1.9 2.1,-1.6 -1.5,-1.3z m2.9,3 1.1,-2.3 2.1,0.3 -0.8,1.9 h-2.4z m23.6,-1.9 1.5,1.8 1,-1.1 -0.8,-1.9z m8.8,-12.5 1.1,5.8 2.9,0.8 5,-2.9 4.4,-2.6 -1.6,-2.4 0.5,-2.4 -2.1,1.3 -2.9,-0.8 1.6,-1.1 1.9,0.8 3.9,-1.8 0.5,-1.5 -2.4,-0.8 0.8,-1.9 -2.7,1.9 -4.7,3.6 -4.8,2.9z m42.3,-19.8 2.4,-1.5 -1,-1.8 -1.8,1z",
  HI: "M233.1,519.3 l1.9,-3.6 2.3,-0.3 0.3,0.8 -2.1,3.1z m10.2,-3.7 6.1,2.6 2.1,-0.3 1.6,-3.9 -0.6,-3.4 -4.2,-0.5 -4,1.8z m30.7,10 3.7,5.5 2.4,-0.3 1.1,-0.5 1.5,1.3 3.7,-0.2 1,-1.5 -2.9,-1.8 -1.9,-3.7 -2.1,-3.6 -5.8,2.9z m20.2,8.9 1.3,-1.9 4.7,1 0.6,-0.5 6.1,0.6 -0.3,1.3 -2.6,1.5 -4.4,-0.3z m5.3,5.2 1.9,3.9 3.1,-1.1 0.3,-1.6 -1.6,-2.1 -3.7,-0.3z m7,-1.2 2.3,-2.9 4.7,2.4 4.4,1.1 4.4,2.7 v1.9 l-3.6,1.8 -4.8,1 -2.4,-1.5z m16.6,15.6 1.6,-1.3 3.4,1.6 7.6,3.6 3.4,2.1 1.6,2.4 1.9,4.4 4,2.6 -0.3,1.3 -3.9,3.2 -4.2,1.5 -1.5,-0.6 -3.1,1.8 -2.4,3.2 -2.3,2.9 -1.8,-0.2 -3.6,-2.6 -0.3,-4.5 0.6,-2.4 -1.6,-5.7 -2.1,-1.8 -0.2,-2.6 2.3,-1 2.1,-3.1 0.5,-1 -1.6,-1.8z",
  AL: "M628.5,466.4 l0.6,0.2 1.3,-2.7 1.5,-4.4 2.3,0.6 3.1,6 v1 l-2.7,1.9 2.7,0.3 5.2,-2.5 -0.3,-7.6 -2.5,-1.8 -2,-2 0.4,-4 10.5,-1.5 25.7,-2.9 6.7,-0.6 5.6,0.1 -0.5,-2.2 -1.5,-0.8 -0.9,-1.1 1,-2.6 -0.4,-5.2 -1.6,-4.5 0.8,-5.1 1.7,-4.8 -0.2,-1.7 -1.8,-0.7 -0.5,-3.6 -2.7,-3.4 -2,-6.5 -1.4,-6.7 -1.8,-5 -3.8,-16 -3.5,-7.9 -0.8,-5.6 0.1,-2.2 -9,0.8 -23.4,2.2 -12.2,0.8 -0.2,6.4 0.2,16.7 -0.7,31 -0.3,14.1 2.8,18.8 1.6,14.7z",
  AR: "M587.3,346.1 l-6.4,-0.7 0.9,-3.1 3.1,-2.6 0.6,-2.3 -1.8,-2.9 -31.9,1.2 -23.3,0.7 -23.6,0.3 1.5,6.9 0.1,8.5 1.4,10.9 0.3,38.2 2.1,1.6 3,-1.2 2.9,1.2 0.4,10.1 25.2,-0.2 26.8,-0.8 0.9,-1.9 -0.3,-3.8 -1.7,-3.1 1.5,-1.4 -1.4,-2.2 0.7,-2.4 1.1,-5.9 2.7,-2.3 -0.8,-2.2 4,-5.6 2.5,-1.1 -0.1,-1.7 -0.5,-1.7 2.9,-5.8 2.5,-1.1 0.2,-3.3 2.1,-1.4 0.9,-4.1 -1.4,-4 4.2,-2.4 0.3,-2.1 1.2,-4.2 0.9,-3.1z",
  AZ: "M135.1,389.7 l-0.3,1.5 0.5,1 18.9,10.7 12.1,7.6 14.7,8.6 16.8,10 12.3,2.4 25.4,2.7 6,-39.6 7,-53.1 4.4,-31 -24.6,-3.6 -60.7,-11 -0.2,1.1 -2.6,16.5 -2.1,3.8 -2.8,-0.2 -1.2,-2.6 -2.6,-0.4 -1.2,-1.1 -1.1,0.1 -2.1,1.7 -0.3,6.8 -0.3,1.5 -0.5,12.5 -1.5,2.4 -0.4,3.3 2.8,5 1.1,5.5 0.7,1.1 1.1,0.9 -0.4,2.4 -1.7,1.2 -3.4,1.6 -1.6,1.8 -1.6,3.6 -0.5,4.9 -3,2.9 -1.9,0.9 -0.1,5.8 -0.6,1.6 0.5,0.8 3.9,0.4 -0.9,3 -1.7,2.4 -3.7,0.4z",
  CA: "M122.7,385.9 l-19.7,-2.7 -10,-1.5 -0.5,-1.8 v-9.4 l-0.3,-3.2 -2.6,-4.2 -0.8,-2.3 -3.9,-4.2 -2.9,-4.7 -2.7,-0.2 -3.2,-0.8 -0.3,-1 1.5,-0.6 -0.6,-3.2 -1.5,-2.1 -4.8,-0.8 -3.9,-2.1 -1.1,-2.3 -2.6,-4.8 -2.9,-3.1 h-2.9 l-3.9,-2.1 -4.5,-1.8 -4.2,-0.5 -2.4,-2.7 0.5,-1.9 1.8,-7.1 0.8,-1.9 v-2.4 l-1.6,-1 -0.5,-2.9 -1.5,-2.6 -3.4,-5.8 -1.3,-3.1 -1.5,-4.7 -1.6,-5.3 -3.2,-4.4 -0.5,-2.9 0.8,-3.9 h1.1 l2.1,-1.6 1.1,-3.6 -1,-2.7 -2.7,-0.5 -1.9,-2.6 -2.1,-3.7 -0.2,-8.2 0.6,-1.9 0.6,-2.3 0.5,-2.4 -5.7,-6.3 v-2.1 l0.3,-0.5 0.3,-3.2 -1.3,-4 -2.3,-4.8 -2.7,-4.5 -1.8,-3.9 1,-3.7 0.6,-5.8 1.8,-3.1 0.3,-6.5 -1.1,-3.6 -1.6,-4.2 -2.7,-4.2 0.8,-3.2 1.5,-4.2 1.8,-0.8 0.3,-1.1 3.1,-2.6 5.2,-11.8 0.2,-7.4 1.69,-4.9 38.69,11.8 25.6,6.6 -8,31.3 -8.67,33.1 12.63,19.2 42.16,62.3 17.1,26.1 -0.4,3.1 2.8,5.2 1.1,5.4 1,1.5 0.7,0.6 -0.2,1.4 -1.4,1 -3.4,1.6 -1.9,2.1 -1.7,3.9 -0.5,4.7 -2.6,2.5 -2.3,1.1 -0.1,6.2 -0.6,1.9 1,1.7 3,0.3 -0.4,1.6 -1.4,2 -3.9,0.6z m-73.9,-48.9 1.3,1.5 -0.2,1.3 -3.2,-0.1 -0.6,-1.2 -0.6,-1.5z m1.9,0 1.2,-0.6 3.6,2.1 3.1,1.2 -0.9,0.6 -4.5,-0.2 -1.6,-1.6z m20.7,19.8 1.8,2.3 0.8,1 1.5,0.6 0.6,-1.5 -1,-1.8 -2.7,-2 -1.1,0.2 v1.2z m-1.4,8.7 1.8,3.2 1.2,1.9 -1.5,0.2 -1.3,-1.2 c0,0 -0.7,-1.5 -0.7,-1.9 0,-0.4 0,-2.2 0,-2.2z",
  CO: "M380.2,235.5 l-36,-3.5 -79.1,-8.6 -2.2,22.1 -7,50.4 -1.9,13.7 34,3.9 37.5,4.4 34.7,3 14.3,0.6z",
  CT: "M852,190.9 l3.6,-3.2 1.9,-2.1 0.8,0.6 2.7,-1.5 5.2,-1.1 7,-3.5 -0.6,-4.2 -0.8,-4.4 -1.6,-6 -4.3,1.1 -21.8,4.7 0.6,3.1 1.5,7.3 v8.3 l-0.9,2.1 1.7,2.2z",
  DE: "M834.4,247.2 l-1,0.5 -3.6,-2.4 -1.8,-4.7 -1.9,-3.6 -2.3,-1 -2.1,-3.6 0.5,-2 0.5,-2.3 0.1,-1.1 -0.6,0.1 -1.7,1 -2,1.7 -0.2,0.3 1.4,4.1 2.3,5.6 3.7,16.1 5,-0.3 6,-1.1z",
  FL: "M750.2,445.2 l-5.2,-0.7 -0.7,0.8 1.5,4.4 -0.4,5.2 -4.1,-1 -0.2,-2.8 h-4.1 l-5.3,0.7 -32.4,1.9 -8.2,-0.3 -1.7,-1.7 -2.5,-4.2 h-5.9 l-6.6,0.5 -35.4,4.2 -0.3,2.8 1.6,1.6 2.9,2 0.3,8.4 3.3,-0.6 6,-2.1 6,-0.5 4.4,-0.6 7.6,1.8 8.1,3.9 1.6,1.5 2.9,1.1 1.6,1.9 0.3,2.7 3.2,-1.3 h3.9 l3.6,-1.9 3.7,-3.6 3.1,0.2 0.5,-1.1 -0.8,-1 0.2,-1.9 4,-0.8 h2.6 l2.9,1.5 4.2,1.5 2.4,3.7 2.7,1 1.1,3.4 3.4,1.6 1.6,2.6 1.9,0.6 5.2,1.3 1.3,3.1 3,3.7 v9.5 l-1.5,4.7 0.3,2.7 1.3,4.8 1.8,4 0.8,-0.5 1.5,-4.5 -2.6,-1 -0.3,-0.6 1.6,-0.6 4.5,1 0.2,1.6 -3.2,5.5 -2.1,2.4 3.6,3.7 2.6,3.1 2.9,5.3 2.9,3.9 2.1,5 1.8,0.3 1.6,-2.1 1.8,1.1 2.6,4 0.6,3.6 3.1,4.4 0.8,-1.3 3.9,0.3 3.6,2.3 3.4,5.2 0.8,3.4 0.3,2.9 1.1,1 1.3,0.5 2.4,-1 1.5,-1.6 3.9,-0.2 3.1,-1.5 2.7,-3.2 -0.5,-1.9 -0.3,-2.4 0.6,-1.9 -0.3,-1.9 2.4,-1.3 0.3,-3.4 -0.6,-1.8 -0.5,-12 -1.3,-7.6 -4.5,-8.2 -3.6,-5.8 -2.6,-5.3 -2.9,-2.9 -2.9,-7.4 0.7,-1.4 1.1,-1.3 -1.6,-2.9 -4,-3.7 -4.8,-5.5 -3.7,-6.3 -5.3,-9.4 -3.7,-9.7 -2.3,-7.3z m17.7,132.7 2.4,-0.6 1.3,-0.2 1.5,-2.3 2.3,-1.6 1.3,0.5 1.7,0.3 0.4,1.1 -3.5,1.2 -4.2,1.5 -2.3,1.2z m13.5,-5 1.2,1.1 2.7,-2.1 5.3,-4.2 3.7,-3.9 2.5,-6.6 1,-1.7 0.2,-3.4 -0.7,0.5 -1,2.8 -1.5,4.6 -3.2,5.3 -4.4,4.2 -3.4,1.9z",
  GA: "M750.2,444.2 l-5.6,-0.7 -1.4,1.6 1.6,4.7 -0.3,3.9 -2.2,-0.6 -0.2,-3 h-5.2 l-5.3,0.7 -32.3,1.9 -7.7,-0.3 -1.4,-1.2 -2.5,-4.3 -0.8,-3.3 -1.6,-0.9 -0.5,-0.5 0.9,-2.2 -0.4,-5.5 -1.6,-4.5 0.8,-4.9 1.7,-4.8 -0.2,-2.5 -1.9,-0.7 -0.4,-3.2 -2.8,-3.5 -1.9,-6.2 -1.5,-7 -1.7,-4.8 -3.8,-16 -3.5,-8 -0.8,-5.3 0.1,-2.3 3.3,-0.3 13.6,-1.6 18.6,-2 6.3,-1.1 0.5,1.4 -2.2,0.9 -0.9,2.2 0.4,2 1.4,1.6 4.3,2.7 3.2,-0.1 3.2,4.7 0.6,1.6 2.3,2.8 0.5,1.7 4.7,1.8 3,2.2 2.3,3 2.3,1.3 2,1.8 1.4,2.7 2.1,1.9 4.1,1.8 2.7,6 1.7,5.1 2.8,0.7 2.1,1.9 2,5.7 2.9,1.6 1.7,-0.8 0.4,1.2 -3.3,6.2 0.5,2.6 -1.5,4.2 -2.3,10 0.8,6.3z",
  IA: "M556.8,183.6 l2.1,2.1 0.3,0.7 -2,3 0.3,4 2.6,4.1 3.1,1.6 2.4,0.3 0.9,1.8 0.2,2.4 2.5,1 0.9,1.1 0.5,1.6 3.8,3.3 0.6,1.9 -0.7,3 -1.7,3.7 -0.6,2.4 -2.1,1.6 -1.6,0.5 -5.7,1.5 -1.6,4.8 0.8,1.8 1.7,1.5 -0.2,3.5 -1.9,1.4 -0.7,1.8 v2.4 l-1.4,0.4 -1.7,1.4 -0.5,1.7 0.4,1.7 -1.3,1 -2.3,-2.7 -1.4,-2.8 -8.3,0.8 -10,0.6 -49.2,1.2 -1.6,-4.3 -0.4,-6.7 -1.4,-4.2 -0.7,-5.2 -2.2,-3.7 -1,-4.6 -2.7,-7.8 -1.1,-5.6 -1.4,-1.9 -1.3,-2.9 1.7,-3.8 1.2,-6.1 -2.7,-2.2 -0.3,-2.4 0.7,-2.4 1.8,-0.3 61.1,-0.6 21.2,-0.7z",
  ID: "M175.3,27.63 l-4.8,17.41 -4.5,20.86 -3.4,16.22 -0.4,9.67 1.2,4.44 3.5,2.66 -0.2,3.91 -3.9,4.4 -4.5,6.6 -0.9,2.9 -1.2,1.1 -1.8,0.8 -4.3,5.3 -0.4,3.1 -0.4,1.1 0.6,1 2.6,-0.1 1.1,2.3 -2.4,5.8 -1.2,4.2 -8.8,35.3 20.7,4.5 39.5,7.9 34.8,6.1 4.9,-29.2 3.8,-24.1 -2.7,-2.4 -0.4,-2.6 -0.8,-1.1 -2.1,1 -0.7,2.6 -3.2,0.5 -3.9,-1.6 -3.8,0.1 -2.5,0.7 -3.4,-1.5 -2.4,0.2 -2.4,2 -2,-1.1 -0.7,-4 0.7,-2.9 -2.5,-2.9 -3.3,-2.6 -2.7,-13.1 -0.1,-4.7 -0.3,-0.1 -0.2,0.4 -5.1,3.5 -1.7,-0.2 -2.9,-3.4 -0.2,-3.1 7,-17.13 -0.4,-1.94 -3.4,-1.15 -0.6,-1.18 -2.6,-3.46 -4.6,-10.23 -3.2,-1.53 -2,-4.95 1.3,-4.63 -3.2,-7.58 4.4,-21.52z",
  IL: "M618.7,214.3 l-0.8,-2.6 -1.3,-3.7 -1.6,-1.8 -1.5,-2.6 -0.4,-5.5 -15.9,1.8 -17.4,1 h-12.3 l0.2,2.1 2.2,0.9 1.1,1.4 0.4,1.4 3.9,3.4 0.7,2.4 -0.7,3.3 -1.7,3.7 -0.8,2.7 -2.4,1.9 -1.9,0.6 -5.2,1.3 -1.3,4.1 0.6,1.1 1.9,1.8 -0.2,4.3 -2.1,1.6 -0.5,1.3 v2.8 l-1.8,0.6 -1.4,1.2 -0.4,1.2 0.4,2 -1.6,1.3 -0.9,2.8 0.3,3.9 2.3,7 7,7.6 5.7,3.7 v4.4 l0.7,1.2 6.6,0.6 2.7,1.4 -0.7,3.5 -2.2,6.2 -0.8,3 2,3.7 6.4,5.3 4.8,0.8 2.2,5.1 2,3.4 -0.9,2.8 1.5,3.8 1.7,2.1 1.6,-0.3 1,-2.2 2.4,-1.7 2.8,-1 6.1,2.5 0.5,-0.2 v-1.1 l-1.2,-2.7 0.4,-2.8 2.4,-1.6 3.4,-1.2 -0.5,-1.3 -0.8,-2 1.2,-1.3 1,-2.7 v-4 l0.4,-4.9 2.5,-3 1.8,-3.8 2.5,-4 -0.5,-5.3 -1.8,-3.2 -0.3,-3.3 0.8,-5.3 -0.7,-7.2 -1.1,-15.8 -1.4,-15.3 -0.9,-11.7z",
  IN: "M622.9,216.1 l1.5,1 1.1,-0.3 2.1,-1.9 2.5,-1.8 14.3,-1.1 18.4,-1.8 1.6,15.5 4.9,42.6 -0.6,2.9 1.3,1.6 0.2,1.3 -2.3,1.6 -3.6,1.7 -3.2,0.4 -0.5,4.8 -4.7,3.6 -2.9,4 0.2,2.4 -0.5,1.4 h-3.5 l-1.4,-1.7 -5.2,3 0.2,3.1 -0.9,0.2 -0.5,-0.9 -2.4,-1.7 -3.6,1.5 -1.4,2.9 -1.2,-0.6 -1.6,-1.8 -4.4,0.5 -5.7,1 -2.5,1.3 v-2.6 l0.4,-4.7 2.3,-2.9 1.8,-3.9 2.7,-4.2 -0.5,-5.8 -1.8,-3.1 -0.3,-3.2 0.8,-5.3 -0.7,-7.1 -0.9,-12.6 -2.5,-30.1z",
  KS: "M485.9,259.5 l-43.8,-0.6 -40.6,-1.2 -21.7,-0.9 -4.3,64.8 24.3,1 44.7,2.1 46.3,0.6 12.6,-0.3 0.7,-35 -1.2,-11.1 -2.5,-2 -2.4,-3 -2.3,-3.6 0.6,-3 1.7,-1.4 v-2.1 l-0.8,-0.7 -2.6,-0.2 -3.5,-3.4z",
  KY: "M607.2,331.8 l12.6,-0.7 0.1,-4.1 h4.3 l30.4,-3.2 45.1,-4.3 5.6,-3.6 3.9,-2.1 0.1,-1.9 6,-7.8 4.1,-3.6 2.1,-2.4 -3.3,-2 -2.5,-2.7 -3,-3.8 -0.5,-2.2 -2.6,-1.4 -0.9,-1.9 -0.2,-6.1 -2.6,-2 -1.9,-1.1 -0.5,-2.3 -1.3,0.2 -2,1.2 -2.5,2.7 -1.9,-1.7 -2.5,-0.5 -2.4,1.4 h-2.3 l-1.8,-2 -5.6,-0.1 -1.8,-4.5 -2.9,-1.5 -2.1,0.8 -4.2,0.2 -0.5,2.1 1.2,1.5 0.3,2.1 -2.8,2 -3.8,1.8 -2.6,0.4 -0.5,4.5 -4.9,3.6 -2.6,3.7 0.2,2.2 -0.9,2.3 -4.5,-0.1 -1.3,-1.3 -3.9,2.2 0.2,3.3 -2.4,0.6 -0.8,-1.4 -1.7,-1.2 -2.7,1.1 -1.8,3.5 -2.2,-1 -1.4,-1.6 -3.7,0.4 -5.6,1 -2.8,1.3 -1.2,3.4 -1,1 1.5,3.7 -4.2,1.4 -1.9,1.4 -0.4,2.2 1.2,2.4 v2.2 l-1.6,0.4 -6.1,-2.5 -2.3,0.9 -2,1.4 -0.8,1.8 1.7,2.4 -0.9,1.8 -0.1,3.3 -2.4,1.3 -2.1,1.7z",
  LA: "M526.9,485.9 l8.1,-0.3 10.3,3.6 6.5,1.1 3.7,-1.5 3.2,1.1 3.2,1 0.8,-2.1 -3.2,-1.1 -2.6,0.5 -2.7,-1.6 0.8,-1.5 3.1,-1 1.8,1.5 1.8,-1 3.2,0.6 1.5,2.4 0.3,2.3 4.5,0.3 1.8,1.8 -0.8,1.6 -1.3,0.8 1.6,1.6 8.4,3.6 3.6,-1.3 1,-2.4 2.6,-0.6 1.8,-1.5 1.3,1 0.8,2.9 -2.3,0.8 0.6,0.6 3.4,-1.3 2.3,-3.4 0.8,-0.5 -2.1,-0.3 0.8,-1.6 -0.2,-1.5 2.1,-0.5 1.1,-1.3 0.6,0.8 0.6,3.1 4.2,0.6 4,1.9 1,1.5 h2.9 l1.1,1 2.3,-3.1 v-1.5 h-1.3 l-3.4,-2.7 -5.8,-0.8 -3.2,-2.3 1.1,-2.7 2.3,0.3 0.2,-0.6 -1.8,-1 v-0.5 h3.2 l1.8,-3.1 -1.3,-1.9 -0.3,-2.7 -1.5,0.2 -1.9,2.1 -0.6,2.6 -3.1,-0.6 -1,-1.8 1.8,-1.9 1.9,-1.7 -2.2,-6.5 -3.4,-3.4 1,-7.3 -0.2,-0.5 -1.3,0.2 -33.1,1.4 -0.8,-2.4 0.8,-8.5 8.6,-14.8 -0.9,-2.6 1.4,-0.4 0.4,-2 -2.2,-2 0.1,-1.9 -2,-4.5 -0.4,-5.1 0.1,-0.7 -26.4,0.8 -25.2,0.1 0.4,9.7 0.7,9.5 0.5,3.7 2.6,4.5 0.9,4.4 4.3,6 0.3,3.1 0.6,0.8 -0.7,8.3 -2.8,4.6 1.2,2.4 -0.5,2.6 -0.8,7.3 -1.3,3 0.2,3.7z",
  MA: "M887.5,172.5 l-0.5,-2.3 0.8,-1.5 2.9,-1.5 0.8,3.1 -0.5,1.8 -2.4,1.5 v1 l1.9,-1.5 3.9,-4.5 3.9,-1.9 4.2,-1.5 -0.3,-2.4 -1,-2.9 -1.9,-2.4 -1.8,-0.8 -2.1,0.2 -0.5,0.5 1,1.3 1.5,-0.8 2.1,1.6 0.8,2.7 -1.8,1.8 -2.3,1 -3.6,-0.5 -3.9,-6 -2.3,-2.6 h-1.8 l-1.1,0.8 -1.9,-2.6 0.3,-1.5 2.4,-5.2 -2.9,-4.4 -3.7,1.8 -1.8,2.9 -18.3,4.7 -13.8,2.5 -0.6,10.6 0.7,4.9 22,-4.8 11.2,-2.8 2,1.6 3.4,4.3 2.9,4.7z m12.5,1.4 2.2,-0.7 0.5,-1.7 1,0.1 1,2.3 -1.3,0.5 -3.9,0.1z m-9.4,0.8 2.3,-2.6 h1.6 l1.8,1.5 -2.4,1 -2.2,1z",
  MD: "M834.8,264.1 l1.7,-3.8 0.5,-4.8 -6.3,1.1 -5.8,0.3 -3.8,-16.8 -2.3,-5.5 -1.5,-4.6 -22.2,4.3 -37.6,7.6 2,10.4 4.8,-4.9 2.5,-0.7 1.4,-1.5 1.8,-2.7 1.6,0.7 2.6,-0.2 2.6,-2.1 2,-1.5 2.1,-0.6 1.5,1.1 2.7,1.4 1.9,1.8 1.3,1.4 4.8,1.6 -0.6,2.9 5.8,2.1 2.1,-2.6 3.7,2.5 -2.1,3.3 -0.7,3.3 -1.8,2.6 v2.1 l0.3,0.8 2,1.3 3.4,1.1 4.3,-0.1 3.1,1 2.1,0.3 1,-2.1 -1.5,-2.1 v-1.8 l-2.4,-2.1 -2.1,-5.5 1.3,-5.3 -0.2,-2.1 -1.3,-1.3 c0,0 1.5,-1.6 1.5,-2.3 0,-0.6 0.5,-2.1 0.5,-2.1 l1.9,-1.3 1.9,-1.6 0.5,1 -1.5,1.6 -1.3,3.7 0.3,1.1 1.8,0.3 0.5,5.5 -2.1,1 0.3,3.6 0.5,-0.2 1.1,-1.9 1.6,1.8 -1.6,1.3 -0.3,3.4 2.6,3.4 3.9,0.5 1.6,-0.8 3.2,4.2 1,0.4z m-14.5,0.2 1.1,2.5 0.2,1.8 1.1,1.9 c0,0 0.9,-0.9 0.9,-1.2 0,-0.3 -0.7,-3.1 -0.7,-3.1 l-0.7,-2.3z",
  ME: "M865.8,91.9 l1.5,0.4 v-2.6 l0.8,-5.5 2.6,-4.7 1.5,-4 -1.9,-2.4 v-6 l0.8,-1 0.8,-2.7 -0.2,-1.5 -0.2,-4.8 1.8,-4.8 2.9,-8.9 2.1,-4.2 h1.3 l1.3,0.2 v1.1 l1.3,2.3 2.7,0.6 0.8,-0.8 v-1 l4,-2.9 1.8,-1.8 1.5,0.2 6,2.4 1.9,1 9.1,29.9 h6 l0.8,1.9 0.2,4.8 2.9,2.3 h0.8 l0.2,-0.5 -0.5,-1.1 2.8,-0.5 1.9,2.1 2.3,3.7 v1.9 l-2.1,4.7 -1.9,0.6 -3.4,3.1 -4.8,5.5 c0,0 -0.6,0 -1.3,0 -0.6,0 -1,-2.1 -1,-2.1 l-1.8,0.2 -1,1.5 -2.4,1.5 -1,1.5 1.6,1.5 -0.5,0.6 -0.5,2.7 -1.9,-0.2 v-1.6 l-0.3,-1.3 -1.5,0.3 -1.8,-3.2 -2.1,1.3 1.3,1.5 0.3,1.1 -0.8,1.3 0.3,3.1 0.2,1.6 -1.6,2.6 -2.9,0.5 -0.3,2.9 -5.3,3.1 -1.3,0.5 -1.6,-1.5 -3.1,3.6 1,3.2 -1.5,1.3 -0.2,4.4 -1.1,6.3 -2.2,-0.9 -0.5,-3.1 -4,-1.1 -0.2,-2.5 -11.7,-37.43z m36.5,15.6 1.5,-1.5 1.4,1.1 0.6,2.4 -1.7,0.9z m6.7,-5.9 1.8,1.9 c0,0 1.3,0.1 1.3,-0.2 0,-0.3 0.2,-2 0.2,-2 l0.9,-0.8 -0.8,-1.8 -2,0.7z",
  MI: "M644.5,211 l19.1,-1.9 0.2,1.1 9.9,-1.5 12,-1.7 0.1,-0.6 0.2,-1.5 2.1,-3.7 2,-1.7 -0.2,-5.1 1.6,-1.6 1.1,-0.3 0.2,-3.6 1.5,-3 1.1,0.6 0.2,0.6 0.8,0.2 1.9,-1 -0.4,-9.1 -3.2,-8.2 -2.3,-9.1 -2.4,-3.2 -2.6,-1.8 -1.6,1.1 -3.9,1.8 -1.9,5 -2.7,3.7 -1.1,0.6 -1.5,-0.6 c0,0 -2.6,-1.5 -2.4,-2.1 0.2,-0.6 0.5,-5 0.5,-5 l3.4,-1.3 0.8,-3.4 0.6,-2.6 2.4,-1.6 -0.3,-10 -1.6,-2.3 -1.3,-0.8 -0.8,-2.1 0.8,-0.8 1.6,0.3 0.2,-1.6 -2.6,-2.2 -1.3,-2.6 h-2.6 l-4.5,-1.5 -5.5,-3.4 h-2.7 l-0.6,0.6 -1,-0.5 -3.1,-2.3 -2.9,1.8 -2.9,2.3 0.3,3.6 1,0.3 2.1,0.5 0.5,0.8 -2.6,0.8 -2.6,0.3 -1.5,1.8 -0.3,2.1 0.3,1.6 0.3,5.5 -3.6,2.1 -0.6,-0.2 v-4.2 l1.3,-2.4 0.6,-2.4 -0.8,-0.8 -1.9,0.8 -1,4.2 -2.7,1.1 -1.8,1.9 -0.2,1 0.6,0.8 -0.6,2.6 -2.3,0.5 v1.1 l0.8,2.4 -1.1,6.1 -1.6,4 0.6,4.7 0.5,1.1 -0.8,2.4 -0.3,0.8 -0.3,2.7 3.6,6 2.9,6.5 1.5,4.8 -0.8,4.7 -1,6 -2.4,5.2 -0.3,2.7 -3.2,3.1z m-33.3,-72.4 -1.3,-1.1 -1.8,-10.4 -3.7,-1.3 -1.7,-2.3 -12.6,-2.8 -2.8,-1.1 -8.1,-2.2 -7.8,-1 -3.9,-5.3 0.7,-0.5 2.7,-0.8 3.6,-2.3 v-1 l0.6,-0.6 6,-1 2.4,-1.9 4.4,-2.1 0.2,-1.3 1.9,-2.9 1.8,-0.8 1.3,-1.8 2.3,-2.3 4.4,-2.4 4.7,-0.5 1.1,1.1 -0.3,1 -3.7,1 -1.5,3.1 -2.3,0.8 -0.5,2.4 -2.4,3.2 -0.3,2.6 0.8,0.5 1,-1.1 3.6,-2.9 1.3,1.3 h2.3 l3.2,1 1.5,1.1 1.5,3.1 2.7,2.7 3.9,-0.2 1.5,-1 1.6,1.3 1.6,0.5 1.3,-0.8 h1.1 l1.6,-1 4,-3.6 3.4,-1.1 6.6,-0.3 4.5,-1.9 2.6,-1.3 1.5,0.2 v5.7 l0.5,0.3 2.9,0.8 1.9,-0.5 6.1,-1.6 1.1,-1.1 1.5,0.5 v7 l3.2,3.1 1.3,0.6 1.3,1 -1.3,0.3 -0.8,-0.3 -3.7,-0.5 -2.1,0.6 -2.3,-0.2 -3.2,1.5 h-1.8 l-5.8,-1.3 -5.2,0.2 -1.9,2.6 -7,0.6 -2.4,0.8 -1.1,3.1 -1.3,1.1 -0.5,-0.2 -1.5,-1.6 -4.5,2.4 h-0.6 l-1.1,-1.6 -0.8,0.2 -1.9,4.4 -1,4 -3.2,6.9z m-29.6,-56.5 1.8,-2.1 2.2,-0.8 5.4,-3.9 2.3,-0.6 0.5,0.5 -5.1,5.1 -3.3,1.9 -2.1,0.9z m86.2,32.1 0.6,2.5 3.2,0.2 1.3,-1.2 c0,0 -0.1,-1.5 -0.4,-1.6 -0.3,-0.2 -1.6,-1.9 -1.6,-1.9 l-2.2,0.2 -1.6,0.2 -0.3,1.1z",
  MN: "M464.6,66.79 l-0.6,3.91 v10.27 l1.6,5.03 1.9,3.32 0.5,9.93 1.8,13.45 1.8,7.3 0.4,6.4 v5.3 l-1.6,1.8 -1.8,1.3 v1.5 l0.9,1.7 4.1,3.5 0.7,3.2 v35.9 l60.3,-0.6 21.2,-0.7 -0.5,-6 -1.8,-2.1 -7.2,-4.6 -3.6,-5.3 -3.4,-0.9 -2,-2.8 h-3.2 l-3.5,-3.8 -0.5,-7 0.1,-3.9 1.5,-3 -0.7,-2.7 -2.8,-3.1 2.2,-6.1 5.4,-4 1.2,-1.4 -0.2,-8 0.2,-3 2.6,-3 3.8,-2.9 1.3,-0.2 4.5,-5 1.8,-0.8 2.3,-3.9 2.4,-3.6 3.1,-2.6 4.8,-2 9.2,-4.1 3.9,-1.8 0.6,-2.3 -4.4,0.4 -0.7,1.1 h-0.6 l-1.8,-3.1 -8.9,0.3 -1,0.8 h-1 l-0.5,-1.3 -0.8,-1.8 -2.6,0.5 -3.2,3.2 -1.6,0.8 h-3.1 l-2.6,-1 v-2.1 l-1.3,-0.2 -0.5,0.5 -2.6,-1.3 -0.5,-2.9 -1.5,0.5 -0.5,1 -2.4,-0.5 -5.3,-2.4 -3.9,-2.6 h-2.9 l-1.3,-1 -2.3,0.6 -1.1,1.1 -0.3,1.3 h-4.8 v-2.1 l-6.3,-0.3 -0.3,-1.5 h-4.8 l-1.6,-1.6 -1.5,-6.1 -0.8,-5.5 -1.9,-0.8 -2.3,-0.5 -0.6,0.2 -0.3,8.2 -30.1,-0.03z",
  MO: "M593.1,338.7 l0.5,-5.9 4.2,-3.4 1.9,-1 v-2.9 l0.7,-1.6 -1.1,-1.6 -2.4,0.3 -2.1,-2.5 -1.7,-4.5 0.9,-2.6 -2,-3.2 -1.8,-4.6 -4.6,-0.7 -6.8,-5.6 -2.2,-4.2 0.8,-3.3 2.2,-6 0.6,-3 -1.9,-1 -6.9,-0.6 -1.1,-1.9 v-4.1 l-5.3,-3.5 -7.2,-7.8 -2.3,-7.3 -0.5,-4.2 0.7,-2.4 -2.6,-3.1 -1.2,-2.4 -7.7,0.8 -10,0.6 -48.8,1.2 1.3,2.6 -0.1,2.2 2.3,3.6 3,3.9 3.1,3 2.6,0.2 1.4,1.1 v2.9 l-1.8,1.6 -0.5,2.3 2.1,3.2 2.4,3 2.6,2.1 1.3,11.6 -0.8,40 0.5,5.7 23.7,-0.2 23.3,-0.7 32.5,-1.3 2.2,3.7 -0.8,3.1 -3.1,2.5 -0.5,1.8 5.2,0.5 4.1,-1.1z",
  MS: "M604.3,472.5 l2.6,-4.2 1.8,0.8 6.8,-1.9 2.1,0.3 1.5,0.8 h5.2 l0.4,-1.6 -1.7,-14.8 -2.8,-19 1,-45.1 -0.2,-16.7 0.2,-6.3 -4.8,0.3 -19.6,1.6 -13,0.4 -0.2,3.2 -2.8,1.3 -2.6,5.1 0.5,1.6 0.1,2.4 -2.9,1.1 -3.5,5.1 0.8,2.3 -3,2.5 -1,5.7 -0.6,1.9 1.6,2.5 -1.5,1.4 1.5,2.8 0.3,4.2 -1.2,2.5 -0.2,0.9 0.4,5 2,4.5 -0.1,1.7 2.3,2 -0.7,3.1 -0.9,0.3 0.6,1.9 -8.6,15 -0.8,8.2 0.5,1.5 24.2,-0.7 8.2,-0.7 1.9,-0.3 0.6,1.4 -1,7.1 3.3,3.3 2.2,6.4z",
  MT: "M361.1,70.77 l-5.3,57.13 -1.3,15.2 -59.1,-6.6 -49,-7.1 -1.4,11.2 -1.9,-1.7 -0.4,-2.5 -1.3,-1.9 -3.3,1.5 -0.7,2.5 -2.3,0.3 -3.8,-1.6 -4.1,0.1 -2.4,0.7 -3.2,-1.5 -3,0.2 -2.1,1.9 -0.9,-0.6 -0.7,-3.4 0.7,-3.2 -2.7,-3.2 -3.3,-2.5 -2.5,-12.6 -0.1,-5.3 -1.6,-0.8 -0.6,1 -4.5,3.2 -1.2,-0.1 -2.3,-2.8 -0.2,-2.8 7,-17.15 -0.6,-2.67 -3.5,-1.12 -0.4,-0.91 -2.7,-3.5 -4.6,-10.41 -3.2,-1.58 -1.8,-4.26 1.3,-4.63 -3.2,-7.57 4.4,-21.29 32.7,6.89 18.4,3.4 32.3,5.3 29.3,4 29.2,3.5 30.8,3.07z",
  NC: "M786.7,357.7 l-12.7,-7.7 -3.1,-0.8 -16.6,2.1 -1.6,-3 -2.8,-2.2 -16.7,0.5 -7.4,0.9 -9.2,4.5 -6.8,2.7 -6.5,1.2 -13.4,1.4 0.1,-4.1 1.7,-1.3 2.7,-0.7 0.7,-3.8 3.9,-2.5 3.9,-1.5 4.5,-3.7 4.4,-2.3 0.7,-3.2 4.1,-3.8 0.7,1 2.5,0.2 2.4,-3.6 1.7,-0.4 2.6,0.3 1.8,-4 2.5,-2.4 0.5,-1.8 0.1,-3.5 4.4,0.1 38.5,-5.6 57.5,-12.3 2,4.8 3.6,6.5 2.4,2.4 0.6,2.3 -2.4,0.2 0.8,0.6 -0.3,4.2 -2.6,1.3 -0.6,2.1 -1.3,2.9 -3.7,1.6 -2.4,-0.3 -1.5,-0.2 -1.6,-1.3 0.3,1.3 v1 h1.9 l0.8,1.3 -1.9,6.3 h4.2 l0.6,1.6 2.3,-2.3 1.3,-0.5 -1.9,3.6 -3.1,4.8 h-1.3 l-1.1,-0.5 -2.7,0.6 -5.2,2.4 -6.5,5.3 -3.4,4.7 -1.9,6.5 -0.5,2.4 -4.7,0.5 -5.1,1.5z m49.3,-26.2 2.6,-2.5 3.2,-2.6 1.5,-0.6 0.2,-2 -0.6,-6.1 -1.5,-2.3 -0.6,-1.9 0.7,-0.2 2.7,5.5 0.4,4.4 -0.2,3.4 -3.4,1.5 -2.8,2.4 -1.1,1.2z",
  ND: "M471,126.4 l-0.4,-6.2 -1.8,-7.3 -1.8,-13.61 -0.5,-9.7 -1.9,-3.18 -1.6,-5.32 v-10.41 l0.6,-3.85 -1.8,-5.54 -28.6,-0.59 -18.6,-0.6 -26.5,-1.3 -25.2,-2.16 -0.9,14.42 -4.7,50.94 56.8,3.9 56.9,1.7z",
  NE: "M470.3,204.3 l-1,-2.3 -0.5,-1.6 -2.9,-1.6 -4.8,-1.5 -2.2,-1.2 -2.6,0.1 -3.7,0.4 -4.2,1.2 -6,-4.1 -2.2,-2 -10.7,0.6 -41.5,-2.4 -35.6,-2.2 -4.3,43.7 33.1,3.3 -1.4,21.1 21.7,1 40.6,1.2 43.8,0.6 h4.5 l-2.2,-3 -2.6,-3.9 0.1,-2.3 -1.4,-2.7 -1.9,-5.2 -0.4,-6.7 -1.4,-4.1 -0.5,-5 -2.3,-3.7 -1,-4.7 -2.8,-7.9 -1,-5.3z",
  NH: "M881.7,141.3 l1.1,-3.2 -2.7,-1.2 -0.5,-3.1 -4.1,-1.1 -0.3,-3 -11.7,-37.48 -0.7,0.08 -0.6,1.6 -0.6,-0.5 -1,-1 -1.5,1.9 -0.2,2.29 0.5,8.41 1.9,2.8 v4.3 l-3.9,4.8 -2.4,0.9 v0.7 l1.1,1.9 v8.6 l-0.8,9.2 -0.2,4.7 1,1.4 -0.2,4.7 -0.5,1.5 1,1.1 5.1,-1.2 13.8,-3.5 1.7,-2.9 4,-1.9z",
  NJ: "M823.7,228.3 l0.1,-1.5 2.7,-1.3 1.7,-2.8 1.7,-2.4 3.3,-3.2 v-1.2 l-6.1,-4.1 -1,-2.7 -2.7,-0.3 -0.1,-0.9 -0.7,-2.2 2.2,-1.1 0.2,-2.9 -1.3,-1.3 0.2,-1.2 1.9,-3.1 v-3.1 l2.5,-3.1 5.6,2.5 6.4,1.9 2.5,1.2 0.1,1.8 -0.5,2.7 0.4,4.5 -2.1,1.9 -1.1,1 0.5,0.5 2.7,-0.3 1.1,-0.8 1.6,3.4 0.2,9.4 0.6,1.1 -1.1,5.5 -3.1,6.5 -2.7,4 -0.8,4.8 -2.1,2.4 h-0.8 l-0.3,-2.7 0.8,-1 -0.2,-1.5 -4,-0.6 -4.8,-2.3 -3.2,-2.9 -1,-2z",
  NM: "M270.2,429.4 l-16.7,-2.6 -1.2,9.6 -15.8,-2 6,-39.7 7,-53.2 4.4,-30.9 34,3.9 37.4,4.4 32,2.8 -0.3,10.8 -1.4,-0.1 -7.4,97.7 -28.4,-1.8 -38.1,-3.7 0.7,6.3z",
  NV: "M123.1,173.6 l38.7,8.5 26,5.2 -10.6,53.1 -5.4,29.8 -3.3,15.5 -2.1,11.1 -2.6,16.4 -1.7,3.1 -1.6,-0.1 -1.2,-2.6 -2.8,-0.5 -1.3,-1.1 -1.8,0.1 -0.9,0.8 -1.8,1.3 -0.3,7.3 -0.3,1.5 -0.5,12.4 -1.1,1.8 -16.7,-25.5 -42.1,-62.1 -12.43,-19 8.55,-32.6 8.01,-31.3z",
  NY: "M843.4,200 l0.5,-2.7 -0.2,-2.4 -3,-1.5 -6.5,-2 -6,-2.6 -0.6,-0.4 -2.7,-0.3 -2,-1.5 -2.1,-5.9 -3.3,-0.5 -2.4,-2.4 -38.4,8.1 -31.6,6 -0.5,-6.5 1.6,-1.2 1.3,-1.1 1,-1.6 1.8,-1.1 1.9,-1.8 0.5,-1.6 2.1,-2.7 1.1,-1 -0.2,-1 -1.3,-3.1 -1.8,-0.2 -1.9,-6.1 2.9,-1.8 4.4,-1.5 4,-1.3 3.2,-0.5 6.3,-0.2 1.9,1.3 1.6,0.2 2.1,-1.3 2.6,-1.1 5.2,-0.5 2.1,-1.8 1.8,-3.2 1.6,-1.9 h2.1 l1.9,-1.1 0.2,-2.3 -1.5,-2.1 -0.3,-1.5 1.1,-2.1 v-1.5 h-1.8 l-1.8,-0.8 -0.8,-1.1 -0.2,-2.6 5.8,-5.5 0.6,-0.8 1.5,-2.9 2.9,-4.5 2.7,-3.7 2.1,-2.4 2.4,-1.8 3.1,-1.2 5.5,-1.3 3.2,0.2 4.5,-1.5 7.4,-2.2 0.7,4.9 2.4,6.5 0.8,5 -1,4.2 2.6,4.5 0.8,2 -0.9,3.2 3.7,1.7 2.7,10.2 v5.8 l-0.6,10.9 0.8,5.4 0.7,3.6 1.5,7.3 v8.1 l-1.1,2.3 2.1,2.7 0.5,0.9 -1.9,1.8 0.3,1.3 1.3,-0.3 1.5,-1.3 2.3,-2.6 1.1,-0.6 1.6,0.6 2.3,0.2 7.9,-3.9 2.9,-2.7 1.3,-1.5 4.2,1.6 -3.4,3.6 -3.9,2.9 -7.1,5.3 -2.6,1 -5.8,1.9 -4,1.1 -1,-0.4z",
  OH: "M663.8,211.2 l1.7,15.5 4.8,41.1 3.9,-0.2 2.3,-0.8 3.6,1.8 1.7,4.2 5.4,0.1 1.8,2 h1.7 l2.4,-1.4 3.1,0.5 1.5,1.3 1.8,-2 2.3,-1.4 2.4,-0.4 0.6,2.7 1.6,1 2.6,2 0.8,0.2 2,-0.1 1.2,-0.6 v-2.1 l1.7,-1.5 0.1,-4.8 1.1,-4.2 1.9,-1.3 1,0.7 1,1.1 0.7,0.2 0.4,-0.4 -0.9,-2.7 v-2.2 l1.1,-1.4 2.5,-3.6 1.3,-1.5 2.2,0.5 2.1,-1.5 3,-3.3 2.2,-3.7 0.2,-5.4 0.5,-5 v-4.6 l-1.2,-3.2 1.2,-1.8 1.3,-1.2 -0.6,-2.8 -4.3,-25.6 -6.2,3.7 -3.9,2.3 -3.4,3.7 -4,3.9 -3.2,0.8 -2.9,0.5 -5.5,2.6 -2.1,0.2 -3.4,-3.1 -5.2,0.6 -2.6,-1.5 -2.2,-1.3z",
  OK: "M411.9,334.9 l-1.8,24.3 -0.9,18 0.2,1.6 4,3.6 1.7,0.9 h0.9 l0.9,-2.1 1.5,1.9 1.6,0.1 0.3,-0.2 0.2,-1.1 2.8,1.4 -0.4,3.5 3.8,0.5 2.5,1 4.2,0.6 2.3,1.6 2.5,-1.7 3.5,0.7 2.2,3.1 1.2,0.1 v2.3 l2.1,0.7 2.5,-2.1 1.8,0.6 2.7,0.1 0.7,2.3 4.4,1.8 1.7,-0.3 1.9,-4.2 h1.3 l1.1,2.1 4.2,0.8 3.4,1.3 3,0.8 1.6,-0.7 0.7,-2.7 h4.5 l1.9,0.9 2.7,-1.9 h1.4 l0.6,1.4 h3.6 l2,-1.8 2.3,0.6 1.7,2.2 3,1.7 3.4,0.9 1.9,1.2 -0.3,-37.6 -1.4,-10.9 -0.1,-8.6 -1.5,-6.6 -0.6,-6.8 0.1,-4.3 -12.6,0.3 -46.3,-0.5 -44.7,-2.1 -41.5,-1.8 -0.4,10.7z",
  OR: "M67.44,158.9 l28.24,7.2 27.52,6.5 17,3.7 8.8,-35.1 1.2,-4.4 2.4,-5.5 -0.7,-1.3 -2.5,0.1 -1.3,-1.8 0.6,-1.5 0.4,-3.3 4.7,-5.7 1.9,-0.9 0.9,-0.8 0.7,-2.7 0.8,-1.1 3.9,-5.7 3.7,-4 0.2,-3.26 -3.4,-2.49 -1.2,-4.55 -13.1,-3.83 -15.3,-3.47 -14.8,0.37 -1.1,-1.31 -5.1,1.84 -4.5,-0.48 -2.4,-1.58 -1.3,0.54 -4.68,-0.29 -1.96,-1.43 -4.84,-1.77 -1.1,-0.07 -4.45,-1.27 -1.76,1.52 -6.26,-0.24 -5.31,-3.85 0.21,-9.28 -2.05,-3.5 -4.1,-0.6 -0.7,-2.5 -2.4,-0.5 -5.8,2.1 -2.3,6.5 -3.2,10 -3.2,6.5 -5,14.1 -6.5,13.6 -8.1,12.6 -1.9,2.9 -0.8,8.6 -1.3,6 2.71,3.5z",
  PA: "M736.6,192.2 l1.3,-0.5 5.7,-5.5 0.7,6.9 33.5,-6.5 36.9,-7.8 2.3,2.3 3.1,0.4 2,5.6 2.4,1.9 2.8,0.4 0.1,0.1 -2.6,3.2 v3.1 l-1.9,3.1 -0.2,1.9 1.3,1.3 -0.2,1.9 -2.4,1.1 1,3.4 0.2,1.1 2.8,0.3 0.9,2.5 5.9,3.9 v0.4 l-3.1,3 -1.5,2.2 -1.7,2.8 -2.7,1.2 -1.4,0.3 -2.1,1.3 -1.6,1.4 -22.4,4.3 -38.7,7.8 -11.3,1.4 -3.9,0.7 -5.1,-22.4 -4.3,-25.9z",
  RI: "M873.6,175.7 l-0.8,-4.4 -1.6,-6 5.7,-1.5 1.5,1.3 3.4,4.3 2.8,4.4 -2.8,1.4 -1.3,-0.2 -1.1,1.8 -2.4,1.9 -2.8,1.1z",
  SC: "M759,413.6 l-2.1,-1 -1.9,-5.6 -2.5,-2.3 -2.5,-0.5 -1.5,-4.6 -3,-6.5 -4.2,-1.8 -1.9,-1.8 -1.2,-2.6 -2.4,-2 -2.3,-1.3 -2.2,-2.9 -3.2,-2.4 -4.4,-1.7 -0.4,-1.4 -2.3,-2.8 -0.5,-1.5 -3.8,-5.4 -3.4,0.1 -3.9,-2.5 -1.2,-1.2 -0.2,-1.4 0.6,-1.6 2.7,-1.3 -0.8,-2 6.4,-2.7 9.2,-4.5 7.1,-0.9 16.4,-0.5 2.3,1.9 1.8,3.5 4.6,-0.8 12.6,-1.5 2.7,0.8 12.5,7.4 10.1,8.3 -5.3,5.4 -2.6,6.1 -0.5,6.3 -1.6,0.8 -1.1,2.7 -2.4,0.6 -2.1,3.6 -2.7,2.7 -2.3,3.4 -1.6,0.8 -3.6,3.4 -2.9,0.2 1,3.2 -5,5.3 -2.3,1.6z",
  SD: "M471,181.1 l-0.9,3.2 0.4,3 2.6,2 -1.2,5.4 -1.8,4.1 1.5,3.3 0.7,1.1 -1.3,0.1 -0.7,-1.6 -0.6,-2 -3.3,-1.8 -4.8,-1.5 -2.5,-1.3 -2.9,0.1 -3.9,0.4 -3.8,1.2 -5.3,-3.8 -2.7,-2.4 -10.9,0.8 -41.5,-2.4 -35.6,-2.2 1.5,-24.8 2.8,-34 0.4,-5 56.9,3.9 56.9,1.7 v2.7 l-1.3,1.5 -2,1.5 -0.1,2.2 1.1,2.2 4.1,3.4 0.5,2.7 v35.9z",
  TN: "M670.8,359.6 l-13.1,1.2 -23.3,2.2 -37.6,2.7 -11.8,0.4 0.9,-0.6 0.9,-4.5 -1.2,-3.6 3.9,-2.3 0.4,-2.5 1.2,-4.3 3,-9.5 0.5,-5.6 0.3,-0.2 12.3,-0.2 13.6,-0.8 0.1,-3.9 3.5,-0.1 30.4,-3.3 54,-5.2 10.3,-1.5 7.6,-0.2 2.4,-1.9 1.3,0.3 -0.1,3.3 -0.4,1.6 -2.4,2.2 -1.6,3.6 -2,-0.4 -2.4,0.9 -2.2,3.3 -1.4,-0.2 -0.8,-1.2 -1.1,0.4 -4.3,4 -0.8,3.1 -4.2,2.2 -4.3,3.6 -3.8,1.5 -4.4,2.8 -0.6,3.6 -2.5,0.5 -2,1.7 -0.2,4.8z",
  TX: "M282.8,425.6 l37,3.6 29.3,1.9 7.4,-97.7 54.4,2.4 -1.7,23.3 -1,18 0.2,2 4.4,4.1 2,1.1 h1.8 l0.5,-1.2 0.7,0.9 2.4,0.2 1.1,-0.6 v-0.2 l1,0.5 -0.4,3.7 4.5,0.7 2.4,0.9 4.2,0.7 2.6,1.8 2.8,-1.9 2.7,0.6 2.2,3.1 0.8,0.1 v2.1 l3.3,1.1 2.5,-2.1 1.5,0.5 2.1,0.1 0.6,2.1 5.2,2 2.3,-0.5 1.9,-4 h0.1 l1.1,1.9 4.6,0.9 3.4,1.3 3.2,1 2.4,-1.2 0.7,-2.3 h3.6 l2.1,1 3,-2 h0.4 l0.5,1.4 h4.7 l1.9,-1.8 1.3,0.4 1.7,2.1 3.3,1.9 3.4,1 2.5,1.4 2.7,2 3.1,-1.2 2.1,0.8 0.7,20 0.7,9.5 0.6,4.1 2.6,4.4 0.9,4.5 4.2,5.9 0.3,3.1 0.6,0.8 -0.7,7.7 -2.9,4.8 1.3,2.6 -0.5,2.4 -0.8,7.2 -1.3,3 0.3,4.2 -5.6,1.6 -9.9,4.5 -1,1.9 -2.6,1.9 -2.1,1.5 -1.3,0.8 -5.7,5.3 -2.7,2.1 -5.3,3.2 -5.7,2.4 -6.3,3.4 -1.8,1.5 -5.8,3.6 -3.4,0.6 -3.9,5.5 -4,0.3 -1,1.9 2.3,1.9 -1.5,5.5 -1.3,4.5 -1.1,3.9 -0.8,4.5 0.8,2.4 1.8,7 1,6.1 1.8,2.7 -1,1.5 -3.1,1.9 -5.7,-3.9 -5.5,-1.1 -1.3,0.5 -3.2,-0.6 -4.2,-3.1 -5.2,-1.1 -7.6,-3.4 -2.1,-3.9 -1.3,-6.5 -3.2,-1.9 -0.6,-2.3 0.6,-0.6 0.3,-3.4 -1.3,-0.6 -0.6,-1 1.3,-4.4 -1.6,-2.3 -3.2,-1.3 -3.4,-4.4 -3.6,-6.6 -4.2,-2.6 0.2,-1.9 -5.3,-12.3 -0.8,-4.2 -1.8,-1.9 -0.2,-1.5 -6,-5.3 -2.6,-3.1 v-1.1 l-2.6,-2.1 -6.8,-1.1 -7.4,-0.6 -3.1,-2.3 -4.5,1.8 -3.6,1.5 -2.3,3.2 -1,3.7 -4.4,6.1 -2.4,2.4 -2.6,-1 -1.8,-1.1 -1.9,-0.6 -3.9,-2.3 v-0.6 l-1.8,-1.9 -5.2,-2.1 -7.4,-7.8 -2.3,-4.7 v-8.1 l-3.2,-6.5 -0.5,-2.7 -1.6,-1 -1.1,-2.1 -5,-2.1 -1.3,-1.6 -7.1,-7.9 -1.3,-3.2 -4.7,-2.3 -1.5,-4.4 -2.6,-2.9 -1.7,-0.5z m174.4,141.7 -0.6,-7.1 -2.7,-7.2 -0.6,-7 1.5,-8.2 3.3,-6.9 3.5,-5.4 3.2,-3.6 0.6,0.2 -4.8,6.6 -4.4,6.5 -2,6.6 -0.3,5.2 0.9,6.1 2.6,7.2 0.5,5.2 0.2,1.5z",
  UT: "M228.4,305.9 l24.6,3.6 1.9,-13.7 7,-50.5 2.3,-22 -32.2,-3.5 2.2,-13.1 1.8,-10.6 -34.7,-6.1 -12.5,-2.5 -10.6,52.9 -5.4,30 -3.3,15.4 -1.7,9.2z",
  VA: "M834.7,265.2 l-0.2,2.8 -2.9,3.8 -0.4,4.6 0.5,3.4 -1.8,5 -2.2,1.9 -1.5,-4.6 0.4,-5.4 1.6,-4.2 0.7,-3.3 -0.1,-1.7z m-60.3,44.6 -38.6,5.6 -4.8,-0.1 -2.2,-0.3 -2.5,1.9 -7.3,0.1 -10.3,1.6 -6.7,0.6 4.1,-2.6 4.1,-2.3 v-2.1 l5.7,-7.3 4.1,-3.7 2.2,-2.5 3.6,4.3 3.8,0.9 2.7,-1 2,-1.5 2.4,1.2 4.6,-1.3 1.7,-4.4 2.4,0.7 3.2,-2.3 1.6,0.4 2.8,-3.2 0.2,-2.7 -0.8,-1.2 4.8,-10.5 1.8,-5.2 0.5,-4.7 0.7,-0.2 1.1,1.7 1.5,1.2 3.9,-0.2 1.7,-8.1 3,-0.6 0.8,-2.6 2.8,-2.2 1.1,-2.1 1.8,-4.3 0.1,-4.6 3.6,1.4 6.6,3.1 0.3,-5.2 3.4,1.2 -0.6,2.9 8.6,3.1 1.4,1.8 -0.8,3.3 -1.3,1.3 -0.5,1.7 0.5,2.4 2,1.3 3.9,1.4 2.9,1 4.9,0.9 2.2,2.1 3.2,0.4 0.9,1.2 -0.4,4.7 1.4,1.1 -0.5,1.9 1.2,0.8 -0.2,1.4 -2.7,-0.1 0.1,1.6 2.3,1.5 0.1,1.4 1.8,1.8 0.5,2.5 -2.6,1.4 1.6,1.5 5.8,-1.7 3.7,6.2z",
  VT: "M832.7,111.3 l2.4,6.5 0.8,5.3 -1,3.9 2.5,4.4 0.9,2.3 -0.7,2.6 3.3,1.5 2.9,10.8 v5.3 l11.5,-2.1 -1,-1.1 0.6,-1.9 0.2,-4.3 -1,-1.4 0.2,-4.7 0.8,-9.3 v-8.5 l-1.1,-1.8 v-1.6 l2.8,-1.1 3.5,-4.4 v-3.6 l-1.9,-2.7 -0.3,-5.79 -26.1,6.79z",
  WA: "M74.5,67.7 l-2.3,-4.3 -4.1,-0.7 -0.4,-2.4 -2.5,-0.6 -2.9,-0.5 -1.8,1 -2.3,-2.9 0.3,-2.9 2.7,-0.3 1.6,-4 -2.6,-1.1 0.2,-3.7 4.4,-0.6 -2.7,-2.7 -1.5,-7.1 0.6,-2.9 v-7.9 l-1.8,-3.2 2.3,-9.4 2.1,0.5 2.4,2.9 2.7,2.6 3.2,1.9 4.5,2.1 3.1,0.6 2.9,1.5 3.4,1 2.3,-0.2 v-2.4 l1.3,-1.1 2.1,-1.3 0.3,1.1 0.3,1.8 -2.3,0.5 -0.3,2.1 1.8,1.5 1.1,2.4 0.6,1.9 1.5,-0.2 0.2,-1.3 -1,-1.3 -0.5,-3.2 0.8,-1.8 -0.6,-1.5 v-2.6 l1.8,-3.6 -1.1,-2.6 -2.4,-4.8 0.3,-0.8 1.4,-0.8 4.4,1.5 9.7,2.7 8.6,1.9 20,5.7 23,5.7 15,3.49 -4.8,17.56 -4.5,20.83 -3.4,16.25 -0.4,9.18 v0 l-12.9,-3.72 -15.3,-3.47 -14.5,0.32 -1.1,-1.53 -5.7,2.09 -3.9,-0.42 -2.6,-1.79 -1.7,0.65 -4.15,-0.25 -1.72,-1.32 -5.16,-1.82 -1.18,-0.16 -4.8,-1.39 -1.92,1.65 -5.65,-0.25 -4.61,-3.35z m9.6,-55.4 2,-0.2 0.5,1.4 1.5,-1.6 h2.3 l0.8,1.5 -1.5,1.7 0.6,0.8 -0.7,2 -1.4,0.4 c0,0 -0.9,0.1 -0.9,-0.2 0,-0.3 1.5,-2.6 1.5,-2.6 l-1.7,-0.6 -0.3,1.5 -0.7,0.6 -1.5,-2.3z",
  WI: "M541.4,109.9 l2.9,0.5 2.9,-0.6 7.4,-3.2 2.9,-1.9 2.1,-0.8 1.9,1.5 -1.1,1.1 -1.9,3.1 -0.6,1.9 1,0.6 1.8,-1 1.1,-0.2 2.7,0.8 0.6,1.1 1.1,0.2 0.6,-1.1 4,5.3 8.2,1.2 8.2,2.2 2.6,1.1 12.3,2.6 1.6,2.3 3.6,1.2 1.7,10.2 1.6,1.4 1.5,0.9 -1.1,2.3 -1.8,1.6 -2.1,4.7 -1.3,2.4 0.2,1.8 1.5,0.3 1.1,-1.9 1.5,-0.8 0.8,-2.3 1.9,-1.8 2.7,-4 4.2,-6.3 0.8,-0.5 0.3,1 -0.2,2.3 -2.9,6.8 -2.7,5.7 -0.5,3.2 -0.6,2.6 0.8,1.3 -0.2,2.7 -1.9,2.4 -0.5,1.8 0.6,3.6 0.6,3.4 -1.5,2.6 -0.8,2.9 -1,3.1 1.1,2.4 0.6,6.1 1.6,4.5 -0.2,3 -15.9,1.8 -17.5,1 h-12.7 l-0.7,-1.5 -2.9,-0.4 -2.6,-1.3 -2.3,-3.7 -0.3,-3.6 2,-2.9 -0.5,-1.4 -2.1,-2.2 -0.8,-3.3 -0.6,-6.8 -2.1,-2.5 -7,-4.5 -3.8,-5.4 -3.4,-1 -2.2,-2.8 h-3.2 l-2.9,-3.3 -0.5,-6.5 0.1,-3.8 1.5,-3.1 -0.8,-3.2 -2.5,-2.8 1.8,-5.4 5.2,-3.8 1.6,-1.9 -0.2,-8.1 0.2,-2.8 2.4,-2.8z",
  WV: "M758.9,254.3 l5.8,-6 2.6,-0.8 1.6,-1.5 1.5,-2.2 1.1,0.3 3.1,-0.2 4.6,-3.6 1.5,-0.5 1.3,1 2.6,1.2 3,3 -0.4,4.3 -5.4,-2.6 -4.8,-1.8 -0.1,5.9 -2.6,5.7 -2.9,2.4 -0.8,2.3 -3,0.5 -1.7,8.1 -2.8,0.2 -1.1,-1 -1.2,-2 -2.2,0.5 -0.5,5.1 -1.8,5.1 -5,11 0.9,1.4 -0.1,2 -2.2,2.5 -1.6,-0.4 -3.1,2.3 -2.8,-0.8 -1.8,4.9 -3.8,1 -2.5,-1.3 -2.5,1.9 -2.3,0.7 -3.2,-0.8 -3.8,-4.5 -3.5,-2.2 -2.5,-2.5 -2.9,-3.7 -0.5,-2.3 -2.8,-1.7 -0.6,-1.3 -0.2,-5.6 0.3,0.1 2.4,-0.2 1.8,-1 v-2.2 l1.7,-1.5 0.1,-5.2 0.9,-3.6 1.1,-0.7 0.4,0.3 1,1.1 1.7,0.5 1.1,-1.3 -1,-3.1 v-1.6 l3.1,-4.6 1.2,-1.3 2,0.5 2.6,-1.8 3.1,-3.4 2.4,-4.1 0.2,-5.6 0.5,-4.8 v-4.9 l-1.1,-3 0.9,-1.3 0.8,-0.7 4.3,19.3 4.3,-0.8 11.2,-1.3z",
  WY: "M353,161.9 l-1.5,25.4 -4.4,44 -2.7,-0.3 -83.3,-9.1 -27.9,-3 2,-12 6.9,-41 3.8,-24.2 1.3,-11.2 48.2,7 59.1,6.5z",
  DC: "M801.8,253.8 l-1.1-1.6 -1-0.8 1.1-1.6 2.2,1.5z",
};
const STATE_NAME_BY_CODE = Object.fromEntries(Object.entries(STATE_ABBR).map(([name, code]) => [code, name]));
// Sold-price confidence — designed to get sharper over time, not stay a
// fixed rule forever. Below a real sample size for that make, everything
// just gets checked against a broad, generic plausibility band (a sold
// price wildly above or below asking is the clearest sign of a bad entry).
// Once there's enough real same-make sold data, new entries get judged
// against the make's own actual historical spread instead — a genuinely
// better bar than a generic rule, and it keeps improving as more real
// sales come in.
const SOLD_CONFIDENCE_MIN_SAMPLE = 3;
function computeSaleConfidence(listing, allSoldWithPrice) {
  if (!listing.sold_price || !listing.price) return null;
  const ratio = listing.sold_price / listing.price;
  const withinBasicBand = ratio >= 0.4 && ratio <= 1.5;

  const sameMakeSales = allSoldWithPrice.filter((l) => l.make === listing.make && l.id !== listing.id);
  if (sameMakeSales.length >= SOLD_CONFIDENCE_MIN_SAMPLE) {
    const ratios = sameMakeSales.map((l) => l.sold_price / l.price);
    const avg = ratios.reduce((a, b) => a + b, 0) / ratios.length;
    const stdDev = Math.sqrt(ratios.reduce((s, r) => s + Math.pow(r - avg, 2), 0) / ratios.length) || 0.01;
    const deviation = Math.abs(ratio - avg);
    if (deviation <= stdDev) return "High";
    if (deviation <= stdDev * 2) return "Medium";
    return "Low";
  }
  // Not enough same-make history yet — the generic band is all there is to judge against.
  return withinBasicBand ? "Medium" : "Low";
}

function CoverageMap({ coveredStates }) {
  const [hovered, setHovered] = useState(null);
  const covered = new Set(Object.values(STATE_ABBR).filter((code) => coveredStates.has(STATE_NAME_BY_CODE[code])));
  return (
    <div>
      <svg viewBox="0 0 959 593" style={{ width: "100%", height: "auto" }}>
        <title>US regional labor data coverage</title>
        {Object.entries(US_STATE_PATHS).map(([code, d]) => (
          <path
            key={code}
            d={d}
            fill={covered.has(code) ? C.green : "#D8D5CC"}
            stroke="#fff"
            strokeWidth={1}
            style={{ cursor: "pointer", transition: "opacity 120ms" }}
            onMouseEnter={() => setHovered(code)}
            onMouseLeave={() => setHovered(null)}
            opacity={hovered === code ? 0.75 : 1}
          />
        ))}
        {/* DC — a circle, not a state-shaped path, same as the source data */}
        <circle
          cx={801.3} cy={251.8} r={5}
          fill={covered.has("DC") ? C.green : "#D8D5CC"}
          stroke="#fff" strokeWidth={1.5}
          style={{ cursor: "pointer" }}
          onMouseEnter={() => setHovered("DC")}
          onMouseLeave={() => setHovered(null)}
          opacity={hovered === "DC" ? 0.75 : 1}
        />
      </svg>
      <div style={{ display: "flex", gap: 16, marginTop: 10, fontSize: 12, color: C.steel, alignItems: "center", flexWrap: "wrap" }}>
        <span style={{ display: "flex", alignItems: "center", gap: 5 }}><span style={{ width: 10, height: 10, background: C.green, display: "inline-block", borderRadius: 2 }} /> Real data</span>
        <span style={{ display: "flex", alignItems: "center", gap: 5 }}><span style={{ width: 10, height: 10, background: "#D8D5CC", display: "inline-block", borderRadius: 2 }} /> National average fallback</span>
        {hovered && <span style={{ fontWeight: 600, color: C.ink, marginLeft: "auto" }}>{STATE_NAME_BY_CODE[hovered]} — {covered.has(hovered) ? "Real data" : "Fallback"}</span>}
      </div>
    </div>
  );
}
// Compact inline detail card for a listing — used on the reports queue so
// an admin can judge a report without navigating away (the link never
// worked well as a review flow; the actual details are what's needed).
function ListingSnippet({ listing }) {
  if (!listing) return <div style={{ fontSize: 12.5, color: C.steel, fontStyle: "italic" }}>Listing not found (may have been deleted).</div>;
  return (
    <div style={{ background: "#FAFAF6", border: `1px solid ${C.line}`, borderRadius: 6, padding: 12, marginTop: 6 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 8 }}>
        <div style={{ fontFamily: FONT_HEAD, fontSize: 14.5, color: C.ink }}>{listing.year} {listing.make} {listing.model} {listing.trim}</div>
        <div style={{ fontFamily: FONT_HEAD, fontWeight: 700, fontSize: 16, color: C.ink }}>{fmtPrice(listing.price)}</div>
      </div>
      <div style={{ fontSize: 12, color: C.steel, marginTop: 4 }}>{fmtMiles(listing.mileage)} · {listing.city}, {stateAbbr(listing.state)} · {listing.condition} · {listing.seller}</div>
      <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
        <CredibilityDot credibility={listing.credibility} />
        {listing.verified && <Badge tone="verified">Verified</Badge>}
        {listing.featured && <Badge tone="yellow">Featured</Badge>}
        <FairnessBadge fairness={listing.fairness} />
      </div>
      <div style={{ fontSize: 12, color: "var(--foreground)", marginTop: 8, lineHeight: 1.5 }}>{listing.desc}</div>
    </div>
  );
}

const TH = { textAlign: "left", padding: "8px 10px", fontSize: 11.5, color: C.steel, borderBottom: `1px solid ${C.line}`, whiteSpace: "nowrap" };
const TD = { padding: "8px 10px", fontSize: 12.5, color: C.ink, borderBottom: `1px solid ${C.line}`, whiteSpace: "nowrap" };

// Real click-to-sort column headers — every sortable column uses this,
// consistently, across every admin table. Click once for ascending, click
// the same column again to flip to descending.
function SortableTH({ label, sortKey, sort, setSort }) {
  const active = sort.key === sortKey;
  const toggle = () => setSort(active ? { key: sortKey, dir: sort.dir === "asc" ? "desc" : "asc" } : { key: sortKey, dir: "asc" });
  return (
    <th onClick={toggle} style={{ ...TH, cursor: "pointer", userSelect: "none", color: active ? C.ink : C.steel, fontWeight: active ? 700 : 400 }}>
      {label}{active && <span style={{ marginLeft: 3 }}>{sort.dir === "asc" ? "▲" : "▼"}</span>}
    </th>
  );
}
// accessors maps a sortKey to a function pulling the comparable value off a
// row — needed for anything that isn't a plain field (credibility level,
// price-diff %, days-to-sell, etc.).
function sortRows(rows, sort, accessors = {}) {
  const getVal = accessors[sort.key] || ((r) => r[sort.key]);
  const sorted = [...rows].sort((a, b) => {
    const av = getVal(a), bv = getVal(b);
    if (typeof av === "string" || typeof bv === "string") return String(av ?? "").localeCompare(String(bv ?? ""));
    return (av ?? 0) - (bv ?? 0);
  });
  return sort.dir === "desc" ? sorted.reverse() : sorted;
}

function AdminPage() {
  const { secret } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get("tab") || "overview";
  const setTab = (t) => setSearchParams({ tab: t }, { replace: true });
  const [status, setStatus] = useState("checking"); // checking | denied | ready
  const [listings, setListings] = useState([]);
  const [reports, setReports] = useState([]);
  const [quizResponses, setQuizResponses] = useState([]);
  const [valuations, setValuations] = useState([]);
  const [soldListings, setSoldListings] = useState([]);
  const [stateRates, setStateRates] = useState([]);
  const [listingSort, setListingSort] = useState({ key: "created_at", dir: "desc" });
  const [xrefRowDim, setXrefRowDim] = useState("body");
  const [xrefColDim, setXrefColDim] = useState("state");
  const [listingSearch, setListingSearch] = useState("");
  const [valSort, setValSort] = useState({ key: "created_at", dir: "desc" });
  const [soldSort, setSoldSort] = useState({ key: "sold_at", dir: "desc" });
  const [quizSort, setQuizSort] = useState({ key: "created_at", dir: "desc" });
  const [manageLinkIds, setManageLinkIds] = useState(new Set());
  const [deletedListings, setDeletedListings] = useState([]);
  const [trendPeriod, setTrendPeriod] = useState("weekly");
  const [attributionEvents, setAttributionEvents] = useState([]);
  const [sessionPage, setSessionPage] = useState(0);
  const [qrSubTab, setQrSubTab] = useState("all");

  useEffect(() => {
    (async () => {
      const [reportsRes, quizRes, valRes, soldRes, listingsRes, ratesRes, mlRes, trashRes, attrRes] = await Promise.all([
        supabase.rpc("admin_get_reports", { p_secret: secret }),
        supabase.rpc("admin_get_quiz_responses", { p_secret: secret }),
        supabase.rpc("admin_get_valuations", { p_secret: secret }),
        supabase.rpc("admin_get_sold_listings", { p_secret: secret }),
        supabase.from("listings").select(LISTING_COLUMNS).is("deleted_at", null),
        supabase.from("state_labor_rates").select("state,median_annual_wage,multiplier"),
        supabase.rpc("admin_get_manage_link_ids", { p_secret: secret }),
        supabase.rpc("admin_get_deleted_listings", { p_secret: secret }),
        supabase.rpc("admin_get_attribution_events", { p_secret: secret }),
      ]);
      if (reportsRes.error || quizRes.error || valRes.error || soldRes.error) { setStatus("denied"); return; }
      setReports(reportsRes.data || []);
      setQuizResponses(quizRes.data || []);
      setValuations(valRes.data || []);
      setSoldListings((soldRes.data || []).map(rowToListing));
      setListings((listingsRes.data || []).map(rowToListing));
      setStateRates(ratesRes.data || []);
      setManageLinkIds(new Set((mlRes.data || []).map((r) => r.id)));
      setDeletedListings((trashRes.data || []).map(rowToListing));
      setAttributionEvents(attrRes.data || []);
      setStatus("ready");
    })();
  }, [secret]);

  const updateReportStatus = async (reportId, newStatus) => {
    setReports(reports.map((r) => (r.id === reportId ? { ...r, status: newStatus } : r))); // optimistic
    const { error } = await supabase.rpc("admin_update_report_status", { p_secret: secret, p_report_id: reportId, p_status: newStatus });
    if (error) console.error("report status update failed:", error.message);
  };
  // Two real outcomes for a report, not just one generic "Resolved" — this
  // is what actually keeps the inbox meaningful once it has history: a
  // report that turned out fine vs. one that led to removing a real bad
  // listing are different things worth being able to tell apart later.
  const resolveNotSpam = (reportId) => updateReportStatus(reportId, "Resolved - No Issue");
  const resolveSpam = async (report) => {
    if (!window.confirm("Mark as spam and remove this listing? This can't be undone.")) return;
    const { error } = await supabase.rpc("admin_delete_listing", { p_secret: secret, p_id: report.listing_id });
    if (error) { console.error("admin delete failed:", error.message); return; }
    setListings(listings.filter((l) => l.id !== report.listing_id));
    updateReportStatus(report.id, "Resolved - Spam");
  };

  const deleteListing = async (id, fromReportId = null) => {
    const hasLink = manageLinkIds.has(id);
    const msg = hasLink
      ? "This listing has an active seller manage-link. Removing it won't notify the seller — their link will just silently stop working. It'll sit in Trash for 14 days before being gone for good. Continue?"
      : "Move this listing to Trash? It stays recoverable for 14 days, then gets purged automatically.";
    if (!window.confirm(msg)) return;
    const { error } = await supabase.rpc("admin_delete_listing", { p_secret: secret, p_id: id });
    if (error) { console.error("admin delete failed:", error.message); return; }
    const moved = listings.find((l) => l.id === id);
    setListings(listings.filter((l) => l.id !== id));
    if (moved) setDeletedListings([{ ...moved, deleted_at: new Date().toISOString() }, ...deletedListings]);
    if (fromReportId) updateReportStatus(fromReportId, "Resolved - Spam");
  };

  const restoreListing = async (id) => {
    const { error } = await supabase.rpc("admin_restore_listing", { p_secret: secret, p_id: id });
    if (error) { console.error("restore failed:", error.message); return; }
    const restored = deletedListings.find((l) => l.id === id);
    setDeletedListings(deletedListings.filter((l) => l.id !== id));
    if (restored) setListings([{ ...restored, deleted_at: null }, ...listings]);
  };

  const purgeListing = async (id) => {
    if (!window.confirm("Permanently delete this right now? This skips the rest of the 14-day window and can't be undone.")) return;
    const { error } = await supabase.rpc("admin_purge_listing", { p_secret: secret, p_id: id });
    if (error) { console.error("purge failed:", error.message); return; }
    setDeletedListings(deletedListings.filter((l) => l.id !== id));
  };

  if (status === "checking") return <div style={{ textAlign: "center", padding: "80px 20px", color: C.steel }}>Checking access…</div>;
  if (status === "denied") return (
    <div style={{ maxWidth: 420, margin: "0 auto", padding: "80px 20px", textAlign: "center" }}>
      <div style={{ fontFamily: FONT_HEAD, fontSize: 20, color: C.ink }}>Access denied</div>
      <p style={{ color: C.steel, fontSize: 13.5, marginTop: 8 }}>This link isn't valid, or doesn't have admin access.</p>
    </div>
  );

  const withFairness = listings.map((l) => ({ ...l, fairness: estimateFairness(l, listings) }));
  const withCred = withFairness.map((l) => ({ ...l, credibility: computeCredibility(l, withFairness) }));

  // ----- Overview computations -----
  const soldCount = listings.filter((l) => l.status === "sold").length;
  const expiredCount = listings.filter((l) => l.status === "active" && getExpiryInfo(l).expired).length;
  const activeCount = listings.filter((l) => l.status === "active" && !getExpiryInfo(l).expired).length;
  const credCounts = { green: 0, yellow: 0, red: 0 };
  withCred.forEach((l) => { if (credCounts[l.credibility?.level] !== undefined) credCounts[l.credibility.level]++; });
  const byState = {};
  listings.forEach((l) => { byState[l.state] = (byState[l.state] || 0) + 1; });
  const stateEntries = Object.entries(byState).sort((a, b) => b[1] - a[1]);
  const maxStateCount = stateEntries.length ? stateEntries[0][1] : 1;
  const archetypeCounts = {};
  quizResponses.forEach((r) => { archetypeCounts[r.archetype] = (archetypeCounts[r.archetype] || 0) + 1; });
  const archetypeEntries = Object.entries(archetypeCounts).sort((a, b) => b[1] - a[1]);
  const maxArchetypeCount = archetypeEntries.length ? archetypeEntries[0][1] : 1;
  const avgEstimate = valuations.length ? Math.round(valuations.reduce((s, v) => s + (v.estimate || 0), 0) / valuations.length) : 0;

  // ----- Listings tab sort -----
  const valuationAccessors = {
    created_at: (v) => new Date(v.created_at).getTime(),
    car: (v) => `${v.year} ${v.make} ${v.model}`,
    mileage: (v) => v.mileage,
    condition: (v) => v.condition || "",
    state: (v) => v.state || "",
    originalPrice: (v) => v.originalPrice || 0,
    estimate: (v) => v.estimate || 0,
    confidence: (v) => v.confidence || "",
  };
  const sortedValuations = sortRows(valuations, valSort, valuationAccessors);
  const CRED_SORT_WEIGHT = { red: 0, yellow: 1, green: 2 };
  const listingAccessors = {
    car: (l) => `${l.year} ${l.make} ${l.model}`,
    price: (l) => l.price,
    mileage: (l) => l.mileage,
    state: (l) => l.state,
    status: (l) => (l.status === "sold" ? "Sold" : getExpiryInfo(l).expired ? "Expired" : "Active"),
    credibility: (l) => CRED_SORT_WEIGHT[l.credibility?.level] ?? 3,
    manage_link: (l) => (manageLinkIds.has(l.id) ? 1 : 0),
    created_at: (l) => new Date(l.created_at).getTime(),
  };
  const sortedListings = sortRows(withCred, listingSort, listingAccessors);
  const filteredListings = listingSearch.trim()
    ? sortedListings.filter((l) => `${l.make} ${l.model} ${l.city}`.toLowerCase().includes(listingSearch.trim().toLowerCase()))
    : sortedListings;

  // ----- Coverage tracker -----
  const coveredStates = new Set(stateRates.map((r) => r.state));
  const missingStates = US_STATES.filter((s) => !coveredStates.has(s));
  const coveredMakes = Object.keys(BRAND_REPAIR_COST);
  const missingMakes = POPULAR_MAKES.filter((m) => !coveredMakes.includes(m));

  // ----- Sold-price averages by make (only where a real sold price was reported) -----
  const soldWithPrice = soldListings.filter((l) => l.sold_price);
  const soldWithConfidence = soldWithPrice.map((l) => ({ ...l, confidence: computeSaleConfidence(l, soldWithPrice) }));
  const soldIncludedInAverages = soldWithConfidence.filter((l) => l.confidence !== "Low" || l.sold_confidence_override);
  const soldNeedingReview = soldWithConfidence.filter((l) => l.confidence === "Low" && !l.sold_confidence_override);
  const soldByMake = {};
  soldIncludedInAverages.forEach((l) => {
    if (!soldByMake[l.make]) soldByMake[l.make] = [];
    soldByMake[l.make].push(((l.sold_price - l.price) / l.price) * 100);
  });
  const soldByMakeEntries = Object.entries(soldByMake)
    .map(([make, diffs]) => ({ make, count: diffs.length, avgPct: Math.round(diffs.reduce((s, d) => s + d, 0) / diffs.length) }))
    .sort((a, b) => b.avgPct - a.avgPct);

  const setSoldOverride = async (id, override) => {
    setSoldListings(soldListings.map((l) => (l.id === id ? { ...l, sold_confidence_override: override } : l)));
    const { error } = await supabase.rpc("admin_set_sold_confidence_override", { p_secret: secret, p_id: id, p_override: override });
    if (error) console.error("sold confidence override failed:", error.message);
  };
  const clearSoldPrice = async (id) => {
    if (!window.confirm("Clear this reported sold price? The listing stays marked sold, just without a price.")) return;
    setSoldListings(soldListings.map((l) => (l.id === id ? { ...l, sold_price: null, sold_confidence_override: false } : l)));
    const { error } = await supabase.rpc("admin_clear_sold_price", { p_secret: secret, p_id: id });
    if (error) console.error("clear sold price failed:", error.message);
  };


  // ----- Cross-reference tool -----
  // Real pivot table — pick any two dimensions, see a count matrix. This is
  // what "cross-reference" should have meant from the start; a single
  // filter dropdown pair wasn't actually cross-referencing anything.
  const XREF_DIMENSIONS = { make: "Make", body: "Body type", state: "State", condition: "Condition" };
  const xrefRowValues = [...new Set(listings.map((l) => l[xrefRowDim]))].filter(Boolean).sort().slice(0, 12);
  const xrefColValues = [...new Set(listings.map((l) => l[xrefColDim]))].filter(Boolean).sort().slice(0, 8);
  const xrefMatrix = xrefRowValues.map((rv) => xrefColValues.map((cv) => listings.filter((l) => l[xrefRowDim] === rv && l[xrefColDim] === cv).length));
  const xrefMax = Math.max(1, ...xrefMatrix.flat());
  // Same two dimensions, average price instead of count — worth having
  // alongside the count matrix since "how many" and "how much" tell
  // different stories over the same breakdown.
  const xrefPriceMatrix = xrefRowValues.map((rv) => xrefColValues.map((cv) => {
    const matches = listings.filter((l) => l[xrefRowDim] === rv && l[xrefColDim] === cv);
    return matches.length ? Math.round(matches.reduce((s, l) => s + l.price, 0) / matches.length) : null;
  }));
  const xrefPriceValues = xrefPriceMatrix.flat().filter((v) => v != null);
  const xrefPriceMin = xrefPriceValues.length ? Math.min(...xrefPriceValues) : 0;
  const xrefPriceMax = xrefPriceValues.length ? Math.max(...xrefPriceValues) : 1;

  const pendingReports = reports.filter((r) => !r.status || r.status === "New");
  const resolvedNoIssue = reports.filter((r) => r.status === "Resolved - No Issue" || r.status === "Resolved"); // old generic "Resolved" from before this redesign lands here
  const resolvedSpam = reports.filter((r) => r.status === "Resolved - Spam");
  // ----- Weekly/monthly/yearly trends — aggregate only, by design. Every
  // number here is a count or an average within a time bucket, never a row
  // that could identify a specific seller or buyer — same discipline this
  // whole dashboard should hold going forward as more data products get
  // built on top of it.
  function getPeriodBucket(iso, period) {
    const d = new Date(iso);
    if (period === "yearly") { const key = `${d.getFullYear()}`; return { key, label: key }; }
    if (period === "monthly") { const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; return { key, label: d.toLocaleString("en-US", { month: "short", year: "numeric" }) }; }
    const day = d.getDay();
    const monday = new Date(d);
    monday.setHours(0, 0, 0, 0);
    monday.setDate(d.getDate() + ((day === 0 ? -6 : 1) - day));
    const key = monday.toISOString().slice(0, 10);
    return { key, label: `Week of ${String(monday.getMonth() + 1).padStart(2, "0")}/${String(monday.getDate()).padStart(2, "0")}` };
  }
  const trendMap = {};
  const addToTrend = (iso, field) => {
    if (!iso) return;
    const { key, label } = getPeriodBucket(iso, trendPeriod);
    if (!trendMap[key]) trendMap[key] = { key, label, newListings: 0, quiz: 0, valuations: 0, sold: 0, soldDiffs: [] };
    trendMap[key][field]++;
  };
  listings.forEach((l) => addToTrend(l.created_at, "newListings"));
  quizResponses.forEach((r) => addToTrend(r.created_at, "quiz"));
  valuations.forEach((v) => addToTrend(v.created_at, "valuations"));
  soldListings.forEach((l) => addToTrend(l.sold_at, "sold"));
  soldIncludedInAverages.forEach((l) => {
    if (!l.sold_at) return;
    const { key } = getPeriodBucket(l.sold_at, trendPeriod);
    if (trendMap[key]) trendMap[key].soldDiffs.push(((l.sold_price - l.price) / l.price) * 100);
  });
  const trendRows = Object.values(trendMap).sort((a, b) => b.key.localeCompare(a.key)).slice(0, 12);

  // ----- QR/flyer attribution breakdown — aggregate counts only, grouped by
  // source tag and by what action (if any) followed the landing. -----
  // qrSubTab narrows every computation below to one campaign at a time
  // ("all" keeps the original combined view) — this is what powers the
  // per-source tabs (Key West, Rockledge, etc.) on the QR results page.
  const qrFilteredAttributionEvents = qrSubTab === "all" ? attributionEvents : attributionEvents.filter((e) => e.payload?.src === qrSubTab);
  const qrFilteredValuations = qrSubTab === "all" ? valuations : valuations.filter((v) => v.source === qrSubTab);
  const qrFilteredQuizResponses = qrSubTab === "all" ? quizResponses : quizResponses.filter((r) => r.source === qrSubTab);
  const qrFilteredListings = qrSubTab === "all" ? listings : listings.filter((l) => l.source === qrSubTab);

  const attributionBySource = {};
  qrFilteredAttributionEvents.forEach((e) => {
    const src = e.payload?.src;
    if (!src) return;
    if (!attributionBySource[src]) attributionBySource[src] = { landings: 0, valuations: 0, quizzes: 0, listingViews: 0, other: 0 };
    if (e.type === "qr_landing") attributionBySource[src].landings++;
    else if (e.type === "valuation_submitted") attributionBySource[src].valuations++;
    else if (e.type === "quiz_complete") attributionBySource[src].quizzes++;
    else if (e.type === "listing_view") attributionBySource[src].listingViews++;
    else attributionBySource[src].other++;
  });
  const attributionEntries = Object.entries(attributionBySource).sort((a, b) => b[1].landings - a[1].landings);
  // Known campaigns with zero traffic yet still get a real tab (see QR_SOURCES
  // above) — this just makes sure "0 landings" shows instead of the tab
  // disappearing entirely for a flyer that's up but hasn't been scanned yet.
  // Always computed from the full (unfiltered) event set, purely so each
  // sub-tab button can show its own landing count regardless of which
  // sub-tab is currently selected.
  const attributionBySourceAll = {};
  attributionEvents.forEach((e) => {
    const src = e.payload?.src;
    if (!src || e.type !== "qr_landing") return;
    attributionBySourceAll[src] = (attributionBySourceAll[src] || 0) + 1;
  });

  // Chart data — three angles on the same QR traffic, aggregate only.
  const qrTotals = Object.values(attributionBySource).reduce((acc, c) => ({
    landings: acc.landings + c.landings, valuations: acc.valuations + c.valuations,
    quizzes: acc.quizzes + c.quizzes, listingViews: acc.listingViews + c.listingViews, other: acc.other + c.other,
  }), { landings: 0, valuations: 0, quizzes: 0, listingViews: 0, other: 0 });
  const qrActionBreakdown = [
    { label: "Valuations", value: qrTotals.valuations },
    { label: "Quiz done", value: qrTotals.quizzes },
    { label: "Listings viewed", value: qrTotals.listingViews },
    { label: "Other", value: qrTotals.other },
  ];
  const qrArchetypeCounts = {};
  qrFilteredQuizResponses.forEach((r) => { if (r.source) qrArchetypeCounts[r.archetype] = (qrArchetypeCounts[r.archetype] || 0) + 1; });
  const qrArchetypeChart = Object.entries(qrArchetypeCounts).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);

  // Per-session breakdown — the actual "individual visitor" view. Grouped
  // by the anonymous session_id, combining their valuation(s), quiz
  // result(s), listing(s) posted, and listings they viewed. No name, no
  // contact info — just a consistent anonymous id tying one visit's
  // actions together.
  const sessionMap = {};
  const ensureSession = (sessionId, src) => {
    if (!sessionId) return null;
    if (!sessionMap[sessionId]) sessionMap[sessionId] = { sessionId, src, valuations: [], quizzes: [], listings: [], listingViews: [], firstSeen: null };
    return sessionMap[sessionId];
  };
  qrFilteredValuations.forEach((v) => { const s = ensureSession(v.session_id, v.source); if (s) { s.valuations.push(v); if (!s.firstSeen || v.created_at < s.firstSeen) s.firstSeen = v.created_at; } });
  qrFilteredQuizResponses.forEach((r) => { const s = ensureSession(r.session_id, r.source); if (s) { s.quizzes.push(r); if (!s.firstSeen || r.created_at < s.firstSeen) s.firstSeen = r.created_at; } });
  qrFilteredListings.forEach((l) => { const s = ensureSession(l.session_id, l.source); if (s) { s.listings.push(l); if (!s.firstSeen || l.created_at < s.firstSeen) s.firstSeen = l.created_at; } });
  qrFilteredAttributionEvents.forEach((e) => {
    const sid = e.payload?.session_id;
    if (!sid || e.type !== "listing_view") return;
    const s = ensureSession(sid, e.payload?.src);
    if (s) { s.listingViews.push(e); if (!s.firstSeen || e.created_at < s.firstSeen) s.firstSeen = e.created_at; }
  });
  const sessionEntries = Object.values(sessionMap)
    .sort((a, b) => new Date(a.firstSeen || 0) - new Date(b.firstSeen || 0)) // oldest first, to assign stable ref numbers
    .map((s, i) => ({ ...s, refNum: i + 1 }))
    .reverse(); // then flip to show newest first, ref numbers stay attached
  const SESSIONS_PER_PAGE = 10;
  const sessionPageCount = Math.max(1, Math.ceil(sessionEntries.length / SESSIONS_PER_PAGE));
  const sessionPageClamped = Math.min(sessionPage, sessionPageCount - 1);
  const sessionPageRows = sessionEntries.slice(sessionPageClamped * SESSIONS_PER_PAGE, sessionPageClamped * SESSIONS_PER_PAGE + SESSIONS_PER_PAGE);

  const TABS = [
    { key: "overview", label: "Overview" },
    { key: "trends", label: "Trends" },
    { key: "listings", label: `Listings (${listings.length})` },
    { key: "quiz", label: `Quiz (${quizResponses.length})` },
    { key: "valuations", label: `Valuations (${valuations.length})` },
    { key: "sold", label: `Sold analytics (${soldListings.length})` },
    { key: "coverage", label: "Data coverage" },
    { key: "xref", label: "Cross-reference" },
    { key: "reports", label: `Reports (${pendingReports.length})` },
    { key: "qr", label: "QR results" },
    { key: "trash", label: `Trash (${deletedListings.length})` },
    { key: "lot", label: "partsLOT & Garage" },
  ];

  return (
    <div style={{ maxWidth: 1120, margin: "0 auto", padding: "32px 20px 60px" }}>
      <div style={{ textAlign: "center", marginBottom: 20 }}>
        <div style={{ fontFamily: FONT_HEAD, fontSize: 24, color: C.ink, marginBottom: 12 }}>Admin dashboard</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
          <button onClick={() => setTab("listings")} style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 12.5, padding: "6px 12px", borderRadius: 20, border: `1px solid ${C.line}`, background: "#fff", cursor: "pointer", color: C.ink }}>
            <strong>{listings.length}</strong> listings
            <span style={{ display: "flex", gap: 3, marginLeft: 2 }}>
              <span title="No issues" style={{ width: 7, height: 7, borderRadius: "50%", background: C.green, display: "inline-block" }} />
              <span title="Worth a look" style={{ width: 7, height: 7, borderRadius: "50%", background: "#E0B33C", display: "inline-block" }} />
              <span title="Flagged" style={{ width: 7, height: 7, borderRadius: "50%", background: "var(--bad-foreground)", display: "inline-block" }} />
            </span>
          </button>
          <button onClick={() => setTab("quiz")} style={{ fontSize: 12.5, padding: "6px 12px", borderRadius: 20, border: `1px solid ${C.line}`, background: "#fff", cursor: "pointer", color: C.ink }}><strong>{quizResponses.length}</strong> quiz completions</button>
          <button onClick={() => setTab("valuations")} style={{ fontSize: 12.5, padding: "6px 12px", borderRadius: 20, border: `1px solid ${C.line}`, background: "#fff", cursor: "pointer", color: C.ink }}><strong>{valuations.length}</strong> valuations</button>
          <button onClick={() => setTab("reports")} style={{ fontSize: 12.5, padding: "6px 12px", borderRadius: 20, border: pendingReports.length > 0 ? "none" : `1px solid ${C.line}`, background: pendingReports.length > 0 ? "var(--bad)" : "#fff", cursor: "pointer", color: pendingReports.length > 0 ? "var(--bad-foreground)" : C.ink, fontWeight: pendingReports.length > 0 ? 600 : 400 }}><strong>{pendingReports.length}</strong> pending report{pendingReports.length === 1 ? "" : "s"}</button>
        </div>
      </div>

      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 22, borderBottom: `1px solid ${C.line}`, paddingBottom: 12 }}>
        {TABS.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)} style={{
            fontSize: 12.5, padding: "7px 12px", borderRadius: 4, cursor: "pointer",
            border: tab === t.key ? "none" : `1px solid ${C.line}`,
            background: tab === t.key ? C.ink : "#fff", color: tab === t.key ? "#fff" : C.ink, fontWeight: tab === t.key ? 600 : 400,
          }}>{t.label}</button>
        ))}
      </div>

      {tab === "lot" && <LotAdminPanel secret={secret} />}

      {tab === "overview" && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16 }}>
          <AdminSection title={`Listing lifecycle (${listings.length} total)`}>
            <div style={{ display: "flex", gap: 24 }}>
              <div><div style={{ fontFamily: FONT_HEAD, fontSize: 24, color: C.green }}>{activeCount}</div><div style={{ fontSize: 12, color: C.steel }}>Active</div></div>
              <div><div style={{ fontFamily: FONT_HEAD, fontSize: 24, color: C.steel }}>{expiredCount}</div><div style={{ fontSize: 12, color: C.steel }}>Expired</div></div>
              <div><div style={{ fontFamily: FONT_HEAD, fontSize: 24, color: C.ink }}>{soldCount}</div><div style={{ fontSize: 12, color: C.steel }}>Sold</div></div>
            </div>
          </AdminSection>

          <AdminSection title="Credibility distribution">
            <SimpleBarRow label="No issues detected" value={credCounts.green} max={listings.length} />
            <SimpleBarRow label="Worth a closer look" value={credCounts.yellow} max={listings.length} />
            <SimpleBarRow label="Flagged" value={credCounts.red} max={listings.length} />
          </AdminSection>

          <AdminSection title="valueLOT submissions">
            <div style={{ fontSize: 13.5, color: C.ink }}>Average estimate: <strong>{fmtPrice(avgEstimate)}</strong></div>
            <div style={{ fontSize: 12, color: C.steel, marginTop: 4 }}>{valuations.length} total submissions</div>
          </AdminSection>

          <AdminSection title="Quiz results" span="full">
            {archetypeEntries.length === 0 ? <div style={{ fontSize: 13, color: C.steel }}>No quiz completions yet.</div> :
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "4px 24px" }}>
                {archetypeEntries.map(([name, count]) => <SimpleBarRow key={name} label={name} value={count} max={maxArchetypeCount} />)}
              </div>}
          </AdminSection>

          <AdminSection title="Listings by state" span="full">
            {stateEntries.length === 0 ? <div style={{ fontSize: 13, color: C.steel }}>No listings yet.</div> :
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "4px 24px" }}>
                {stateEntries.map(([state, count]) => <SimpleBarRow key={state} label={state} value={count} max={maxStateCount} />)}
              </div>}
          </AdminSection>
        </div>
      )}

      {tab === "trends" && (
        <AdminSection title="Trends" span="full">
          <div style={{ display: "flex", gap: 6, marginBottom: 14 }}>
            {[{ k: "weekly", l: "Weekly" }, { k: "monthly", l: "Monthly" }, { k: "yearly", l: "Yearly" }].map((p) => (
              <button key={p.k} onClick={() => setTrendPeriod(p.k)} style={{ fontSize: 12, padding: "6px 14px", borderRadius: 4, cursor: "pointer", border: trendPeriod === p.k ? "none" : `1px solid ${C.line}`, background: trendPeriod === p.k ? C.yellow : "#fff", fontWeight: trendPeriod === p.k ? 600 : 400 }}>{p.l}</button>
            ))}
          </div>
          {trendRows.length === 0 ? <div style={{ fontSize: 13, color: C.steel }}>Not enough data yet to show trends.</div> : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead><tr>{["Period", "New listings", "Quiz completions", "Valuations", "Sold", "Avg sold vs. asking"].map((h) => <th key={h} style={TH}>{h}</th>)}</tr></thead>
                <tbody>
                  {trendRows.map((row) => {
                    const avgDiff = row.soldDiffs.length ? Math.round(row.soldDiffs.reduce((s, d) => s + d, 0) / row.soldDiffs.length) : null;
                    return (
                      <tr key={row.key}>
                        <td style={{ ...TD, fontWeight: 600 }}>{row.label}</td>
                        <td style={TD}>{row.newListings}</td>
                        <td style={TD}>{row.quiz}</td>
                        <td style={TD}>{row.valuations}</td>
                        <td style={TD}>{row.sold}</td>
                        <td style={{ ...TD, color: avgDiff == null ? C.steel : avgDiff < 0 ? "var(--bad-foreground)" : C.green }}>{avgDiff == null ? "—" : `${avgDiff > 0 ? "+" : ""}${avgDiff}%`}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </AdminSection>
      )}

      {tab === "qr" && (
        <div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 16 }}>
            <button onClick={() => { setQrSubTab("all"); setSessionPage(0); }} style={{
              fontSize: 12, padding: "6px 12px", borderRadius: 20, cursor: "pointer",
              border: qrSubTab === "all" ? "none" : `1px solid ${C.line}`,
              background: qrSubTab === "all" ? C.ink : "#fff", color: qrSubTab === "all" ? "#fff" : C.ink, fontWeight: qrSubTab === "all" ? 600 : 400,
            }}>All sources</button>
            {QR_SOURCES.map((s) => (
              <button key={s.key} onClick={() => { setQrSubTab(s.key); setSessionPage(0); }} style={{
                fontSize: 12, padding: "6px 12px", borderRadius: 20, cursor: "pointer",
                border: qrSubTab === s.key ? "none" : `1px solid ${C.line}`,
                background: qrSubTab === s.key ? C.yellow : "#fff", color: C.ink, fontWeight: qrSubTab === s.key ? 600 : 400,
              }}>{s.label} {attributionBySourceAll[s.key] ? `(${attributionBySourceAll[s.key]})` : ""}</button>
            ))}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1.3fr", gap: 16, marginBottom: 16 }}>
            {/* LEFT — aggregated data pool, consolidated */}
            <AdminSection title={`QR / flyer attribution — ${qrSubTab === "all" ? "overview" : QR_SOURCES.find((s) => s.key === qrSubTab)?.label || qrSubTab}`}>
              <div style={{ fontSize: 11.5, color: C.steel, marginBottom: 14, lineHeight: 1.6 }}>
                A tagged link (<code>?src=name</code>) gets tracked from the moment someone lands, for the rest of that visit.
              </div>
              <div style={{ display: "flex", gap: 20, marginBottom: 18 }}>
                <div><div style={{ fontFamily: FONT_HEAD, fontSize: 26, color: C.ink }}>{qrTotals.landings}</div><div style={{ fontSize: 11, color: C.steel }}>Total landings</div></div>
                <div><div style={{ fontFamily: FONT_HEAD, fontSize: 26, color: C.green }}>{qrTotals.landings ? Math.round(((qrTotals.valuations + qrTotals.quizzes + qrTotals.listingViews + qrTotals.other) / qrTotals.landings) * 100) : 0}%</div><div style={{ fontSize: 11, color: C.steel }}>Took an action</div></div>
              </div>
              {attributionEntries.length === 0 ? (
                <div style={{ fontSize: 13, color: C.steel }}>No tagged traffic yet.</div>
              ) : (
                <div>
                  {attributionEntries.map(([src, counts]) => (
                    <div key={src} style={{ padding: "8px 0", borderBottom: `1px solid ${C.line}` }}>
                      <div style={{ fontSize: 13, fontWeight: 600, color: C.ink, marginBottom: 3 }}>{src}</div>
                      <div style={{ fontSize: 11, color: C.steel }}>{counts.landings} landed · {counts.valuations} valuations · {counts.quizzes} quizzes · {counts.listingViews} views</div>
                    </div>
                  ))}
                </div>
              )}
              <div style={{ fontSize: 10.5, color: C.steel, marginTop: 14 }}>
                Honest limitation: only counts someone who actually loaded the page — a scan that never opened the link isn't measurable.
              </div>
            </AdminSection>

            {/* RIGHT — horizontal-scroll chart carousel */}
            <div style={{ overflowX: "auto", scrollSnapType: "x mandatory", display: "flex", gap: 14, paddingBottom: 6 }}>
              <MiniBarChart title="Landings by source" data={attributionEntries.map(([src, c]) => ({ label: src, value: c.landings }))} />
              <MiniBarChart title="What QR visitors did" data={qrActionBreakdown} />
              <MiniBarChart title="Quiz results from QR traffic" data={qrArchetypeChart} />
            </div>
          </div>

          {/* BOTTOM — per-visitor breakdown, paginated 10 at a time */}
          <AdminSection title={`Individual visitors (${sessionEntries.length})`} span="full">
            <div style={{ fontSize: 11.5, color: C.steel, marginBottom: 14 }}>
              Each row is one anonymous visit — no name or contact info, just a consistent id tying together what that one visitor actually did.
            </div>
            {sessionEntries.length === 0 ? (
              <div style={{ fontSize: 13, color: C.steel }}>No individual QR visitors tracked yet.</div>
            ) : (
              <>
                {sessionPageRows.map((s) => (
                  <div key={s.sessionId} style={{ padding: "10px 0", borderBottom: `1px solid ${C.line}` }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 8 }}>
                      <span style={{ fontSize: 12.5, fontWeight: 600, color: C.ink }}>Visitor #{s.refNum} <span style={{ fontWeight: 400, color: C.steel }}>· {s.src}</span></span>
                      <span style={{ fontSize: 11, color: C.steel }}>{s.firstSeen ? exactDateTime(s.firstSeen) : "—"}</span>
                    </div>
                    <div style={{ fontSize: 12, color: "var(--foreground)", marginTop: 4, lineHeight: 1.6 }}>
                      {s.valuations.map((v, i) => <div key={`v${i}`}>Valuation: {v.year} {v.make} {v.model} → {fmtPrice(v.estimate)}</div>)}
                      {s.quizzes.map((r, i) => <div key={`q${i}`}>Quiz: {r.archetype}</div>)}
                      {s.listings.map((l, i) => <div key={`l${i}`}>Posted: {l.year} {l.make} {l.model} — {fmtPrice(l.price)}</div>)}
                      {s.listingViews.length > 0 && <div>Viewed {s.listingViews.length} listing{s.listingViews.length === 1 ? "" : "s"}</div>}
                      {s.valuations.length === 0 && s.quizzes.length === 0 && s.listings.length === 0 && s.listingViews.length === 0 && <div style={{ fontStyle: "italic", color: C.steel }}>Landed, no further action yet</div>}
                    </div>
                  </div>
                ))}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 14 }}>
                  <button onClick={() => setSessionPage((p) => Math.max(0, p - 1))} disabled={sessionPageClamped === 0} style={{ fontSize: 11.5, padding: "5px 12px", borderRadius: 4, cursor: sessionPageClamped === 0 ? "default" : "pointer", border: `1px solid ${C.line}`, background: "#fff", opacity: sessionPageClamped === 0 ? 0.4 : 1 }}>← Previous</button>
                  <span style={{ fontSize: 11.5, color: C.steel }}>Page {sessionPageClamped + 1} of {sessionPageCount}</span>
                  <button onClick={() => setSessionPage((p) => Math.min(sessionPageCount - 1, p + 1))} disabled={sessionPageClamped >= sessionPageCount - 1} style={{ fontSize: 11.5, padding: "5px 12px", borderRadius: 4, cursor: sessionPageClamped >= sessionPageCount - 1 ? "default" : "pointer", border: `1px solid ${C.line}`, background: "#fff", opacity: sessionPageClamped >= sessionPageCount - 1 ? 0.4 : 1 }}>Next →</button>
                </div>
              </>
            )}
          </AdminSection>
        </div>
      )}

      {tab === "listings" && (
        <AdminSection title="All listings" span="full">
          <div style={{ display: "flex", gap: 10, marginBottom: 10, flexWrap: "wrap", alignItems: "center" }}>
            <input value={listingSearch} onChange={(e) => setListingSearch(e.target.value)} placeholder="Search make, model, or city…" style={{ ...inputStyle, width: 240 }} />
            <button onClick={() => downloadCSV("highwaylot-listings.csv", filteredListings, [
              { label: "Year", value: "year" }, { label: "Make", value: "make" }, { label: "Model", value: "model" }, { label: "Trim", value: "trim" },
              { label: "Price", value: "price" }, { label: "Mileage", value: "mileage" }, { label: "City", value: "city" }, { label: "State", value: "state" },
              { label: "Status", value: (l) => (l.status === "sold" ? "Sold" : getExpiryInfo(l).expired ? "Expired" : "Active") },
              { label: "Credibility", value: (l) => l.credibility?.level }, { label: "Posted", value: "created_at" },
            ])} style={{ fontSize: 11.5, padding: "4px 10px", borderRadius: 4, cursor: "pointer", border: `1px solid ${C.line}`, background: "#fff", marginLeft: "auto" }}>Export CSV</button>
          </div>
          <div style={{ fontSize: 11, color: C.steel, marginBottom: 8 }}>Click any column header to sort — click again to reverse.</div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  <SortableTH label="Car" sortKey="car" sort={listingSort} setSort={setListingSort} />
                  <SortableTH label="Price" sortKey="price" sort={listingSort} setSort={setListingSort} />
                  <SortableTH label="Mileage" sortKey="mileage" sort={listingSort} setSort={setListingSort} />
                  <SortableTH label="State" sortKey="state" sort={listingSort} setSort={setListingSort} />
                  <SortableTH label="Status" sortKey="status" sort={listingSort} setSort={setListingSort} />
                  <SortableTH label="Credibility" sortKey="credibility" sort={listingSort} setSort={setListingSort} />
                  <SortableTH label="Manage-link" sortKey="manage_link" sort={listingSort} setSort={setListingSort} />
                  <SortableTH label="Posted" sortKey="created_at" sort={listingSort} setSort={setListingSort} />
                  <th style={TH}></th>
                </tr>
              </thead>
              <tbody>
                {filteredListings.map((l) => (
                  <tr key={l.id}>
                    <td style={TD}>{l.year} {l.make} {l.model}<SourceBadge source={l.source} /></td>
                    <td style={TD}>{fmtPrice(l.price)}</td>
                    <td style={TD}>{fmtMiles(l.mileage)}</td>
                    <td style={TD}>{stateAbbr(l.state)}</td>
                    <td style={TD}>{l.status === "sold" ? "Sold" : getExpiryInfo(l).expired ? "Expired" : "Active"}</td>
                    <td style={TD}><CredibilityDot credibility={l.credibility} /></td>
                    <td style={TD}>{manageLinkIds.has(l.id) ? <span style={{ color: C.green }}>Active</span> : <span style={{ color: C.steel }}>None (test data)</span>}</td>
                    <td style={TD}>{adminDate(l.created_at)}</td>
                    <td style={TD}><button onClick={() => deleteListing(l.id)} style={{ fontSize: 11, color: "var(--bad-foreground)", background: "transparent", border: "none", cursor: "pointer", textDecoration: "underline" }}>Delete</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </AdminSection>
      )}

      {tab === "quiz" && (
        <AdminSection title="Individual quiz responses" span="full">
          {quizResponses.length > 0 && (
            <div style={{ marginBottom: 10 }}>
              <button onClick={() => downloadCSV("highwaylot-quiz-responses.csv", quizResponses, [
                { label: "Date", value: "created_at" }, { label: "Archetype", value: "archetype" },
                ...QUIZ_STATEMENTS.map((s) => ({ label: s.key, value: (r) => r.answers?.[s.key] })),
              ])} style={{ fontSize: 11.5, padding: "4px 10px", borderRadius: 4, cursor: "pointer", border: `1px solid ${C.line}`, background: "#fff" }}>Export CSV</button>
            </div>
          )}
          <div style={{ fontSize: 11, color: C.steel, marginBottom: 8 }}>Click any column header to sort — click again to reverse.</div>
          {quizResponses.length === 0 ? <div style={{ fontSize: 13, color: C.steel }}>No quiz completions yet.</div> : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <SortableTH label="Date" sortKey="created_at" sort={quizSort} setSort={setQuizSort} />
                    <SortableTH label="Result" sortKey="archetype" sort={quizSort} setSort={setQuizSort} />
                    {QUIZ_STATEMENTS.map((s) => <SortableTH key={s.key} label={s.key} sortKey={s.key} sort={quizSort} setSort={setQuizSort} />)}
                  </tr>
                </thead>
                <tbody>
                  {sortRows(quizResponses, quizSort, {
                    created_at: (r) => new Date(r.created_at).getTime(),
                    archetype: (r) => r.archetype || "",
                    ...Object.fromEntries(QUIZ_STATEMENTS.map((s) => [s.key, (r) => r.answers?.[s.key] ?? -1])),
                  }).map((r) => (
                    <tr key={r.id}>
                      <td style={TD}>{adminDate(r.created_at)}</td>
                      <td style={{ ...TD, fontWeight: 600 }}>{r.archetype}<SourceBadge source={r.source} /></td>
                      {QUIZ_STATEMENTS.map((s) => <td key={s.key} style={TD}>{r.answers?.[s.key] ?? "—"}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </AdminSection>
      )}

      {tab === "valuations" && (
        <AdminSection title="Individual valuation submissions" span="full">
          <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 10 }}>
            {valuations.length > 0 && (
              <button onClick={() => downloadCSV("highwaylot-valuations.csv", sortedValuations, [
                { label: "Date", value: "created_at" }, { label: "Year", value: "year" }, { label: "Make", value: "make" }, { label: "Model", value: "model" },
                { label: "Mileage", value: "mileage" }, { label: "Condition", value: "condition" }, { label: "State", value: "state" },
                { label: "Original Price", value: "originalPrice" }, { label: "Estimate", value: "estimate" }, { label: "Confidence", value: "confidence" },
              ])} style={{ fontSize: 11.5, padding: "4px 10px", borderRadius: 4, cursor: "pointer", border: `1px solid ${C.line}`, background: "#fff" }}>Export CSV</button>
            )}
          </div>
          <div style={{ fontSize: 11, color: C.steel, marginBottom: 8 }}>Click any column header to sort — click again to reverse.</div>
          {valuations.length === 0 ? <div style={{ fontSize: 13, color: C.steel }}>No submissions yet.</div> : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <SortableTH label="Date" sortKey="created_at" sort={valSort} setSort={setValSort} />
                    <SortableTH label="Car" sortKey="car" sort={valSort} setSort={setValSort} />
                    <SortableTH label="Mileage" sortKey="mileage" sort={valSort} setSort={setValSort} />
                    <SortableTH label="Condition" sortKey="condition" sort={valSort} setSort={setValSort} />
                    <SortableTH label="State" sortKey="state" sort={valSort} setSort={setValSort} />
                    <SortableTH label="Original price" sortKey="originalPrice" sort={valSort} setSort={setValSort} />
                    <SortableTH label="Estimate" sortKey="estimate" sort={valSort} setSort={setValSort} />
                    <SortableTH label="Confidence" sortKey="confidence" sort={valSort} setSort={setValSort} />
                  </tr>
                </thead>
                <tbody>
                  {sortedValuations.map((v) => (
                    <tr key={v.id}>
                      <td style={TD}>{adminDate(v.created_at)}</td>
                      <td style={TD}>{v.year} {v.make} {v.model}<SourceBadge source={v.source} /></td>
                      <td style={TD}>{fmtMiles(v.mileage)}</td>
                      <td style={TD}>{v.condition}</td>
                      <td style={TD}>{v.state ? stateAbbr(v.state) : "—"}</td>
                      <td style={TD}>{fmtPrice(v.originalPrice)}</td>
                      <td style={{ ...TD, fontWeight: 600 }}>{fmtPrice(v.estimate)}</td>
                      <td style={TD}>{v.confidence}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </AdminSection>
      )}

      {tab === "sold" && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16, marginBottom: 16 }}>
          <AdminSection title="Average sold vs. asking, by make">
            <div style={{ fontSize: 11.5, color: C.steel, marginBottom: 10 }}>Low-confidence entries are excluded automatically — see "Needs review" below.</div>
            {soldByMakeEntries.length === 0 ? <div style={{ fontSize: 13, color: C.steel }}>No sold prices reported yet.</div> :
              soldByMakeEntries.map((e) => (
                <div key={e.make} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, padding: "5px 0", borderBottom: `1px solid ${C.line}` }}>
                  <span>{e.make} <span style={{ color: C.steel, fontSize: 11.5 }}>({e.count})</span></span>
                  <span style={{ fontWeight: 600, color: e.avgPct < 0 ? "var(--bad-foreground)" : C.green }}>{e.avgPct > 0 ? "+" : ""}{e.avgPct}%</span>
                </div>
              ))}
          </AdminSection>
          {soldNeedingReview.length > 0 && (
            <AdminSection title={`Needs review (${soldNeedingReview.length})`}>
              <div style={{ fontSize: 11.5, color: C.steel, marginBottom: 10 }}>Flagged as an unlikely price — a plausible real outlier can still be included on purpose.</div>
              {soldNeedingReview.map((l) => (
                <div key={l.id} style={{ padding: "8px 0", borderBottom: `1px solid ${C.line}` }}>
                  <div style={{ fontSize: 13, color: C.ink }}>{l.year} {l.make} {l.model} — {fmtPrice(l.price)} → {fmtPrice(l.sold_price)}</div>
                  <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                    <button onClick={() => setSoldOverride(l.id, true)} style={{ fontSize: 11, padding: "3px 8px", borderRadius: 4, cursor: "pointer", border: "none", background: C.greenBg, color: C.green }}>Include anyway</button>
                    <button onClick={() => clearSoldPrice(l.id)} style={{ fontSize: 11, padding: "3px 8px", borderRadius: 4, cursor: "pointer", border: "none", background: "var(--bad)", color: "var(--bad-foreground)" }}>Clear price</button>
                  </div>
                </div>
              ))}
            </AdminSection>
          )}
        </div>
      )}
      {tab === "sold" && (
        <AdminSection title="Sold — asking price vs. real sale price" span="full">
          <div style={{ fontSize: 12, color: C.steel, marginBottom: 12 }}>Sold price is private — sellers can optionally report it, it's never shown publicly. This is the only place it's visible.</div>
          <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 10 }}>
            {soldListings.length > 0 && (
              <button onClick={() => downloadCSV("highwaylot-sold.csv", soldListings, [
                { label: "Year", value: "year" }, { label: "Make", value: "make" }, { label: "Model", value: "model" }, { label: "State", value: "state" },
                { label: "Asking", value: "price" }, { label: "Sold For", value: "sold_price" },
                { label: "Confidence", value: (l) => computeSaleConfidence(l, soldWithPrice) || "" },
                { label: "Sold Date", value: "sold_at" }, { label: "Posted Date", value: "created_at" },
              ])} style={{ fontSize: 11.5, padding: "4px 10px", borderRadius: 4, cursor: "pointer", border: `1px solid ${C.line}`, background: "#fff" }}>Export CSV</button>
            )}
          </div>
          <div style={{ fontSize: 11, color: C.steel, marginBottom: 8 }}>Click any column header to sort — click again to reverse.</div>
          {soldListings.length === 0 ? <div style={{ fontSize: 13, color: C.steel }}>No sold listings yet.</div> : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <SortableTH label="Car" sortKey="car" sort={soldSort} setSort={setSoldSort} />
                    <SortableTH label="State" sortKey="state" sort={soldSort} setSort={setSoldSort} />
                    <SortableTH label="Asking" sortKey="price" sort={soldSort} setSort={setSoldSort} />
                    <SortableTH label="Sold for" sortKey="sold_price" sort={soldSort} setSort={setSoldSort} />
                    <SortableTH label="Difference" sortKey="diff" sort={soldSort} setSort={setSoldSort} />
                    <SortableTH label="Confidence" sortKey="confidence" sort={soldSort} setSort={setSoldSort} />
                    <SortableTH label="Days to sell" sortKey="days" sort={soldSort} setSort={setSoldSort} />
                    <th style={TH}></th>
                  </tr>
                </thead>
                <tbody>
                  {sortRows(soldListings, soldSort, {
                    car: (l) => `${l.year} ${l.make} ${l.model}`,
                    state: (l) => l.state,
                    price: (l) => l.price,
                    sold_price: (l) => l.sold_price || 0,
                    diff: (l) => (l.sold_price ? (l.sold_price - l.price) / l.price : -999),
                    confidence: (l) => { const order = { High: 2, Medium: 1, Low: 0 }; return order[computeSaleConfidence(l, soldWithPrice)] ?? -1; },
                    days: (l) => (l.sold_at ? (new Date(l.sold_at) - new Date(l.created_at)) / 86400000 : -1),
                    sold_at: (l) => new Date(l.sold_at || 0).getTime(),
                  }).map((l) => {
                    const daysToSell = l.sold_at ? Math.round((new Date(l.sold_at) - new Date(l.created_at)) / 86400000) : null;
                    const diffPct = l.sold_price ? Math.round(((l.sold_price - l.price) / l.price) * 100) : null;
                    const confidence = l.sold_price ? computeSaleConfidence(l, soldWithPrice) : null;
                    const confColor = confidence === "High" ? C.green : confidence === "Medium" ? C.yellowDark : confidence === "Low" ? "var(--bad-foreground)" : C.steel;
                    return (
                      <tr key={l.id}>
                        <td style={TD}>{l.year} {l.make} {l.model}</td>
                        <td style={TD}>{stateAbbr(l.state)}</td>
                        <td style={TD}>{fmtPrice(l.price)}</td>
                        <td style={TD}>{l.sold_price ? fmtPrice(l.sold_price) : <span style={{ color: C.steel, fontStyle: "italic" }}>Not reported</span>}</td>
                        <td style={{ ...TD, color: diffPct == null ? C.steel : diffPct < 0 ? "var(--bad-foreground)" : C.green }}>{diffPct == null ? "—" : `${diffPct > 0 ? "+" : ""}${diffPct}%`}</td>
                        <td style={{ ...TD, color: confColor, fontWeight: 600 }}>{confidence || "—"}{l.sold_confidence_override && confidence === "Low" ? " (included)" : ""}</td>
                        <td style={TD}>{daysToSell == null ? "—" : `${daysToSell}d`}</td>
                        <td style={TD}>{l.sold_price && <button onClick={() => clearSoldPrice(l.id)} style={{ fontSize: 11, color: "var(--bad-foreground)", background: "transparent", border: "none", cursor: "pointer", textDecoration: "underline" }}>Clear price</button>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </AdminSection>
      )}

      {tab === "coverage" && (
        <div style={{ display: "grid", gridTemplateColumns: "1.3fr 1fr", gap: 16 }}>
          <AdminSection title="Regional labor data">
            <SimpleBarRow label={`${coveredStates.size} of ${US_STATES.length} states`} value={coveredStates.size} max={US_STATES.length} />
            <div style={{ fontSize: 12, color: C.steel, margin: "10px 0 14px" }}>States without real BLS data fall back to the national average, not a guess.</div>
            <CoverageMap coveredStates={coveredStates} />
            <div style={{ fontSize: 11.5, color: C.steel, marginTop: 14, lineHeight: 1.7 }}><strong>Missing:</strong> {missingStates.join(", ")}</div>
          </AdminSection>
          <AdminSection title="Brand repair-cost data">
            <SimpleBarRow label={`${coveredMakes.length} of ${POPULAR_MAKES.length} makes`} value={coveredMakes.length} max={POPULAR_MAKES.length} />
            <div style={{ fontSize: 12, color: C.steel, margin: "10px 0 14px" }}>Makes without real RepairPal data fall back to a neutral multiplier, not a guess.</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {POPULAR_MAKES.map((m) => {
                const has = coveredMakes.includes(m);
                return (
                  <span key={m} style={{
                    fontSize: 12, padding: "5px 10px", borderRadius: 20,
                    background: has ? (MAKE_COLORS[m] || C.ink) : "#fff",
                    color: has ? "#fff" : C.steel,
                    border: has ? "none" : `1px solid ${C.line}`,
                  }}>{m}</span>
                );
              })}
            </div>
          </AdminSection>
        </div>
      )}

      {tab === "xref" && (
        <AdminSection title="Cross-reference" span="full">
          <div style={{ fontSize: 12, color: C.steel, marginBottom: 14 }}>Pick two dimensions to see how listings break down across both at once. Showing top values if either has more than the table can fit cleanly.</div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 16, alignItems: "center" }}>
            <label style={{ fontSize: 12, color: C.steel }}>Rows:</label>
            <select value={xrefRowDim} onChange={(e) => { const v = e.target.value; setXrefRowDim(v); if (v === xrefColDim) setXrefColDim(Object.keys(XREF_DIMENSIONS).find((k) => k !== v)); }} style={{ ...inputStyle, width: 160 }}>
              {Object.entries(XREF_DIMENSIONS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
            <label style={{ fontSize: 12, color: C.steel }}>Columns:</label>
            <select value={xrefColDim} onChange={(e) => setXrefColDim(e.target.value)} style={{ ...inputStyle, width: 160 }}>
              {Object.entries(XREF_DIMENSIONS).filter(([k]) => k !== xrefRowDim).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </div>
          {listings.length === 0 ? <div style={{ fontSize: 13, color: C.steel }}>No listings yet.</div> : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <th style={TH}></th>
                    {xrefColValues.map((cv) => <th key={cv} style={{ ...TH, textAlign: "center" }}>{cv}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {xrefRowValues.map((rv, ri) => (
                    <tr key={rv}>
                      <td style={{ ...TD, fontWeight: 600 }}>{rv}</td>
                      {xrefColValues.map((cv, ci) => {
                        const count = xrefMatrix[ri][ci];
                        const intensity = count / xrefMax;
                        return (
                          <td key={cv} style={{ ...TD, textAlign: "center", background: count > 0 ? `rgba(245,183,0,${0.15 + intensity * 0.55})` : "transparent", fontWeight: count > 0 ? 600 : 400, color: count > 0 ? C.ink : C.steel }}>
                            {count || "—"}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </AdminSection>
      )}

      {tab === "xref" && (
        <AdminSection title="Average price, same two dimensions" span="full">
          {listings.length === 0 ? <div style={{ fontSize: 13, color: C.steel }}>No listings yet.</div> : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <th style={TH}></th>
                    {xrefColValues.map((cv) => <th key={cv} style={{ ...TH, textAlign: "center" }}>{cv}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {xrefRowValues.map((rv, ri) => (
                    <tr key={rv}>
                      <td style={{ ...TD, fontWeight: 600 }}>{rv}</td>
                      {xrefColValues.map((cv, ci) => {
                        const price = xrefPriceMatrix[ri][ci];
                        const intensity = price != null && xrefPriceMax > xrefPriceMin ? (price - xrefPriceMin) / (xrefPriceMax - xrefPriceMin) : 0;
                        return (
                          <td key={cv} style={{ ...TD, textAlign: "center", background: price != null ? `rgba(43,116,126,${0.12 + intensity * 0.4})` : "transparent", fontWeight: price != null ? 600 : 400, color: price != null ? C.ink : C.steel }}>
                            {price != null ? fmtPrice(price) : "—"}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </AdminSection>
      )}

      {tab === "reports" && (
        <div>
          <AdminSection title={`Inbox (${pendingReports.length})`} span="full">
            {pendingReports.length === 0 ? <div style={{ fontSize: 13, color: C.steel }}>Nothing pending — you're caught up.</div> : pendingReports.map((r) => {
              const listing = withCred.find((l) => l.id === r.listing_id);
              return (
                <div key={r.id} style={{ borderBottom: `1px solid ${C.line}`, padding: "14px 0" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
                    <div style={{ fontSize: 12.5, color: C.steel }}>{r.reason} · {adminDate(r.created_at)}</div>
                    {listing && <Link to={`/listing/${listing.id}`} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12, color: C.ink, textDecoration: "underline" }}>View listing ↗</Link>}
                  </div>
                  <ListingSnippet listing={listing} />
                  <div style={{ display: "flex", gap: 6, marginTop: 10 }}>
                    <button onClick={() => resolveNotSpam(r.id)} style={{ fontSize: 11.5, padding: "5px 12px", borderRadius: 4, cursor: "pointer", border: "none", background: C.greenBg, color: C.green, fontWeight: 600 }}>Not spam — dismiss</button>
                    {listing && <button onClick={() => resolveSpam(r)} style={{ fontSize: 11.5, padding: "5px 12px", borderRadius: 4, cursor: "pointer", border: "none", background: "var(--bad)", color: "var(--bad-foreground)", fontWeight: 600 }}>Spam — remove listing</button>}
                  </div>
                </div>
              );
            })}
          </AdminSection>

          <details style={{ marginTop: 16 }}>
            <summary style={{ cursor: "pointer", fontSize: 13, color: C.steel, padding: "8px 0" }}>Archived — no issue found ({resolvedNoIssue.length})</summary>
            <AdminSection title="" span="full">
              {resolvedNoIssue.length === 0 ? <div style={{ fontSize: 13, color: C.steel }}>Nothing here yet.</div> : resolvedNoIssue.map((r) => {
                const listing = withCred.find((l) => l.id === r.listing_id);
                return (
                  <div key={r.id} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: `1px solid ${C.line}`, fontSize: 12.5 }}>
                    <span>{listing ? `${listing.year} ${listing.make} ${listing.model}` : `Listing #${r.listing_id}`} — {r.reason}</span>
                    <span style={{ color: C.steel }}>{adminDate(r.created_at)}</span>
                  </div>
                );
              })}
            </AdminSection>
          </details>

          <details style={{ marginTop: 10 }}>
            <summary style={{ cursor: "pointer", fontSize: 13, color: C.steel, padding: "8px 0" }}>Archived — spam removed ({resolvedSpam.length})</summary>
            <AdminSection title="" span="full">
              {resolvedSpam.length === 0 ? <div style={{ fontSize: 13, color: C.steel }}>Nothing here yet.</div> : resolvedSpam.map((r) => (
                <div key={r.id} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: `1px solid ${C.line}`, fontSize: 12.5 }}>
                  <span>{r.reason} <span style={{ color: C.steel, fontStyle: "italic" }}>(listing removed)</span></span>
                  <span style={{ color: C.steel }}>{adminDate(r.created_at)}</span>
                </div>
              ))}
            </AdminSection>
          </details>
        </div>
      )}

      {tab === "trash" && (
        <AdminSection title="Trash — 14-day recovery window" span="full">
          <div style={{ fontSize: 12, color: C.steel, marginBottom: 14 }}>Removed listings sit here for 14 days before being purged automatically. Restore anytime before then, or purge one immediately if you're sure.</div>
          {deletedListings.length === 0 ? <div style={{ fontSize: 13, color: C.steel }}>Nothing in trash right now.</div> : deletedListings.map((l) => {
            const daysLeft = Math.max(0, 14 - Math.floor((Date.now() - new Date(l.deleted_at).getTime()) / 86400000));
            return (
              <div key={l.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", borderBottom: `1px solid ${C.line}`, gap: 10, flexWrap: "wrap" }}>
                <div>
                  <div style={{ fontSize: 13.5, color: C.ink }}>{l.year} {l.make} {l.model} — {fmtPrice(l.price)}</div>
                  <div style={{ fontSize: 11.5, color: C.steel, marginTop: 2 }}>Deleted {adminDate(l.deleted_at)} · purges permanently in {daysLeft} day{daysLeft === 1 ? "" : "s"}</div>
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button onClick={() => restoreListing(l.id)} style={{ fontSize: 11.5, padding: "5px 12px", borderRadius: 4, cursor: "pointer", border: "none", background: C.greenBg, color: C.green, fontWeight: 600 }}>Restore</button>
                  <button onClick={() => purgeListing(l.id)} style={{ fontSize: 11.5, padding: "5px 12px", borderRadius: 4, cursor: "pointer", border: "none", background: "var(--bad)", color: "var(--bad-foreground)", fontWeight: 600 }}>Delete forever</button>
                </div>
              </div>
            );
          })}
        </AdminSection>
      )}
    </div>
  );
}

// Long-tail SEO content hub ("what should this car cost / what to check
// before buying"). Every number on these pages comes from the same pricing
// data ValueMyCar uses — no separate content source to keep honest or in
// sync. GuidePage covers the highest-volume models (GUIDE_CATALOG); GuideMake
// covers every make we have any price data for, even without model detail;
// GuideIndex links both so Google (and internal links from listings) can
// crawl the whole set.
function guideAges() { return [0, 3, 5, 8, 10]; }

// Small bordered stat block reused across all three guide pages — a
// consistent "here's one real fact" unit instead of a paragraph of prose.
function GuideStat({ icon, label, value, note }) {
  return (
    <div className="flex-1 basis-[180px] rounded-lg border bg-card p-4">
      <div className="mb-1.5 flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
        {icon}{label}
      </div>
      <div className="font-heading text-xl text-primary-text">{value}</div>
      {note && <div className="mt-0.5 text-xs text-muted-foreground">{note}</div>}
    </div>
  );
}

// The one number a visitor came for — a primary-bordered card, impossible
// to miss without needing a separate background color.
function GuideHeroStat({ label, value, range }) {
  return (
    <div className="mb-5 rounded-lg border border-primary bg-card p-5">
      <div className="mb-1 text-xs font-semibold text-muted-foreground">{label}</div>
      <div className="font-heading text-3xl leading-none text-primary-text sm:text-4xl">{value}</div>
      {range && <div className="mt-1.5 text-sm text-muted-foreground">{range}</div>}
    </div>
  );
}

// Splits a title at "wikiLOT" so that word alone renders in the brand
// color — the rest of the sentence stays the normal heading color. Falls
// back to plain text if the title doesn't contain it (e.g. "Ford Price Guide").
function renderHeroTitle(title) {
  if (typeof title !== "string" || !title.includes("wikiLOT")) return title;
  const [before, after] = title.split("wikiLOT");
  return <>{before}<span className="text-primary-text">wikiLOT</span>{after}</>;
}

// Counts a number up from 0 on mount — used by the hero concepts below to
// make the real stat feel alive instead of static, reinforcing "this is
// real data" rather than being decoration for its own sake.
function useCountUp(target, duration = 900) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    let raf;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(Math.round(target * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return value;
}

// Shared hero for the tool pages: product name as a small label, the
// question it answers as the headline, a one-line promise, three plain
// facts, and one sourced number on the right.
function ToolHero({ product, title, lede, points, stat, children }) {
  return (
    <div className="border-b bg-muted/40">
      <div className="mx-auto grid max-w-5xl gap-8 px-5 py-10 sm:py-14 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-center">
        <div className="min-w-0">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border bg-background px-3 py-1 text-xs font-medium text-foreground">
            <span className="h-2 w-2 rounded-full bg-primary" aria-hidden />{product}
          </div>
          <h1 className="font-heading text-4xl font-semibold leading-[1.05] tracking-tight text-foreground sm:text-5xl">{title}</h1>
          {lede && <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground">{lede}</p>}
          {points && (
            <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-foreground">
              {points.map((t) => <li key={typeof t === "string" ? t : t.key} className="flex items-center gap-1.5"><Check size={15} aria-hidden className="text-primary-text" />{t}</li>)}
            </ul>
          )}
          {children}
        </div>
        {stat && (
          <div className="rounded-xl border bg-card p-5">
            <div className="font-heading text-4xl font-bold leading-none text-primary-text">{stat.value}</div>
            <div className="mt-2 text-sm text-foreground">{stat.label}</div>
            {stat.note && <div className="mt-1 text-xs text-muted-foreground">{stat.note}</div>}
          </div>
        )}
      </div>
    </div>
  );
}

// /value's hero — same grammar as wikiLOT's: the tool's name, then what it answers.
// left side, the real avg-new-price figure on the right.
// The right-hand stat is the one sourced, dated market figure the site has
// (BLS used-car prices, baked in at build so it's in the HTML); without it,
// the hero shows just the title rather than a made-up number.
function PriceTagHero() {
  const m = prerenderData.market;
  return (
    <ToolHero
      product="valueLOT"
      title="What's your car worth?"
      lede="A free estimate in about a minute. Enter the year, make, model and mileage, and see the range and what moves it."
      points={["Free, no account", "No dealer calls", <Link key="how" to="/how-we-calculate" className="underline underline-offset-2">See how it's calculated</Link>]}
      stat={m ? { value: `${m.yoyPct > 0 ? "+" : m.yoyPct < 0 ? "−" : ""}${Math.abs(m.yoyPct)}%`, label: "Used car and truck prices vs. a year ago", note: `U.S. Bureau of Labor Statistics, ${m.period}` } : null}
    />
  );
}

function ForSaleSignHero() {
  return (
    <div className="hl-hero-fade" style={{ background: C.ink, padding: "40px 20px" }}>
      <div style={{ maxWidth: 700, margin: "0 auto" }}>
        <div style={{ fontSize: 11, color: "rgba(255,255,255,0.5)", letterSpacing: 1, marginBottom: 10 }}>HIGHWAYLOT</div>
        <div style={{ fontFamily: FONT_HEAD, fontWeight: 700, fontSize: "clamp(24px, 4.5vw, 36px)", color: "#fff", lineHeight: 1.25 }}>
          Post your car for sale. <span style={{ color: C.yellow }}>$0 fees.</span>
        </div>
      </div>
    </div>
  );
}

// Make/model detail pages follow the same hero grammar as every other tool
// page — light background, a real number in the brand color.
function GuideHero({ eyebrow, title, subtitle, big, stat }) {
  // Same grammar as ToolHero and the partsLOT headers: breadcrumb, product
  // pill, headline, one line, and the key number in a card on the right.
  return (
    <div className="border-b bg-muted/40">
      <div className={cn("mx-auto max-w-5xl px-5", big ? "py-14 sm:py-16" : "pb-8 pt-6")}>
        {eyebrow && <nav aria-label="Breadcrumb" className="mb-3 text-xs text-muted-foreground">{eyebrow}</nav>}
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_260px] lg:items-center">
          <div className="min-w-0">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border bg-background px-3 py-1 text-xs font-medium text-foreground">
              <span className="h-2 w-2 rounded-full bg-primary" aria-hidden />wikiLOT
            </div>
            <h1 className={cn("font-heading font-semibold leading-[1.1] tracking-tight text-foreground", big ? "text-4xl sm:text-5xl" : "text-3xl sm:text-4xl")}>{renderHeroTitle(title)}</h1>
            {subtitle && <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-muted-foreground">{subtitle}</p>}
          </div>
          {stat && (
            <div className="rounded-xl border bg-card p-5">
              <div className="font-heading text-4xl font-bold leading-none text-primary-text">{stat.value}</div>
              <div className="mt-2 text-sm text-foreground">{stat.note}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Preserves the make/model params when redirecting an old /guide/... URL
// to its /wikilot/... equivalent, instead of dropping them at /wikilot.
function GuideRedirect() {
  const { make, model } = useParams();
  return <Navigate to={model ? `/wikilot/${make}/${model}` : `/wikilot/${make}`} replace />;
}

// ---------- Landing homepage ----------
// All-yellow field, two ink cards for the two live tools, one short line
// about what's still coming. No hero-band trick, no diagonal split — the
// yellow itself carries the brand, the cards do the work.
// Rebuilt on shadcn's Nova system (real component library, real spacing
// scale, real type system) instead of hand-invented styling — the brand
// yellow shows up only as the one accent (badge, CTA), not as a full-bleed
// background. See CLAUDE.md / MARKETPLACE_AUDIT.md for why.
function LandingHome() {
  return (
    <div className="relative flex min-h-screen flex-col justify-center bg-background px-5 py-20 sm:px-8">
      <ThemeToggle className="absolute right-4 top-4" />
      <JsonLd data={{
        "@context": "https://schema.org",
        "@graph": [
          { "@type": "Organization", "@id": ORG_ID, name: "HIGHWAYLOT", url: `${SITE_URL}/`, logo: `${SITE_URL}/icon-512.png` },
          { "@type": "WebSite", "@id": `${SITE_URL}/#website`, name: "HIGHWAYLOT", url: `${SITE_URL}/`, publisher: { "@id": ORG_ID } },
        ],
      }} />
      <SEOHead
        title="Free Car Value Estimate & Used Car Price Guide | HIGHWAYLOT"
        description="Free, honest car knowledge: valueLOT estimates your car's worth, wikiLOT shows used car prices and problems, and partsLOT finds the part through the problem."
        path="/"
      />
      {/* Reference-desk layout (design handoff, direction A): left-aligned,
          one product card each, the yellow fill only on the first decision. */}
      <div className="mx-auto w-full max-w-4xl">
        <UiBadge variant="secondary" className="mb-5">Free · No account needed</UiBadge>
        <div className="font-heading text-5xl font-semibold tracking-tight text-foreground sm:text-6xl">
          HIGHWAY<span className="text-primary-text">LOT</span>
        </div>
        <h1 className="mt-4 max-w-md text-balance text-base text-muted-foreground">
          Free, honest car knowledge — no dealer jargon, no sales pitch.
        </h1>

        <div className="mt-10 grid grid-cols-1 gap-4 border-t pt-8 md:grid-cols-3">
          {[
            [DollarSign, "valueLOT", "The free car value estimate", "/value", "Get my estimate", "default"],
            [BookOpen, "wikiLOT", "The car price guide", "/wikilot", "Browse prices", "outline"],
            [Wrench, "partsLOT", "Find the part through the problem.", "/parts", "Find parts", "outline"],
          ].map(([Icon, name, line, to, cta, variant]) => (
            <Card key={name} className="flex flex-col">
              <CardHeader>
                <Icon className="size-5 text-primary-text" aria-hidden />
                <CardTitle className="mt-2 text-lg"><h2>{name}</h2></CardTitle>
                <CardDescription className="text-foreground/80">{line}</CardDescription>
              </CardHeader>
              <CardFooter className="mt-auto border-t-0 bg-transparent p-4 pt-0">
                <Link to={to} className={cn(buttonVariants({ variant }), "min-h-11 w-full no-underline")}>{cta}</Link>
              </CardFooter>
            </Card>
          ))}
        </div>
        <HomeGarageStrip className="mt-4" />

        <div className="mt-14 flex items-center gap-5 text-sm text-muted-foreground">
          <Link to="/terms" className="hover:text-foreground hover:underline">Terms</Link>
          <Link to="/privacy" className="hover:text-foreground hover:underline">Privacy</Link>
        </div>
      </div>
    </div>
  );
}

function GuideIndex() {
  const [q, setQ] = useState("");
  const byMake = {};
  for (const { make, modelKey, label } of GUIDE_CATALOG) {
    (byMake[make] ||= []).push({ modelKey, label, price: guidePriceAtAge(make, modelKey, 5) });
  }
  const allMakes = Object.keys(MAKE_BASE_PRICE).sort();
  const priced = GUIDE_CATALOG.map((g) => ({ ...g, price: guidePriceAtAge(g.make, g.modelKey, 5) }));
  const cheapest = priced.reduce((a, b) => (b.price < a.price ? b : a));
  const priciest = priced.reduce((a, b) => (b.price > a.price ? b : a));
  const needle = q.trim().toLowerCase();
  const rows = allMakes.map((make) => {
    const models = byMake[make] || [];
    if (!needle || make.toLowerCase().includes(needle)) return { make, models };
    const hit = models.filter((m) => m.label.toLowerCase().includes(needle));
    return hit.length ? { make, models: hit } : null;
  }).filter(Boolean);
  return (
    <div>
      <SEOHead
        title="Used Car Price Guide by Make, Model & Year | wikiLOT"
        description={`What a used car should cost at 3, 5, 8 and 10 years old, plus NHTSA complaints and recalls by year, for ${GUIDE_CATALOG.length} popular models across ${Object.keys(MAKE_BASE_PRICE).length} makes.`}
        path="/wikilot"
      />
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "CollectionPage",
        name: "wikiLOT used car price guide", url: `${SITE_URL}/wikilot`,
        publisher: { "@id": ORG_ID },
        mainEntity: { "@type": "ItemList", itemListElement: allMakes.map((m, i) => ({ "@type": "ListItem", position: i + 1, name: m, url: `${SITE_URL}/wikilot/${slugify(m)}` })) },
      }} />
      <ToolHero
        product="wikiLOT"
        title="What should a used car cost?"
        lede={`Prices at 3, 5, 8 and 10 years old, plus NHTSA complaints and recalls by year, for ${GUIDE_CATALOG.length} popular models across ${allMakes.length} makes.`}
        stat={{ value: `$${cheapest.price.toLocaleString()}`, label: `${cheapest.make} ${cheapest.label} at 5 years old, the lowest in the guide`, note: `Highest: ${priciest.make} ${priciest.label}, $${priciest.price.toLocaleString()}` }}
      >
        <label className="relative mt-6 block max-w-md">
          <span className="sr-only">Find a make or model</span>
          <Search size={16} aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a make or model, e.g. Camry" autoComplete="off"
            className="h-12 w-full rounded-lg border border-[var(--field-border)] bg-background pl-10 pr-4 text-base text-foreground outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus)]" />
        </label>
      </ToolHero>
      <div className="min-h-[calc(100vh-64px)] bg-background">
        <div className="mx-auto max-w-5xl px-5 py-8">
          <div className="mb-6 flex flex-wrap items-center gap-2 text-sm">
            <span className="mr-1 text-muted-foreground">New price by body style:</span>
            {Object.entries(TYPICAL_NEW_PRICE_BY_BODY).map(([body, price]) => (
              <Link key={body} to={`/value?body=${encodeURIComponent(body)}`} className="rounded-full border bg-card px-3 py-1 text-foreground no-underline hover:border-foreground/40">
                {body} <span className="font-semibold text-primary-text">${price.toLocaleString()}</span>
              </Link>
            ))}
          </div>

          {rows.length ? (
            <ul className="grid overflow-hidden rounded-xl border bg-card lg:grid-cols-2">
              {rows.map(({ make, models }) => (
                <li key={make} className="grid grid-cols-[120px_minmax(0,1fr)] gap-3 border-b px-4 py-3.5 lg:odd:border-r">
                  <span>
                    <Link to={`/wikilot/${slugify(make)}`} className="block font-heading text-base font-semibold text-foreground no-underline hover:underline">{make}</Link>
                    <span className="text-xs text-muted-foreground">New from ${MAKE_BASE_PRICE[make].toLocaleString()}</span>
                  </span>
                  <span className="flex flex-wrap content-start gap-1.5">
                    {models.length ? models.map(({ modelKey, label, price }) => (
                      <Link key={label} to={`/wikilot/${slugify(make)}/${slugify(modelKey)}`} className="rounded-md border px-2 py-0.5 text-[13px] text-foreground no-underline hover:border-foreground/40">
                        {label} <span className="font-semibold text-primary-text">${price.toLocaleString()}</span>
                      </Link>
                    )) : <Link to={`/wikilot/${slugify(make)}`} className="text-[13px] text-muted-foreground underline underline-offset-2">See all {make} models</Link>}
                  </span>
                </li>
              ))}
            </ul>
          ) : <p className="rounded-xl border bg-card px-4 py-6 text-sm text-muted-foreground">Nothing matches “{q}”. Try the make, like Toyota, or open <Link to="/value" className="underline underline-offset-2">valueLOT</Link> for any car.</p>}
          <p className="mt-2 text-xs text-muted-foreground">Prices shown are for a 5-year-old car. Open a model for 3, 8 and 10 years, complaints and recalls.</p>
          <MarketTrend className="mt-4" />
        </div>
      </div>
    </div>
  );
}

function GuideMake() {
  const { make: makeSlug } = useParams();
  const make = Object.keys(MAKE_BASE_PRICE).find((m) => slugify(m) === makeSlug);
  const models = make ? GUIDE_CATALOG.filter((g) => g.make === make) : [];
  const curatedKeys = new Set(models.map((m) => m.modelKey));
  const anchor = make ? MAKE_BASE_PRICE[make] : 0;
  const brandMult = make ? (BRAND_RESALE_MULTIPLIER[make] ?? 1.0) : 1.0;
  const resaleLabel = brandMult > 1.02 ? "Above average" : brandMult < 0.92 ? "Below average" : "About average";

  // This make's current light-duty lineup from NHTSA (baked in at build,
  // fetched live on client-side navigation). Only curated models get prices;
  // the rest are listed by name and open valueLOT, which asks for the price
  // paid instead of guessing from the brand average.
  const seeded = make ? prerenderData.makeModels?.[make] : null;
  const [allModels, setAllModels] = useState(seeded?.names || []);
  const [loadingModels, setLoadingModels] = useState(false);
  useEffect(() => {
    if (!make) return;
    if (seeded) { setAllModels(seeded.names); return; }
    setLoadingModels(true);
    classifyGuideBodyTypes(make)
      .then((bodyByModel) => setAllModels(Object.keys(bodyByModel).sort()))
      .catch(() => setAllModels([]))
      .finally(() => setLoadingModels(false));
  }, [make]);

  const otherModels = allModels.filter((name) => !curatedKeys.has(name.toLowerCase()));

  if (!make) return <NotFound />;
  return (
    <div>
      <SEOHead
        title={`Used ${make} Prices by Model & Year | wikiLOT`}
        description={`What a used ${make} costs by model and age, how its resale value and repair costs compare with other brands, and what to check before you buy.`}
        path={`/wikilot/${makeSlug}`}
      />
      <JsonLd data={[
        {
          "@context": "https://schema.org", "@type": "CollectionPage",
          name: `Used ${make} prices`, url: `${SITE_URL}/wikilot/${makeSlug}`,
          publisher: { "@id": ORG_ID },
          mainEntity: { "@type": "ItemList", itemListElement: models.map((g, i) => ({ "@type": "ListItem", position: i + 1, name: `${make} ${g.label}`, url: `${SITE_URL}/wikilot/${makeSlug}/${slugify(g.modelKey)}` })) },
        },
        {
          "@context": "https://schema.org", "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "wikiLOT", item: `${SITE_URL}/wikilot` },
            { "@type": "ListItem", position: 2, name: make, item: `${SITE_URL}/wikilot/${makeSlug}` },
          ],
        },
      ]} />
      <GuideHero
        eyebrow={<><Link to="/wikilot" className="underline">Price Guide</Link> / {make}</>}
        title={`Used ${make} prices by model`}
        subtitle={`See specific models below for age-by-age numbers, or use valueLOT for your exact car.`}
        stat={{ value: `$${anchor.toLocaleString()}`, note: `${make}, new` }}
      />
      <div className="min-h-[calc(100vh-64px)] bg-background">
        <div className="mx-auto max-w-3xl px-5 py-10">
          <div className="mb-7 flex flex-wrap gap-3">
            <GuideStat icon={brandMult >= 1 ? <TrendingUp size={13} /> : <TrendingDown size={13} />} label="Resale strength" value={resaleLabel} note="vs. other brands" />
            {BRAND_REPAIR_COST[make] && (
              <GuideStat icon={<ShieldCheck size={13} />} label="Avg. annual repairs" value={`$${BRAND_REPAIR_COST[make].toLocaleString()}`} note={BRAND_REPAIR_COST[make] < ALL_BRAND_AVG_REPAIR_COST ? `below $${ALL_BRAND_AVG_REPAIR_COST} avg` : `above $${ALL_BRAND_AVG_REPAIR_COST} avg`} />
            )}
          </div>

          {BRAND_COMMON_NOTES[make] && (
            <div className="mb-7 rounded-lg border bg-card p-4">
              <div className="mb-1.5 flex items-center gap-1.5 font-heading text-[15px] text-foreground"><ShieldCheck size={15} /> What to check before buying</div>
              <p className="text-sm leading-relaxed text-muted-foreground">{BRAND_COMMON_NOTES[make]} This reflects general owner-reported reputation, not a defect claim about any specific car — always verify with a pre-purchase inspection and the vehicle's actual service history.</p>
            </div>
          )}

          {models.length > 0 && (
            <div className="mb-7">
              <div className="mb-2.5 font-heading text-base text-foreground">Models with detailed guides</div>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-2.5">
                {models.map(({ modelKey, label }) => {
                  const p5 = guidePriceAtAge(make, modelKey, 5);
                  return (
                    <Link key={modelKey} to={`/wikilot/${makeSlug}/${slugify(modelKey)}`} className="hl-listing-card block rounded-lg border bg-card p-3.5 no-underline">
                      <div className="mb-0.5 font-heading text-sm text-foreground">{make} {label}</div>
                      <div className="text-xs font-semibold text-primary-text">${p5.toLocaleString()} <span className="font-normal text-muted-foreground">at 5 years old</span></div>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          {otherModels.length > 0 && (
            <div className="mb-7">
              <h2 className="mb-1 font-heading text-base text-foreground">Other {make} models</h2>
              <p className="mb-2.5 text-sm text-muted-foreground">
                We don't have model-specific pricing for these yet, so we don't guess. Each opens valueLOT with the model filled in — add what you paid to get an estimate.
              </p>
              <div className="flex flex-wrap gap-1.5">
                {otherModels.map((name) => (
                  <Link key={name} to={`/value?make=${encodeURIComponent(make)}&model=${encodeURIComponent(name)}`} className="rounded border bg-muted/50 px-2.5 py-1.5 text-sm text-foreground no-underline hover:underline">{name}</Link>
                ))}
              </div>
            </div>
          )}
          {loadingModels && <p className="mb-5 text-sm text-muted-foreground">Loading full model list…</p>}

          <Link to={`/value?make=${encodeURIComponent(make)}`} className={cn(buttonVariants({ variant: "default" }))}>Get a real estimate for your {make} →</Link>
        </div>
      </div>
    </div>
  );
}

// Owner complaints per model year from NHTSA (pulled at build time): one
// series, so one color and no legend; the worst year is labeled on its cap,
// every year has a hover/focus readout, and the table below holds every value.
function niceCeil(n) {
  const mag = 10 ** Math.floor(Math.log10(n));
  return [1, 2, 2.5, 5, 10].map((f) => f * mag).find((v) => v >= n);
}
const compact = (n) => (n >= 1000 ? `${Math.round(n / 100) / 10}K` : String(n));

function ComplaintsByYear({ history, flagFor }) {
  const [active, setActive] = useState(null);
  const years = history.years;
  // Near-zero recalls across a whole decade means NHTSA files this model's
  // recalls under trim names we don't match (e.g. BMW "330i"); real models
  // have 10+, so below 3 the recall figures are hidden rather than shown as zero.
  const recallsKnown = years.reduce((n, y) => n + (y.recalls ?? 0), 0) >= 3;
  const top = niceCeil(Math.max(...years.map((y) => y.complaints ?? 0), 1));
  const worst = years.reduce((a, b) => ((b.complaints ?? 0) > (a.complaints ?? 0) ? b : a));
  const activeIdx = years.findIndex((y) => y.year === active);
  const act = years[activeIdx];
  return (
    <div className="relative">
      <div className="flex">
        <div className="relative mr-2 h-36 w-7 shrink-0 text-right text-[10px] tabular-nums text-muted-foreground">
          <span className="absolute right-0 top-0 -translate-y-1/2">{compact(top)}</span>
          <span className="absolute right-0 top-1/2 -translate-y-1/2">{compact(top / 2)}</span>
          <span className="absolute bottom-0 right-0 translate-y-1/2">0</span>
        </div>
        <div className="relative flex-1">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-36">
            <div className="absolute inset-x-0 top-0 border-t border-border" />
            <div className="absolute inset-x-0 top-1/2 border-t border-border" />
            <div className="absolute inset-x-0 bottom-0 border-t border-foreground/25" />
          </div>
          <div className="relative flex h-36 items-end">
            {years.map((y) => {
              const noData = y.complaints == null;
              const h = ((y.complaints ?? 0) / top) * 100;
              return (
                <button
                  key={y.year}
                  type="button"
                  aria-label={noData ? `${y.year}: no NHTSA records under this model name` : `${y.year}: ${y.complaints.toLocaleString()} complaints${recallsKnown ? `, ${y.recalls} ${y.recalls === 1 ? "recall" : "recalls"}` : ""}`}
                  onMouseEnter={() => setActive(y.year)} onMouseLeave={() => setActive(null)}
                  onFocus={() => setActive(y.year)} onBlur={() => setActive(null)}
                  className="group relative flex h-full flex-1 cursor-default items-end justify-center outline-none"
                >
                  {noData && <span className="mb-1 text-[11px] text-muted-foreground">–</span>}
                  {y.year === worst.year && y.complaints > 0 && (
                    <span className="absolute left-1/2 -translate-x-1/2 text-[11px] font-semibold tabular-nums text-foreground" style={{ bottom: `calc(${h}% + 4px)` }}>{compact(y.complaints)}</span>
                  )}
                  <span
                    className={cn("block w-[70%] max-w-6 rounded-t-[4px] bg-primary-text transition-opacity", active && active !== y.year && "opacity-45", "group-focus-visible:ring-2 group-focus-visible:ring-ring")}
                    style={{ height: `${Math.max(h, y.complaints ? 1.5 : 0)}%` }}
                  />
                </button>
              );
            })}
          </div>
          <div className="mt-1.5 flex">
            {years.map((y) => (
              <div key={y.year} className="flex flex-1 flex-col items-center text-[10px] tabular-nums text-muted-foreground sm:text-[11px]">
                <span className="sm:hidden">'{String(y.year).slice(2)}</span><span className="hidden sm:inline">{y.year}</span>
                {flagFor(y.year) && <TriangleAlert size={11} className="mt-0.5 text-bad-foreground" aria-label="Named in a reported issue below" />}
              </div>
            ))}
          </div>
          {act && (
            <div
              className="pointer-events-none absolute top-0 z-10 w-44 rounded-md border bg-popover p-2.5 text-left shadow-md"
              style={activeIdx < 3 ? { left: `${(activeIdx / years.length) * 100}%` } : activeIdx > years.length - 4 ? { right: `${((years.length - 1 - activeIdx) / years.length) * 100}%` } : { left: `${((activeIdx + 0.5) / years.length) * 100}%`, transform: "translateX(-50%)" }}
            >
              {act.complaints == null ? (
                <div className="text-xs text-muted-foreground">{act.year} · no NHTSA records under this model name</div>
              ) : (
                <>
                  <div className="text-sm font-semibold tabular-nums text-foreground">{act.complaints.toLocaleString()} complaints</div>
                  <div className="text-xs text-muted-foreground">{act.year}{recallsKnown && <> · {act.recalls} {act.recalls === 1 ? "recall" : "recalls"}</>}</div>
                </>
              )}
              {act.top.length > 0 && <div className="mt-1 text-xs text-muted-foreground">Mostly: {act.top.map(([n]) => n.toLowerCase()).join(", ")}</div>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// The year range a reputation note is about ("2013-2018 Altimas…",
// "older (pre-2011) models…"), so the guide can flag specific model years.
// Notes without a year range apply across years and aren't flagged.
function noteYearRange(note) {
  const span = note.match(/\b(19|20)(\d{2})\s*-\s*((?:19|20)\d{2})\b/);
  if (span) return { from: Number(span[1] + span[2]), to: Number(span[3]) };
  const pre = note.match(/\bpre-((?:19|20)\d{2})\b/);
  if (pre) return { from: 0, to: Number(pre[1]) - 1 };
  return null;
}

// BRAND_COMMON_NOTES entries that describe a strength rather than something
// to check — shown as a reason the car is a good buy, not as a problem.
const BRAND_NOTE_IS_STRENGTH = new Set(["Toyota"]);

const TYPICAL_MILES_PER_YEAR = 12000; // same assumption estimateValue() uses
const HIGH_MILES_PER_YEAR = 15000; // our rule of thumb for "high", stated as such on the page

// Everything the model page says beyond the price table, derived only from
// data the site already holds (repair costs, resale strength, depreciation
// curves, reputation notes) — no new claims.
function guideBuyingInsights({ make, modelKey, label, prices, history }) {
  const fullName = `${make} ${label}`;
  const repair = BRAND_REPAIR_COST[make];
  const resale = BRAND_RESALE_MULTIPLIER[make] ?? 1.0;
  const modelNote = MODEL_SPECIFIC_NOTES[make]?.[modelKey];
  const brandNote = BRAND_NOTE_IS_STRENGTH.has(make) ? null : BRAND_COMMON_NOTES[make];
  const brandStrength = BRAND_NOTE_IS_STRENGTH.has(make) ? BRAND_COMMON_NOTES[make] : null;
  const article = indefiniteArticle(label) === "an" ? "An" : "A";
  const retained5 = Math.round((prices.find((p) => p.age === 5).price / prices[0].price) * 100);

  const reasons = [];
  let score = 0;
  if (repair) {
    const rel = repair / ALL_BRAND_AVG_REPAIR_COST;
    const good = rel <= 0.9, bad = rel >= 1.15;
    score += good ? 1 : bad ? -1 : 0;
    reasons.push({ good: !bad, text: `${make} repairs average $${repair.toLocaleString()}/year — ${good ? "below" : bad ? "well above" : "close to"} the $${ALL_BRAND_AVG_REPAIR_COST} all-brand average.` });
  }
  const resaleGood = resale >= 1.02, resaleBad = resale < 0.92;
  score += resaleGood ? 1 : resaleBad ? -1 : 0;
  reasons.push({ good: !resaleBad, text: `${make} resale strength is ${resaleGood ? "above" : resaleBad ? "below" : "about"} average${resaleBad ? " — good for buyers, since used ones cost less" : ""}.` });
  reasons.push({ good: true, text: `${article} ${label} typically keeps about ${retained5}% of its new price after 5 years.` });
  if (brandStrength) reasons.push({ good: true, text: `${make}s are ${brandStrength.charAt(0).toLowerCase()}${brandStrength.slice(1)}` });
  if (modelNote) reasons.push({ good: false, text: "Has a commonly reported weak spot to check — see the model years below." });

  const verdict = score >= 1
    ? (modelNote ? "Generally yes — with one weak spot to check" : "Yes — a strong used buy")
    : score === 0
      ? (modelNote ? "A reasonable used buy — check the weak spot first" : "A reasonable used buy")
      : "Buy carefully";
  const tone = score >= 1 && !modelNote ? "good" : score <= -1 ? "caution" : "ok";

  const currentYear = new Date().getFullYear();
  const notes = [modelNote, brandNote].filter(Boolean).map((text) => ({ text, range: noteYearRange(text) }));
  const stripYears = Array.from({ length: 11 }, (_, i) => currentYear - 10 + i);
  const flagFor = (year) => notes.find((n) => n.range && year >= n.range.from && year <= n.range.to);
  const anyFlagged = stripYears.some(flagFor);

  const mileageRows = [1, 3, 5, 8, 10].map((age) => ({
    year: currentYear - age, age,
    typical: age * TYPICAL_MILES_PER_YEAR, high: age * HIGH_MILES_PER_YEAR,
  }));
  const valuePer12k = Math.round((prices[0].price * 0.02) / 50) * 50;

  const faq = [
    { q: `Is the ${fullName} a good used car?`, a: `${verdict}. ${reasons.map((r) => r.text).join(" ")}` },
    { q: `What mileage is too high for a used ${fullName}?`, a: `About ${TYPICAL_MILES_PER_YEAR.toLocaleString()} miles a year is typical, so judge mileage against age: a 5-year-old ${label} usually has around ${(5 * TYPICAL_MILES_PER_YEAR).toLocaleString()} miles, and more than about ${(5 * HIGH_MILES_PER_YEAR).toLocaleString()} is on the high side. Each extra ${TYPICAL_MILES_PER_YEAR.toLocaleString()} miles takes roughly $${valuePer12k.toLocaleString()} off its value.` },
    { q: `How much is a 5-year-old ${fullName} worth?`, a: `Around $${prices.find((p) => p.age === 5).price.toLocaleString()} with average mileage and in good condition, based on depreciation for this model.` },
  ];
  const nhtsaSummary = history && (() => {
    const withData = history.years.filter((y) => y.complaints != null);
    if (!withData.length) return null;
    const total = withData.reduce((n, y) => n + y.complaints, 0);
    const recallTotal = withData.reduce((n, y) => n + y.recalls, 0);
    const recallsKnown = recallTotal >= 3; // see ComplaintsByYear
    const worst = withData.reduce((a, b) => (b.complaints > a.complaints ? b : a));
    const areas = history.topAreas.slice(0, 3).map(([n]) => n.toLowerCase());
    const first = withData[0].year, last = withData[withData.length - 1].year;
    return { total, recallTotal, recallsKnown, worst, areas, first, last,
      text: `NHTSA lists ${total.toLocaleString()} owner complaints${recallsKnown ? ` and ${recallTotal} ${recallTotal === 1 ? "recall" : "recalls"}` : ""} for ${first}–${last} ${fullName} model years${areas.length ? `; the most reported areas are ${areas.join(", ")}` : ""}.${worst.complaints ? ` ${worst.year} has the most complaints (${worst.complaints.toLocaleString()}).` : ""}` };
  })();
  if (notes.length || nhtsaSummary) faq.push({ q: `What problems should I check on a used ${fullName}?`, a: [nhtsaSummary?.text, ...notes.map((n) => n.text)].filter(Boolean).join(" ") });

  return { verdict, tone, reasons, notes, stripYears, flagFor, anyFlagged, mileageRows, valuePer12k, faq, nhtsaSummary };
}

// Three comparable curated models: same body style first, then other makes,
// then closest 5-year price, so no model page is a dead end.
function similarModels(entry) {
  const body = GUIDE_MODEL_BODY[entry.make]?.[entry.modelKey];
  const p5 = guidePriceAtAge(entry.make, entry.modelKey, 5);
  return GUIDE_CATALOG
    .filter((g) => g !== entry)
    .map((g) => ({ ...g, p5: guidePriceAtAge(g.make, g.modelKey, 5), otherBody: GUIDE_MODEL_BODY[g.make]?.[g.modelKey] !== body }))
    .sort((a, b) => a.otherBody - b.otherBody || (a.make === entry.make) - (b.make === entry.make) || Math.abs(a.p5 - p5) - Math.abs(b.p5 - p5))
    .slice(0, 3);
}

// Other spellings of a curated model's URL, sent to the curated page.
const GUIDE_SLUG_ALIASES = { "mercedes-benz/glc-class": "mercedes-benz/glc", "mercedes-benz/c-class-sedan": "mercedes-benz/c-class" };

function GuidePage() {
  const { make: makeSlug, model: modelSlug } = useParams();
  const entry = GUIDE_CATALOG.find((g) => slugify(g.make) === makeSlug && slugify(g.modelKey) === modelSlug);
  const knownMake = !entry ? Object.keys(MAKE_BASE_PRICE).find((m) => slugify(m) === makeSlug) : null;
  const alias = GUIDE_SLUG_ALIASES[`${makeSlug}/${modelSlug}`];

  const historyKey = `${makeSlug}/${modelSlug}`;
  const seededHistory = prerenderData.nhtsa?.[historyKey] || null;
  const [history, setHistory] = useState(seededHistory);
  useEffect(() => {
    if (seededHistory) { setHistory(seededHistory); return; }
    setHistory(null);
    if (!entry) return;
    let cancelled = false;
    fetch(`/data/nhtsa/${historyKey}.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (!cancelled) setHistory(d); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [historyKey]);

  if (alias) return <Navigate to={`/wikilot/${alias}`} replace />;
  if (!entry && !knownMake) return <NotFound />;
  // Not a curated model: there's no model-level price to show honestly, so
  // open valueLOT with it filled in (it asks for the price paid instead).
  if (!entry) return <Navigate to={`/value?make=${encodeURIComponent(knownMake)}&model=${encodeURIComponent(modelSlug.replace(/-/g, " "))}`} replace />;

  const { make, modelKey, label } = entry;
  const ages = guideAges();
  const prices = ages.map((age) => ({ age, price: guidePriceAtAge(make, modelKey, age) }));
  const currentYear = new Date().getFullYear();
  const maxPrice = prices[0].price;
  const insights = guideBuyingInsights({ make, modelKey, label, prices, history });
  const body = GUIDE_MODEL_BODY[make]?.[modelKey];
  const valueLink = (year) => `/value?${new URLSearchParams({ make, model: label, ...(body ? { body } : {}), ...(year ? { year: String(year) } : {}) })}`;
  const pageUrl = `${SITE_URL}/wikilot/${makeSlug}/${modelSlug}`;
  const p5Entry = prices.find((p) => p.age === 5);
  const updated = prerenderData.updatedAt || SITE_PUBLISHED;
  const similar = similarModels(entry);
  const worst = insights.nhtsaSummary?.worst;
  const shortAnswer = `A 5-year-old (${currentYear - 5}) ${make} ${label} is worth about $${p5Entry.price.toLocaleString()} with average mileage in good condition. Is it a good used buy? ${insights.verdict}.${worst?.complaints ? ` The ${worst.year} model year has the most owner complaints filed with NHTSA.` : ""}`;
  const structuredData = [
    {
      "@context": "https://schema.org", "@type": "Article",
      headline: `Used ${make} ${label} value by year & problems`,
      description: shortAnswer,
      image: DEFAULT_SHARE_IMAGE,
      datePublished: SITE_PUBLISHED, dateModified: updated,
      mainEntityOfPage: pageUrl,
      author: { "@id": ORG_ID }, publisher: { "@id": ORG_ID },
    },
    {
      "@context": "https://schema.org", "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Price Guide", item: `${SITE_URL}/wikilot` },
        { "@type": "ListItem", position: 2, name: make, item: `${SITE_URL}/wikilot/${makeSlug}` },
        { "@type": "ListItem", position: 3, name: label, item: pageUrl },
      ],
    },
    {
      "@context": "https://schema.org", "@type": "FAQPage",
      mainEntity: insights.faq.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
    },
  ];
  const toneStyle = { good: "bg-good text-good-foreground", ok: "bg-warn text-warn-foreground", caution: "bg-bad text-bad-foreground" }[insights.tone];
  return (
    <div>
      <SEOHead
        title={fitTitle(`Used ${make} ${label} Value by Year & Problems`, "wikiLOT")}
        description={`What a used ${make} ${label} is worth by year, whether it's a good buy, NHTSA complaints and recalls by model year, and what mileage is too high.`}
        path={`/wikilot/${makeSlug}/${modelSlug}`}
      />
      <Helmet>
        {structuredData.map((d, i) => <script key={i} type="application/ld+json">{JSON.stringify(d).replace(/</g, "\\u003c")}</script>)}
      </Helmet>
      <GuideHero
        eyebrow={<><Link to="/wikilot" className="underline">Price Guide</Link> / <Link to={`/wikilot/${makeSlug}`} className="underline">{make}</Link> / {label}</>}
        title={`Used ${make} ${label} value by year`}
        subtitle="A reference range, not a personalized estimate."
        stat={{ value: `$${prices.find((p) => p.age === 5).price.toLocaleString()}`, note: "at 5 years old" }}
      />
      <div className="min-h-[calc(100vh-64px)] bg-background">
        <div className="mx-auto max-w-3xl px-5 py-10">
          <section aria-labelledby="hl-short-answer" className="mb-7 rounded-lg border border-primary/50 bg-card p-4">
            <h2 id="hl-short-answer" className="mb-1 text-xs font-semibold text-primary-text">Short answer</h2>
            <p className="leading-relaxed text-foreground">{shortAnswer}</p>
          </section>
          <LotCarStrip make={makeSlug} model={modelSlug} label={`${make} ${entry.label}`} className="mb-7" />
          <div className="mb-7 flex flex-wrap gap-3">
            <GuideStat icon={<DollarSign size={13} />} label="New, typical" value={`$${maxPrice.toLocaleString()}`} />
            {BRAND_REPAIR_COST[make] && (
              <GuideStat icon={<ShieldCheck size={13} />} label="Avg. annual repairs" value={`$${BRAND_REPAIR_COST[make].toLocaleString()}`} note={BRAND_REPAIR_COST[make] < ALL_BRAND_AVG_REPAIR_COST ? `below $${ALL_BRAND_AVG_REPAIR_COST} avg` : `above $${ALL_BRAND_AVG_REPAIR_COST} avg`} />
            )}
          </div>

          <div className="mb-7">
            <div className="mb-2.5 font-heading text-base text-foreground">Price by age</div>
            <div className="overflow-hidden rounded-lg border bg-card">
              {prices.map(({ age, price }, i) => (
                <div key={age} className={cn("flex items-center gap-3 px-4 py-3", i !== 0 && "border-t")}>
                  <span className="w-[150px] shrink-0 text-sm text-muted-foreground">{age === 0 ? "New" : `${age} yrs old (~${currentYear - age})`}</span>
                  <div className="h-2 flex-1 overflow-hidden rounded bg-muted">
                    <div className="h-full rounded bg-primary" style={{ width: `${Math.max((price / maxPrice) * 100, 4)}%` }} />
                  </div>
                  <span className="w-20 shrink-0 text-right text-sm font-semibold text-foreground">${price.toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>

          <section className="mb-7">
            <h2 className="mb-2.5 font-heading text-base text-foreground">Is the {make} {label} a good used car?</h2>
            <div className="rounded-lg border bg-card p-4">
              <div className={cn("mb-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium", toneStyle)}>
                {insights.tone === "caution" ? <TriangleAlert size={14} /> : <Check size={14} />}{insights.verdict}
              </div>
              <ul className="space-y-1.5">
                {insights.reasons.map((r, i) => (
                  <li key={i} className="flex gap-2 text-sm text-muted-foreground">
                    {r.good ? <Check size={15} className="mt-0.5 shrink-0 text-good-foreground" /> : <TriangleAlert size={15} className="mt-0.5 shrink-0 text-bad-foreground" />}
                    <span>{r.text}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-muted-foreground">Our read of brand repair costs, resale strength and depreciation — not a substitute for inspecting the actual car.</p>
            </div>
          </section>

          <section className="mb-7">
            <h2 className="mb-2.5 font-heading text-base text-foreground">{make} {label} problems to check, by model year</h2>
            <div className="rounded-lg border bg-card p-4">
              {history && insights.nhtsaSummary && (
                <div className="mb-4">
                  <p className="mb-1 text-sm leading-relaxed text-foreground">
                    Owner complaints filed with NHTSA, by model year{insights.nhtsaSummary.worst.complaints ? <> — <strong className="font-semibold">{insights.nhtsaSummary.worst.year}</strong> has the most</> : ""}.
                  </p>
                  <p className="mb-4 text-xs leading-relaxed text-muted-foreground">
                    {insights.nhtsaSummary.areas.length > 0 && <>Most reported areas: {insights.nhtsaSummary.areas.join(", ")}. </>}{insights.nhtsaSummary.recallsKnown && <>{insights.nhtsaSummary.recallTotal} {insights.nhtsaSummary.recallTotal === 1 ? "recall" : "recalls"} across these years. </>}Newer years have had less time on the road, so expect fewer complaints for them.
                  </p>
                  <ComplaintsByYear history={history} flagFor={insights.flagFor} />
                  {insights.anyFlagged && <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground"><TriangleAlert size={12} className="text-bad-foreground" /> Years named in a reported issue below.</p>}
                  {history.years.some((y) => y.complaints == null) && <p className="mt-1.5 text-xs text-muted-foreground">– No NHTSA records under this model name that year (usually before it was sold).</p>}
                  <details className="mt-3 text-xs">
                    <summary className="cursor-pointer text-muted-foreground hover:text-foreground">See the numbers</summary>
                    <table className="mt-2 w-full">
                      <thead className="text-left text-muted-foreground"><tr><th className="py-1 pr-2 font-medium">Year</th><th className="py-1 pr-2 font-medium">Complaints</th>{insights.nhtsaSummary.recallsKnown && <th className="py-1 pr-2 font-medium">Recalls</th>}<th className="py-1 font-medium">Most reported</th></tr></thead>
                      <tbody>
                        {[...history.years].reverse().map((y) => (
                          <tr key={y.year} className="border-t">
                            <td className="py-1 pr-2 tabular-nums text-foreground">{y.year}</td>
                            <td className="py-1 pr-2 tabular-nums">{y.complaints == null ? "—" : y.complaints.toLocaleString()}</td>
                            {insights.nhtsaSummary.recallsKnown && <td className="py-1 pr-2 tabular-nums">{y.recalls ?? "—"}</td>}
                            <td className="py-1 text-muted-foreground">{y.top.map(([n]) => n.toLowerCase()).join(", ") || "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </details>
                </div>
              )}
              {!history && insights.anyFlagged && (
                <>
                  <div className="mb-3 grid grid-cols-[repeat(auto-fill,minmax(52px,1fr))] gap-1.5">
                    {insights.stripYears.map((year) => {
                      const flagged = insights.flagFor(year);
                      return (
                        <div key={year} className={cn("rounded-md border px-1 py-1.5 text-center text-xs tabular-nums", flagged ? "border-bad-border bg-bad font-semibold text-bad-foreground" : "text-muted-foreground")}>
                          {year}
                        </div>
                      );
                    })}
                  </div>
                  <p className="mb-3 flex items-center gap-1.5 text-xs text-muted-foreground"><span className="inline-block size-2.5 rounded-sm bg-bad ring-1 ring-bad-border" /> Highlighted years have a commonly reported issue below.</p>
                </>
              )}
              {insights.notes.length > 0 ? (
                <ul className="space-y-2">
                  {insights.notes.map((n, i) => (
                    <li key={i} className="flex gap-2 text-sm leading-relaxed text-muted-foreground">
                      <ShieldCheck size={15} className="mt-0.5 shrink-0 text-foreground" />
                      <span>{n.text}</span>
                    </li>
                  ))}
                </ul>
              ) : !history && (
                <p className="text-sm leading-relaxed text-muted-foreground">We don't have a widely reported, model-specific problem on file for the {label}.</p>
              )}
              <p className="mt-3 text-xs text-muted-foreground">{history ? "Complaint counts are owner reports to NHTSA, not confirmed defects; popular models get more simply because more are on the road. " : "General owner-reported reputation, not a confirmed defect in any specific " + label + " — "}Always verify with a pre-purchase inspection, the service history, and a VIN recall check.</p>
            </div>
          </section>

          <section className="mb-7">
            <h2 className="mb-1 font-heading text-base text-foreground">What mileage is too high for a used {make} {label}?</h2>
            <p className="mb-2.5 text-sm leading-relaxed text-muted-foreground">
              There's no single cutoff — judge miles against age. About {TYPICAL_MILES_PER_YEAR.toLocaleString()} a year is typical; we treat more than about {HIGH_MILES_PER_YEAR.toLocaleString()} a year as high. Each extra {TYPICAL_MILES_PER_YEAR.toLocaleString()} miles takes roughly <strong className="font-semibold text-foreground">${insights.valuePer12k.toLocaleString()}</strong> off the value.
            </p>
            <div className="overflow-hidden rounded-lg border bg-card">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left text-xs text-foreground">
                  <tr><th className="px-3 py-2 font-medium sm:px-4">Model year</th><th className="px-3 py-2 font-medium sm:px-4">Typical miles</th><th className="px-3 py-2 font-medium sm:px-4">High above</th><th className="px-3 py-2 sm:px-4" /></tr>
                </thead>
                <tbody>
                  {insights.mileageRows.map((r) => (
                    <tr key={r.year} className="border-t">
                      <td className="px-4 py-2.5 font-medium text-foreground">{r.year}</td>
                      <td className="px-4 py-2.5 tabular-nums text-muted-foreground">{r.typical.toLocaleString()}</td>
                      <td className="px-4 py-2.5 tabular-nums text-muted-foreground">{r.high.toLocaleString()}</td>
                      <td className="px-4 py-2.5 text-right"><Link to={valueLink(r.year)} aria-label={`Value a ${r.year} ${make} ${label}`} className="inline-block whitespace-nowrap py-1 text-xs font-semibold text-primary-text underline-offset-2 hover:underline"><span className="sm:hidden">Value →</span><span className="hidden sm:inline">Value a {r.year} →</span></Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="mb-7 rounded-lg border bg-card p-4">
            <div className="mb-1.5 flex items-center gap-1.5 font-heading text-[15px] text-foreground"><Info size={15} /> Is your asking price fair?</div>
            <p className="text-sm leading-relaxed text-muted-foreground">
              These numbers assume average mileage (~12,000/year) and good condition. Higher mileage or mechanical issues push the real value below this table; low mileage or excellent condition push it above. For a number that accounts for your car's actual mileage, condition, and any known issues, use <Link to={valueLink()} className="font-semibold text-primary-text">valueLOT</Link> instead of this reference table.
            </p>
            <MarketTrend className="mt-3" />
          </div>

          {similar.length > 0 && (
            <section className="mb-7">
              <h2 className="mb-2.5 font-heading text-base text-foreground">Similar models to compare</h2>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-2.5">
                {similar.map((g) => (
                  <Link key={`${g.make}-${g.modelKey}`} to={`/wikilot/${slugify(g.make)}/${slugify(g.modelKey)}`} className="hl-listing-card block rounded-lg border bg-card p-3.5 no-underline">
                    <div className="mb-0.5 font-heading text-sm text-foreground">{g.make} {g.label}</div>
                    <div className="text-xs font-semibold text-primary-text">${g.p5.toLocaleString()} <span className="font-normal text-muted-foreground">at 5 years old</span></div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          <Link to={valueLink()} className={cn(buttonVariants({ variant: "default" }))}>Get my {make} {label}'s real value →</Link>

          <section className="mt-9 border-t pt-5 text-xs leading-relaxed text-muted-foreground">
            <h2 className="mb-1.5 font-semibold text-foreground">Sources</h2>
            <ul className="list-disc space-y-1 pl-4">
              <li>Prices: HIGHWAYLOT depreciation model, price list reviewed {PRICE_LIST_REVIEWED} (<Link to="/how-we-calculate" className="underline underline-offset-2">how we calculate</Link>)</li>
              <li>Owner complaints and recalls: <a href="https://www.nhtsa.gov/recalls" className="underline underline-offset-2">NHTSA</a></li>
              <li>Brand repair costs: <a href="https://repairpal.com/reliability" className="underline underline-offset-2">RepairPal</a></li>
              <li>Used-car price trend: <a href="https://data.bls.gov/timeseries/CUUR0000SETA02" className="underline underline-offset-2">BLS consumer price index, used cars and trucks</a></li>
            </ul>
            <p className="mt-2">Updated <time dateTime={updated}>{updated}</time></p>
          </section>
        </div>
      </div>
    </div>
  );
}

function HowWeCalculate() {
  const curated = GUIDE_CATALOG.length;
  const steps = [
    ["Starting price", `Either what you paid (if you enter it) or the typical new price for your model from our price list, which covers ${curated} common models and was last reviewed ${PRICE_LIST_REVIEWED}. If your model isn't on the list, we don't guess from the brand average — we ask for what you paid.`],
    ["Age", "Cars lose the most value in their first year and less each year after. The rate depends on body style: trucks and SUVs hold value better than sedans and coupes, and there's a floor below which a running car rarely falls."],
    ["Brand", "Brands with stronger resale (Toyota, Honda, Lexus, Subaru) are nudged up; weaker ones are nudged down."],
    ["Mileage", "Compared with about 12,000 miles a year for the car's age. More miles than that lowers the estimate; fewer raises it."],
    ["Condition", "Excellent nudges the estimate up; fair and needs-work bring it down."],
    ["Known issues", "Each problem you mark is priced as a rough repair cost, scaled by the brand's typical repair costs (RepairPal) and your state's labor rates where we have them."],
    ["The range", "The result is shown as a range rather than one number, because it's a formula estimate — not an appraisal and not based on recent sales."],
  ];
  return (
    <div className="mx-auto max-w-2xl px-5 py-12">
      <SEOHead title="How We Calculate Car Values | HIGHWAYLOT" description="How valueLOT and wikiLOT work out a car's value: starting price, depreciation by age and body style, brand, mileage, condition, known issues and data sources." path="/how-we-calculate" />
      <h1 className="mb-2 font-heading text-3xl font-semibold text-foreground">How we calculate</h1>
      <p className="mb-6 text-muted-foreground">valueLOT and the wikiLOT price guide use the same formula. It's a reasoned estimate built from public data and our own price list — not live market sales.</p>
      <ol className="mb-8 space-y-3">
        {steps.map(([t, d], i) => (
          <li key={t} className="flex gap-3">
            <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-foreground">{i + 1}</span>
            <div><div className="font-medium text-foreground">{t}</div><p className="text-sm leading-relaxed text-muted-foreground">{d}</p></div>
          </li>
        ))}
      </ol>
      <h2 className="mb-2 font-heading text-lg text-foreground">Outside data</h2>
      <ul className="mb-8 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-muted-foreground">
        <li><strong className="font-medium text-foreground">NHTSA owner complaints and recalls</strong> — shown on wikiLOT model pages{prerenderData.updatedAt ? `, refreshed ${formatDataDate(prerenderData.updatedAt)}` : ""}. They don't change any price.</li>
        <li><strong className="font-medium text-foreground">BLS used-car price index</strong>{prerenderData.market ? ` (${prerenderData.market.period})` : ""} — shown as market context. It doesn't change any price.</li>
        <li><strong className="font-medium text-foreground">NHTSA vehicle database</strong> — model lists, VIN decoding, and body types.</li>
      </ul>
      <Link to="/value" className={cn(buttonVariants({ variant: "default" }))}>Get an estimate</Link>
    </div>
  );
}

// Terms and Privacy share one layout. Sections are [heading, body] pairs;
// a body can be a string or JSX.
function LegalPage({ title, intro, path, description, sections, other }) {
  return (
    <div className="mx-auto max-w-2xl px-5 pb-20 pt-12">
      <SEOHead title={`${title} | HIGHWAYLOT`} description={description} path={path} />
      <div className="flex items-center gap-2"><FileText size={20} className="text-primary-text" aria-hidden /><h1 className="font-heading text-3xl font-semibold tracking-tight text-foreground">{title}</h1></div>
      <p className="mt-3 text-[15px] leading-relaxed text-foreground">{intro}</p>
      <p className="mt-1 text-sm text-muted-foreground">Last updated {TERMS_UPDATED}</p>
      <nav aria-label="On this page" className="mt-6 rounded-lg border bg-card p-4 text-sm">
        <ol className="grid gap-1 sm:grid-cols-2">
          {sections.map(([h], i) => <li key={h}><a href={`#s-${i + 1}`} className="text-foreground underline-offset-2 hover:underline">{i + 1}. {h}</a></li>)}
        </ol>
      </nav>
      <div className="mt-8 space-y-7">
        {sections.map(([h, body], i) => (
          <section key={h} id={`s-${i + 1}`} aria-labelledby={`s-${i + 1}-h`} className="scroll-mt-6">
            <h2 id={`s-${i + 1}-h`} className="font-heading text-lg font-semibold text-foreground">{i + 1}. {h}</h2>
            <div className="mt-1.5 space-y-2 text-[15px] leading-relaxed text-foreground">{typeof body === "string" ? <p>{body}</p> : body}</div>
          </section>
        ))}
      </div>
      <div className="mt-10 flex flex-wrap gap-3">
        <Link to="/" className={cn(buttonVariants({ variant: "outline" }), "no-underline")}>Home</Link>
        <Link to={other[0]} className={cn(buttonVariants({ variant: "outline" }), "no-underline")}>{other[1]}</Link>
      </div>
    </div>
  );
}

function Terms() {
  return (
    <LegalPage
      title="Terms of Service"
      path="/terms"
      description="HIGHWAYLOT's terms: what valueLOT, wikiLOT, partsLOT and the Garage are, what we don't guarantee, store links, and the reports you send us."
      intro="These terms cover your use of HIGHWAYLOT. Browsing the site means you accept them. When you send us something, like a value estimate or an owner report, the note next to the button links here, and the version shown above applies to what you sent."
      other={["/privacy", "Privacy Policy"]}
      sections={[
        ["What HIGHWAYLOT is", "HIGHWAYLOT is a free car knowledge site: valueLOT (car value estimates), wikiLOT (a used-car price guide), partsLOT (from a symptom to the likely part, and where to buy it) and the Garage (your saved cars). We don't sell cars or parts, and we aren't a dealer, a repair shop or an inspection service."],
        ["Who can use it", "You need to be at least 13 to use HIGHWAYLOT. If you send us something, you confirm you're allowed to agree to these terms."],
        ["Estimates and guide prices aren't offers", "valueLOT estimates and wikiLOT prices are formula-based references built from depreciation modeling and public data. They are not appraisals or offers, and we don't promise any car would sell for the range shown."],
        ["partsLOT is a reference, not a diagnosis", <>
          <p>Likely causes, checks and parts come from the sources we cite. A likely cause doesn't confirm a part has failed, and nothing on HIGHWAYLOT replaces an inspection by a qualified mechanic.</p>
          <p>If braking, steering or control is affected, stop driving when it is safe to do so and get qualified help. Check open recalls for your car with your VIN on <a href="https://www.nhtsa.gov/recalls" target="_blank" rel="noopener noreferrer" className="text-primary-text underline underline-offset-2">nhtsa.gov/recalls</a>.</p>
        </>],
        ["Fit is not guaranteed", "We don't verify that a part number fits your car unless a page says so and cites the source. Confirm fit with the store's fit checker, the part maker or your VIN before you buy. Fit labels follow the definitions shown on each page."],
        ["Stores and other sites", "Store links take you to other companies' sites. Prices, stock, shipping, returns and warranties are theirs, under their own terms. Link-check labels say only whether a link opened when we checked it; they don't mean a part is in stock or that we vouch for the store."],
        ["Affiliate links", "Some store links may earn us a small commission if you buy. That never changes which stores we list or their order: stores are listed the same way whether or not they pay us."],
        ["Public data", "Complaint, recall and price data come from public sources such as NHTSA and the US Bureau of Labor Statistics. They can be incomplete or late. Missing data is shown as missing, never as zero, and owner complaint counts are not failure rates."],
        ["What you send us", <>
          <p>When you send an estimate request, an owner report or a search, you confirm it's accurate as far as you know and that it's yours to share. Don't include other people's personal information.</p>
          <p>You give HIGHWAYLOT a free, worldwide, permanent license to store, review, summarize and publish what you send, mostly as counts and summaries, and to use it to improve the site. We may edit, reject or remove anything. Owner reports are reviewed before they count, and they never change fit labels by themselves.</p>
        </>],
        ["Your Garage", "Garage cars, service log and saved parts are stored in your browser on this device. We don't back them up: clearing your browser data deletes them. Use Export on the Garage page to keep a copy."],
        ["Things you may not do", "Don't copy the site in bulk or scrape it, send fake or automated reports or estimates, get around rate limits or bot checks, or try to disrupt the site. We may block access at our discretion."],
        ["Our content", "The site's text, data compilations and design belong to HIGHWAYLOT or the people we license them from. You're welcome to link to any page and quote short passages with credit. Sources we cite belong to their publishers."],
        ["No warranty; limit of liability", "HIGHWAYLOT is provided \"as is\", without warranties of any kind. To the fullest extent the law allows, HIGHWAYLOT isn't liable for any loss arising from using the site, including repair, purchase or sale decisions you make based on it."],
        ["Changes to these terms", "We may update these terms. The date at the top shows the latest version, and we'll describe important changes on this page. Using the site after a change means you accept the new version. Anything you sent earlier stays under the version that applied when you sent it."],
        ["Contact", <p>Questions about these terms: <a href="mailto:hugo@highwaylot.com" className="text-primary-text underline underline-offset-2">hugo@highwaylot.com</a>.</p>],
      ]}
    />
  );
}

function PrivacyPolicy() {
  return (
    <LegalPage
      title="Privacy Policy"
      path="/privacy"
      description="How HIGHWAYLOT collects and uses information: no account needed, the Garage stays on your device, and owner reports need no name or email."
      intro="How HIGHWAYLOT collects, uses and shares information. You don't need an account for anything on the site, and we never ask for your name to use it."
      other={["/terms", "Terms of Service"]}
      sections={[
        ["No account required", "valueLOT, wikiLOT, partsLOT and the Garage all work without an account, a name or an email address."],
        ["What we collect", <>
          <p><strong className="font-medium">valueLOT.</strong> The vehicle details you enter (year, make, model, mileage, condition, body style, what you paid, any issues you mark, your state, and whether the car is financed and the remaining loan balance) along with the estimate. A VIN you enter is used only to look up the vehicle and isn't saved.</p>
          <p><strong className="font-medium">partsLOT owner reports.</strong> What you choose to send: the car, part, brand and part number, store, outcome, miles or months on the part, and your notes. Optionally the trim, engine and the first 8 to 11 characters of the VIN (this identifies the build, not your car). No name or email.</p>
          <p><strong className="font-medium">Searches.</strong> When a partsLOT search finds nothing, we save the search text, and the car if you picked one, so we know what to cover next.</p>
          <p><strong className="font-medium">Anonymous usage counts.</strong> Pages viewed, store links clicked (which store, part and car), how many results a search found, one-tap answers on partsLOT pages (like "Already fixed" or which part it was), and Garage actions (a car added, a part saved, the type of a log entry). These never include your notes, mileage or VIN.</p>
          <p><strong className="font-medium">Technical data.</strong> Standard data like IP address, browser and device, used for security and rate limits.</p>
        </>],
        ["Your Garage stays on your device", "Garage cars, nicknames, mileage, service log and saved parts are stored in your browser (local storage, key hl-garage). They aren't sent to us, apart from the anonymous counts above. You can export or clear them on the Garage page."],
        ["Services that handle your data", "Supabase stores the data above. Vercel hosts the site. Cloudflare Turnstile runs a bot check on the valuation form and processes technical information about your browser to do so. VIN auto-fill sends the VIN to NHTSA's public vehicle database to look up the year, make and model."],
        ["Store links", "When you open a store link, you leave HIGHWAYLOT and that store's privacy policy applies. If a link is an affiliate link, the store or its affiliate network may set its own cookies to credit the sale. We don't receive your purchase details."],
        ["How we use it", "We use this data to run and improve HIGHWAYLOT, to review owner reports, and to understand how the site is used. Approved owner reports appear only as counts and summaries. Aggregated or anonymized data may be analyzed, licensed or shared with third parties such as market-research partners. We don't sell or share information that identifies you without your consent."],
        ["Deleting what you sent", "Owner reports and estimates aren't tied to a name, so we may not be able to find yours. If you can tell us roughly what and when you sent it, email us and we'll delete what we can match."],
        ["California residents (CCPA)", "California residents have rights under the CCPA regarding the sale or sharing of personal information, including the right to opt out. Contact hugo@highwaylot.com to make a request."],
        ["Cookies and browser storage", "We don't set advertising or tracking cookies. We use your browser's session storage for the length of a visit (a referral code from a flyer link, a per-visit id, and which pages were already counted), and local storage for your light or dark mode choice (hl-theme) and your Garage (hl-garage)."],
        ["Children", "HIGHWAYLOT isn't meant for children under 13, and we don't knowingly collect their information."],
        ["Changes to this policy", "We may update this policy. The date at the top shows the latest version. Using the site after a change means you accept the updated policy."],
      ]}
    />
  );
}

// ---------- Footer ----------
// When the hand-compiled price list (MAKE_BASE_PRICE / MODEL_BASE_PRICE)
// was last checked. Update alongside those tables.
const PRICE_LIST_REVIEWED = "Sep 2026";

function Footer() {
  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-5 py-6">
        <div>
          <div className="text-sm text-muted-foreground">HIGHWAYLOT — free car knowledge, no dealer jargon.</div>
          <p className="mt-1 max-w-xl text-xs leading-relaxed text-muted-foreground">
            Prices: HIGHWAYLOT depreciation model (price list reviewed {PRICE_LIST_REVIEWED})
            {prerenderData.updatedAt && <> · Recalls &amp; complaints: NHTSA, refreshed {formatDataDate(prerenderData.updatedAt)}</>}
            {prerenderData.market && <> · Used-car trend: BLS CPI, {prerenderData.market.period}</>}
            {" · "}<Link to="/how-we-calculate" className="underline underline-offset-2 hover:text-foreground">How we calculate</Link>
          </p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Link to="/value" className="font-heading text-sm text-muted-foreground hover:text-foreground">valueLOT</Link>
          <Link to="/wikilot" className="font-heading text-sm text-muted-foreground hover:text-foreground">wikiLOT</Link>
          <Link to="/parts" className="font-heading text-sm text-muted-foreground hover:text-foreground">partsLOT</Link>
          <Link to="/terms" className="font-heading text-sm text-muted-foreground hover:text-foreground">Terms</Link>
          <Link to="/privacy" className="font-heading text-sm text-muted-foreground hover:text-foreground">Privacy</Link>
        </nav>
      </div>
    </footer>
  );
}

// ---------- App ----------
function timeAgo(iso) {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `${Math.max(mins, 1)} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hour${hrs === 1 ? "" : "s"} ago`;
  const days = Math.floor(hrs / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}
// Admin tables specifically: relative for anything recent (easier to scan
// "2 days ago" than a date), but caps at 3 days — beyond that, a relative
// string stops being useful at a glance and a real date is clearer.
function adminDate(iso) {
  const diffDays = (Date.now() - new Date(iso).getTime()) / 86400000;
  if (diffDays < 3) return timeAgo(iso);
  const d = new Date(iso);
  const day = String(d.getDate()).padStart(2, "0");
  const month = d.toLocaleString("en-US", { month: "short" }).toUpperCase();
  return `${day}${month}${d.getFullYear()}`;
}
// Full exact timestamp, no relative language — for the QR visitor list,
// where "when exactly" matters more than "how long ago."
function exactDateTime(iso) {
  return new Date(iso).toLocaleString("en-US", { month: "short", day: "2-digit", year: "numeric", hour: "numeric", minute: "2-digit" });
}
// DB uses `description` (since `desc` is a reserved SQL word); the rest of
// the app uses `desc`. This maps between the two at the boundary.
const rowToListing = (row) => ({ ...row, desc: row.description, posted: timeAgo(row.created_at) });


// 90-day expiry, computed on read rather than stored — a listing "expires"
// the moment 90 days pass since its last real price change (price_updated_at),
// not since it was first posted. No scheduled job needed: this just gets
// recalculated every time listings are fetched.
const EXPIRY_DAYS = 90;
function getExpiryInfo(listing) {
  if (listing.status !== "active") return { expired: false, daysLeft: null }; // sold listings don't "expire"
  const clockStart = new Date(listing.price_updated_at || listing.created_at).getTime();
  const expiresAt = clockStart + EXPIRY_DAYS * 86400000;
  const daysLeft = Math.ceil((expiresAt - Date.now()) / 86400000);
  return { expired: daysLeft <= 0, daysLeft };
}

function isVisibleOnBrowse(listing) {
  if (listing.status === "sold") return false;
  return !getExpiryInfo(listing).expired;
}

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const { log } = useAnalytics();

  // Capture QR/flyer attribution once, on first load of any page. Fires a
  // real "landing" event only when this is a genuinely new tagged visit —
  // this is the piece that makes raw scan counts measurable at all, since
  // every other event only fires from an actual action (submitting a
  // valuation, finishing the quiz), never from just showing up.
  useEffect(() => {
    const { isNew } = captureAttribution();
    if (isNew) log("qr_landing", {});
  }, []);

  // handleBoost removed in v15, shelved — see shelved-boost-feature.jsx

  const handleQuizComplete = async (answers, captchaToken) => {
    const archetype = scoreQuiz(answers).name;
    if (!TURNSTILE_SITE_KEY || (await verifyTurnstileToken(captchaToken))) {
      supabase.from("quiz_responses").insert({ answers, archetype, ...getAttribution() }).then(({ error }) => {
        if (error) console.error("quiz save failed:", error.message);
      });
    } else {
      console.error("quiz save skipped: CAPTCHA verification failed");
    }
    log("quiz_complete", answers);
    navigate("/quiz/results", { state: { answers } });
  };

  return (
    <div style={{ fontFamily: FONT_BODY, background: C.paper, minHeight: "100%" }}>
      <style dangerouslySetInnerHTML={{ __html: `
        .hl-detail-grid { display: grid; grid-template-columns: 1.6fr 1fr; gap: 32px; }
        .hl-form-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 14px; }
        .hl-spec-grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 14px 18px; }
        @media (max-width: 720px) { .hl-detail-grid { grid-template-columns: 1fr; gap: 24px; } }
        @media (max-width: 480px) { .hl-form-grid { grid-template-columns: minmax(0, 1fr); } .hl-spec-grid { grid-template-columns: 1fr 1fr; } }
        .hl-listing-card { transition: transform 160ms ease, box-shadow 160ms ease; }
        .hl-listing-card:hover { transform: translateY(-3px); box-shadow: 0 8px 20px rgba(27,36,49,0.12); }
        .hl-listing-card img { transition: transform 220ms ease; }
        .hl-listing-card:hover img { transform: scale(1.04); }
      ` }} />
      <ScrollToTop />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:text-foreground focus:shadow">Skip to content</a>
      {location.pathname !== "/" && <TopBar />}
      {/* Marketplace (browse/post/listings/manage) is dormant on main while
          it's rebuilt on the preview branch — only the valuation tool and
          wikiLOT price guide are live here. Those routes redirect instead
          of 404ing since old links/bookmarks may still point at them. */}
      <main id="main">
      <Routes>
        <Route path="/" element={<LandingHome />} />
        <Route path="/listing/:id" element={<Navigate to="/wikilot" replace />} />
        <Route path="/category/:kind/:value/:state" element={<Navigate to="/wikilot" replace />} />
        <Route path="/post" element={<Navigate to="/value" replace />} />
        <Route path="/post/success" element={<Navigate to="/value" replace />} />
        <Route path="/manage/:id/:token" element={<Navigate to="/wikilot" replace />} />
        <Route path="/value" element={<ValueMyCar log={log} />} />
        <Route path="/wikilot" element={<GuideIndex />} />
        <Route path="/wikilot/:make" element={<GuideMake />} />
        <Route path="/wikilot/:make/:model" element={<GuidePage />} />
        <Route path="/garage" element={<GaragePage />} />
        <Route path="/parts" element={<PartsHub />} />
        <Route path="/parts/symptoms/:slug" element={<PartsSymptom />} />
        <Route path="/parts/components/:slug" element={<PartsComponent />} />
        <Route path="/parts/:make/:model" element={<PartsVehicle />} />
        {/* Old /guide URLs — redirect rather than 404 for anything already
            indexed or bookmarked. */}
        <Route path="/guide" element={<Navigate to="/wikilot" replace />} />
        <Route path="/guide/:make" element={<GuideRedirect />} />
        <Route path="/guide/:make/:model" element={<GuideRedirect />} />
        <Route path="/how-we-calculate" element={<HowWeCalculate />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/privacy" element={<PrivacyPolicy />} />
        <Route path="/admin/parts/:secret" element={<PartsAdmin />} />
        <Route path="/admin/:secret" element={<AdminPage />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      </main>
      {location.pathname !== "/" && <Footer />}
    </div>
  );
}

function NotFound() {
  return (
    <div style={{ maxWidth: 480, margin: "0 auto", padding: "80px 20px", textAlign: "center" }}>
      <SEOHead title="Page not found | HIGHWAYLOT" noindex />
      <h1 style={{ fontFamily: FONT_HEAD, fontSize: 22, color: C.ink, marginBottom: 8 }}>Page not found</h1>
      <p style={{ color: C.steel, fontSize: 14 }}>That link doesn't lead anywhere on HIGHWAYLOT.</p>
      <Link to="/" className={cn(buttonVariants({ variant: "default" }), "mt-4")}>Back to HIGHWAYLOT</Link>
    </div>
  );
}

export { GUIDE_CATALOG, MAKE_BASE_PRICE, slugify, isGuideCarModel, classifyGuideBodyTypes, SEOHead, JsonLd, GuideHero, NotFound, formatDataDate, SITE_URL, ORG_ID, DEFAULT_SHARE_IMAGE, SITE_PUBLISHED };
