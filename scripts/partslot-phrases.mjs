// Mines how owners actually describe car problems, from the free-text
// narratives in NHTSA owner complaints (public US government data).
// Output: raw JSON (word counts and short example phrases) at the path given;
// the trimmed counts are kept in data/partslot/phrases.json.
// Used for search matching and the "how owners describe it" lines, never as
// a failure rate. Run by hand: node scripts/partslot-phrases.mjs
import fs from "node:fs";

const live = JSON.parse(fs.readFileSync("data/live-data.json", "utf8"));
const YEARS = [2010, 2013, 2016, 2019];
const AREAS = /SUSPENSION|STEERING|SERVICE BRAKES|WHEELS|POWER TRAIN|TIRES/;

// Each symptom: what the owner hears or feels, plus the situation.
const SYMPTOMS = {
  "clunking-noise-when-turning": { sound: /\b(clunk\w*|knock\w*|thunk\w*|pop\w*|clank\w*)\b/, when: /\b(turn\w*|steer\w*)\b/ },
  "clicking-noise-when-turning": { sound: /\b(click\w*|tick\w*|snap\w*)\b/, when: /\b(turn\w*|steer\w*)\b/ },
  "clunk-over-bumps": { sound: /\b(clunk\w*|knock\w*|rattl\w*|thunk\w*|bang\w*|clank\w*)\b/, when: /\b(bump\w*|pothole\w*|rough road\w*|uneven|railroad|speed bump\w*)\b/ },
  "humming-noise-that-gets-louder-with-speed": { sound: /\b(humm?\w*|hum|grow\w*|roar\w*|drone|droning|whin\w*|wom\w*)\b/, when: /\b(speed\w*|mph|highway|faster|accelerat\w*)\b/ },
  "squealing-or-grinding-when-braking": { sound: /\b(squeal\w*|squeak\w*|grind\w*|screech\w*|scrap\w*)\b/, when: /\b(brak\w*|stop\w*|pedal)\b/ },
  "steering-wanders-or-feels-loose": { sound: /\b(wander\w*|loose|play|drift\w*|pull\w*|sloppy|vague|shimmy\w*|wobbl\w*)\b/, when: /\b(steer\w*|wheel|highway|straight|lane)\b/ },
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(make, model, year) {
  const url = `https://api.nhtsa.gov/complaints/complaintsByVehicle?make=${encodeURIComponent(make)}&model=${encodeURIComponent(model)}&modelYear=${year}`;
  for (let i = 0; i < 3; i++) {
    try { const r = await fetch(url); if (r.ok) return (await r.json()).results || []; } catch {}
    await sleep(1500 * (i + 1));
  }
  return [];
}

const sentences = (t) => t.toLowerCase().replace(/\s+/g, " ").split(/(?<=[.!?;])\s+/);
// Short phrase around the sound word: up to 2 words before, 6 after.
function phraseAround(s, re) {
  const w = s.split(" ");
  const i = w.findIndex((x) => re.test(x));
  if (i < 0) return null;
  return w.slice(Math.max(0, i - 2), i + 7).join(" ").replace(/[^a-z0-9 '-]/g, "").trim();
}

const out = {};
for (const id of Object.keys(SYMPTOMS)) out[id] = { matches: 0, words: {}, examples: [] };
let narratives = 0;
const keys = Object.keys(live.nhtsa);
const jobs = keys.flatMap((key) => YEARS.map((y) => [key, y]));
async function worker() {
  while (jobs.length) {
    const [key, y] = jobs.shift();
    const [make, model] = key.split("/");
    const rows = await get(make, model.replace(/-/g, " "), y);
    for (const c of rows) {
      if (!AREAS.test(c.components || "") || !c.summary) continue;
      narratives++;
      for (const s of sentences(c.summary)) {
        for (const [id, rule] of Object.entries(SYMPTOMS)) {
          if (!rule.sound.test(s) || !rule.when.test(s)) continue;
          const o = out[id]; o.matches++;
          const sw = s.match(rule.sound)[0];
          o.words[sw] = (o.words[sw] || 0) + 1;
          const p = phraseAround(s, rule.sound);
          if (p && o.examples.length < 400) o.examples.push(p);
        }
      }
    }
    await sleep(200);
  }
}
await Promise.all(Array.from({ length: 4 }, worker));
for (const o of Object.values(out)) {
  o.words = Object.fromEntries(Object.entries(o.words).sort((a, b) => b[1] - a[1]).slice(0, 15));
}
fs.writeFileSync(process.argv[2] || "phrases-raw.json", JSON.stringify({ generatedAt: new Date().toISOString(), years: YEARS, models: keys.length, narratives, symptoms: out }, null, 1));
console.log("\nnarratives", narratives);
