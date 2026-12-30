"use strict";
const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const mem = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem("r2c." + k)); localStorage.setItem("r2c." + k, JSON.stringify(v)); } catch { return null; } };
const wait = ms => new Promise(r => setTimeout(r, ms)), PAGE = 120;
const PIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3h8l-1 7 4 4H5l4-4zM12 14v7"/></svg>';

let items = [], extras = [], byId = {}, open = null, shown = PAGE, message = "Looking for your save.";
let save = mem("state") || null;                                            // { state, at }: what the save says
let marks = { hand: {}, pins: [], who: -1, ...mem("marks") };    // what the player sets
let saveDoc = null, marksDoc = null, owned = new Set();
const view = Object.assign({ tab: "grab", q: "", show: "all", type: "", world: "", area: "", roll: "", xtype: "", map: "", need: "" }, mem("view2"));
const auto = Object.assign({ on: false, minutes: 10, keep: 100, root: Saves.BACKUPS, last: 0, key: "" }, mem("backup"));

// ---------- what is obtained ----------
const chars = () => save?.state.characters || [];
const who = () => chars()[marks.who] || chars()[save?.state.activeCharacter];
// Co-op (party.js fills this in). blocked holds, per player, what that player cannot get yet on the shown map. "" is the player here.
const group = { me: "You", partners: [], blocked: {} };
const partner = n => group.partners.find(p => p.player === n);
const mapOwner = () => partner(view.map)?.character || who();
const roll = () => { const c = mapOwner(); return c?.rolls.find(r => r.mode === (view.roll || c.activeRoll)) || c?.rolls[0]; };
const foreign = () => mapOwner() !== who();
const together = () => group.partners.length > 0;
/** The players who still miss what drops here: [{ key, name, blocked }]. */
function needers(d) {
  const list = [], own = !foreign(), solo = d.world === "Anywhere" || d.personal;        // such items are only for the owner of the map
  if (!(solo && !own) && !has(d.item)) list.push({ key: "", name: group.me, blocked: own ? d.state === "blocked" : !!group.blocked[""]?.has(d.item) });
  if (!solo) for (const p of group.partners) if (!p.owned.has(d.item)) list.push({ key: p.player, name: p.player, blocked: !!group.blocked[p.player]?.has(d.item) });
  return view.need ? list.filter(n => (n.key || "me:") === view.need) : list;
}
function refresh() {
  const c = who(); owned = new Set(c?.obtained || []);
  for (const i of save?.seen?.[c?.name] || []) owned.add(i);
  for (const x of extras) if (x.w ? owned.has(x.w) : x.a && (c?.levels?.[x.a] ?? -1) >= x.l) owned.add(x.i);
}
const has = i => owned.has(i) || marks.hand[i] === true;                     // the save always wins; a hand mark can only add
const count = list => list.filter(x => has(x.i)).length;
const label = () => `${(who()?.name || "Save").replace(" / ", " ")} - ${count(items)} items`;
async function keep(what) {
  mem(what === "save" ? "state" : "marks", what === "save" ? save : marks);
  try { await (what === "save" ? saveDoc?.set(save) : marksDoc?.set(marks)); } catch { say("Saved on this device only. The shared copy could not be updated."); }
}

