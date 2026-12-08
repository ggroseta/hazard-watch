{
const $ = s => document.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const NWS = "https://api.weather.gov";
const MI_PER_KM = 0.621371;

const get = async (url, opts) => {
  const r = await fetch(url, { headers: { Accept: "application/geo+json, application/json" }, ...opts });
  if (!r.ok) throw new Error(`${r.status} from ${new URL(url).host}`);
  return r.json();
};
const km = (a, b, c, d) => {
  const R = 6371, t = Math.PI / 180, x = Math.sin((c - a) * t / 2) ** 2 + Math.cos(a * t) * Math.cos(c * t) * Math.sin((d - b) * t / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
};
const mi = k => `${Math.round(k * MI_PER_KM)} mi`;
const when = d => new Date(d).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const ago = d => { const h = (Date.now() - new Date(d)) / 36e5; return h < 1 ? `${Math.max(1, Math.round(h * 60))} min ago` : h < 48 ? `${Math.round(h)} h ago` : `${Math.round(h / 24)} days ago`; };
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };

// Hazard tiles, in board order. `match` picks NWS alert events that belong to the tile.
const TILES = [
  { id: "alerts", label: "Active warnings", href: "#alerts" },
  { id: "tornado", label: "Tornado / severe storm", href: "#alerts", match: /tornado|severe thunderstorm/i },
  { id: "flood", label: "Flood", href: "#alerts", match: /flood|hydrologic/i },
  { id: "rivers", label: "River gauges", href: "#water" },
  { id: "fire", label: "Wildfire", href: "#fire", match: /red flag|fire weather|fire warning/i },
  { id: "heat", label: "Heat", href: "#alerts", match: /heat/i },
  { id: "dust", label: "Dust / wind", href: "#alerts", match: /dust|wind/i },
  { id: "winter", label: "Winter", href: "#alerts", match: /winter|blizzard|ice|freeze|frost|snow/i },
  { id: "tropical", label: "Hurricane / tropical", href: "#alerts", match: /hurricane|tropical|storm surge/i },
  { id: "quake", label: "Earthquakes", href: "#quake" }
];
const tileState = {};
const drawBoard = () => {
  $("#board").hidden = false;
  $("#board").innerHTML = TILES.map(t => {
    const s = tileState[t.id] || { cls: "load", big: "…", small: "Checking" };
    return `<a class="tile ${s.cls}" href="${t.href}"><span><i></i>${esc(t.label)}</span><b>${esc(s.big)}</b><span>${esc(s.small)}</span></a>`;
  }).join("");
};
const setTile = (id, cls, big, small) => { tileState[id] = { cls, big, small }; drawBoard(); };
const sevClass = sev => sev === "Extreme" || sev === "Severe" ? "red" : sev === "Moderate" ? "orange" : "yellow";
const worst = list => ["Extreme", "Severe", "Moderate", "Minor", "Unknown"].find(s => list.some(a => a.properties.severity === s));

// ---- location ----
let current = null;
async function fromZip(zip) {
  const d = await get(`https://api.zippopotam.us/us/${zip}`);
  const p = d.places[0];
  return { lat: +p.latitude, lon: +p.longitude, label: `${p["place name"]}, ${p["state abbreviation"]} ${zip}`, state: p["state abbreviation"], zip, city: p["place name"] };
}

async function run(loc) {
  for (const k in tileState) delete tileState[k];
  drawBoard();
  document.querySelectorAll(".sec").forEach(s => s.hidden = true);
  $("#place").innerHTML = `<h1>${esc(loc.label)}</h1><p class="sub">Looking up the county and forecast office…</p>`;

  let county = "", office = "", state = loc.state;
  try {
    const pt = await get(`${NWS}/points/${loc.lat.toFixed(4)},${loc.lon.toFixed(4)}`);
    const p = pt.properties;
    office = p.gridId;
    state = state || p.relativeLocation?.properties?.state;
    loc.near = p.relativeLocation?.properties?.city;
    const cz = await get(p.county).catch(() => null);
    county = cz?.properties?.name || "";
    if (!loc.label.match(/\d{5}/)) loc.label = `Near ${p.relativeLocation.properties.city}, ${state}`;
    $("#place").innerHTML = `<h1>${esc(loc.label)}</h1><p class="sub">${county ? esc(county) + " County · " : ""}Updated ${esc(when(Date.now()))} · <a href="https://www.weather.gov/${esc(office.toLowerCase())}">NWS ${esc(office)} office</a></p>`;
    forecast(p.forecast);
  } catch (e) {
    $("#place").innerHTML = `<h1>${esc(loc.label)}</h1><p class="err">Weather Service lookup failed (${esc(e.message)}). Other data still loading.</p>`;
  }

  current = loc;
  pushMsg = "";
  renderPush();
  const jobs = [alerts(loc, state), water(loc), fires(loc), quakes(loc), fema(state, county)];
  resources(state, county, loc);
  await Promise.allSettled(jobs);
}

// ---- NWS alerts ----
const alertHtml = a => {
  const p = a.properties;
  return `<div class="alert ${esc(p.severity)}"><h3>${esc(p.event)}</h3>
    <div class="meta">${esc(p.severity)} · until ${esc(when(p.ends || p.expires))} · ${esc(p.senderName)}</div>
    <p>${esc(p.headline || "")}</p>
    <details><summary>Details and what to do</summary><pre>${esc(p.description || "")}${p.instruction ? "\n\n" + esc(p.instruction) : ""}</pre></details></div>`;
};
async function alerts(loc, state) {
  try {
    const here = (await get(`${NWS}/alerts/active?point=${loc.lat.toFixed(4)},${loc.lon.toFixed(4)}`)).features;
    $("#alerts").hidden = false;
    $("#alertList").innerHTML = here.length ? here.map(alertHtml).join("") : `<p class="empty">No active watches, warnings or advisories for this spot.</p>`;
    setTile("alerts", here.length ? sevClass(worst(here)) : "ok", here.length, here.length ? `Worst: ${worst(here)}` : "All clear");
    for (const t of TILES.filter(t => t.match)) {
      const hit = here.filter(a => t.match.test(a.properties.event));
      if (hit.length) setTile(t.id, sevClass(worst(hit)), hit.length, hit[0].properties.event);
      else if (!tileState[t.id] || tileState[t.id].cls === "load") setTile(t.id, "ok", "None", "No alerts");
    }
    if (state) {
      const all = (await get(`${NWS}/alerts/active?area=${state}`)).features;
      const ids = new Set(here.map(a => a.id));
      const rest = all.filter(a => !ids.has(a.id));
      const d = $("#stateAlerts");
      d.hidden = !rest.length;
      d.querySelector("summary").textContent = `${rest.length} more elsewhere in ${state}`;
      d.querySelector("div").innerHTML = rest.map(a => alertHtml(a).replace("<h3>", `<h3>`).replace("</h3>", ` <small>· ${esc(a.properties.areaDesc)}</small></h3>`)).join("");
    }
  } catch (e) {
    setTile("alerts", "yellow", "?", "Couldn't load");
    $("#alerts").hidden = false;
    $("#alertList").innerHTML = `<p class="empty">Couldn't reach the Weather Service: ${esc(e.message)}</p>`;
  }
}

async function forecast(url) {
  try {
    const per = (await get(url)).properties.periods.slice(0, 8);
    $("#forecast").hidden = false;
    $("#fc").innerHTML = per.map(p => `<div><b>${esc(p.name)}</b><span class="t">${esc(p.temperature)}°</span><small>${esc(p.shortForecast)}</small><small>Rain ${esc(p.probabilityOfPrecipitation?.value ?? 0)}% · ${esc(p.windSpeed)}</small></div>`).join("");
  } catch {}
}

// ---- USGS stream gauges ----
async function water(loc) {
  const b = [loc.lon - .55, loc.lat - .45, loc.lon + .55, loc.lat + .45].map(n => n.toFixed(4)).join(",");
  try {
    const d = await get(`https://waterservices.usgs.gov/nwis/iv/?format=json&bBox=${b}&parameterCd=00060,00065&siteStatus=active`);
    const sites = {};
    for (const ts of d.value.timeSeries) {
      const s = ts.sourceInfo, id = s.siteCode[0].value, v = ts.values[0]?.value?.at(-1);
      if (!v || +v.value === ts.variable.noDataValue) continue;
      const g = s.geoLocation.geogLocation;
      const site = sites[id] ||= { id, name: s.siteName, dist: km(loc.lat, loc.lon, g.latitude, g.longitude) };
      site[ts.variable.variableCode[0].value] = +v.value;
      site.t = v.dateTime;
    }
    const list = Object.values(sites).sort((a, b) => a.dist - b.dist).slice(0, 25);
    $("#water").hidden = false;
    $("#waterT").classList.add("stack");
    $("#waterT tbody").innerHTML = list.length ? list.map(s => `<tr>
      <td><a href="https://waterdata.usgs.gov/monitoring-location/${esc(s.id)}/">${esc(titleCase(s.name))}</a></td>
      <td class="n">${s["00060"] != null ? esc(s["00060"].toLocaleString()) + " cfs" : "—"}</td>
      <td class="n">${s["00065"] != null ? esc(s["00065"]) + " ft" : "—"}</td>
      <td class="n">${esc(mi(s.dist))}</td><td>${esc(ago(s.t))}</td></tr>`).join("")
      : `<tr><td colspan="5" class="empty">No active stream gauges nearby.</td></tr>`;
    setTile("rivers", list.length ? "ok" : "load", list.length, list.length ? "Reporting nearby" : "None nearby");
  } catch (e) {
    $("#water").hidden = false;
    $("#waterT tbody").innerHTML = `<tr><td colspan="5" class="empty">Couldn't reach USGS: ${esc(e.message)}</td></tr>`;
  }
}
const titleCase = s => s.toLowerCase().replace(/\b([a-z])/g, c => c.toUpperCase()).replace(/\b(Az|Nm|Ca|Nv|Ut|Us)\b/g, m => m.toUpperCase());

// ---- Wildfires (NIFC / WFIGS) ----
async function fires(loc) {
  const q = new URLSearchParams({ where: "IncidentTypeCategory='WF'", geometry: `${loc.lon},${loc.lat}`, geometryType: "esriGeometryPoint", inSR: 4326, outSR: 4326, distance: 100, units: "esriSRUnit_StatuteMile", outFields: "IncidentName,IncidentSize,PercentContained,FireDiscoveryDateTime,POOCounty,POOState", f: "json" });
  try {
    const d = await get(`https://services3.arcgis.com/T4QMspbfLg3qTGWY/arcgis/rest/services/WFIGS_Incident_Locations_Current/FeatureServer/0/query?${q}`);
    if (d.error) throw new Error(d.error.message);
    const list = d.features.map(f => ({ ...f.attributes, dist: km(loc.lat, loc.lon, f.geometry.y, f.geometry.x) })).sort((a, b) => a.dist - b.dist);
    $("#fire").hidden = false;
    $("#fireList").innerHTML = list.length ? list.map(f => `<div class="item"><b>${esc(f.IncidentName)} fire</b><span>${esc(mi(f.dist))} away · ${f.IncidentSize ? esc(Math.round(f.IncidentSize).toLocaleString()) + " acres" : "size not reported"} · ${f.PercentContained != null ? esc(f.PercentContained) + "% contained" : "containment not reported"} · ${esc(f.POOCounty || "")} ${esc((f.POOState || "").replace("US-", ""))} · started ${esc(ago(f.FireDiscoveryDateTime))}</span></div>`).join("")
      : `<p class="empty">No active wildfires reported within 100 miles.</p>`;
    const near = list.filter(f => f.dist < 40 * 1.609);
    const fw = tileState.fire;
    if (list.length && !(fw && (fw.cls === "red" || fw.cls === "orange")))
      setTile("fire", near.length ? "orange" : "yellow", list.length, `Nearest ${mi(list[0].dist)}`);
    else if (!list.length && (!fw || fw.cls === "load")) setTile("fire", "ok", "None", "Within 100 mi");
  } catch (e) {
    $("#fire").hidden = false;
    $("#fireList").innerHTML = `<p class="empty">Couldn't reach the national fire map: ${esc(e.message)}</p>`;
  }
}

// ---- Earthquakes (USGS) ----
async function quakes(loc) {
  const start = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  try {
    const d = await get(`https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&latitude=${loc.lat}&longitude=${loc.lon}&maxradiuskm=250&minmagnitude=2.5&starttime=${start}&orderby=magnitude`);
    const list = d.features.slice(0, 15).map(f => ({ ...f.properties, dist: km(loc.lat, loc.lon, f.geometry.coordinates[1], f.geometry.coordinates[0]) }));
    $("#quake").hidden = false;
    $("#quakeList").innerHTML = list.length ? list.map(q => `<div class="item"><b><a href="${esc(q.url)}">M${esc(q.mag.toFixed(1))} · ${esc(q.place)}</a></b><span>${esc(mi(q.dist))} away · ${esc(when(q.time))}</span></div>`).join("")
      : `<p class="empty">No magnitude 2.5+ earthquakes within 250 km in the last 30 days.</p>`;
    const top = list[0];
    setTile("quake", !top ? "ok" : top.mag >= 5 ? "red" : top.mag >= 4 ? "orange" : "yellow", d.features.length || "None", top ? `Largest M${top.mag.toFixed(1)}` : "Last 30 days");
  } catch (e) {
    setTile("quake", "load", "?", "Couldn't load");
  }
}

// ---- FEMA declarations ----
async function fema(state, county) {
  if (!state) return;
  const since = new Date(Date.now() - 3 * 365 * 864e5).toISOString().slice(0, 10);
  try {
    const d = await get(`https://www.fema.gov/api/open/v2/DisasterDeclarationsSummaries?$filter=state eq '${state}' and declarationDate ge '${since}'&$orderby=declarationDate desc&$top=200&$select=disasterNumber,declarationTitle,declarationType,declarationDate,designatedArea,incidentType`);
    const seen = new Map();
    for (const r of d.DisasterDeclarationsSummaries) {
      const e = seen.get(r.disasterNumber) || { ...r, areas: new Set() };
      e.areas.add(r.designatedArea); seen.set(r.disasterNumber, e);
    }
    const list = [...seen.values()];
    const mine = r => county && [...r.areas].some(a => a.startsWith(county + " (") || a === "Statewide");
    $("#fema").hidden = false;
    $("#femaList").innerHTML = list.length ? `<p class="note">${esc(state)}, last 3 years. ${county ? "Ones covering " + esc(county) + " County are marked." : ""}</p>` + list.map(r => `<div class="item"><b><a href="https://www.fema.gov/disaster/${esc(r.disasterNumber)}">${esc(r.declarationTitle)}</a>${mine(r) ? " · includes your county" : ""}</b><span>${esc(r.incidentType)} · ${esc(r.declarationType === "DR" ? "Major disaster" : r.declarationType === "EM" ? "Emergency" : "Fire management")} · ${esc(new Date(r.declarationDate).toLocaleDateString())}</span></div>`).join("")
      : `<p class="empty">No federal declarations for ${esc(state)} in the last 3 years.</p>`;
  } catch {}
}

// ---- Resources ----
const resItem = r => `<div class="item"><b>${r.url ? `<a href="${esc(r.url)}">${esc(r.name)}</a>` : esc(r.name)}</b><span>${esc(r.detail || "")}${r.phone ? ` · <a class="tel" href="tel:${esc(r.phone.replace(/[^0-9]/g, ""))}">${esc(r.phone)}</a>` : ""}${r.check ? ` · <em>check before relying on it</em>` : ""}</span></div>`;
function findCity(st, county, loc) {
  if (!st?.cities) return null;
  const list = Object.entries(st.cities);
  const hit = list.find(([, c]) => loc.zip && c.zips.includes(loc.zip))
    || list.find(([n, c]) => c.county === county && [loc.city, loc.near].some(x => x && x.toLowerCase() === n.toLowerCase()));
  return hit ? { name: hit[0], ...hit[1] } : null;
}
function resources(state, county, loc) {
  const R = window.RESOURCES, st = R.states[state];
  const cols = [];
  const city = findCity(st, county, loc);
  if (city) cols.push(`<div><h3>${esc(city.name)}</h3>${city.items.map(resItem).join("")}</div>`);
  if (st && county) {
    const c = [];
    if (st.counties[county]) c.push({ name: `${county} County`, detail: "Official county website: emergency management, closures, local news", url: st.counties[county] });
    c.push(...(st.countyItems?.[county] || []));
    const prof = [...st.profile._all, ...(st.profile[county] || [])];
    cols.push(`<div><h3>${esc(county)} County</h3><div class="chips">${prof.map(p => `<span>${esc(p)}</span>`).join("")}</div>${c.map(resItem).join("")}</div>`);
  }
  if (st) cols.push(`<div><h3>${esc(st.name)}</h3>${st.items.map(resItem).join("")}</div>`);
  else if (state) cols.push(`<div><h3>State</h3><p class="empty">State and county resources for ${esc(state)} aren't in the app yet. Arizona is the first state covered.</p></div>`);
  cols.push(`<div><h3>Federal and national</h3>${R.federal.map(resItem).join("")}</div>`);
  $("#res").hidden = false;
  $("#resList").innerHTML = cols.join("");
}

// ---- push alerts ----
const SERVER = (window.HW_CONFIG?.pushServer || "").replace(/\/$/, "");
const LEVELS = { warnings: "Warnings only", watches: "Warnings and watches", all: "Everything, including advisories" };
const pushInfo = () => { try { return JSON.parse(store.get("push") || "null"); } catch { return null; } };
// Inside the iPhone app (Capacitor) notifications go through Firebase; in a browser, through Web Push.
const NATIVE = !!window.Capacitor?.isNativePlatform?.();
const plugin = name => window.Capacitor?.Plugins?.[name] || window.Capacitor?.registerPlugin?.(name);
const SITE = window.HW_CONFIG?.siteUrl || location.origin + location.pathname;
const canPush = () => NATIVE || ("serviceWorker" in navigator && "PushManager" in window && "Notification" in window);
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
const api = async (path, body) => {
  const r = await fetch(SERVER + path, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {});
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `alert server answered ${r.status}`);
  return d;
};
const b64uBytes = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), c => c.charCodeAt(0));
let pushMsg = "";

