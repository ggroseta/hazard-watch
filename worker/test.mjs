// Offline test for worker.js: run with `node worker/test.mjs`.
// Plays the part of a phone (decrypts each push, checks the VAPID signature)
// and of the Weather Service (serves alerts that change between runs).
import assert from "node:assert/strict";
import worker, { wanted } from "./worker.js";

const subtle = crypto.subtle;
const b64u = b => Buffer.from(b).toString("base64url");
const unb64u = s => new Uint8Array(Buffer.from(s, "base64url"));
const hmac = async (k, d) => new Uint8Array(await subtle.sign("HMAC", await subtle.importKey("raw", k, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]), d));
const cat = (...p) => new Uint8Array(Buffer.concat(p.map(x => Buffer.from(x))));

// --- a fake phone ---
const ua = await subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
const uaPub = new Uint8Array(await subtle.exportKey("raw", ua.publicKey));
const authSecret = crypto.getRandomValues(new Uint8Array(16));
const ENDPOINT = "https://push.example.test/send/abc";

async function decrypt(body) {
  const salt = body.slice(0, 16), rs = new DataView(body.buffer, body.byteOffset).getUint32(16), idlen = body[20];
  assert.equal(rs, 4096); assert.equal(idlen, 65);
  const asPub = body.slice(21, 21 + idlen), cipher = body.slice(21 + idlen);
  const asKey = await subtle.importKey("raw", asPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ecdh = new Uint8Array(await subtle.deriveBits({ name: "ECDH", public: asKey }, ua.privateKey, 256));
  const prkKey = await hmac(authSecret, ecdh);
  const ikm = await hmac(prkKey, cat(Buffer.from("WebPush: info\0"), uaPub, asPub, [1]));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, cat(Buffer.from("Content-Encoding: aes128gcm\0"), [1]))).slice(0, 16);
  const nonce = (await hmac(prk, cat(Buffer.from("Content-Encoding: nonce\0"), [1]))).slice(0, 12);
  const key = await subtle.importKey("raw", cek, "AES-GCM", false, ["decrypt"]);
  const plain = new Uint8Array(await subtle.decrypt({ name: "AES-GCM", iv: nonce }, key, cipher));
  assert.equal(plain.at(-1), 2, "last-record delimiter");
  return JSON.parse(Buffer.from(plain.slice(0, -1)).toString());
}

