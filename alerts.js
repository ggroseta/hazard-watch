// Hazard Watch alerts: turning notifications on, the "Your alerts" list, and Plus.
// Free: warning alerts for one location. Plus (iPhone app): up to 5 locations,
// river and creek level alerts, and new-wildfire alerts within a chosen distance.
{
const H = window.HW;
const { $, esc, store, NATIVE, IOS, ANDROID, plugin, SITE, goodMoment } = H;
const SERVER = (window.HW_CONFIG?.pushServer || "").replace(/\/$/, "");
const SELLS_PLUS = IOS && !!window.HW_CONFIG?.sellsPlus; // Plus is sold through the App Store, so only in the iPhone app (not yet on Android)
const LEVELS = { warnings: "Warnings only", watches: "Warnings and watches", all: "Everything, including advisories" };
const RADII = [10, 25, 50];
const MAX = { free: 1, plus: 5 };
const read = k => { try { return JSON.parse(store.get(k) || "null"); } catch { return null; } };
const save = (k, v) => { try { v == null ? localStorage.removeItem(k) : store.set(k, JSON.stringify(v)); } catch {} };

// A random id for this install. The alert server knows a phone by it (and testers listed
// in PLUS_TEST_USERS get Plus by it).
let uid = store.get("uid");
if (!uid) { uid = (crypto.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2)).replace(/[^\w-]/g, ""); store.set("uid", uid); }

let creds = read("pushCreds");  // { fcmToken } in the app, { subscription } in a browser
let prefs = read("prefs");      // { places, rivers, fire } as the server last confirmed them
let plus = false, msg = "", pending = null, afterPlus = null;
// App Store transaction id of this Apple ID's Plus subscription. The alert server asks
// Apple's App Store Server API about it before turning Plus features on.
let plusTx = store.get("plusTx") || "";

const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
const canPush = () => NATIVE || ("serviceWorker" in navigator && "PushManager" in window && "Notification" in window);
const on = () => !!(creds && prefs?.places?.length);
const endpoint = () => creds?.fcmToken ? "fcm:" + creds.fcmToken : creds?.subscription?.endpoint;
const b64uBytes = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), c => c.charCodeAt(0));

async function api(path, body) {
  const r = await fetch(SERVER + path, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {});
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(d.error || `alert server answered ${r.status}`); e.plusRequired = !!d.plusRequired; throw e; }
  return d;
}

// ---------- notification permission ----------
async function getCreds() {
  if (NATIVE) {
    const FM = plugin("FirebaseMessaging");
    const perm = await FM.requestPermissions();
    if (perm.receive !== "granted") throw new Error(ANDROID
      ? "Notifications are off for Hazard Watch. Turn them on in Settings → Apps → Hazard Watch → Notifications, then try again."
      : "Notifications are off for Hazard Watch. Turn them on in Settings → Notifications → Hazard Watch, then try again.");
    // Android: warnings arrive on their own high-importance channel so they pop up and make a sound.
    if (ANDROID) await FM.createChannel({ id: "alerts", name: "Hazard alerts", description: "Weather warnings, evacuation messages, river and wildfire alerts", importance: 5, visibility: 1, vibration: true }).catch(() => {});
    return { fcmToken: (await FM.getToken()).token };
  }
  // Ask first: Safari only allows the permission prompt straight from the tap.
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error("Notifications are blocked. Allow them for this app in your phone's settings, then try again.");
  const reg = await navigator.serviceWorker.register("sw.js");
  await navigator.serviceWorker.ready;
  const { publicKey } = await api("/vapid");
  const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uBytes(publicKey) });
  return { subscription: sub.toJSON() };
}

// Send the whole alert list; the server checks Plus and answers with what it saved.
async function push(next) {
  try {
    const d = await api("/device", { ...creds, userId: uid, plusTx, ...next });
    prefs = { places: d.places, rivers: d.rivers, fire: d.fire };
    plus = d.plus || plus;
    save("prefs", prefs); save("pushCreds", creds);
  } catch (e) {
    if (e.plusRequired && SELLS_PLUS) { pending = next; afterPlus = null; openPaywall(); return false; }
    throw e;
  }
  return true;
}

