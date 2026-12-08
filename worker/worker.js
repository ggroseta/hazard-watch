// Hazard Watch push worker (Cloudflare Workers).
//
// Every minute it asks the National Weather Service for active alerts at each
// registered location and sends a Web Push notification for each new one.
//
// One file, no packages: paste it into the Cloudflare dashboard editor.
// Needs one KV namespace bound as SUBS and a cron trigger of "* * * * *".
// iPhone app alerts go through Firebase Cloud Messaging and need one secret,
// FCM_SERVICE_ACCOUNT: the Firebase service-account JSON file's contents.
// Optional variables: CONTACT (sent to NWS as User-Agent and to push services
// as the VAPID subject; an https: or mailto: URL), MAX_SUBS (default 50).
//
// The VAPID key pair is generated on first use and kept in KV, so there are no
// secrets to set by hand.

const NWS = "https://api.weather.gov";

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
      if (url.pathname === "/" || url.pathname === "/health") {
        const subs = await loadSubs(env);
        return json({ ok: true, subscribers: subs.length });
      }
      if (url.pathname === "/vapid" && req.method === "GET") {
        const v = await vapidKeys(env);
        return json({ publicKey: v.publicKey });
      }
      if (url.pathname === "/subscribe" && req.method === "POST") {
        const body = await req.json();
        const sub = cleanSub(body);
        if (!sub) return json({ error: "Bad subscription" }, 400);
        const subs = (await loadSubs(env)).filter(s => s.endpoint !== sub.endpoint);
        if (subs.length >= (+env.MAX_SUBS || 50)) return json({ error: "Alert list is full" }, 429);
        // Start with what's already active, so turning alerts on doesn't replay old warnings.
        sub.seen = (await activeAlerts(env, sub.lat, sub.lon)).map(a => a.id);
        subs.push(sub);
        await saveSubs(env, subs);
        return json({ ok: true, active: sub.seen.length });
      }
      if (url.pathname === "/unsubscribe" && req.method === "POST") {
        const { endpoint } = await req.json();
        const subs = await loadSubs(env);
        const left = subs.filter(s => s.endpoint !== endpoint);
        if (left.length !== subs.length) await saveSubs(env, left);
        return json({ ok: true });
      }
      if (url.pathname === "/test" && req.method === "POST") {
        const { endpoint } = await req.json();
        const sub = (await loadSubs(env)).find(s => s.endpoint === endpoint);
        if (!sub) return json({ error: "Not subscribed" }, 404);
        const r = await sendPush(env, sub, {
          title: "Hazard Watch test",
          body: `Alerts are on for ${sub.label}. You'll be notified when a new one is issued.`,
          tag: "test",
          url: sub.url,
        });
        return json({ ok: r.ok, status: r.status }, r.ok ? 200 : 502);
      }
      return json({ error: "Not found" }, 404);
    } catch (e) {
      return json({ error: String(e && e.message || e) }, 500);
    }
  },

  async scheduled(_event, env, ctx) {
    ctx.waitUntil(checkAll(env));
  },
};

// ---------- subscribers ----------
// All subscribers live in one KV value so each run costs one read, and a write
// only when something changed (KV's free tier allows 1,000 writes a day).

async function loadSubs(env) {
  return (await env.SUBS.get("subs", "json")) || [];
}
async function saveSubs(env, subs) {
  await env.SUBS.put("subs", JSON.stringify(subs));
}

function cleanSub(b) {
  if (b && typeof b.fcmToken === "string") {
    // iPhone app: a Firebase registration token instead of a browser subscription.
    if (!/^[\w:.-]{20,400}$/.test(b.fcmToken)) return null;
    return cleanPlace(b, { endpoint: "fcm:" + b.fcmToken });
  }
  const s = b && b.subscription;
  if (!s || typeof s.endpoint !== "string" || !s.endpoint.startsWith("https://")) return null;
  if (!s.keys || typeof s.keys.p256dh !== "string" || typeof s.keys.auth !== "string") return null;
  return cleanPlace(b, { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } });
}

function cleanPlace(b, base) {
  const lat = +b.lat, lon = +b.lon;
  if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  const level = ["warnings", "watches", "all"].includes(b.level) ? b.level : "watches";
  return {
    ...base,
    lat: +lat.toFixed(4),
    lon: +lon.toFixed(4),
    label: String(b.label || "your location").slice(0, 80),
    url: typeof b.url === "string" && b.url.startsWith("https://") ? b.url.slice(0, 300) : undefined,
    level,
    seen: [],
    created: new Date().toISOString(),
  };
}

// ---------- the minute check ----------

async function checkAll(env) {
  const subs = await loadSubs(env);
  if (!subs.length) return;

  // One NWS request per distinct point.
  const points = new Map();
  for (const s of subs) points.set(`${s.lat},${s.lon}`, null);
  await Promise.all([...points.keys()].map(async k => {
    const [lat, lon] = k.split(",");
    try { points.set(k, await activeAlerts(env, lat, lon)); } catch { points.set(k, null); }
  }));

  let changed = false;
  const keep = [];
  for (const s of subs) {
    const alerts = points.get(`${s.lat},${s.lon}`);
    if (!alerts) { keep.push(s); continue; } // NWS hiccup: try again next minute
    const seen = new Set(s.seen);
    let gone = false;
    for (const a of alerts) {
      if (seen.has(a.id)) continue;
      const p = a.properties;
      // An update or extension of a warning already sent references the earlier one: don't repeat it.
      const isUpdate = (p.references || []).some(r => seen.has(r["@id"]) || seen.has(r.identifier));
      if (p.messageType === "Cancel" || isUpdate || !wanted(s.level, p)) continue;
      const r = await sendPush(env, s, {
        title: p.event,
        body: `${s.label}: ${p.headline || p.areaDesc || ""}`.slice(0, 300),
        tag: a.id,
        severity: p.severity,
        url: s.url,
      }).catch(() => ({ ok: false, status: 0 }));
      if (r.status === 404 || r.status === 410) { gone = true; break; } // phone unsubscribed
    }
    const now = alerts.map(a => a.id);
    if (gone) { changed = true; continue; }
    if (now.length !== s.seen.length || now.some(id => !seen.has(id))) { s.seen = now; changed = true; }
    keep.push(s);
  }
  if (changed) await saveSubs(env, keep);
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
