// partsLOT sweep — run every 48–72 h by .github/workflows/partslot-sweep.yml.
//
// 1. Checks the catalog's integrity (fails the run on bad data).
// 2. Checks every source and supplier link, one request at a time with a
//    pause between them. It only fetches the public pages we link to; it
//    does not scrape prices or stock. Sites that refuse automated requests
//    are recorded as "blocked" (unverified), not as broken.
// 3. Writes data/partslot/link-checks.json, and appends every status change
//    to data/partslot/changes.json for review in the admin dashboard.
import fs from "node:fs";
import path from "node:path";
import { dataDir, loadPartsData, validatePartsData, sweepTargets } from "./partslot-lib.mjs";

const data = loadPartsData();
const errors = validatePartsData(data);
if (errors.length) {
  console.error(`partslot: ${errors.length} data problem(s):\n  ${errors.join("\n  ")}`);
  process.exit(1);
}
if (process.argv.includes("--validate-only")) {
  console.log("partslot: data is consistent");
  process.exit(0);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const UA = "Mozilla/5.0 (compatible; HIGHWAYLOT-linkcheck/1.0; +https://www.highwaylot.com)";

async function check(url) {
  try {
    const res = await fetch(url, { redirect: "follow", headers: { "User-Agent": UA, Accept: "text/html" }, signal: AbortSignal.timeout(20000) });
    res.body?.cancel?.();
    const code = res.status;
    const final = res.url;
    let status;
    if (code >= 200 && code < 300) status = new URL(final).host === new URL(url).host ? "ok" : "redirected";
    else if ([401, 403, 405, 406, 410, 429, 503].includes(code)) status = "blocked";
    else if (code === 404) status = "broken";
    else status = "error";
    return { status, code, final };
  } catch (e) {
    return { status: "error", code: null, final: null, error: String(e.name || e) };
  }
}

const previous = data.linkChecks.results || {};
const results = {};
const changes = [];
const now = new Date().toISOString();
for (const t of sweepTargets(data)) {
  const r = await check(t.url);
  results[t.url] = { ...r, kind: t.kind, id: t.id, checkedAt: now };
  const before = previous[t.url]?.status;
  if (before !== r.status) changes.push({ at: now, kind: r.status === "broken" ? "broken_link" : "update", entity: t.kind, id: t.id, url: t.url, from: before ?? null, to: r.status, code: r.code });
  console.log(`${r.status.padEnd(10)} ${String(r.code ?? "-").padEnd(4)} ${t.url}`);
  await sleep(1500);
}

fs.writeFileSync(path.join(dataDir, "link-checks.json"), JSON.stringify({ checkedAt: now, results }, null, 2) + "\n");
if (changes.length) {
  const file = path.join(dataDir, "changes.json");
  const log = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : [];
  fs.writeFileSync(file, JSON.stringify([...log, ...changes].slice(-2000), null, 2) + "\n");
}
const count = (s) => Object.values(results).filter((r) => r.status === s).length;
console.log(`partslot sweep: ${Object.keys(results).length} links — ok ${count("ok")}, redirected ${count("redirected")}, blocked ${count("blocked")}, broken ${count("broken")}, error ${count("error")}; ${changes.length} change(s)`);