const placeOf = (c, level) => {
  const id = c.zip || `g${c.lat.toFixed(2)}${c.lon.toFixed(2)}`.replace(/[^\w]/g, "");
  return { id, lat: c.lat, lon: c.lon, label: c.label, url: SITE + (c.zip ? "#" + c.zip : ""), level: level || "watches" };
};
const here = level => placeOf(H.current, level);
const samePlace = (p, c) => (!!c.zip && p.id === c.zip) || (Math.abs(p.lat - c.lat) < 0.005 && Math.abs(p.lon - c.lon) < 0.005);
const cap = () => (plus ? MAX.plus : MAX.free);

// ---------- actions ----------
const actions = {
  async on(b) {
    creds = await getCreds();
    if (await push({ places: [here($("#pLevel").value)], rivers: [], fire: null })) { msg = "Done. Tap “Send a test” to check it works."; goodMoment(1); }
  },
  async add() {
    if (prefs.places.length >= MAX.plus) throw new Error(`Up to ${MAX.plus} locations. Remove one under Your alerts first.`);
    if (await push({ ...prefs, places: [...prefs.places, here()] })) { msg = `Added ${H.current.label}.`; goodMoment(1); }
  },
  async move() {
    if (await push({ ...prefs, places: [here(prefs.places[0]?.level)] })) msg = "Alerts moved.";
  },
  async test() { await api("/test", { endpoint: endpoint() }); msg = "Test sent. It should arrive within a few seconds."; },
  async off() {
    await api("/unsubscribe", { endpoint: endpoint() }).catch(() => {});
    if (NATIVE) await plugin("FirebaseMessaging").deleteToken().catch(() => {});
    else await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription().then(s => s?.unsubscribe()).catch(() => {});
    creds = prefs = null; save("pushCreds", null); save("prefs", null); save("push", null);
    msg = "Alerts turned off.";
  },
  async manage() { $("#mine").scrollIntoView({ behavior: "smooth" }); },
  // "＋ Add a location": type any zip (family in another state, a cabin) without leaving this page.
  async addZip() {
    if (prefs.places.length >= MAX.plus) throw new Error(`Up to ${MAX.plus} locations. Remove one under Your alerts first.`);
    if (!plus && prefs.places.length >= MAX.free && SELLS_PLUS) {
      pending = null; afterPlus = addZipSheet; // once Plus is on, go straight to adding the zip
      return openPaywall("Get warnings for up to 5 places at once: family in other states, a cabin, a rental.");
    }
    addZipSheet();
  },
  async plus() { afterPlus = null; openPaywall(); },
};

$("#push").addEventListener("click", e => run(e.target.closest("button[data-a]")));
// Tapping a saved place (the row under the search, or a name in Your alerts) shows it.
document.addEventListener("click", e => {
  const b = e.target.closest("button[data-show]");
  const p = b && prefs?.places[+b.dataset.show];
  if (!p) return;
  H.showPlace(p);
  window.scrollTo({ top: 0, behavior: "smooth" });
});
$("#mine").addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.a) return run(b);
  if (b.dataset.delPlace) return run(b, () => push({ ...prefs, places: prefs.places.filter(p => p.id !== b.dataset.delPlace) }));
  if (b.dataset.delRiver) return run(b, () => push({ ...prefs, rivers: prefs.rivers.filter(r => r.id !== b.dataset.delRiver) }));
});
$("#mine").addEventListener("change", e => {
  const t = e.target;
  if (t.dataset.level) run(null, () => push({ ...prefs, places: prefs.places.map(p => p.id === t.dataset.level ? { ...p, level: t.value } : p) }));
  if (t.id === "fireR") run(null, () => push({ ...prefs, fire: +t.value ? { radiusMi: +t.value } : null }));
});

