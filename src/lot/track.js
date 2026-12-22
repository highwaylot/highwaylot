// Anonymous product events for the admin dashboard. Each event is a type
// plus a few fixed fields (product, part, model, year): never free text,
// VINs, names or the garage's notes. Stored in the existing `events` table
// with the per-visit session id, like the rest of the site's analytics.
import { supabase } from "../lib/supabaseClient";

export function track(type, payload = {}) {
  if (typeof window === "undefined") return;
  let session_id = null, src = null;
  try { session_id = sessionStorage.getItem("hl_session_id"); src = sessionStorage.getItem("hl_src"); } catch {}
  const body = { ...payload };
  if (session_id) body.session_id = session_id;
  if (src) body.src = src;
  supabase.from("events").insert({ type, payload: body }).then(() => {}, () => {});
}

// One page_view per path per visit, for LOT product pages only.
const PRODUCT = [["/parts", "parts"], ["/wikilot", "wiki"], ["/value", "value"], ["/garage", "garage"]];
export function trackPageView(pathname) {
  const hit = pathname === "/" ? "home" : PRODUCT.find(([p]) => pathname.startsWith(p))?.[1];
  if (!hit) return;
  try {
    const key = "hl_pv:" + pathname;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
  } catch {}
  track("page_view", { product: hit, path: pathname.slice(0, 120) });
}