function renderPush() {
  const box = $("#push");
  if (!SERVER || !current) { box.hidden = true; return; }
  box.hidden = false;
  const info = pushInfo();
  const msg = pushMsg ? `<small>${esc(pushMsg)}</small>` : "";
  if (!canPush()) {
    box.innerHTML = isIOS && !standalone
      ? `<p>To get warning alerts on iPhone, open Hazard Watch from its Home Screen icon (Share → Add to Home Screen first if you haven't).</p>`
      : `<p>This browser can't receive alerts. Try Chrome, Edge, Firefox or Safari.</p>`;
    return;
  }
  if (info) {
    const other = info.label !== current.label;
    box.innerHTML = `<p><b>Alerts on</b> for ${esc(info.label)} · ${esc(LEVELS[info.level])}</p>
      <div class="row"><button type="button" id="pTest" class="ghost">Send a test</button>
      ${other ? `<button type="button" id="pMove">Switch alerts to ${esc(current.label)}</button>` : ""}
      <button type="button" id="pOff" class="ghost">Turn off</button></div>${msg}`;
  } else {
    box.innerHTML = `<p>Get a notification when a new warning is issued for ${esc(current.label)}.</p>
      <div class="row"><select id="pLevel" aria-label="Which alerts">${Object.entries(LEVELS).map(([k, v]) => `<option value="${k}" ${k === "watches" ? "selected" : ""}>${v}</option>`).join("")}</select>
      <button type="button" id="pOn">Turn on alerts</button></div>${msg}`;
  }
}

