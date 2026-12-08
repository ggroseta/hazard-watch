// Hazard Watch alert worker (Cloudflare Workers).
//
// Each phone ("device") keeps a list of what it wants to hear about:
//   - places: Weather Service warnings for up to 5 locations (1 without Plus)
//   - rivers: a USGS gauge rising above a chosen height or flow (Plus)
//   - fire:   a new wildfire starting within 10, 25 or 50 miles of any place (Plus)
// A cron trigger runs every minute: warnings every run, rivers and fires every 5 minutes.
//
// One file, no packages. Needs a KV namespace bound as SUBS and a cron of "* * * * *".
// Secrets: FCM_SERVICE_ACCOUNT (Firebase service-account JSON, for the iPhone app),
//          REVENUECAT_SECRET (RevenueCat secret API key, to confirm Plus purchases).
// Variables: CONTACT (https: or mailto: URL), MAX_SUBS (default 500),
//            PLUS_TEST_USERS (comma-separated app user ids given Plus without paying).
// The Web Push (VAPID) key pair is generated on first use and kept in KV.

const NWS = "https://api.weather.gov";
const USGS = "https://waterservices.usgs.gov/nwis/iv/";
const FIRES = "https://services3.arcgis.com/T4QMspbfLg3qTGWY/arcgis/rest/services/WFIGS_Incident_Locations_Current/FeatureServer/0/query";
const FREE = { places: 1, rivers: 0 }, PLUS = { places: 5, rivers: 10 };
const RADII = [10, 25, 50];
const STALE_MS = 6 * 3600e3; // ignore gauge readings older than this

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };
    const json = (obj, status = 200) =>
      new Response(JSON.stringify(obj), { status, headers: { ...cors, "Content-Type": "application/json" } });
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });

    try {
      const path = url.pathname;
      if (path === "/" || path === "/health") {
        const subs = await loadSubs(env);
        return json({ ok: true, subscribers: subs.length });
      }
      if (path === "/vapid" && req.method === "GET") {
        return json({ publicKey: (await vapidKeys(env)).publicKey });
      }
      // Older web pages send one location here; it's the same as /device with one place.
      if (path === "/subscribe" && req.method === "POST") {
        const b = await req.json();
        return json(...await saveDevice(env, { ...b, places: [{ id: "p1", lat: b.lat, lon: b.lon, label: b.label, url: b.url, level: b.level }] }));
      }
      if (path === "/device" && req.method === "POST") {
        return json(...await saveDevice(env, await req.json()));
      }
      if (path === "/device/get" && req.method === "POST") {
        const { endpoint } = await req.json();
        const d = (await loadSubs(env)).find(s => s.endpoint === endpoint);
        return d ? json(publicView(d)) : json({ error: "Not subscribed" }, 404);
      }
      if (path === "/unsubscribe" && req.method === "POST") {
        const { endpoint } = await req.json();
        const subs = await loadSubs(env);
        const left = subs.filter(s => s.endpoint !== endpoint);
        if (left.length !== subs.length) await saveSubs(env, left);
        return json({ ok: true });
      }
      if (path === "/test" && req.method === "POST") {
        const { endpoint } = await req.json();
        const d = (await loadSubs(env)).find(s => s.endpoint === endpoint);
        if (!d) return json({ error: "Not subscribed" }, 404);
        const names = d.places.map(p => p.label).join(", ");
        const r = await sendPush(env, d, {
          title: "Hazard Watch test",
          body: `Alerts are on for ${names}. You'll be notified when a new one is issued.`,
          tag: "test",
          url: d.places[0]?.url,
        });
        return json({ ok: r.ok, status: r.status }, r.ok ? 200 : 502);
      }
      return json({ error: "Not found" }, 404);
    } catch (e) {
      return json({ error: String(e && e.message || e) }, 500);
    }
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(checkAll(env, event.scheduledTime || Date.now()));
  },
};

// ---------- devices ----------
// All devices live in one KV value: one read per run, and a write only when
// something changed (KV's free tier allows 1,000 writes a day).