// ---------- drawing ----------
const clock = t => new Date(t).toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" });
const say = t => { message = t; $("status").textContent = t; };
const search = x => !view.q || view.q.toLowerCase().split(/\s+/).every(w => x.find.includes(w));
const fits = x => (!view.type || x.t === view.type) && search(x);
const shows = x => view.show === "all" || has(x.i) === (view.show === "yes");
const button = x => `<button class="ob" data-ob="${esc(x.i)}" aria-pressed="${has(x.i)}" aria-label="${esc(x.n)} obtained">${has(x.i) ? "Yes" : "No"}</button>`;
const pin = x => has(x.i) ? "" : `<button class="pin" data-pin="${esc(x.i)}" aria-pressed="${marks.pins.includes(x.i)}" title="Pin to the top" aria-label="Pin ${esc(x.n)}">${PIN}</button>`;
const name = (x, small, at) => `<div class="nmrow">${pin(x)}<div><button class="nm" data-nm="${esc(at + x.i)}" aria-expanded="${open === at + x.i}">${esc(x.n)}</button><small>${esc(small)}</small></div></div>`;
const full = x => (x.e ? `<p><b>What it does:</b> ${esc(x.e)}</p>` : "") + (x.f ? `<p><b>Full steps:</b> ${esc(x.f)}</p>` : "") +
  `<p>${[x.d, x.c && "Co-op item", owned.has(x.i) ? "Found in your save" : marks.hand[x.i] ? "Set by hand" : x.m ? "The save may not list this once it is used up, so set it by hand if needed" : ""].filter(Boolean).map(t => esc(t) + ".").join(" ")}</p>` +
  (x.u ? `<p><a href="${esc(x.u)}" target="_blank" rel="noopener">Open wiki page</a></p>` : "");