async function run(b, fn) {
  fn = fn || (b && actions[b.dataset.a]);
  if (!fn) return;
  const label = b?.textContent;
  if (b) { b.disabled = true; b.textContent = "Working…"; }
  try { await fn(b); } catch (err) { msg = err.message; }
  if (b) { b.disabled = false; b.textContent = label; }
  render();
}

// ---------- river alerts (gauge rows in "Rivers and creeks") ----------
document.addEventListener("click", e => {
  const b = e.target.closest("button.rv");
  if (b) riverSheet(b.dataset);
});
function riverSheet(g) {
  if (!on()) return sheet(`<h2>River alerts</h2><p>Turn on alerts at the top of the page first, then come back to set a level for this gauge.</p><div class="row end"><button type="button" data-close>OK</button></div>`);
  if (!plus && SELLS_PLUS) { pending = null; return openPaywall("River and creek level alerts are part of Hazard Watch Plus."); }
  const hasFt = g.ft !== "";
  const nowV = +(hasFt ? g.ft : g.cfs);
  const guess = v => +(v > 0 ? (hasFt ? v + 2 : v * 3) : 1).toFixed(hasFt ? 1 : 0);
  sheet(`<h2>Alert me about ${esc(g.name)}</h2>
    <form id="rvF">
      <label for="rvP">Measure</label>
      <select id="rvP">${g.ft !== "" ? `<option value="00065">Water height (now ${esc(g.ft)} ft)</option>` : ""}${g.cfs !== "" ? `<option value="00060">Flow (now ${esc(Number(g.cfs).toLocaleString())} cfs)</option>` : ""}</select>
      <label for="rvA">Notify me when it goes above</label>
      <div class="row"><input id="rvA" type="number" inputmode="decimal" step="any" min="0" required value="${esc(guess(nowV))}"><span id="rvU">${hasFt ? "ft" : "cfs"}</span></div>
      <p class="note">You'll also hear when it drops back below. Gauges update about every 15 minutes; this checks every 5.</p>
      <div class="row end"><button type="button" class="ghost" data-close>Cancel</button><button type="submit">Save alert</button></div>
    </form>`);
  $("#rvP").onchange = () => { const ft = $("#rvP").value === "00065"; $("#rvU").textContent = ft ? "ft" : "cfs"; $("#rvA").value = guess(+(ft ? g.ft : g.cfs)); };
  $("#rvF").onsubmit = ev => {
    ev.preventDefault();
    const r = { id: `${g.river}-${$("#rvP").value}`, site: g.river, param: $("#rvP").value, above: +$("#rvA").value, name: g.name, url: SITE + (H.current?.zip ? "#" + H.current.zip : "") };
    closeSheet();
    run(null, async () => { if (await push({ ...prefs, rivers: [...prefs.rivers.filter(x => x.id !== r.id), r] })) msg = `River alert saved for ${g.name}.`; });
  };
}