async function loadSubs(env) {
  return ((await env.SUBS.get("subs", "json")) || []).map(upgrade);
}
async function saveSubs(env, subs) {
  await env.SUBS.put("subs", JSON.stringify(subs));
}
// Records saved before Plus had one location at the top level.
function upgrade(d) {
  if (d.places) return d;
  const { lat, lon, label, url, level, seen, ...rest } = d;
  return { ...rest, places: [{ id: "p1", lat, lon, label, url, level, seen: seen || [] }], rivers: [], fire: null };
}
const publicView = d => ({
  plus: hasPlus(d),
  places: d.places.map(({ seen, ...p }) => p),
  rivers: d.rivers.map(({ lastAbove, ...r }) => r),
  fire: d.fire ? { radiusMi: d.fire.radiusMi } : null,
});
const hasPlus = d => !!d.plusUntil && d.plusUntil > Date.now();

function cleanEndpoint(b) {
  if (b && typeof b.fcmToken === "string") {
    // iPhone app: a Firebase registration token instead of a browser subscription.
    return /^[\w:.-]{20,400}$/.test(b.fcmToken) ? { endpoint: "fcm:" + b.fcmToken } : null;
  }
  const s = b && b.subscription;
  if (!s || typeof s.endpoint !== "string" || !s.endpoint.startsWith("https://")) return null;
  if (!s.keys || typeof s.keys.p256dh !== "string" || typeof s.keys.auth !== "string") return null;
  return { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } };
}
const httpsUrl = u => (typeof u === "string" && u.startsWith("https://") ? u.slice(0, 300) : undefined);
const shortId = v => String(v || "").replace(/[^\w-]/g, "").slice(0, 40);

function cleanPlace(p, i) {
  const lat = +p?.lat, lon = +p?.lon;
  if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return {
    id: shortId(p.id) || `p${i + 1}`,
    lat: +lat.toFixed(4),
    lon: +lon.toFixed(4),
    label: String(p.label || "your location").slice(0, 80),
    url: httpsUrl(p.url),
    level: ["warnings", "watches", "all"].includes(p.level) ? p.level : "watches",
    seen: [],
  };
}
function cleanRiver(r, i) {
  const site = String(r?.site || "");
  const above = +r?.above;
  if (!/^\d{8,15}$/.test(site) || !["00065", "00060"].includes(r?.param) || !isFinite(above) || above <= 0) return null;
  return { id: shortId(r.id) || `r${i + 1}`, site, param: r.param, above, name: String(r.name || site).slice(0, 80), url: httpsUrl(r.url), lastAbove: null };
}

// Create or replace a device's alert list. Returns [body, status] for json().
async function saveDevice(env, b) {
  const base = cleanEndpoint(b);
  if (!base) return [{ error: "Bad subscription" }, 400];
  const places = (Array.isArray(b.places) ? b.places : []).map(cleanPlace);
  const rivers = (Array.isArray(b.rivers) ? b.rivers : []).map(cleanRiver);
  if (!places.length || places.some(p => !p) || rivers.some(r => !r)) return [{ error: "Bad subscription" }, 400];
  const fire = b.fire && RADII.includes(+b.fire.radiusMi) ? { radiusMi: +b.fire.radiusMi, seen: [] } : null;

  const subs = await loadSubs(env);
  const old = subs.find(s => s.endpoint === base.endpoint);
  const userId = shortId(b.userId) || old?.userId;
  const d = { ...base, userId, created: old?.created || new Date().toISOString(), plusUntil: old?.plusUntil, plusChecked: old?.plusChecked, places, rivers, fire };

  const wantsPlus = places.length > FREE.places || rivers.length > FREE.rivers || !!fire;
  if (wantsPlus) {
    await refreshPlus(env, d, true);
    if (!hasPlus(d)) return [{ error: "Hazard Watch Plus is needed for more than one location, river alerts and fire alerts.", plusRequired: true }, 402];
  }
  if (places.length > PLUS.places || rivers.length > PLUS.rivers) return [{ error: `Up to ${PLUS.places} locations and ${PLUS.rivers} river alerts.` }, 400];
  if (!old && subs.length >= (+env.MAX_SUBS || 500)) return [{ error: "Alert list is full" }, 429];

  // Carry over what was already seen, and start new entries from what's happening now,
  // so saving never replays old warnings or fires.
  for (const p of places) {
    const prev = old?.places.find(q => q.lat === p.lat && q.lon === p.lon);
    p.seen = prev ? prev.seen : (await activeAlerts(env, p.lat, p.lon)).map(a => a.id);
  }
  if (rivers.length) {
    const now = await gaugeReadings(env, rivers.map(r => r.site)).catch(() => new Map());
    for (const r of rivers) {
      const prev = old?.rivers.find(q => q.site === r.site && q.param === r.param && q.above === r.above);
      const v = now.get(`${r.site}:${r.param}`);
      r.lastAbove = prev ? prev.lastAbove : v ? v.value >= r.above : null;
    }
  }
  if (fire) fire.seen = old?.fire ? old.fire.seen : [...(await firesNear(env, places, fire.radiusMi)).keys()];

  const next = subs.filter(s => s.endpoint !== d.endpoint);
  next.push(d);
  await saveSubs(env, next);
  return [{ ok: true, ...publicView(d) }, 200];
}