const more = (x, at) => open === at + x.i ? `<div class="full">${full(x)}</div>` : "";
const listed = new Intl.ListFormat("en");
function shared(x) {
  const alt = (x.x || []).filter(i => !has(i) && roll()?.drops.some(o => o.item === i && o.state === "open"));
  return alt.length ? `<p class="alt">One choice per roll, shared with ${esc(listed.format(alt.map(i => byId[i].n)))}.</p>` : "";
}
function entry(d) {
  const x = byId[d.item], who = together() ? `<p class="need">Needed by ${needers(d).map(n => `<span class="${n.blocked ? "no" : ""}"${n.blocked ? ' title="Something this player needs first is missing"' : ""}>${esc(n.name)}${n.blocked ? " (blocked)" : ""}</span>`).join("")}</p>` : "";
  return `<div class="item"><div>${name(x, [x.t, d.source !== d.place && d.source].filter(Boolean).join(", "), "g")}</div><div><p>${esc(x.h)}</p>${who}${shared(x)}</div>${has(x.i) ? '<span class="have">You have it</span>' : button(x)}${more(x, "g")}</div>`;
}
/** Where a pinned item can be found right now, in plain words. */
function whereNow(x) {
  if (x.extra) return ["", ""];
  const c = who(); if (!c) return ["no", "Load your save to see if it is in your roll."];
  for (const r of [roll(), ...c.rolls.filter(r => r !== roll())]) {
    const theirs = !c.rolls.includes(r), here = r.drops.filter(d => d.item === x.i && d.state !== "done" && !(theirs && (d.personal || d.world === "Anywhere")));
    const stuck = d => theirs ? group.blocked[""]?.has(d.item) : d.state === "blocked", d = here.find(d => !stuck(d)) || here[0];
    if (d) return ["", `In ${theirs ? `${view.map}'s` : "your"} ${r.mode.toLowerCase()}: ${d.world === "Anywhere" ? d.place.toLowerCase() : d.place}${stuck(d) ? ", but something it needs is missing" : ""}.`];
  }
  return ["no", "Not in your current rolls."];
}
function drawPins() {
  const list = marks.pins.map(i => byId[i]).filter(x => x && !has(x.i));
  $("pinned").hidden = !list.length || !["grab", "all", "extras"].includes(view.tab);
  $("pinned").innerHTML = `<div class="place"><header><h2>Pinned</h2><b>${list.length}</b></header>${list.map(x => { const [no, t] = whereNow(x); return `<div class="item"><div>${name(x, x.t, "p")}</div><div><p>${esc(x.h)}</p>${t ? `<p class="loc ${no}">${esc(t)}</p>` : ""}${shared(x)}</div>${button(x)}${more(x, "p")}</div>`; }).join("")}</div>`;
}
function places(state) {
  const r = roll(), map = new Map();
  for (const d of r.drops) {
    const x = byId[d.item];
    const need = x && !x.extra && d.state !== "done" ? needers(d) : [];
    if (!need.length || (need.some(n => !n.blocked) ? "open" : "blocked") !== state || !fits(x) || view.world && d.world !== view.world || view.area && d.place !== view.area) continue;
    const p = map.get(d.place) || map.set(d.place, { name: d.place, world: d.world, list: [] }).get(d.place);
    if (!p.list.some(o => o.item === d.item)) p.list.push(d);
  }
  const rank = p => p.name === r.currentPlace ? 0 : p.name === "Ready to craft" ? 1 : p.name === "Any time" ? 3 : 2;
  return [...map.values()].sort((a, b) => rank(a) - rank(b) || b.list.length - a.list.length || a.name.localeCompare(b.name));
}
const card = p => { const here = p.name === roll().currentPlace; return `<section class="place${here ? " here" : ""}"><header><h2>${esc(p.name)}</h2><span>${esc(p.world === p.name ? "" : p.world)}</span>${here ? `<em>${foreign() ? `${esc(view.map)} was here` : "You are here"}</em>` : ""}<b>${p.list.length} to get</b></header>${p.list.map(entry).join("")}</section>`; };
const uniq = l => new Set(l.flatMap(p => p.list.map(d => d.item))).size;
const pick = (el, all, list, val) => el.innerHTML = `<option value="">${all}</option>` + list.map(v => `<option${v === val ? " selected" : ""}>${esc(v)}</option>`).join("");

function drawGrab() {
  const r = roll(); $("blockedbox").hidden = !r;
  if (!r) { $("gnote").textContent = ""; $("places").innerHTML = `<div class="empty"><h2>No save loaded yet</h2><p>The app looks for your Steam or Xbox save by itself. If it does not find one, press Change folder.</p></div>`; return; }
  const now = places("open"), later = places("blocked");
  $("gnote").textContent = `${uniq(now)} missing items are within reach ${together() && !view.need ? "for your group " : ""}in ${foreign() ? `${view.map}'s` : "this"} ${r.mode.toLowerCase()} (${r.difficulty}). Places with the most to get come first.`;
  $("places").innerHTML = now.map(card).join("") || `<div class="empty"><h2>Nothing left to get here</h2><p>Reroll for a new map, or clear your filters.</p></div>`;
  $("bsum").textContent = `Blocked for now (${uniq(later)})`; $("blocked").innerHTML = later.map(card).join("");
}
const meters = (all, on) => [...new Set(all.map(x => x.t))].map(t => { const a = all.filter(x => x.t === t), g = count(a); return `<button class="meter" data-t="${esc(t)}" aria-pressed="${on === t}"><span>${esc(t)}<b>${g}/${a.length}</b></span><i><u style="width:${100 * g / a.length}%"></u></i></button>`; }).join("");
function drawAll() {
  const list = items.filter(x => fits(x) && (!view.world || x.w === view.world) && (!view.area || x.a === view.area) && shows(x));
  $("types").innerHTML = meters(items, view.type);
  $("note").innerHTML = `${list.length} item${list.length === 1 ? "" : "s"} shown.${view.q || view.type || view.world || view.area || view.show !== "all" ? ' <button id="clear">Clear filters</button>' : " Press a name for its effect and full steps."}`;
  $("rows").innerHTML = list.slice(0, shown).map(x => `<tr class="${has(x.i) ? "got" : ""}"><td>${name(x, x.t, "a")}</td><td>${esc(x.w)}<small>${esc(x.a)}</small></td><td>${esc(x.h)}</td><td>${button(x)}</td></tr>${open === "a" + x.i ? `<tr><td colspan="4">${more(x, "a")}</td></tr>` : ""}`).join("");
  $("next").hidden = list.length <= shown;
}
function drawExtras() {
  const list = extras.filter(x => (!view.xtype || x.t === view.xtype) && search(x) && shows(x));
  $("xtypes").innerHTML = meters(extras, view.xtype);
  $("xnote").innerHTML = `${count(extras)} of ${extras.length} extras obtained. They count apart from the ${items.length} items. Prism bonuses, fusions and pylons are not in the save, so set those by hand.${view.q || view.xtype || view.show !== "all" ? ' <button id="clear">Clear filters</button>' : ""}`;
  $("xrows").innerHTML = list.map(x => `<tr class="${has(x.i) ? "got" : ""}"><td>${name(x, x.t, "x")}</td><td>${esc(x.e)}</td><td>${esc(x.h)}</td><td>${button(x)}</td></tr>${open === "x" + x.i ? `<tr><td colspan="4">${more(x, "x")}</td></tr>` : ""}`).join("") || `<tr><td colspan="4">No extras match.</td></tr>`;
}
function draw() {
  const c = who(), got = count(items), tab = view.tab;
  $("count").innerHTML = `${got} of ${items.length} <small>obtained, ${items.length - got} missing</small>`;
  $("status").textContent = message;
  $("who").hidden = chars().length < 2;
  $("who").innerHTML = chars().map((x, n) => `<option value="${n}"${x === c ? " selected" : ""}>${esc(x.name)}${x.hardcore ? " (Hardcore)" : ""}</option>`).join("");
  const m = mapOwner();
  $("roll").hidden = !m || m.rolls.length < 2;
  $("roll").innerHTML = (m?.rolls || []).map(r => `<button data-r="${esc(r.mode)}" aria-pressed="${r === roll()}">${esc(r.mode)}</button>`).join("");
  for (const t of ["grab", "all", "extras", "backups", ...(Host.party ? ["party"] : []), ...(Host.updates ? ["updates"] : [])]) { $(t).hidden = tab !== t; document.querySelector(`[data-tab=${t}]`).setAttribute("aria-pressed", tab === t); }
  $("bar").hidden = !["grab", "all", "extras"].includes(tab); $("show").hidden = tab === "grab"; $("world").hidden = $("area").hidden = tab === "extras"; $("type").hidden = tab !== "grab";
  for (const b of $("show").children) b.setAttribute("aria-pressed", b.dataset.v === view.show);
  const pool = tab === "grab" ? (roll()?.drops || []).filter(d => byId[d.item] && !byId[d.item].extra && d.state !== "done" && needers(d).length).map(d => [d.world, d.place]) : items.map(x => [x.w, x.a]);
  pick($("type"), "All types", [...new Set(items.map(x => x.t))], view.type);
  pick($("world"), "All worlds", [...new Set(pool.map(p => p[0]))].sort(), view.world);
  pick($("area"), "All areas", [...new Set(pool.filter(p => !view.world || p[0] === view.world).map(p => p[1]))].filter(Boolean).sort(), view.area);
  Host.party?.draw();
  drawPins();
  if (tab === "grab") drawGrab(); else if (tab === "all") drawAll(); else if (tab === "extras") drawExtras();
  mem("view2", view);
}
const set = o => { Object.assign(view, o); shown = PAGE; draw(); };

// ---------- reading the save ----------
/** Takes a parsed save, tells what is new, and unpins what was found. */
function take(state, at) {
  const old = who()?.name, before = new Set(items.concat(extras).filter(x => has(x.i)).map(x => x.i)), seen = save?.seen || {};
  for (const c of state.characters) seen[c.name] = [...new Set([...(seen[c.name] || []), ...c.obtained.filter(i => byId[i]?.m)])];
  save = { state, at, seen };
  if (marks.who >= state.characters.length) marks.who = -1;
  refresh();
  const same = old === who()?.name, fresh = same && !moved ? items.filter(x => has(x.i) && !before.has(x.i)) : [];
  const found = marks.pins.filter(i => has(i)); let tidy = found.length > 0;
  marks.pins = marks.pins.filter(i => !has(i));
  for (const i of Object.keys(marks.hand)) if (!marks.hand[i] || owned.has(i)) { delete marks.hand[i]; tidy = true; }
  if (fresh.length || found.length) {
    $("fresh").hidden = false;
    $("fresh").textContent = `${fresh.length ? `New: ${fresh.slice(0, 8).map(x => x.n).join(", ")}${fresh.length > 8 ? ` and ${fresh.length - 8} more` : ""}. ` : ""}${found.length ? `Unpinned: ${found.map(i => byId[i].n).join(", ")}.` : ""}`;
  }
  moved = false; draw(); keep("save"); if (tidy) keep("marks");
  Host.party?.refresh();
}
let found = null, lastKey = "", busy = null, timer = 0, moved = false;     // moved: another save folder was just chosen
/** One look at the save folder. Reads it when it changed, or always when forced. */
async function look(force) {
  const now = await Saves.find(Host.pc, mem("path"));
  if (!now) throw new Error("ENOENT");
  found = now;
  if (force || now.key !== lastKey) {
    if (force) say("Reading your save."); else await wait(1200);              // the game writes its files in steps
    for (let n = 0; ; n++) {
      try { found = await Saves.find(Host.pc, mem("path")); take(await Host.read(found), found.at); lastKey = found.key; break; }
      catch (e) { if (n === 3) throw e; await wait(1200); }
    }
  }
  say(`Watching your ${found.kind === "xbox" ? "Xbox" : "Steam"} save. Last change ${clock(save.at)}.`);
  await autoBackup();
}
function explain(e) {
  const m = String(e?.message || e);
  return m.startsWith("ENOENT") ? "No Remnant 2 save found there. Press Change folder." : m.startsWith("EPERM") ? "This app has no permission to read files." : `Could not read the save: ${m}`;
}
/** Looks now, then every 3 seconds. Only one look runs at a time. */
async function watch(force) {
  clearTimeout(timer);
  if (busy) await busy;
  clearTimeout(timer);
  busy = look(force).catch(e => { say(explain(e)); if (String(e.message).startsWith("EPERM")) return "stop"; });
  const r = await busy; busy = null;
  if (r === "stop") offer("ask"); else timer = setTimeout(watch, 3000);
}
function offer(how) {
  const b = $("main"); b.hidden = how === "ready" || how === "web";
  $("pick").hidden = !!Host.pc; $("reload").hidden = $("folder").hidden = how !== "ready";
  b.textContent = { ask: "Watch my save", install: "Install as app", open: "Open the app" }[how] || "";
  b.onclick = async () => {
    if (how !== "ask") return Host.install(how).catch(() => {});
    if (await Host.allow().catch(() => false)) { offer("ready"); watch(true); drawBackups(); } else say("Without permission this app cannot read your save.");
  };
  if (how === "ask") say("Press Watch my save and allow access. Everything then updates by itself.");
  if (["install", "open", "web"].includes(how)) say(save ? `From your save, ${clock(save.at)}. The installed app updates this by itself.` : "Load your save files, or install the app so it updates by itself.");
}

// ---------- backups ----------
const bsay = t => $("bsay").textContent = t;
const root = () => auto.root || Saves.BACKUPS;
async function backupNow() {
  const name = await Saves.backup(Host.pc, found, root(), label());
  auto.last = Date.now(); auto.key = found.key; mem("backup", auto);
  await Saves.prune(Host.pc, root(), auto.keep);
  await drawBackups(); return name;
}
async function autoBackup() {
  if (!auto.on || found.key === auto.key || Date.now() - auto.last < auto.minutes * 6e4) return;
  try { bsay(`Backed up: ${await backupNow()}`); } catch (e) { bsay(`The last automatic backup did not work: ${e.message}`); }
}
async function drawBackups() {
  $("bpanel").hidden = !Host.pc; $("bnote").textContent = Host.pc ? "Each backup is a folder named by date, time, character and item count." : "Backups work in the installed app only, because a web page cannot copy files on your PC.";
  $("bon").checked = auto.on; $("bmin").value = auto.minutes; $("bkeep").value = auto.keep; $("broot").value = root();
  if (!Host.pc || $("reload").hidden) return;
  try {
    const l = await Saves.list(Host.pc, root());
    $("blist").innerHTML = l.map(n => `<div class="bk"><span>${esc(n)}</span>${found?.kind === "steam" ? `<button data-restore="${esc(n)}">Restore</button>` : ""}</div>`).join("") || `<p class="note">None yet.</p>`;
    if (l.length && found?.kind === "xbox") $("blist").insertAdjacentHTML("afterbegin", `<p class="note">Restore is for Steam saves only. Xbox syncs its files with the cloud in its own format, so putting old ones back could break the save.</p>`);
  } catch (e) { bsay(`Could not open the backup folder: ${e.message}`); }
}
function ask(title, html, yes, hold = 0) {   // hold: ms before "yes" works, so a double click cannot answer two questions
  $("askh").textContent = title; $("askp").innerHTML = html; $("askyes").textContent = yes; $("ask").returnValue = ""; $("askyes").disabled = hold > 0; $("ask").showModal();
  const held = setTimeout(() => { $("askyes").disabled = false; }, hold);
  return new Promise(r => { $("askyes").onclick = () => $("ask").close("yes"); $("askno").onclick = () => $("ask").close(); $("ask").onclose = () => { clearTimeout(held); r($("ask").returnValue === "yes"); }; });
}
async function restore(n) {
  if (!await ask("Restore this backup?", `<p><b>${esc(n)}</b></p><p>Your game goes back to this point. Anything you got after it will be gone from the game.</p><p>Your current save is copied to its own dated folder first, so you can undo this. Close Remnant 2 before you go on. If Steam then asks which save to keep, choose the one on this PC.</p>`, "Continue")) return;
  if (!await ask("Overwrite your current save?", `<p>This is the last step. Your save files are replaced with the ones from <b>${esc(n)}</b>.</p>`, "Yes, overwrite my save", 1000)) return;
  clearTimeout(timer); if (busy) await busy; clearTimeout(timer);
  try { bsay("Restoring."); const kept = await Saves.restore(Host.pc, found, root(), n, label()); bsay(`Restored. Your save from before is in "${kept}".`); }
  catch (e) { bsay(`Not restored: ${e.message}`); }
  await watch(true); drawBackups();
}

// ---------- buttons ----------
document.querySelector("nav").onclick = e => { const t = e.target.dataset.tab; if (t) { set({ tab: t, world: "", area: "" }); if (t === "backups") drawBackups(); } };
$("roll").onclick = e => { if (!e.target.dataset.r) return; set({ roll: e.target.dataset.r === mapOwner().activeRoll ? "" : e.target.dataset.r, world: "", area: "" }); Host.party?.refresh(); };
$("who").onchange = e => { marks.who = +e.target.value; view.roll = ""; $("fresh").hidden = true; refresh(); draw(); keep("marks"); Host.party?.refresh(); };
$("reload").onclick = async () => { $("reload").disabled = true; await watch(true); $("reload").disabled = false; };
$("folder").onclick = () => { $("pathrow").hidden = !$("pathrow").hidden; $("path").value = mem("path") || found?.dir || ""; };
for (const [b, field] of [["browse", "path"], ["bbrowse", "broot"]]) {
  $(b).hidden = !Host.browse;
  $(b).onclick = async () => { const p = await Host.browse($(field).value); if (p) { $(field).value = p; if (field === "broot") $(field).onchange({ target: $(field) }); } };
}
$("pathrow").onsubmit = e => { e.preventDefault(); mem("path", $("path").value.trim()); moved = true; $("fresh").hidden = $("pathrow").hidden = true; watch(true); };
$("q").oninput = e => set({ q: e.target.value.trim() });
$("show").onclick = e => e.target.dataset.v && set({ show: e.target.dataset.v });
for (const k of ["type", "area"]) $(k).onchange = e => set({ [k]: e.target.value });
$("world").onchange = e => set({ world: e.target.value, area: "" });
$("types").onclick = e => { const b = e.target.closest("[data-t]"); if (b) set({ type: view.type === b.dataset.t ? "" : b.dataset.t }); };
$("xtypes").onclick = e => { const b = e.target.closest("[data-t]"); if (b) set({ xtype: view.xtype === b.dataset.t ? "" : b.dataset.t }); };
$("next").onclick = () => { shown += PAGE; draw(); };
document.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return; const { nm, ob, pin: p, restore: r } = b.dataset;
  if (nm) { open = open === nm ? null : nm; draw(); document.querySelector(`[data-nm="${CSS.escape(nm)}"]`)?.focus({ preventScroll: true }); }
  else if (p) { marks.pins = marks.pins.includes(p) ? marks.pins.filter(x => x !== p) : [...marks.pins, p]; draw(); keep("marks"); }
  else if (ob) {
    if (owned.has(ob)) return say(`${byId[ob].n} is in your save, so it stays obtained.`);
    if (marks.hand[ob]) delete marks.hand[ob]; else { marks.hand[ob] = true; marks.pins = marks.pins.filter(x => x !== ob); }
    draw(); keep("marks");
  }
  else if (r) restore(r);
  else if (b.id === "clear") { $("q").value = ""; set({ q: "", show: "all", type: "", world: "", area: "", xtype: "" }); }
});
$("bon").onchange = e => { auto.on = e.target.checked; mem("backup", auto); if (auto.on && found) autoBackup(); };
$("bmin").onchange = e => { auto.minutes = Math.min(720, Math.max(1, Math.round(+e.target.value) || 10)); e.target.value = auto.minutes; mem("backup", auto); };
$("bkeep").onchange = e => { auto.keep = e.target.value === "" ? 100 : Math.max(0, Math.round(+e.target.value) || 0); e.target.value = auto.keep; mem("backup", auto); };
$("broot").onchange = e => { auto.root = e.target.value.trim(); mem("backup", auto); drawBackups(); };
$("bnow").onclick = async () => { if (!found) return bsay("Load your save first."); $("bnow").disabled = true; try { found = await Saves.find(Host.pc, mem("path")); bsay(`Backed up: ${await backupNow()}`); } catch (e) { bsay(`Not backed up: ${e.message}`); } $("bnow").disabled = false; };
$("bopen").onclick = async () => { try { await Host.pc.mkdir(root(), { recursive: true }); await Host.pc.reveal(root()); } catch (e) { bsay(`Could not open it: ${e.message}`); } };
$("file").onchange = async e => {
  const f = [...e.target.files]; e.target.value = "";
  if (!f.some(x => x.name.toLowerCase() === "profile.sav")) return say("Select profile.sav and save_0.sav together.");
  try { say("Reading your save."); take(await Host.parse(await Promise.all(f.map(async x => ({ path: x.name, data: new Uint8Array(await x.arrayBuffer()) })))), Math.max(...f.map(x => x.lastModified))); say(`Loaded. Save from ${clock(save.at)}.`); }
  catch (x) { say(`Could not read those files: ${x.message}`); }
};