// ---------- Plus: App Store (StoreKit, see PlusStorePlugin.swift) ----------
const PS = () => plugin("PlusStore");
function setPlus(a) {
  plus = !!a?.active;
  if (a?.transactionId && a.transactionId !== plusTx) { plusTx = a.transactionId; store.set("plusTx", plusTx); }
}
async function refreshPlus() {
  if (!SELLS_PLUS) return;
  try { setPlus(await PS().current()); } catch {}
}
async function openPaywall(why) {
  sheet(`<h2>Hazard Watch Plus</h2>${why ? `<p>${esc(why)}</p>` : ""}
    <ul class="perks"><li><b>Up to 5 locations</b>: home, family, a cabin, a rental</li>
    <li><b>River and creek alerts</b> when a USGS gauge rises past the level you pick</li>
    <li><b>Wildfire alerts</b> when a new fire starts within 10, 25 or 50 miles</li></ul>
    <div id="pkgs"><p class="note">Loading prices…</p></div>
    <div class="row end"><button type="button" class="ghost" id="restore">Restore purchases</button><button type="button" class="ghost" data-close>Not now</button></div>
    <p class="fine">Payment is charged to your Apple ID. Subscriptions renew automatically unless cancelled at least 24 hours before the end of the period; manage or cancel in Settings → Apple ID → Subscriptions. Warning alerts for one location stay free.
    <a href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/">Terms of Use</a> · <a href="${esc(SITE)}privacy.html">Privacy Policy</a></p>`);
  $("#restore").onclick = () => buy(null);
  try {
    const pk = (await PS().products())?.products || [];
    $("#pkgs").innerHTML = pk.length ? pk.map(p => `<button type="button" class="pkg" data-id="${esc(p.id)}"><b>${esc(p.title || p.id)}</b><span>${esc(p.price)}${p.period ? " a " + esc(p.period) : ""}</span></button>`).join("")
      : `<p class="note">Plus isn't available to buy right now. Please try again later.</p>`;
    $("#pkgs").onclick = e => { const b = e.target.closest(".pkg"); if (b) buy(b.dataset.id); };
  } catch (e) { $("#pkgs").innerHTML = `<p class="note">Couldn't load prices: ${esc(e.message || e)}</p>`; }
}
async function buy(id) {
  const note = t => { const n = $("#pkgs"); if (n) n.insertAdjacentHTML("beforeend", `<p class="note">${esc(t)}</p>`); };
  try {
    if (id) {
      const r = await PS().purchase({ id });
      if (r.status === "cancelled") return; // closed Apple's purchase sheet
      if (r.status === "pending") return note("Waiting for approval. Plus turns on as soon as the purchase is approved.");
      setPlus({ active: true, transactionId: r.transactionId });
    } else {
      const r = await PS().restore();
      if (r.cancelled) return;
      setPlus(r);
      if (!plus) return note("No Plus subscription found for this Apple ID.");
    }
    closeSheet();
    msg = "Plus is on. Thank you!";
    // The alert server confirms with Apple itself; try again briefly if Apple is slow to answer.
    if (pending && creds) for (let i = 0; i < 3; i++) {
      try { await api("/device", { ...creds, userId: uid, plusTx, ...pending }).then(d => { prefs = { places: d.places, rivers: d.rivers, fire: d.fire }; save("prefs", prefs); }); pending = null; break; }
      catch (e) { if (!e.plusRequired || i === 2) { msg = e.message; break; } await new Promise(res => setTimeout(res, 2500)); }
    }
    render();
    if (afterPlus) { const next = afterPlus; afterPlus = null; next(); }
  } catch (e) {
    note(e?.message || String(e));
  }
}

// ---------- a simple bottom sheet ----------
function sheet(html) {
  closeSheet();
  document.body.insertAdjacentHTML("beforeend", `<div class="mask" id="mask"><div class="sheet" role="dialog" aria-modal="true">${html}</div></div>`);
  $("#mask").addEventListener("click", e => { if (e.target.id === "mask" || e.target.closest("[data-close]")) closeSheet(); });
  $("#mask .sheet").querySelector("input,select,button")?.focus();
}
function closeSheet() { $("#mask")?.remove(); }