// ---------- Plus (RevenueCat) ----------

async function refreshPlus(env, d, force) {
  if (!d.userId) return;
  if (!force && d.plusChecked && Date.now() - d.plusChecked < 6 * 3600e3) return;
  d.plusChecked = Date.now();
  const testers = String(env.PLUS_TEST_USERS || "").split(",").map(s => s.trim()).filter(Boolean);
  if (testers.includes(d.userId)) { d.plusUntil = Date.now() + 30 * 864e5; return; }
  if (!env.REVENUECAT_SECRET) return;
  const r = await fetch(`${env.REVENUECAT_BASE || "https://api.revenuecat.com"}/v1/subscribers/${encodeURIComponent(d.userId)}`, {
    headers: { Authorization: `Bearer ${env.REVENUECAT_SECRET}`, Accept: "application/json" },
  });
  if (!r.ok) return; // keep whatever we knew; try again later
  const e = (await r.json())?.subscriber?.entitlements?.plus;
  if (!e) { d.plusUntil = 0; return; }
  // A lifetime purchase has no expiry date.
  d.plusUntil = e.expires_date ? Date.parse(e.expires_date) : Date.now() + 3650 * 864e5;
}

// When Plus lapses, fall back to the free tier and say so once.
async function enforceTier(env, d) {
  const extra = d.places.length > FREE.places || d.rivers.length || d.fire;
  if (!extra) return false;
  if (hasPlus(d)) return false;
  await refreshPlus(env, d, false).catch(() => {});
  if (hasPlus(d) || !d.plusChecked || Date.now() - d.plusChecked > 60e3) return false; // only act on a fresh answer
  d.places = d.places.slice(0, FREE.places);
  d.rivers = [];
  d.fire = null;
  await sendPush(env, d, {
    title: "Hazard Watch Plus has ended",
    body: `Warning alerts continue for ${d.places[0].label}. Resubscribe in the app for more locations, river and fire alerts.`,
    tag: "plus-ended",
    url: d.places[0].url,
  }).catch(() => {});
  return true;
}

// ---------- the scheduled check ----------