// ---------- start ----------
function icon() {
  const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d");
  g.fillStyle = "#8a1022"; g.beginPath(); g.roundRect(0, 0, 256, 256, 56); g.fill();
  g.lineCap = g.lineJoin = "round"; g.strokeStyle = "#fff"; g.lineWidth = 20; g.beginPath(); g.arc(112, 108, 55, 0, 7); g.stroke(); g.lineWidth = 26; g.beginPath(); g.moveTo(156, 152); g.lineTo(204, 200); g.stroke();
  g.strokeStyle = "#a9e59b"; g.lineWidth = 17; g.beginPath(); g.moveTo(84, 110); g.lineTo(106, 132); g.lineTo(143, 85); g.stroke();
  return c.toDataURL("image/png");
}
(async () => {
  try { [items, extras] = await Promise.all(["items.json", "extras.json"].map(async f => (await fetch(f)).json())); }
  catch { $("count").textContent = "Items did not load"; return say("Reload the page to try again."); }
  for (const x of extras) x.extra = true;
  for (const x of [...items, ...extras]) { byId[x.i] = x; x.find = [x.n, x.t, x.w, x.a, x.h, x.f, x.e].filter(Boolean).join(" ").toLowerCase(); }
  $("q").value = view.q; refresh(); draw();
  Host.doc("state/marks", d => { marks = { hand: {}, pins: [], who: -1, ...d }; refresh(); draw(); }).then(d => marksDoc = d).catch(() => {});
  Host.doc("state/saves", d => { if (d.state && d.at > (save?.at || 0)) { save = d; refresh(); draw(); } }).then(d => saveDoc = d).catch(() => {});
  const how = await Host.start(icon).catch(() => "web");
  offer(how); if (how === "ready") { watch(true); } drawBackups(); draw(); Host.updates?.start(); Host.party?.start();
})();
