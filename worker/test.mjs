// Offline test for worker.js: run with `node worker/test.mjs`.
// Plays the part of a phone (decrypts each push, checks the VAPID signature)
// and of the Weather Service (serves alerts that change between runs).
import assert from "node:assert/strict";
import worker from "./worker.js";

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
const tick = async () => { let p; await worker.scheduled({}, env, { waitUntil: x => (p = x) }); await p; };
const subscription = { endpoint: ENDPOINT, keys: { p256dh: b64u(uaPub), auth: b64u(authSecret) } };

// 1. key is created once and stays the same
const k1 = (await call("/vapid")).body.publicKey;
assert.equal(unb64u(k1).length, 65);
assert.equal((await call("/vapid")).body.publicKey, k1);

// 2. subscribing with a warning already active doesn't replay it
active = [alert("a1", "Excessive Heat Warning")];
assert.equal((await call("/subscribe", { subscription, lat: 33.45, lon: -112.07, label: "Phoenix, AZ 85004", url: "https://x.github.io/hazard-watch/#85004" })).body.active, 1);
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

console.log("all worker tests passed");