async function checkAll(env, when) {
  const subs = await loadSubs(env);
  if (!subs.length) return;
  const minute = Math.floor(when / 60e3);
  const slow = minute % 5 === 0; // rivers and fires every 5 minutes
  let changed = false;
  const gone = new Set();
  const push = async (d, msg) => {
    if (gone.has(d.endpoint)) return;
    const r = await sendPush(env, d, msg).catch(() => ({ ok: false, status: 0 }));
    if (r.status === 404 || r.status === 410) gone.add(d.endpoint); // app deleted or alerts turned off
  };

  if (slow) for (const d of subs) if (await enforceTier(env, d)) changed = true;

  // Weather Service warnings: one request per distinct point.
  const points = new Map();
  for (const d of subs) for (const p of d.places) points.set(`${p.lat},${p.lon}`, null);
  await Promise.all([...points.keys()].map(async k => {
    const [lat, lon] = k.split(",");
    try { points.set(k, await activeAlerts(env, lat, lon)); } catch { points.set(k, null); }
  }));
  for (const d of subs) for (const p of d.places) {
    const alerts = points.get(`${p.lat},${p.lon}`);
    if (!alerts) continue; // NWS hiccup: try again next minute
    const seen = new Set(p.seen);
    for (const a of alerts) {
      if (seen.has(a.id)) continue;
      const q = a.properties;
      // An update or extension of a warning already sent references the earlier one: don't repeat it.
      const isUpdate = (q.references || []).some(r => seen.has(r["@id"]) || seen.has(r.identifier));
      if (q.messageType === "Cancel" || isUpdate || !wanted(p.level, q)) continue;
      await push(d, { title: q.event, body: `${p.label}: ${q.headline || q.areaDesc || ""}`.slice(0, 300), tag: a.id, severity: q.severity, url: p.url });
    }
    const now = alerts.map(a => a.id);
    if (now.length !== p.seen.length || now.some(id => !seen.has(id))) { p.seen = now; changed = true; }
  }

  if (slow) {
    // River gauges: one USGS request for every gauge anyone watches.
    const sites = [...new Set(subs.flatMap(d => d.rivers.map(r => r.site)))];
    const readings = sites.length ? await gaugeReadings(env, sites).catch(() => null) : null;
    if (readings) for (const d of subs) for (const r of d.rivers) {
      const v = readings.get(`${r.site}:${r.param}`);
      if (!v) continue;
      const unit = r.param === "00065" ? "ft" : "cfs";
      const fmt = n => `${n.toLocaleString("en-US", { maximumFractionDigits: 2 })} ${unit}`;
      if (r.lastAbove === false && v.value >= r.above) {
        await push(d, { title: `${r.name} is rising`, body: `Now ${fmt(v.value)}, above your alert level of ${fmt(r.above)}.`, tag: `river-${r.site}-${r.param}`, severity: "Severe", url: r.url });
        r.lastAbove = true; changed = true;
      } else if (r.lastAbove === true && v.value < r.above * 0.95) {
        // A 5% margin so a reading hovering at the line doesn't buzz every 15 minutes.
        await push(d, { title: `${r.name} is back down`, body: `Now ${fmt(v.value)}, below your alert level of ${fmt(r.above)}.`, tag: `river-${r.site}-${r.param}`, severity: "Minor", url: r.url });
        r.lastAbove = false; changed = true;
      } else if (r.lastAbove === null) {
        r.lastAbove = v.value >= r.above; changed = true;
      }
    }

    // Wildfires: one query per device (its places share one radius).
    for (const d of subs) {
      if (!d.fire || gone.has(d.endpoint)) continue;
      const fires = await firesNear(env, d.places, d.fire.radiusMi).catch(() => null);
      if (!fires) continue;
      const seen = new Set(d.fire.seen);
      for (const [id, f] of fires) {
        if (seen.has(id)) continue;
        await push(d, {
          title: `New wildfire: ${f.name}`,
          body: `${Math.round(f.miles)} miles from ${f.place}${f.acres ? `, about ${Math.round(f.acres).toLocaleString("en-US")} acres` : ""}. Follow local officials for evacuation orders.`,
          tag: `fire-${id}`, severity: f.miles <= 10 ? "Severe" : "Moderate", url: f.url,
        });
      }
      const now = [...fires.keys()];
      if (now.length !== d.fire.seen.length || now.some(id => !seen.has(id))) { d.fire.seen = now; changed = true; }
    }
  }

  if (gone.size) changed = true;
  if (changed) await saveSubs(env, subs.filter(d => !gone.has(d.endpoint)));
}