function addZipSheet() {
  sheet(`<h2>Add a location</h2>
    <p>Get warnings for another place too, like family in another state or a cabin.</p>
    <form id="azF" class="row" autocomplete="off">
      <input id="azZip" inputmode="numeric" pattern="[0-9]{5}" maxlength="5" placeholder="Zip code" aria-label="Zip code" required>
      <button type="submit">Add</button></form>
    <p class="note" id="azMsg"></p>
    <div class="row end"><button type="button" class="ghost" data-close>Cancel</button></div>`);
  $("#azF").addEventListener("submit", async e => {
    e.preventDefault();
    const zip = $("#azZip").value.trim(), out = $("#azMsg"), btn = $("#azF button");
    if (!/^\d{5}$/.test(zip)) { out.textContent = "Enter a 5-digit zip code."; return; }
    btn.disabled = true; btn.textContent = "Adding…";
    try {
      const c = await H.fromZip(zip).catch(() => { throw new Error(`Couldn't find zip ${zip}.`); });
      if (prefs.places.some(p => samePlace(p, c))) throw new Error(`${c.label} is already on your list.`);
      const ok = await push({ ...prefs, places: [...prefs.places, placeOf(c)] });
      if (ok) { msg = `Added ${c.label}.`; closeSheet(); render(); goodMoment(1); }
    } catch (err) {
      out.textContent = err.message; btn.disabled = false; btn.textContent = "Add";
    }
  });
}
document.addEventListener("keydown", e => { if (e.key === "Escape") closeSheet(); });