async function checkVapid(auth) {
  const m = auth.match(/^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/);
  assert.ok(m, "VAPID header shape");
  const [, h, c, s, k] = m;
  const claims = JSON.parse(Buffer.from(c, "base64url"));
  assert.equal(claims.aud, "https://push.example.test");
  assert.ok(claims.exp > Date.now() / 1000 && claims.exp < Date.now() / 1000 + 86400);
  assert.match(claims.sub, /^(https:|mailto:)/);
  const pub = await subtle.importKey("raw", unb64u(k), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
  assert.ok(await subtle.verify({ name: "ECDSA", hash: "SHA-256" }, pub, unb64u(s), Buffer.from(`${h}.${c}`)), "VAPID signature");
  return k;
}

// --- fake Weather Service and push service ---
let active = [];
const received = [];
let pushStatus = 201;
const alert = (id, event, extra = {}) => ({ id: `https://api.weather.gov/alerts/${id}`, properties: { id, event, headline: `${event} issued`, severity: "Severe", messageType: "Alert", references: [], ...extra } });
globalThis.fetch = async (url, init = {}) => {
  url = String(url);
  if (url.startsWith("https://api.weather.gov/alerts/active")) {
    assert.match(init.headers["User-Agent"], /hazard-watch/);
    return new Response(JSON.stringify({ features: active }), { status: 200 });
  }
  if (url === ENDPOINT) {
    assert.equal(init.headers["Content-Encoding"], "aes128gcm");
    const k = await checkVapid(init.headers.Authorization);
    received.push({ msg: await decrypt(new Uint8Array(init.body)), k });
    return new Response("", { status: pushStatus });
  }
  throw new Error("unexpected fetch " + url);
};

// --- fake KV ---
const store = new Map();
let writes = 0;
const env = {
  CONTACT: "https://example.test/contact",
  SUBS: {
    async get(k, type) { const v = store.get(k); return v == null ? null : type === "json" ? JSON.parse(v) : v; },
    async put(k, v) { writes++; store.set(k, v); },
  },
};
const call = async (path, body) => {
  const r = await worker.fetch(new Request("https://w.test" + path, body ? { method: "POST", body: JSON.stringify(body) } : {}), env);
  return { status: r.status, body: await r.json() };
};
// Each tick is a new minute; every 5th minute also checks rivers and fires.
let clock = 5 * 60e3 * 6000000;
const tick = async (slow = false) => {
  clock += 60e3;
  if (slow) while (Math.floor(clock / 60e3) % 5) clock += 60e3;
  let p; await worker.scheduled({ scheduledTime: clock }, env, { waitUntil: x => (p = x) }); await p;
};
const subscription = { endpoint: ENDPOINT, keys: { p256dh: b64u(uaPub), auth: b64u(authSecret) } };

// 1. key is created once and stays the same
const k1 = (await call("/vapid")).body.publicKey;
assert.equal(unb64u(k1).length, 65);
assert.equal((await call("/vapid")).body.publicKey, k1);

// 2. subscribing with a warning already active doesn't replay it
active = [alert("a1", "Excessive Heat Warning")];
assert.equal((await call("/subscribe", { subscription, lat: 33.45, lon: -112.07, label: "Phoenix, AZ 85004", url: "https://x.github.io/hazard-watch/#85004" })).status, 200);
await tick();
assert.equal(received.length, 0, "no replay of existing alert");

// 3. test notification
assert.equal((await call("/test", { endpoint: ENDPOINT })).status, 200);
assert.equal(received.at(-1).msg.title, "Hazard Watch test");
assert.equal(received.at(-1).k, k1);

// 4. a new warning is pushed once
active = [alert("a1", "Excessive Heat Warning"), alert("a2", "Flash Flood Warning")];
await tick(); await tick();
const floods = received.filter(r => r.msg.title === "Flash Flood Warning");
assert.equal(floods.length, 1, "new warning sent exactly once");
assert.match(floods[0].msg.body, /^Phoenix, AZ 85004: /);
assert.equal(floods[0].msg.url, "https://x.github.io/hazard-watch/#85004");

// 5. an extension of that warning, a cancel and an advisory are not pushed (default level: warnings + watches)
active = [alert("a1", "Excessive Heat Warning"),
  alert("a3", "Flash Flood Warning", { messageType: "Update", references: [{ "@id": "https://api.weather.gov/alerts/a2", identifier: "a2" }] }),
  alert("a4", "Dust Advisory", { severity: "Moderate" }),
  alert("a5", "Tornado Watch", { severity: "Moderate" })];
const before = received.length;
await tick();
assert.deepEqual(received.slice(before).map(r => r.msg.title), ["Tornado Watch"]);

// 6. quiet minutes cost no KV writes
const w = writes; await tick(); await tick();
assert.equal(writes, w, "no writes when nothing changed");

// 7. a phone that unsubscribed (410) is dropped
active = [...active, alert("a6", "Severe Thunderstorm Warning")];
pushStatus = 410;
await tick();
assert.equal((await call("/health")).body.subscribers, 0);

// 8. bad input is refused
assert.equal((await call("/subscribe", { subscription: { endpoint: "http://insecure" }, lat: 1, lon: 1 })).status, 400);

// ---------- iPhone app path (Firebase Cloud Messaging) ----------
const rsa = await subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
const pem = "-----BEGIN PRIVATE KEY-----\n" + Buffer.from(await subtle.exportKey("pkcs8", rsa.privateKey)).toString("base64").replace(/.{64}/g, "$&\n") + "\n-----END PRIVATE KEY-----\n";
env.FCM_SERVICE_ACCOUNT = JSON.stringify({ project_id: "hw-test", client_email: "svc@hw-test.iam.gserviceaccount.com", private_key: pem, token_uri: "https://oauth2.googleapis.com/token" });
const fcmSent = []; let fcmStatus = 200, tokenCalls = 0;
const webFetch = globalThis.fetch;
globalThis.fetch = async (url, init = {}) => {
  url = String(url);
  if (url === "https://oauth2.googleapis.com/token") {
    tokenCalls++;
    const assertion = new URLSearchParams(init.body).get("assertion");
    const [h, c, sgn] = assertion.split(".");
    assert.ok(await subtle.verify("RSASSA-PKCS1-v1_5", rsa.publicKey, unb64u(sgn), Buffer.from(`${h}.${c}`)), "Google JWT signature");
    const cl = JSON.parse(Buffer.from(c, "base64url"));
    assert.equal(cl.iss, "svc@hw-test.iam.gserviceaccount.com");
    assert.equal(cl.scope, "https://www.googleapis.com/auth/firebase.messaging");
    return new Response(JSON.stringify({ access_token: "ya29.test", expires_in: 3600 }), { status: 200 });
  }
  if (url === "https://fcm.googleapis.com/v1/projects/hw-test/messages:send") {
    assert.equal(init.headers.Authorization, "Bearer ya29.test");
    const m = JSON.parse(init.body).message;
    fcmSent.push(m);
    return new Response(fcmStatus === 200 ? "{}" : JSON.stringify({ error: { status: "NOT_FOUND" } }), { status: fcmStatus });
  }
  return webFetch(url, init);
};
const TOKEN = "fA1b2C3d4E5f6G7h8I9j0:APA91bHtestTokenValue_-";
active = [alert("b1", "Excessive Heat Warning")];
assert.equal((await call("/subscribe", { fcmToken: TOKEN, lat: 34.74, lon: -112.03, label: "Cottonwood, AZ 86326", url: "https://x.github.io/hazard-watch/#86326" })).status, 200);
assert.equal((await call("/test", { endpoint: "fcm:" + TOKEN })).status, 200);
assert.equal(fcmSent.at(-1).token, TOKEN);
assert.equal(fcmSent.at(-1).notification.title, "Hazard Watch test");
active = [...active, alert("b2", "Flash Flood Warning")];
await tick(); await tick();
const f = fcmSent.filter(m => m.notification.title === "Flash Flood Warning");
assert.equal(f.length, 1, "FCM: new warning sent once");
assert.equal(f[0].data.url, "https://x.github.io/hazard-watch/#86326");
assert.equal(f[0].apns.payload.aps["interruption-level"], "time-sensitive");
assert.equal(f[0].apns.headers["apns-priority"], "10");
assert.equal(tokenCalls, 1, "Google access token reused");
assert.equal((await call("/subscribe", { fcmToken: "bad token!", lat: 1, lon: 1 })).status, 400);
fcmStatus = 404;
active = [...active, alert("b3", "Dust Storm Warning")];
await tick();
assert.equal((await call("/health")).body.subscribers, 0, "deleted app removed");

// ---------- Plus: more places, rivers, fires ----------
let gauges = { "09504420:00065": 1.5 }, fireList = [], asEntitled = false, asSandbox = false, asProd401 = false, asCalls = 0;
// A stand-in for the App Store Connect In-App Purchase key (.p8).
const asKey = await subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const asPem = "-----BEGIN PRIVATE KEY-----\n" + Buffer.from(await subtle.exportKey("pkcs8", asKey.privateKey)).toString("base64").match(/.{1,64}/g).join("\n") + "\n-----END PRIVATE KEY-----\n";
const plusFetch = globalThis.fetch;
globalThis.fetch = async (url, init = {}) => {
  url = String(url);
  if (url.startsWith("https://waterservices.usgs.gov/nwis/iv/")) {
    const now = new Date().toISOString();
    const ts = Object.entries(gauges).map(([k, v]) => { const [site, param] = k.split(":"); return {
      sourceInfo: { siteCode: [{ value: site }] }, variable: { variableCode: [{ value: param }], noDataValue: -999999 },
      values: [{ value: [{ value: String(v), dateTime: now }] }] }; });
    ts.push({ sourceInfo: { siteCode: [{ value: "09999999" }] }, variable: { variableCode: [{ value: "00065" }], noDataValue: -999999 },
      values: [{ value: [{ value: "99", dateTime: "2020-01-01T00:00:00Z" }] }] }); // stale: must be ignored
    return new Response(JSON.stringify({ value: { timeSeries: ts } }), { status: 200 });
  }
  if (url.startsWith("https://services3.arcgis.com/")) {
    return new Response(JSON.stringify({ features: fireList }), { status: 200 });
  }
  if (url.startsWith("https://api.storekit")) {
    asCalls++;
    const [h, c, sg] = init.headers.Authorization.replace(/^Bearer /, "").split(".");
    assert.ok(await subtle.verify({ name: "ECDSA", hash: "SHA-256" }, asKey.publicKey, unb64u(sg), Buffer.from(`${h}.${c}`)), "App Store JWT signature");
    const cl = JSON.parse(Buffer.from(c, "base64url"));
    assert.equal(JSON.parse(Buffer.from(h, "base64url")).kid, "KEY123");
    assert.equal(cl.iss, "issuer-1"); assert.equal(cl.aud, "appstoreconnect-v1"); assert.equal(cl.bid, "com.chuckwagonapps.hazardwatch");
    if (asProd401 && !url.startsWith("https://api.storekit-sandbox.")) return new Response('{"errorCode":4010000}', { status: 401 });
    if (url.startsWith("https://api.storekit-sandbox.") !== asSandbox) return new Response('{"errorCode":4040010}', { status: 404 });
    assert.ok(url.endsWith("/inApps/v1/subscriptions/2000000123"), url);
    const jws = o => `e30.${b64u(Buffer.from(JSON.stringify(o)))}.c2ln`;
    const tx = { bundleId: "com.chuckwagonapps.hazardwatch", productId: "hazardwatch.plus.monthly", expiresDate: Date.now() + 864e5 };
    return new Response(JSON.stringify({ data: [{ subscriptionGroupIdentifier: "1", lastTransactions: [{ status: asEntitled ? 1 : 2, originalTransactionId: "2000000123", signedTransactionInfo: jws(tx) }] }] }), { status: 200 });
  }
  return plusFetch(url, init);
};
env.APPSTORE_PRIVATE_KEY = asPem; env.APPSTORE_KEY_ID = "KEY123"; env.APPSTORE_ISSUER_ID = "issuer-1";
pushStatus = 201;
received.length = 0;
const titles = () => received.map(r => r.msg.title);
const place = (id, lat, lon, label) => ({ id, lat, lon, label, url: `https://x.github.io/hazard-watch/#${id}` });
const cw = place("86326", 34.74, -112.03, "Cottonwood, AZ 86326"), sed = place("86336", 34.87, -111.76, "Sedona, AZ 86336");
active = [];

// 9. without Plus: one place is fine, a second place, a river or fire alerts are refused
assert.equal((await call("/device", { subscription, userId: "user-123", plusTx: "2000000123", places: [cw] })).status, 200);
let r9 = await call("/device", { subscription, userId: "user-123", plusTx: "2000000123", places: [cw, sed] });
assert.equal(r9.status, 402); assert.equal(r9.body.plusRequired, true);
assert.equal((await call("/device", { subscription, userId: "user-123", plusTx: "2000000123", places: [cw], fire: { radiusMi: 25 } })).status, 402);

// 10. with Plus (confirmed by Apple's App Store Server API): two places, a river and fire alerts
asEntitled = true;
fireList = [{ attributes: { UniqueFireIdentifier: "2026-AZ-OLD", IncidentName: "Old", IncidentSize: 40 }, geometry: { x: -112.1, y: 34.8 } }];
const oak = { id: "oak", site: "09504420", param: "00065", above: 3, name: "Oak Creek near Sedona", url: "https://x.github.io/hazard-watch/#86336" };
let r10 = await call("/device", { subscription, userId: "user-123", plusTx: "2000000123", places: [cw, sed], rivers: [oak], fire: { radiusMi: 25 } });
assert.equal(r10.status, 200, JSON.stringify(r10.body));
assert.equal(r10.body.plus, true); assert.equal(r10.body.places.length, 2); assert.equal(r10.body.rivers.length, 1);
assert.equal((await call("/device/get", { endpoint: ENDPOINT })).body.fire.radiusMi, 25);
assert.equal((await call("/device", { subscription, userId: "user-123", plusTx: "2000000123", places: [cw, sed, cw, sed, cw, sed] })).status, 400, "max 5 places");

// 10b. a TestFlight / App Review purchase lives in Apple's sandbox: found on the second try
asSandbox = true; asCalls = 0;
assert.equal((await call("/device", { subscription, userId: "user-123", plusTx: "2000000123", places: [cw, sed], rivers: [oak], fire: { radiusMi: 25 } })).status, 200);
assert.equal(asCalls, 2, "production, then sandbox");
// before release, production may answer 401 instead of 404: still try the sandbox
asProd401 = true; asCalls = 0;
assert.equal((await call("/device", { subscription, userId: "user-123", plusTx: "2000000123", places: [cw, sed], rivers: [oak], fire: { radiusMi: 25 } })).status, 200, "401 from production, found in sandbox");
assert.equal(asCalls, 2);
asProd401 = false;
asSandbox = false;

// 10c. one subscription turns Plus on for up to 10 devices
const before10c = store.get("subs");
const others = Array.from({ length: 10 }, (_, i) => ({ endpoint: `https://push.example.test/send/o${i}`, keys: subscription.keys, userId: `u${i}`, plusTx: "2000000123", plusUntil: Date.now() + 864e5, places: [{ ...cw, seen: [] }], rivers: [], fire: null }));
store.set("subs", JSON.stringify([...JSON.parse(before10c), ...others]));
const r10c = await call("/device", { subscription, userId: "user-123", plusTx: "2000000123", places: [cw, sed] });
assert.equal(r10c.status, 403); assert.match(r10c.body.error, /already on 10 devices/);
store.set("subs", before10c);

// 11. a warning at the second place reaches the phone, labelled with that place
active = [alert("s1", "Flash Flood Warning")];
await tick();
assert.ok(received.some(r => r.msg.body.startsWith("Sedona, AZ 86336: ")));
assert.ok(received.some(r => r.msg.body.startsWith("Cottonwood, AZ 86326: ")), "same point list mock applies to both places");

// 12. river: no alert while below; one alert on crossing; none while it stays up; one when it drops back
received.length = 0;
await tick(true);
assert.equal(received.length, 0);
gauges["09504420:00065"] = 3.4;
await tick(true); await tick(true);
assert.deepEqual(titles(), ["Oak Creek near Sedona is rising"]);
assert.match(received[0].msg.body, /3\.4 ft.*3 ft/);
gauges["09504420:00065"] = 2.95; await tick(true); // inside the 5% margin: quiet
assert.equal(received.length, 1);
gauges["09504420:00065"] = 2.5; await tick(true);
assert.deepEqual(titles(), ["Oak Creek near Sedona is rising", "Oak Creek near Sedona is back down"]);

// 13. fires: the fire that existed when alerts were turned on is not announced; a new one is, once
received.length = 0;
fireList = [...fireList, { attributes: { UniqueFireIdentifier: "2026-AZ-NEW", IncidentName: "Mingus", IncidentSize: 120 }, geometry: { x: -112.05, y: 34.70 } }];
await tick(); // not a fire minute
assert.equal(received.length, 0);
await tick(true); await tick(true);
assert.deepEqual(titles(), ["New wildfire: Mingus Fire"]);
assert.match(received[0].msg.body, /^\d+ miles from Cottonwood, AZ 86326, about 120 acres/);

// 14. Plus lapses: next check falls back to one place, says so once, and stops river/fire alerts
received.length = 0;
const saved = JSON.parse(store.get("subs"));
saved[0].plusUntil = Date.now() - 1000; saved[0].plusChecked = 0;
store.set("subs", JSON.stringify(saved));
asEntitled = false;
await tick(true);
assert.deepEqual(titles(), ["Hazard Watch Plus has ended"]);
const after = (await call("/device/get", { endpoint: ENDPOINT })).body;
assert.equal(after.plus, false); assert.equal(after.places.length, 1); assert.equal(after.rivers.length, 0); assert.equal(after.fire, null);
gauges["09504420:00065"] = 9; await tick(true); await tick(true);
assert.deepEqual(titles(), ["Hazard Watch Plus has ended"], "no river alerts after Plus ends");

// 15. testers listed in PLUS_TEST_USERS get Plus without a purchase
env.PLUS_TEST_USERS = "tester-1"; delete env.APPSTORE_PRIVATE_KEY;
assert.equal((await call("/device", { subscription, userId: "tester-1", places: [cw, sed] })).status, 200);

// 16. a record saved before Plus existed (one place at the top level) still works
store.set("subs", JSON.stringify([{ endpoint: ENDPOINT, keys: subscription.keys, lat: 33.45, lon: -112.07, label: "Old phone", level: "watches", seen: [], created: "2026-12-08" }]));
received.length = 0;
active = [alert("o1", "Dust Storm Warning")];
await tick();
assert.deepEqual(received.map(r => r.msg.body), ["Old phone: Dust Storm Warning issued"]);
assert.equal((await call("/device/get", { endpoint: ENDPOINT })).body.places[0].label, "Old phone");

console.log("all worker tests passed");

// Evacuation and shelter-in-place messages go out at every alert level.
for (const event of ["Evacuation Immediate", "Shelter In Place Warning", "Civil Emergency Message"]) {
  assert.ok(wanted("warnings", { event, severity: "Moderate" }), event);
}
assert.ok(!wanted("warnings", { event: "Wind Advisory", severity: "Moderate" }));
console.log("ok - evacuation alerts always pushed");