function wanted(level, p) {
  if (level === "all") return true;
  const e = p.event || "";
  if (/warning|emergency/i.test(e) || p.severity === "Extreme") return true;
  return level === "watches" && /watch/i.test(e);
}

async function activeAlerts(env, lat, lon) {
  const r = await fetch(`${env.NWS_BASE || NWS}/alerts/active?point=${lat},${lon}`, {
    headers: { Accept: "application/geo+json", "User-Agent": `(hazard-watch push, ${env.CONTACT || "no contact set"})` },
  });
  if (!r.ok) throw new Error(`NWS ${r.status}`);
  const d = await r.json();
  return d.features || [];
}

// Latest reading per "site:param", skipping missing and stale values.
async function gaugeReadings(env, sites) {
  const r = await fetch(`${env.USGS_BASE || USGS}?format=json&sites=${sites.join(",")}&parameterCd=00060,00065&siteStatus=active`);
  if (!r.ok) throw new Error(`USGS ${r.status}`);
  const out = new Map();
  for (const ts of (await r.json()).value?.timeSeries || []) {
    const v = ts.values?.[0]?.value?.at(-1);
    if (!v || +v.value === ts.variable.noDataValue || Date.now() - Date.parse(v.dateTime) > STALE_MS) continue;
    out.set(`${ts.sourceInfo.siteCode[0].value}:${ts.variable.variableCode[0].value}`, { value: +v.value, time: v.dateTime });
  }
  return out;
}

const milesBetween = (a, b, c, d) => {
  const t = Math.PI / 180, x = Math.sin((c - a) * t / 2) ** 2 + Math.cos(a * t) * Math.cos(c * t) * Math.sin((d - b) * t / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.sqrt(x));
};

// Active wildfires within the radius of any of the places: id -> details (nearest place).
async function firesNear(env, places, radiusMi) {
  const out = new Map();
  for (const p of places) {
    const q = new URLSearchParams({
      where: "IncidentTypeCategory='WF'", geometry: `${p.lon},${p.lat}`, geometryType: "esriGeometryPoint",
      inSR: "4326", outSR: "4326", distance: String(radiusMi), units: "esriSRUnit_StatuteMile",
      outFields: "UniqueFireIdentifier,IncidentName,IncidentSize", f: "json",
    });
    const r = await fetch(`${env.FIRES_BASE || FIRES}?${q}`);
    if (!r.ok) throw new Error(`fires ${r.status}`);
    const d = await r.json();
    if (d.error) throw new Error(d.error.message);
    for (const f of d.features || []) {
      const id = f.attributes.UniqueFireIdentifier;
      if (!id) continue;
      const miles = milesBetween(p.lat, p.lon, f.geometry.y, f.geometry.x);
      if (out.has(id) && out.get(id).miles <= miles) continue;
      out.set(id, { name: String(f.attributes.IncidentName || "Unnamed").replace(/\s+fire$/i, "") + " Fire", acres: f.attributes.IncidentSize, miles, place: p.label, url: p.url });
    }
  }
  return out;
}

// ---------- Web Push (RFC 8291 encryption, RFC 8292 VAPID) ----------

const enc = new TextEncoder();
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const concat = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};
const hmac = async (key, data) =>
  new Uint8Array(await crypto.subtle.sign("HMAC", await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]), data));

async function vapidKeys(env) {
  const stored = await env.SUBS.get("vapid", "json");
  if (stored) return stored;
  const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const v = {
    publicKey: b64u(await crypto.subtle.exportKey("raw", kp.publicKey)),
    privateJwk: await crypto.subtle.exportKey("jwk", kp.privateKey),
  };
  await env.SUBS.put("vapid", JSON.stringify(v));
  return v;
}

async function vapidHeader(env, endpoint) {
  const v = await vapidKeys(env);
  const key = await crypto.subtle.importKey("jwk", v.privateJwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const aud = new URL(endpoint).origin;
  const sub = /^(https:|mailto:)/.test(env.CONTACT || "") ? env.CONTACT : "https://github.com/";
  const head = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub })));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(`${head}.${claims}`));
  return `vapid t=${head}.${claims}.${b64u(sig)}, k=${v.publicKey}`;
}