// ---------- rendering ----------
function summary() {
  const n = prefs.places.length, r = prefs.rivers.length;
  return [n === 1 ? esc(prefs.places[0].label) : `${n} locations`, r ? `${r} river alert${r > 1 ? "s" : ""}` : "", prefs.fire ? `fires within ${prefs.fire.radiusMi} mi` : ""].filter(Boolean).join(" · ");
}
function render() {
  const box = $("#push"), mine = $("#mine"), places = $("#places"), c = H.current;
  const note = msg ? `<small>${esc(msg)}</small>` : "";
  places.hidden = true;
  if (!SERVER || !c) { box.hidden = true; mine.hidden = true; return; }
  box.hidden = false;
  if (!canPush()) {
    mine.hidden = true;
    box.innerHTML = isIOS && !standalone
      ? `<p>To get warning alerts on iPhone, open Hazard Watch from its Home Screen icon (Share → Add to Home Screen first if you haven't).</p>`
      : `<p>This browser can't receive alerts. Try Chrome, Edge, Firefox or Safari.</p>`;
    return;
  }
  if (!on()) {
    mine.hidden = true;
    box.innerHTML = `<p>Get a notification when a new warning is issued for ${esc(c.label)}. You can add more places, like family in other states, once alerts are on.</p>
      <div class="row"><select id="pLevel" aria-label="Which alerts">${Object.entries(LEVELS).map(([k, v]) => `<option value="${k}" ${k === "watches" ? "selected" : ""}>${v}</option>`).join("")}</select>
      <button type="button" data-a="on">Turn on alerts</button></div>${note}`;
    return;
  }
  // One tap between saved places (home, the kids' towns…), right under the search.
  if (prefs.places.length > 1) {
    places.hidden = false;
    places.innerHTML = `<span>Your places</span>` + prefs.places.map((p, i) => `<button type="button" data-show="${i}" aria-current="${samePlace(p, c)}">${esc(p.label.replace(/\s+\d{5}$/, ""))}</button>`).join("");
  } else places.hidden = true;
  const known = prefs.places.some(p => samePlace(p, c));
  const room = prefs.places.length < cap();
  // A new location: add it if there's room; on the free tier, offer to switch (or add with Plus).
  const addBtn = !known && (room || (SELLS_PLUS && !plus)) ? `<button type="button" data-a="add">Add ${esc(c.label)}</button>` : "";
  const moveBtn = !known && !room && !plus ? `<button type="button" class="ghost" data-a="move">Switch alerts here</button>` : "";
  const moreBtn = prefs.places.length < MAX.plus && (room || SELLS_PLUS) ? `<button type="button" class="${addBtn ? "ghost" : ""}" data-a="addZip">＋ Add a location</button>` : "";
  box.innerHTML = `<p><b>Alerts on</b> · ${summary()}</p>
    <div class="row">${addBtn}${moreBtn}${moveBtn}<button type="button" class="ghost" data-a="test">Send a test</button><button type="button" class="ghost" data-a="manage">Manage</button></div>${note}`;

  mine.hidden = false;
  const showPlus = plus || SELLS_PLUS;
  mine.innerHTML = `<h2>Your alerts</h2>
    <h3>Locations <small>${prefs.places.length} of ${cap()}</small></h3>
    ${prefs.places.map((p, i) => `<div class="item rowi"><div><button type="button" class="plink" data-show="${i}" aria-label="Show ${esc(p.label)}">${esc(p.label)}</button>
      <select data-level="${esc(p.id)}" aria-label="Alerts for ${esc(p.label)}">${Object.entries(LEVELS).map(([k, v]) => `<option value="${k}" ${k === p.level ? "selected" : ""}>${v}</option>`).join("")}</select></div>
      ${prefs.places.length > 1 ? `<button type="button" class="x" data-del-place="${esc(p.id)}" aria-label="Remove ${esc(p.label)}">Remove</button>` : ""}</div>`).join("")}
    ${prefs.places.length < MAX.plus && (prefs.places.length < cap() || SELLS_PLUS) ? `<div class="row"><button type="button" class="ghost" data-a="addZip">＋ Add a location</button></div>` : ""}
    ${showPlus ? `
    <h3>River and creek levels</h3>
    ${prefs.rivers.length ? prefs.rivers.map(r => `<div class="item rowi"><div><b>${esc(r.name)}</b><span>Above ${esc(r.above)} ${r.param === "00065" ? "ft" : "cfs"}</span></div>
      <button type="button" class="x" data-del-river="${esc(r.id)}" aria-label="Remove alert for ${esc(r.name)}">Remove</button></div>`).join("")
      : `<p class="note">Tap <b>Alert</b> next to a gauge under “Rivers and creeks nearby” to get a notification when it rises past a level you choose.</p>`}
    <h3>Wildfires</h3>
    <div class="item rowi"><div><b>New fires near my locations</b><span>Checked every 5 minutes</span></div>
      <select id="fireR" aria-label="Wildfire alert distance"><option value="0">Off</option>${RADII.map(r => `<option value="${r}" ${prefs.fire?.radiusMi === r ? "selected" : ""}>Within ${r} miles</option>`).join("")}</select></div>` : ""}
    ${plus ? `<p class="note">Hazard Watch Plus is active. <a href="https://apps.apple.com/account/subscriptions">Manage subscription</a></p>`
      : SELLS_PLUS ? `<div class="plus"><div><b>Hazard Watch Plus</b><span>Up to 5 locations, river level alerts and wildfire alerts.</span></div><button type="button" data-a="plus">See Plus</button></div>` : ""}
    <div class="row"><button type="button" class="ghost" data-a="off">Turn off all alerts</button></div>`;
}

// ---------- start ----------
window.HWAlerts = {
  onLocation() { msg = ""; render(); },
  riverButtons: () => !!SERVER && canPush() && (plus || SELLS_PLUS),
};
(async () => {
  if (SELLS_PLUS) {
    // Renewals, refunds and Ask to Buy approvals can arrive while the app is open.
    try { PS().addListener("plusChanged", a => { setPlus(a); render(); }); } catch {}
    await refreshPlus();
  }
  // Pages saved before "Your alerts" existed kept only { label, level, endpoint }.
  const old = read("push");
  if (!prefs && old?.endpoint && SERVER) {
    try {
      const d = await api("/device/get", { endpoint: old.endpoint });
      prefs = { places: d.places, rivers: d.rivers, fire: d.fire };
      plus = d.plus || plus;
      if (old.endpoint.startsWith("fcm:")) creds = { fcmToken: old.endpoint.slice(4) };
      else creds = { subscription: (await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription())?.toJSON() };
      if (creds.fcmToken || creds.subscription) { save("prefs", prefs); save("pushCreds", creds); save("push", null); } else { creds = prefs = null; }
    } catch { /* not registered any more */ }
  }
  render();
})();
}