async function turnOnNative(level) {
  const FM = plugin("FirebaseMessaging");
  const perm = await FM.requestPermissions();
  if (perm.receive !== "granted") throw new Error("Notifications are off for Hazard Watch. Turn them on in Settings → Notifications → Hazard Watch, then try again.");
  const { token } = await FM.getToken();
  const url = SITE + (current.zip ? "#" + current.zip : "");
  await api("/subscribe", { fcmToken: token, lat: current.lat, lon: current.lon, label: current.label, level, url });
  store.set("push", JSON.stringify({ label: current.label, level, endpoint: "fcm:" + token }));
}
async function turnOn(level) {
  if (NATIVE) return turnOnNative(level);
  // Ask first: Safari only allows the permission prompt straight from the tap.
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error("Notifications are blocked. Allow them for this app in your phone's settings, then try again.");
  const reg = await navigator.serviceWorker.register("sw.js");
  await navigator.serviceWorker.ready;
  const { publicKey } = await api("/vapid");
  const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uBytes(publicKey) });
  const url = location.origin + location.pathname + (current.zip ? "#" + current.zip : "");
  await api("/subscribe", { subscription: sub.toJSON(), lat: current.lat, lon: current.lon, label: current.label, level, url });
  store.set("push", JSON.stringify({ label: current.label, level, endpoint: sub.endpoint }));
}
async function turnOff() {
  const info = pushInfo();
  if (NATIVE) {
    await api("/unsubscribe", { endpoint: info?.endpoint }).catch(() => {});
    await plugin("FirebaseMessaging").deleteToken().catch(() => {});
    try { localStorage.removeItem("push"); } catch {}
    return;
  }
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  await api("/unsubscribe", { endpoint: sub?.endpoint || info?.endpoint }).catch(() => {});
  await sub?.unsubscribe().catch(() => {});
  try { localStorage.removeItem("push"); } catch {}
}
$("#push").addEventListener("click", async e => {
  const b = e.target.closest("button"); if (!b) return;
  const label = b.textContent;
  b.disabled = true; b.textContent = "Working…";
  try {
    if (b.id === "pOn") { await turnOn($("#pLevel").value); pushMsg = "Done. Tap “Send a test” to check it works."; }
    else if (b.id === "pMove") { await turnOn(pushInfo().level); pushMsg = "Alerts moved."; }
    else if (b.id === "pOff") { await turnOff(); pushMsg = "Alerts turned off."; }
    else if (b.id === "pTest") { await api("/test", { endpoint: pushInfo().endpoint }); pushMsg = "Test sent. It should arrive within a few seconds."; }
  } catch (err) { pushMsg = err.message; b.disabled = false; b.textContent = label; }
  renderPush();
});