export async function encryptPayload(p256dh, auth, plaintext) {
  const uaPublic = unb64u(p256dh);
  const authSecret = unb64u(auth);
  const as = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey("raw", as.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", uaPublic, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ecdhSecret = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, as.privateKey, 256));

  const prkKey = await hmac(authSecret, ecdhSecret);
  const ikm = await hmac(prkKey, concat(enc.encode("WebPush: info\0"), uaPublic, asPublic, new Uint8Array([1])));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, concat(enc.encode("Content-Encoding: aes128gcm\0"), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, concat(enc.encode("Content-Encoding: nonce\0"), new Uint8Array([1])))).slice(0, 12);

  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const data = concat(typeof plaintext === "string" ? enc.encode(plaintext) : plaintext, new Uint8Array([2]));
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, data));

  const header = new Uint8Array(21 + asPublic.length);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, 4096);
  header[20] = asPublic.length;
  header.set(asPublic, 21);
  return concat(header, cipher);
}

async function sendPush(env, sub, message) {
  if (sub.endpoint.startsWith("fcm:")) return sendFcm(env, sub.endpoint.slice(4), message);
  const body = await encryptPayload(sub.keys.p256dh, sub.keys.auth, JSON.stringify(message));
  return fetch(sub.endpoint, {
    method: "POST",
    headers: {
      Authorization: await vapidHeader(env, sub.endpoint),
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: "3600",
      Urgency: "high",
    },
    body,
  });
}

// ---------- Firebase Cloud Messaging (iPhone app) ----------

let fcmAuth = null; // { token, exp, project }

async function fcmAccess(env) {
  if (fcmAuth && fcmAuth.exp > Date.now() + 60e3) return fcmAuth;
  if (!env.FCM_SERVICE_ACCOUNT) throw new Error("FCM_SERVICE_ACCOUNT is not set");
  const sa = JSON.parse(env.FCM_SERVICE_ACCOUNT);
  const der = unb64u(sa.private_key.replace(/-----[^-]+-----|\s/g, "").replace(/\+/g, "-").replace(/\//g, "_"));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const now = Math.floor(Date.now() / 1000);
  const head = b64u(enc.encode(JSON.stringify({ alg: "RS256", typ: "JWT" })));
  const claims = b64u(enc.encode(JSON.stringify({
    iss: sa.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: sa.token_uri || "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600,
  })));
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, enc.encode(`${head}.${claims}`));
  const r = await fetch(sa.token_uri || "https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `grant_type=${encodeURIComponent("urn:ietf:params:oauth:grant-type:jwt-bearer")}&assertion=${head}.${claims}.${b64u(sig)}`,
  });
  const d = await r.json();
  if (!r.ok || !d.access_token) throw new Error("Google sign-in failed: " + (d.error_description || d.error || r.status));
  fcmAuth = { token: d.access_token, exp: Date.now() + (d.expires_in || 3600) * 1000, project: sa.project_id };
  return fcmAuth;
}

async function sendFcm(env, token, message) {
  const a = await fcmAccess(env);
  const urgent = message.severity === "Extreme" || message.severity === "Severe";
  const r = await fetch(`https://fcm.googleapis.com/v1/projects/${a.project}/messages:send`, {
    method: "POST",
    headers: { Authorization: `Bearer ${a.token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ message: {
      token,
      notification: { title: message.title, body: message.body },
      data: { url: message.url || "", tag: message.tag || "" },
      apns: {
        headers: { "apns-priority": "10", ...(message.tag ? { "apns-collapse-id": String(message.tag).slice(-64) } : {}) },
        payload: { aps: { sound: "default", "thread-id": "alerts", "interruption-level": urgent ? "time-sensitive" : "active" } },
      },
    } }),
  });
  // An app that was deleted or whose token expired answers 404 UNREGISTERED: report it as gone.
  if (r.status === 404) return { ok: false, status: 410 };
  return { ok: r.ok, status: r.status };
}
