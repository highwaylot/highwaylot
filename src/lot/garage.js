// The digital garage: cars, the active car, a dated service log and saved
// parts, kept in this browser (localStorage) and shared by every LOT page.
// No account, no server copy yet. That waits for accounts (see
// docs/partslot/handoff-v0.1/spec/02_DIGITAL_GARAGE.md). Mileage and
// service entries are owner-reported and labeled that way.
//
// Uses useSyncExternalStore with an empty server snapshot, so prerendered
// HTML always renders "no car" and the browser fills in after hydration
// without a mismatch.
import { useSyncExternalStore } from "react";
import { track } from "./track.js";

const KEY = "hl-garage";
const LEGACY_KEY = "hl-parts-car"; // stage-1 single remembered car
const MAX_CARS = 10;
const EMPTY = Object.freeze({ cars: [], active: null, log: [], saved: [] });

let cache = null;
const listeners = new Set();
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

function read() {
  if (cache) return cache;
  if (typeof window === "undefined") return EMPTY;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const v = JSON.parse(raw);
      cache = { cars: Array.isArray(v.cars) ? v.cars : [], active: v.active ?? null, log: Array.isArray(v.log) ? v.log : [], saved: Array.isArray(v.saved) ? v.saved : [] };
    } else {
      const old = JSON.parse(localStorage.getItem(LEGACY_KEY) || "null");
      if (old?.make && old?.model) {
        const car = { id: uid(), make: old.make, model: old.model, year: old.year || "", addedAt: new Date().toISOString().slice(0, 10) };
        cache = { ...EMPTY, cars: [car], active: car.id };
        localStorage.setItem(KEY, JSON.stringify(cache));
      } else cache = EMPTY;
    }
  } catch { cache = EMPTY; }
  return cache;
}

function write(next) {
  cache = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
  listeners.forEach((l) => l());
}

function subscribe(fn) {
  listeners.add(fn);
  const onStorage = (e) => { if (e.key === KEY) { cache = null; fn(); } };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(fn); window.removeEventListener("storage", onStorage); };
}

const same = (a, b) => a && b && a.make === b.make && a.model === b.model;

export const garage = {
  // Add a car, or update the year of the same make and model, and make it active.
  upsert(car) {
    const g = read();
    const hit = g.cars.find((c) => same(c, car));
    if (hit) return write({ ...g, cars: g.cars.map((c) => (c.id === hit.id ? { ...c, year: car.year ?? c.year } : c)), active: hit.id });
    const added = { id: uid(), make: car.make, model: car.model, year: car.year || "", nickname: "", addedAt: new Date().toISOString().slice(0, 10) };
    write({ ...g, cars: [added, ...g.cars].slice(0, MAX_CARS), active: added.id });
    track("garage_car_added", { make: added.make, model: added.model, year: added.year ? Number(added.year) : null });
  },
  update(id, patch) { const g = read(); write({ ...g, cars: g.cars.map((c) => (c.id === id ? { ...c, ...patch } : c)) }); },
  remove(id) {
    const g = read();
    const cars = g.cars.filter((c) => c.id !== id);
    write({ ...g, cars, active: g.active === id ? cars[0]?.id ?? null : g.active, log: g.log.filter((l) => l.carId !== id), saved: g.saved.filter((s) => s.carId !== id) });
  },
  setActive(id) { write({ ...read(), active: id }); },
  addLog(entry) { const g = read(); write({ ...g, log: [{ id: uid(), ...entry }, ...g.log].slice(0, 500) }); track("garage_log_added", { kind: entry.kind || null }); },
  removeLog(id) { const g = read(); write({ ...g, log: g.log.filter((l) => l.id !== id) }); },
  toggleSaved(carId, component) {
    const g = read();
    const has = g.saved.some((s) => s.carId === carId && s.component === component);
    if (!has) track("garage_part_saved", { component });
    write({ ...g, saved: has ? g.saved.filter((s) => !(s.carId === carId && s.component === component)) : [{ carId, component, savedAt: new Date().toISOString().slice(0, 10) }, ...g.saved] });
  },
  clear() { write(EMPTY); },
  export() { return JSON.stringify({ format: "highwaylot-garage", version: 1, exportedAt: new Date().toISOString(), ...read() }, null, 2); },
};

export function useGarage() {
  const g = useSyncExternalStore(subscribe, read, () => EMPTY);
  const active = g.cars.find((c) => c.id === g.active) || null;
  return { ...g, activeCar: active };
}

// Stage-1 compatible pair for partsLOT pages: [car, setCar].
// setCar(null) drops the active selection (the car stays saved).
export function useActiveCar() {
  const { activeCar } = useGarage();
  const setCar = (v) => (v ? garage.upsert(v) : garage.setActive(null));
  return [activeCar, setCar];
}