// ---- wiring ----
$("#f").addEventListener("submit", async e => {
  e.preventDefault();
  const zip = $("#zip").value.trim();
  if (!/^\d{5}$/.test(zip)) return;
  store.set("zip", zip);
  history.replaceState(null, "", "#" + zip);
  try { await run(await fromZip(zip)); }
  catch (err) { $("#place").innerHTML = `<h1>Zip ${esc(zip)}</h1><p class="err">Couldn't find that zip code (${esc(err.message)}).</p>`; }
});
$("#geo").addEventListener("click", async () => {
  if (NATIVE) {
    $("#geo").textContent = "Locating…";
    try {
      const p = await plugin("Geolocation").getCurrentPosition({ timeout: 10000 });
      $("#geo").textContent = "Use my location";
      run({ lat: p.coords.latitude, lon: p.coords.longitude, label: "Your location" });
    } catch { $("#geo").textContent = "Location unavailable"; }
    return;
  }
  if (!navigator.geolocation) return;
  $("#geo").textContent = "Locating…";
  navigator.geolocation.getCurrentPosition(
    p => { $("#geo").textContent = "Use my location"; run({ lat: p.coords.latitude, lon: p.coords.longitude, label: "Your location" }); },
    () => { $("#geo").textContent = "Location unavailable"; },
    { timeout: 10000 });
});
// Tapping an alert in the iPhone app opens the location it was for.
if (NATIVE) plugin("FirebaseMessaging")?.addListener?.("notificationActionPerformed", e => {
  const zip = ((e?.notification?.data?.url || "").match(/#(\d{5})$/) || [])[1];
  if (zip) { $("#zip").value = zip; $("#f").requestSubmit(); }
});
const start = (location.hash.match(/^#(\d{5})$/) || [])[1] || store.get("zip");
if (start) { $("#zip").value = start; $("#f").requestSubmit(); }
}
