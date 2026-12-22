// partsLOT data loading + integrity checks, shared by the sweep, the SQL
// seed generator and the prerender. The JSON in data/partslot/ is the
// reviewed source of truth; Supabase receives a copy via partslot_seed.sql.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
export const dataDir = path.join(root, "data", "partslot");
const read = (f) => JSON.parse(fs.readFileSync(path.join(dataDir, f), "utf8"));

export function loadPartsData() {
  const linkFile = path.join(dataDir, "link-checks.json");
  return {
    sources: read("sources.json"),
    catalog: read("catalog.json"),
    symptoms: read("symptoms.json"),
    suppliers: read("suppliers.json"),
    linkChecks: fs.existsSync(linkFile) ? JSON.parse(fs.readFileSync(linkFile, "utf8")) : { checkedAt: null, results: {} },
  };
}

// Returns a list of problems; empty means the data is consistent.
export function validatePartsData(d) {
  const errors = [];
  const ids = (arr, label) => {
    const set = new Set();
    for (const x of arr) {
      if (set.has(x.id)) errors.push(`${label}: duplicate id ${x.id}`);
      set.add(x.id);
    }
    return set;
  };
  const sources = ids(d.sources, "sources");
  const systems = ids(d.catalog.systems, "systems");
  const assemblies = ids(d.catalog.assemblies, "assemblies");
  const components = ids(d.catalog.components, "components");
  ids(d.symptoms, "symptoms");
  ids(d.suppliers, "suppliers");

  for (const s of d.sources) {
    if (!/^https:\/\//.test(s.url)) errors.push(`source ${s.id}: url must be https`);
    if (!(s.reliability >= 1 && s.reliability <= 5)) errors.push(`source ${s.id}: reliability 1-5`);
  }
  const needSources = (list, where) => {
    if (!list?.length) errors.push(`${where}: no sources`);
    for (const id of list || []) if (!sources.has(id)) errors.push(`${where}: unknown source ${id}`);
  };
  for (const a of d.catalog.assemblies) if (!systems.has(a.system_id)) errors.push(`assembly ${a.id}: unknown system`);
  for (const c of d.catalog.components) {
    if (!assemblies.has(c.assembly_id)) errors.push(`component ${c.id}: unknown assembly`);
    if (!c.published) continue;
    const sections = new Set(c.knowledge.map((k) => k.section));
    for (const req of ["symptom", "cause", "diagnostic_step"]) if (!sections.has(req)) errors.push(`component ${c.id}: missing ${req}`);
    c.knowledge.forEach((k, i) => {
      needSources(k.sources, `component ${c.id} knowledge[${i}]`);
      const internalOnly = k.sources?.every((id) => d.sources.find((s) => s.id === id)?.kind === "internal");
      if (internalOnly && k.basis !== "internal") errors.push(`component ${c.id} knowledge[${i}]: only an internal note backs it, so mark basis "internal"`);
    });
    for (const r of c.related || []) if (!components.has(r.id)) errors.push(`component ${c.id}: unknown related ${r.id}`);
  }
  for (const s of d.symptoms) {
    if (!s.causes?.length) errors.push(`symptom ${s.id}: no causes`);
    if (s.owner_words) {
      const ow = s.owner_words;
      if (!Array.isArray(ow.phrases) || !ow.phrases.length) errors.push(`symptom ${s.id}: owner_words has no phrases`);
      needSources([ow.source], `symptom ${s.id} owner_words`);
    }
    for (const c of s.causes) {
      if (!components.has(c.component)) errors.push(`symptom ${s.id}: unknown component ${c.component}`);
      else if (!d.catalog.components.find((x) => x.id === c.component).published) errors.push(`symptom ${s.id}: links unpublished component ${c.component}`);
      needSources(c.sources, `symptom ${s.id} cause ${c.component}`);
    }
  }
  for (const s of d.suppliers) {
    if (!/^https:\/\//.test(s.homepage)) errors.push(`supplier ${s.id}: homepage must be https`);
    if (s.search_template && !s.search_template.includes("{q}")) errors.push(`supplier ${s.id}: search_template needs {q}`);
  }
  return errors;
}

// The URLs the sweep checks: every source, every supplier homepage, and one
// sample of each supplier's deep-link template.
export function sweepTargets(d) {
  const sample = { q: "2019+toyota+camry+brake+pads", make: "toyota", year: "2019", model: "camry" };
  const fill = (t) => t.replace(/\{(\w+)\}/g, (_, k) => sample[k] ?? "");
  const out = [];
  for (const s of d.sources) if (s.kind !== "internal") out.push({ url: s.url, kind: "source", id: s.id });
  for (const s of d.suppliers) {
    out.push({ url: s.homepage, kind: "supplier", id: s.id });
    if (s.search_template) out.push({ url: fill(s.search_template), kind: "supplier_search", id: s.id });
    if (s.vehicle_template) out.push({ url: fill(s.vehicle_template), kind: "supplier_vehicle", id: s.id });
  }
  return out;
}
