"use strict";
const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const mem = (k, v) => { if (mem.off && v !== undefined) return; try { if (v === undefined) return JSON.parse(localStorage.getItem("r2c." + k)); localStorage.setItem("r2c." + k, JSON.stringify(v)); } catch { return null; } };
const wait = ms => new Promise(r => setTimeout(r, ms)), PAGE = 120;
const PIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3h8l-1 7 4 4H5l4-4zM12 14v7"/></svg>';

let items = [], extras = [], byId = {}, open = null, shown = PAGE, message = "Looking for your save.";
let save = mem("state") || null;                                            // { state, at }: what the save says
let marks = { hand: {}, builds: {}, pins: [], gpins: [], who: -1, ...mem("marks") };    // what the player sets. gpins: pinned for a partner
let saveDoc = null, marksDoc = null, owned = new Set();
const view = { tab: "grab", q: "", show: "all", type: "", world: "", area: "", build: "", roll: "", xtype: "", map: "", need: "", sort: "most", state: "", pick: "", shut: {}, atlas: { on: false, injectable: 0, boss: 0, vendor: 0, book: 0, items: 0 } };   // never saved: every start of the app begins with no filters and everything folded
// Before 1.3.0 the choices on the map were on from the start. Whoever never turned the map on gets the new start: everything off.
const CHEVRON = '<svg class="chev" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.500 4.500L6 8l3.500-3.500"/></svg>';
const auto = Object.assign({ on: false, minutes: 10, keep: 100, root: Saves.BACKUPS, last: 0, key: "" }, mem("backup"));

// ---------- what is obtained ----------
const chars = () => save?.state.characters || [];
const who = () => chars().find(c => slot(c) === marks.who) || chars()[save?.state.activeCharacter];
// The game numbers its characters with Roman numerals. Two characters can share the same archetypes, so the number comes first.
const slot = c => c?.slot ?? Math.max(0, chars().indexOf(c)), roman = n => ["I", "II", "III", "IV", "V"][n] || n + 1, charName = c => `${roman(slot(c))}. ${c.name}`;
// Co-op (party.js fills this in). blocked holds, per player, what that player cannot get yet on the shown map and why. "" is the player here.
const group = { me: "You", partners: [], blocked: {} };
const partner = n => group.partners.find(p => p.player === n);
const mapOwner = () => partner(view.map)?.character || who();
const roll = () => { const c = mapOwner(); return c?.rolls.find(r => r.mode === (view.roll || c.activeRoll)) || c?.rolls[0]; };
const foreign = () => mapOwner() !== who();
const together = () => group.partners.length > 0;
/** What to call the area the save was last in. It is only where you are now on the map you are playing. */
/** Ward 13, or an area where a boss still stands. Only on the map being played. */
const hereQuip = n => {
  if (hereText() !== "You are here") return "";
  if (n === "Ward 13") return ". Safest place to flop.";
  const boss = roll().places?.find(p => p.name === n)?.spots.filter(s => /boss/.test(s.type)) || [], left = s => roll().drops.some(d => d.place === n && d.source === s.name && d.state !== "done");
  return boss.some(left) ? ". So is it." : "";
};
const hereText = () => foreign() ? `${view.map} was here` : roll()?.mode === who()?.activeRoll ? "You are here" : "You were here last";
const hereWorld = () => { const r = roll(), h = r?.currentPlace; return h && (r.places?.find(p => p.name === h)?.world || r.drops.find(d => d.place === h)?.world) || ""; };
/** The players who still miss what drops here: [{ key, name, blocked }]. */
function missing(d) {
  const list = [], own = !foreign(), solo = d.personal || d.place === "Ready to craft";   // only for the owner of the map. "Any time" items are for everyone
  if (!(solo && !own) && !has(d.item)) list.push({ key: "", name: group.me, blocked: own ? d.state === "blocked" : !!group.blocked[""]?.[d.item] });
  for (const p of group.partners) if (!p.owned.has(d.item) && (!solo || p.player === view.map)) list.push({ key: p.player, name: p.player, blocked: solo ? d.state === "blocked" : !!group.blocked[p.player]?.[d.item] });
  return list;
}
/** The same, with the choice in "Needed by". "all:" keeps only what every player misses. */
function needers(d) {
  const list = missing(d); if (view.need === "all:") return list.length > group.partners.length ? list : [];
  return view.need ? list.filter(n => (n.key || "me:") === view.need) : list;
}
/** Player colors: you are always 1. Each partner keeps the color they got first, whoever hosts. */
function color(key) {
  if (!key) return "p1"; const m = mem("colors") || {}, others = group.partners.filter(p => p.player !== key).map(p => m[p.player]);
  if (!m[key] || others.includes(m[key]) && group.partners[0]?.player !== key) { m[key] = [2, 3].find(n => !others.includes(n)) || 2; mem("colors", m); }
  return `p${m[key]}`;
}
const tag = n => `<span class="${color(n.key)}${n.blocked ? " no" : ""}"${n.blocked ? ' title="Something this player needs first is missing"' : ""}>${esc(n.name)}${n.blocked ? " (blocked)" : ""}</span>`;
/** Whether a partner has an item. Party files hold items and archetype levels, so for some extras nobody can tell: then null. */
const theirs = (p, x) => x.info ? null : !x.extra ? p.owned.has(x.i) : x.w ? p.owned.has(x.w) : x.a ? (p.character.levels?.[x.a] ?? -1) >= x.l : null;
const lacked = i => group.partners.some(p => theirs(p, byId[i]) === false);  // a partner still needs it
/** One tag per player: who has it and who still needs it. */
const tags = x => !together() || x.info ? "" : `<p class="need owns">${[["", group.me, has(x.i)], ...group.partners.map(p => [p.player, p.player, theirs(p, x)])].filter(([, , got]) => got !== null).map(([k, n, got]) => `<span class="${color(k)}${got ? " got" : ""}">${esc(n)} ${n === "You" ? got ? "have" : "need" : got ? "has" : "needs"} it</span>`).join("")}</p>`;
/** The player picked in "Needed by", "" for you. Undefined for everyone, and on the tabs that do not have this filter. */
const only = () => { const k = view.need.replace(/^has:/, ""); return k && k !== "all:" && ["grab", "atlas", "all", "extras"].includes(view.tab) ? k === "me:" ? "" : k : undefined; };
/** The players that rows and the key show: [key, name]. Picking one player leaves only that one. */
const players = all => [["", group.me], ...group.partners.map(p => [p.player, p.player])].filter(([k]) => all || only() === undefined || k === only());
/** One dot per player: full when the player has the item, a ring when it is still needed, a crossed ring when something it asks for is missing. need: who can get it here, from missing(). all: show everyone, whatever the filter says. */
function dots(x, need, all) {
  if (!together() || x.info) return "";
  return `<span class="dots">${players(all).map(([k, n]) => {
    const got = k ? theirs(partner(k), x) : has(x.i), open = need?.find(o => o.key === k), s = got === null ? "na" : got ? "got" : need && !open ? "na" : open?.blocked ? "no" : "";
    const t = `${n}: ${s === "got" ? "has it" : s === "no" ? "needs it, blocked" : s ? got === null ? "not known" : "cannot get it on this map" : "needs it"}`;
    return `<i class="${color(k)} ${s}" role="img" title="${esc(t)}" aria-label="${esc(t)}"></i>`;
  }).join("")}</span>`;
}
/** What the dots mean, with the real signs. It sits in the bar with the search field, so it stays in view. */
const key = (blocked, all) => !together() ? "" : `<p class="key"><span>${players(all).map(([k, n]) => `<b class="${color(k)}"><i class="dot"></i>${esc(n)}</b>`).join("")}</span><span class="dots">${[["got", "Has it"], ["", "Still needs it"], ...(blocked ? [["no", "Needs it, but blocked"], ["na", "Cannot get it here"]] : [["na", "Not known"]])].map(([s, t]) => `<b><i class="${s}"></i>${t}</b>`).join("")}</span></p>`;
/** Two buttons that open or close every section inside the element with this id. */
const folds = id => `<span class="folds"><button data-folds="${id}" data-to="0">Open all</button><button data-folds="${id}" data-to="1">Collapse all</button></span>`;
/** The player filter of the item lists: "Name" or "me:" for who needs it, "has:" in front for who has it. */
function whoFits(x) {
  if (!view.need || !together()) return true; if (x.info) return false;
  if (view.need === "all:") return !has(x.i) && group.partners.every(p => theirs(p, x) === false);
  const own = view.need.startsWith("has:"), key = own ? view.need.slice(4) : view.need, p = partner(key), got = key === "me:" ? has(x.i) : p ? theirs(p, x) : null;
  return got === own;
}
function refresh() {
  const c = who(); owned = new Set(c?.obtained || []);
  for (const i of seenBy(save?.seen, c)) owned.add(i);
  for (const x of extras) if (x.w ? owned.has(x.w) : x.a && (c?.levels?.[x.a] ?? -1) >= x.l) owned.add(x.i);
}
// Pylons, fusions and legendary bonuses cannot be collected, so they have no "obtained". They are listed to look them up.
const INFO = ["Boss Rush pylon", "Prism fusion", "Prism legendary"], FRAGMENT = "Relic fragment";
/** The bonus on one of the character's prisms, with its level, or undefined. */
const onPrism = x => who()?.prism?.find(g => g.id === x.i || x.info && g.name === x.n);
const prismText = x => { const g = onPrism(x); return g ? `On your prism, level ${g.level}` : ""; };
/** The quality of a fragment, as the game names it: five levels each, and only the last one is Mythic. */
const quality = l => { const n = Math.max(l, 1) - 1; return ["Cracked", "Ordinary", "Solid", "Polished", "Regal", "Flawless", "Mythic"][Math.floor(n / 5)] + (n % 5 ? ` +${n % 5}` : ""); };
/** What the save says about a fragment. Feeding a prism takes it out of the bag. */
const fragmentText = x => { const c = who(), l = c?.fragments?.[x.i]; return !c?.fragments ? "" : l !== undefined ? `In your bag, ${quality(l)} (level ${l})` : c.fed.includes(x.i) ? "Fed to a prism" : owned.has(x.i) ? "Found before" : ""; };
const counted = () => items.filter(x => x.t !== FRAGMENT);
/** Items the save may stop listing once used up, remembered per character. Older versions kept them by name only. */
const seenKey = c => `slot ${slot(c)}`, seenBy = (seen, c) => c ? seen?.[seenKey(c)] || seen?.[c.name] || [] : [];
const has = i => byId[i]?.info ? !!onPrism(byId[i]) : owned.has(i) || marks.hand[i] === true;                     // the save always wins; a hand mark can only add
const count = list => list.filter(x => has(x.i)).length;
const buildsOf = i => Object.keys(marks.builds).filter(b => Builds.ids(b).includes(i)).sort();
const label = () => `${(who()?.name || "Save").replace(" / ", " ")} - ${count(counted())} items`;
async function keep(what) {
  mem(what === "save" ? "state" : "marks", what === "save" ? save : marks);
  try { await (what === "save" ? saveDoc?.set(save) : marksDoc?.set(marks)); } catch { say("Saved on this device only. The shared copy could not be updated."); }
}

// ---------- drawing ----------
const clock = t => new Date(t).toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" });
/** The line in the header. More than one text gives one line each. */
const say = (...t) => { message = t; drawStatus(); };
const lastSaved = () => save?.at ? clock(save.at) : "";                      // builds.js has its own "save"
let tips = false;                                                        // the lines under the first one, folded until asked
const drawStatus = () => { const [first, ...rest] = [message].flat().filter(Boolean); $("status").innerHTML = `<span>${esc(first)}${rest.length ? ` <button id="tips" aria-expanded="${tips}">More${CHEVRON}</button>` : ""}</span>${tips ? rest.map(t => ` <span>${esc(t)}</span>`).join("") : ""}`; };
/** Whether every word in the search field is somewhere in these texts. */
const hit = (...t) => { const s = t.flat(9).join(" ").toLowerCase(); return view.q.toLowerCase().split(/\s+/).every(w => s.includes(w)); };
const search = x => hit(x.find);                                              // name, type, place, how to get it and what it does
const fits = x => (!view.type || x.t === view.type) && (!view.build || Builds.ids(view.build).includes(x.i)) && search(x);
const shows = x => view.show === "all" || view.show === "afford" ? view.show === "all" || x.extra || Facts.affords(x) : !x.info && has(x.i) === (view.show === "yes");
const button = x => x.info ? `<span class="have">${esc(prismText(x))}</span>` : x.t === FRAGMENT && owned.has(x.i) ? `<span class="have">${esc(fragmentText(x) || "Found")}</span>` : `<button class="ob" data-ob="${esc(x.i)}" aria-pressed="${has(x.i)}" aria-label="${esc(x.n)} obtained" title="${owned.has(x.i) ? "Found in your save" : "Press if you have it and the save does not list it"}">${has(x.i) ? "Have" : "Need"}</button>`;
const pinned = i => marks.pins.includes(i) || marks.gpins.includes(i);
const pin = x => x.info ? "" : has(x.i) && !lacked(x.i) ? `<button class="pin" disabled title="${together() ? "Everyone has it" : "You have it"}, so there is nothing to pin" aria-label="Nothing to pin">${PIN}</button>` : `<button class="pin" data-pin="${esc(x.i)}" aria-pressed="${pinned(x.i)}" title="Pin to the top" aria-label="Pin ${esc(x.n)}">${PIN}</button>`;
/** A list that says "and 5 more". Pressing that shows the rest. parts holds finished HTML. */
const wide = new Set();
function few(key, parts, n) {
  const on = wide.has(key), b = t => `<button class="few" data-few="${esc(key)}" aria-expanded="${on}">${t}</button>`;
  return parts.length <= n + 1 ? parts.join(", ") : on ? `${parts.join(", ")} ${b("Show fewer")}` : `${parts.slice(0, n).join(", ")} ${b(`and ${parts.length - n} more`)}`;
}
const typeIcon = x => Icons(x.t, x.t), coop = x => x.c ? Icons("coop", "Co-op only", "coop") : "";
/** Every name an item is found by when a build comes from a file, a text or a link. */
const allNames = x => x.old ? [x.n, x.old] : [x.n];
const onPrismName = x => x.o ? `On a prism: ${x.o}` : "";                       // the bonus of some fragments has another name there
const name = (x, small, at) => `<div class="nmrow">${pin(x)}${typeIcon(x)}<div><button class="nm" data-nm="${esc(at + x.i)}" aria-expanded="${open === at + x.i}">${esc(x.n)}</button>${coop(x)}${small ? `<small>${esc(small)}</small>` : ""}${x.o ? `<small>${esc(onPrismName(x))}</small>` : ""}</div></div>`;
let names = null, nameId = {};                                                // finds item names inside texts
/** Turns the item names in a text into links that open that item. */
function linked(text, self) {
  if (!text || !names) return esc(text || "");
  let out = "", at = 0;
  for (const m of text.matchAll(names)) { const i = nameId[m[1]]; if (i === self) continue; out += `${esc(text.slice(at, m.index))}${go(i, m[1])}`; at = m.index + m[1].length; }
  return out + esc(text.slice(at));
}
const go = (i, t) => `<button class="go" data-go="${esc(i)}">${esc(t || byId[i].n)}</button>`;
const full = x => (x.e ? `<p><b>What it does:</b> ${esc(x.e)}</p>` : "") + (x.f ? `<p><b>Full steps:</b> ${linked(x.f, x.i)}</p>` : "") + Challenges.line(x) +
  `<p>${[x.d, x.c && "You can only get this in co-op", x.info ? prismText(x) : owned.has(x.i) ? "Found in your save" : marks.hand[x.i] ? "Set by hand" : x.m ? "The save may not list this once it is used up, so set it by hand if needed" : ""].filter(Boolean).map(t => esc(t) + ".").join(" ")}</p>` +
  (x.u ? `<p><a href="${esc(x.u)}" target="_blank" rel="noopener">Open wiki page</a></p>` : "") +
  (Object.keys(marks.builds).length ? `<div class="chips"><span>Builds:</span>${Object.keys(marks.builds).sort().map(b => `<button class="chip" data-build="${esc(b)}" data-i="${esc(x.i)}" aria-pressed="${Builds.ids(b).includes(x.i)}">${esc(b)}</button>`).join("")}</div>` : "");
const more = (x, at) => open === at + x.i ? `<div class="full">${full(x)}</div>` : "";
const listed = new Intl.ListFormat("en");
function shared(x) {
  const alt = (x.x || []).filter(i => !has(i) && roll()?.drops.some(o => o.item === i && o.state === "open"));
  return alt.length ? `<p class="alt">One choice per roll, shared with ${esc(listed.format(alt.map(i => byId[i].n)))}.</p>` : "";
}
/** What each blocked player still needs for an item. The same answer for several players is given once. */
function needs(d, list) {
  const by = new Map();
  for (const n of list.filter(n => n.blocked)) {
    const ways = group.blocked[n.key]?.[d.item] || [], t = ways.map(w => listed.format(w.map(r => byId[r.id] ? `\u0001${r.id}\u0002` : r.text + Challenges.count(r.id, n.key)))).join(", or ") || "something it asks for is missing";
    by.set(t, [...(by.get(t) || []), n]);
  }
  return [...by].map(([t, who]) => `<p class="lack"><b>${together() ? `${who.map(n => esc(n.name)).join(" and ")} need${who.length > 1 || who[0].key === "" && group.me === "You" ? "" : "s"}` : "Needs"}:</b> ${esc(t).replace(/\u0001(.*?)\u0002/g, (_, i) => go(i))}</p>`).join("");
}
/** One line per item. Pressing it shows the steps, who needs it and the details. */
function entry({ d, need, where, blocked }) {
  const x = byId[d.item], spot = where ? [...where].join(", ") : d.source !== d.place && d.source, on = open === "g" + x.i;
  return `<div class="item line${blocked ? " stuck" : ""}${on ? " open" : ""}${together() ? "" : " solo"}">${pin(x)}${typeIcon(x)}<div><button class="nm" data-nm="${esc("g" + x.i)}" aria-expanded="${on}">${esc(x.n)}</button>${coop(x)}</div>${dots(x, need)}<p class="how">${blocked ? `<span class="tag">${Icons("lock")}Blocked</span> ` : ""}${esc(x.h)}</p>${CHEVRON}
    ${on ? `<div class="full"><small>${esc([x.t, spot].filter(Boolean).join(", "))}</small><p>${linked(x.h, x.i)}</p>${needs(d, need)}${together() ? `<p class="need">Needed by ${need.map(tag).join("")}</p>` : ""}${need.length === 2 && need.some(n => !n.key) ? '<p class="quip">You both need this. Friendship ends here.</p>' : ""}${shared(x)}${full(x)}${has(x.i) ? '<span class="have">You have it</span>' : button(x)}</div>` : ""}</div>`;
}
/** Where a pinned item can be found right now, in plain words. */
function whereNow(x) {
  if (x.extra) return ["", ""];
  const c = who(); if (!c) return ["no", "Load your save to see if it is in your roll."];
  for (const r of [roll(), ...c.rolls.filter(r => r !== roll())]) {
    const theirs = !c.rolls.includes(r), here = r.drops.filter(d => d.item === x.i && d.state !== "done" && !(theirs && (d.personal || d.world === "Anywhere")));
    const stuck = d => theirs ? group.blocked[""]?.[d.item] : d.state === "blocked", near = d => r === roll() && d.place === r.currentPlace, d = here.find(d => !stuck(d) && near(d)) || here.find(d => !stuck(d)) || here[0];
    if (d) return ["", `In ${theirs ? `${view.map}'s` : "your"} ${r.mode.toLowerCase()}: ${d.world === "Anywhere" ? d.place.toLowerCase() : d.place}${near(d) ? ` (${hereText().toLowerCase().replace(view.map.toLowerCase(), view.map)})` : ""}${stuck(d) ? ", but something it needs is missing" : ""}.`, near(d)];
  }
  return ["no", "Not in your current rolls."];
}
/** Items in the area you are in come first. */
const nearFirst = list => list.map(x => [x, whereNow(x)[2] ? 0 : 1]).sort((a, b) => a[1] - b[1]).map(([x]) => x);
function drawPins() {
  const list = nearFirst([...new Set([...marks.pins.filter(i => !has(i)), ...marks.gpins.filter(lacked)])].map(i => byId[i]).filter(x => x && !x.info)), shut = isShut("pinned");
  const forWho = x => together() ? `<p class="need">Needed by ${[...(has(x.i) ? [] : [{ key: "", name: group.me }]), ...group.partners.filter(p => theirs(p, x) === false).map(p => ({ key: p.player, name: p.player }))].map(tag).join("")}</p>` : "";
  $("pinned").hidden = !list.length || !["grab", "all", "extras"].includes(view.tab);
  $("pinned").innerHTML = `<div class="place">${fold("pinned", "Pinned", "", list.length)}${shut ? "" : list.map(x => { const [no, t] = whereNow(x); return `<div class="item"><div>${name(x, x.t, "p")}</div><div><p>${linked(x.h, x.i)}</p>${t ? `<p class="loc ${no}">${esc(t)}</p>` : ""}${forWho(x)}${shared(x)}</div>${has(x.i) ? '<span class="have">You have it</span>' : button(x)}${more(x, "p")}</div>`; }).join("")}</div>`;
}
/** Every world has its own color, the same in every tab. */
const WORLD = { "Losomn": "wo1", "Yaesha": "wo2", "N'Erud": "wo3", "Labyrinth": "wo4", "Root Earth": "wo5", "Ward 13": "wo6", "Any world": "wo7" };
const mark = w => WORLD[w] ? `<span class="wn ${WORLD[w]}">${esc(w)}</span>` : esc(w);
/** A section header that opens and closes its list. */
const isShut = (key, start = 1) => !!(view.shut[key] ?? start);                // start: 0 for a section that begins open, such as the hits of a search
const fold = (key, title, extra, right, start = 1, world = false) => `<header><h2><button class="fold" data-fold="${esc(key)}" aria-expanded="${!isShut(key, start)}">${CHEVRON}${world ? mark(title) : esc(title)}</button></h2>${extra}<b>${right}</b></header>`;
/** The list in sections. Sorting by type or name leaves the areas, so those rows say where the item is. */
function groups() {
  const r = roll(), sort = view.sort, byPlace = !["type", "name"].includes(sort), map = new Map(), here = r.currentPlace;
  // The area the player is in is its own section, on top in every order. It also shows when nothing is left there.
  const world = r.places?.find(p => p.name === here)?.world || r.drops.find(d => d.place === here)?.world || "";
  if (here && (!view.area || view.area === here) && (!view.world || view.world === world)) map.set(here, { key: here, name: here, world: world === here ? "" : world, here: true, list: [] });
  for (const d of r.drops) {
    const x = byId[d.item];
    if (!x || x.extra || d.state === "done" || !fits(x) || view.world && d.world !== view.world || view.area && d.place !== view.area) continue;
    const need = needers(d), blocked = need.every(n => n.blocked); if (!need.length || view.state && (view.state === "blocked") !== blocked) continue;
    const at = byPlace || map.has(here) && d.place === here;
    if (!at && map.get(here)?.list.some(o => o.d.item === d.item)) continue;
    const title = at ? d.place : sort === "type" ? x.t : "All items", key = at ? title : `${sort}:${title}`;
    const p = map.get(key) || map.set(key, { key, name: title, type: at ? "" : x.t, world: at && d.world !== title ? d.world : "", list: [] }).get(key);
    const twin = p.list.find(o => o.d.item === d.item);
    if (!twin) p.list.push({ d, x, need, blocked, where: at ? null : new Set([d.place]) }); else if (twin.where) twin.where.add(d.place);
  }
  const all = [...map.values()], free = p => p.list.filter(o => !o.blocked).length, name = (a, b) => a.name.localeCompare(b.name);
  const rank = p => p.here ? 0 : p.name === "Ready to craft" ? 1 : p.name === "Any time" ? 3 : 2;
  const mine = o => o.need.some(n => !n.key);                                  // in a group, what you need yourself comes first
  for (const p of all) p.list.sort((a, b) => a.blocked - b.blocked || mine(b) - mine(a) || (byPlace ? 0 : a.x.n.localeCompare(b.x.n)));
  const order = { most: (a, b) => free(b) - free(a) || b.list.length - a.list.length || name(a, b), route: () => 0 };   // the save lists areas in travel order already
  all.sort((a, b) => rank(a) - rank(b) || (order[sort] || name)(a, b));
  return all;
}
const filtered = () => view.q || view.type || view.world || view.area || view.build || view.state || view.need;
/** Every section starts folded. A search or filter the player just set opens what it finds, one that is left from last time does not. */
let asked = false;
const FILTERS = ["q", "type", "world", "area", "build", "state", "need", "show", "xtype"];
const MORE = ["type", "area", "build", "state"];                          // folded away on Grab now, which has the most filters
let moreOpen = false;
function drawMore(many) {
  for (const k of MORE) if (($(k).parentNode === $("morebox")) !== many) many ? $("morebox").append($(k)) : $("more").before($(k));
  const on = MORE.filter(k => many && !$(k).hidden && view[k]);
  $("more").hidden = !many; $("more").innerHTML = `More filters${on.length ? `: ${on.length}` : ""}${CHEVRON}`; $("more").setAttribute("aria-expanded", moreOpen); $("morebox").hidden = !many || !moreOpen;
  $("ons").hidden = moreOpen || !on.length; $("ons").innerHTML = on.map(k => { const t = esc($(k).selectedOptions[0]?.text || view[k]); return `<button data-off="${k}" aria-label="Remove the filter ${t}">${t}<span aria-hidden="true">&times;</span></button>`; }).join("");
}
const cardStart = () => asked && filtered() ? 0 : 1;
function card(p) {
  const free = p.list.filter(o => !o.blocked).length, stuck = p.list.length - free;
  const extra = `${p.world ? `<span>${mark(p.world)}</span>` : ""}${p.here ? `<em>${esc(hereText())}${hereQuip(p.name)}</em>` : ""}`;
  return `<section class="place${p.here ? " here" : ""}">${fold(p.key, p.name, extra, [free && `${free} to get`, stuck && `${stuck} blocked`].filter(Boolean).join(", ") || "Nothing to get", cardStart(p))}${isShut(p.key, cardStart(p)) ? "" : p.list.map(entry).join("") || `<p class="none">${view.q || view.type || view.build || view.state || view.need ? "Nothing here matches your filters." : "You have everything you can get here."}</p>`}</section>`;
}
const uniq = (l, blocked) => new Set(l.flatMap(p => p.list.filter(o => o.blocked === blocked).map(o => o.d.item))).size;
/** Fills a dropdown. The place of the player, if given, goes on top. */
const pick = (el, all, list, val, here) => el.innerHTML = `<option value="">${all}</option>` + (list.includes(here) ? [here, ...list.filter(v => v !== here)] : list).map(v => `<option value="${esc(v)}"${v === val ? " selected" : ""}>${esc(v)}${v === here ? ` (${esc(hereText().toLowerCase().replace(view.map.toLowerCase(), view.map))})` : ""}</option>`).join("");

function drawGrab() {
  const r = roll();
  if (!r) { $("nextbox").innerHTML = ""; $("gnote").textContent = ""; $("places").innerHTML = `<div class="empty"><h2>No save loaded yet</h2><p>The flop comes first, the loot comes later.</p><p>The app looks for your Steam or Xbox save by itself. If it does not find one, press Change folder.</p></div>`; return; }
  const now = groups(), open = uniq(now, false), stuck = uniq(now, true);
  $("gnote").innerHTML = `${open} missing item${open === 1 ? " is" : "s are"} within reach ${together() && !view.need ? "for your group " : ""}in ${foreign() ? `${esc(view.map)}'s` : "this"} ${esc(r.mode.toLowerCase())} (${esc(r.difficulty)})${stuck ? `, and ${stuck} more ${stuck === 1 ? "is" : "are"} blocked because something is needed first` : ""}.${folds("grab")}`;
  const none = `<div class="empty"><h2>Nothing left to get here</h2><p>Reroll for a new map, or clear your filters.</p></div>`;
  Next.draw();
  $("places").innerHTML = now.map(card).join("") + (now.some(p => p.list.length) ? "" : none);
}
const meters = (all, on) => [...new Set(all.map(x => x.t))].map(t => { const a = all.filter(x => x.t === t), g = count(a); if (INFO.includes(t)) return `<button class="meter" data-t="${esc(t)}" aria-pressed="${on === t}"><span><em>${Icons(t)}${esc(t)}</em><b>${a.length}</b></span></button>`; return `<button class="meter" data-t="${esc(t)}" aria-pressed="${on === t}"><span><em>${Icons(t)}${esc(t)}</em><b>${g}/${a.length}</b></span><i><u style="width:${100 * g / a.length}%"></u></i></button>`; }).join("");
function drawAll() {
  const list = items.filter(x => (x.t !== FRAGMENT || view.type === FRAGMENT || view.q) && fits(x) && (!view.world || x.w === view.world) && (!view.area || x.a === view.area) && shows(x) && whoFits(x));
  $("types").innerHTML = meters(counted(), view.type);
  const f = items.filter(x => x.t === FRAGMENT), c = who(), bag = f.filter(x => c?.fragments?.[x.i] !== undefined).length, gone = f.filter(x => has(x.i)).length - bag;
  $("frags").innerHTML = `<button class="chip" data-t="${FRAGMENT}" aria-pressed="${view.type === FRAGMENT}">${Icons(FRAGMENT)}Relic fragments</button> ${c?.fragments ? `${bag} in your bag, ${gone} fed to a prism or used, ${f.length - bag - gone} not found.` : `${count(f)} of ${f.length} found.`} They are not in the count, because feeding a prism takes them out of your bag.${c?.fragments && Host.party ? ' <button class="link" data-levels="1">See the level of each one</button>' : ""}`;
  $("note").innerHTML = `${list.length} item${list.length === 1 ? "" : "s"} shown. Press an item for how to get it.${view.show === "afford" ? " You can pay for each of these, but maybe not for all of them together." : ""}`;
  const cols = 4 + together() + (Object.keys(marks.builds).length > 0);        // hidden columns must not count
  $("all").querySelector("table").classList.toggle("solo", !together());
  $("rows").innerHTML = list.slice(0, shown).map(x => { const on = open === "a" + x.i; return `<tr class="${has(x.i) ? "got" : ""}${on ? " open" : ""}"><td>${name(x, "", "a")}</td><td>${esc(x.t)}${Facts.own(x) ? `<small>${esc(Facts.own(x))}</small>` : ""}</td><td>${x.a && x.a !== x.w ? `${esc(x.a)}<small>${mark(x.w)}</small>` : mark(x.w)}${view.show === "afford" ? `<p class="cost">${esc(Facts.price(x))}</p>` : ""}</td><td class="w">${dots(x)}</td><td class="b">${esc(buildsOf(x.i).join(", "))}</td><td>${button(x)}</td></tr>${on ? `<tr class="under"><td colspan="${cols}"><div class="full"><p><b>How to get it:</b> ${linked(x.h, x.i)}</p>${tags(x)}${full(x)}</div></td></tr>` : ""}`; }).join("") || `<tr><td colspan="${cols}">No items match. The Root must have eaten it.</td></tr>`;
  $("next").hidden = list.length <= shown;
}
const PRISM = "One prism holds 5 bonuses, at most 4 of them fusions, plus one legendary bonus. You cannot have them all at once. The app shows what is on your prisms.";
function drawExtras() {
  Challenges.draw(); Facts.lists();
  const real = extras.filter(x => !x.info), busy_ = view.q || view.xtype || view.need || view.show !== "all", shut = !(asked && busy_) && isShut("xlist");   // a search or filter opens the list
  $("xcard").firstElementChild.outerHTML = fold("xlist", "Perks, skills and mods", "", `${count(real)} of ${real.length} obtained`, 1).replace(/aria-expanded="\w+"/, `aria-expanded="${!shut}"`); $("xbody").hidden = shut; $("xfold").innerHTML = folds("extras");
  if (shut) return;
  const list = extras.filter(x => (!view.xtype || x.t === view.xtype) && search(x) && shows(x) && whoFits(x));
  $("xtypes").innerHTML = meters(extras, view.xtype);
  const about = { "Boss Rush pylon": "Pylons only last for the run you are in. You get a choice of 3 at the pylon in each fight area and after each boss. You can have 5 at a time. Picking the same one again raises it, up to +5.", "Prism fusion": PRISM, "Prism legendary": PRISM }[view.xtype];
  $("xnote").innerHTML = `${about || `${count(real)} of ${real.length} perks, skills and built-in mods obtained. They count apart from the ${counted().length} items. Prism fusions, legendary bonuses and pylons are only here to look them up, since nobody can have them all at once.`}`;
  $("xhead").textContent = view.xtype === INFO[0] ? "" : INFO.includes(view.xtype) ? "Your prism" : "Obtained";
  $("xrows").innerHTML = list.map(x => `<tr class="${has(x.i) ? "got" : ""}"><td>${name(x, x.t, "x")}</td><td>${esc(x.e)}${together() && !x.info ? `<div>${dots(x)}</div>` : ""}</td><td>${linked(x.h, x.i)}</td><td>${button(x)}</td></tr>${open === "x" + x.i ? `<tr><td colspan="4"><div class="full">${tags(x)}${full(x)}</div></td></tr>` : ""}`).join("") || `<tr><td colspan="4">No extras match. Even Mudtooth has no story about that one.</td></tr>`;
}
function draw() {
  const c = who(), all = counted(), got = count(all), tab = view.tab;
  $("count").innerHTML = `${got} of ${all.length} <small>obtained, ${all.length - got} missing</small>`;
  drawStatus();
  $("who").hidden = chars().length < 2;
  $("who").innerHTML = chars().map(x => `<option value="${slot(x)}"${x === c ? " selected" : ""}>${esc(charName(x))}${x.hardcore ? " (Hardcore)" : ""}</option>`).join("");
  const m = mapOwner();
  $("roll").hidden = !m || m.rolls.length < 2;
  $("roll").innerHTML = (m?.rolls || []).map(r => `<button data-r="${esc(r.mode)}" aria-pressed="${r === roll()}">${esc(r.mode)}</button>`).join("");
  for (const t of ["grab", "atlas", "all", "extras", "mystats", "locations", "vendors", "builds", "backups", ...(Host.party ? ["prism", "madman", "party"] : []), ...(Host.updates ? ["updates"] : [])]) { $(t).hidden = tab !== t; document.querySelector(`[data-tab=${t}]`).setAttribute("aria-pressed", tab === t); }
  $("key").innerHTML = ["grab", "all", "extras", "locations", "vendors"].includes(tab) && !(tab === "locations" && view.lpage === "quest") ? key(tab === "grab") : ""; $("key").hidden = !$("key").innerHTML;
  const lone = tab === "atlas", loads = tab === "builds", guide = tab === "locations" || tab === "vendors" || loads;   // the map only has "Needed by", the guide only search and world, and builds only search
  $("bar").hidden = !["grab", "all", "extras", "locations", "vendors"].includes(tab) && !(loads && Object.keys(marks.builds).length) && !(lone && view.atlas.on && together()); $("q").hidden = lone; $("q").placeholder = tab === "locations" ? "Search area, person, item or effect" : tab === "vendors" ? "Search vendor, person, item or effect" : loads ? "Search your builds by name, tag, item or effect" : "Search item, area or effect"; $("show").hidden = tab === "grab" || lone || guide; $("world").hidden = tab === "extras" || lone || loads; $("area").hidden = tab === "extras" || lone || guide; $("type").hidden = $("sort").hidden = $("state").hidden = tab !== "grab"; $("build").hidden = tab === "extras" || lone || guide || !Object.keys(marks.builds).length; document.body.classList.toggle("nobuilds", !Object.keys(marks.builds).length);
  $("canpay").hidden = tab !== "all" || !c?.facts; if (view.show === "afford" && $("canpay").hidden) view.show = "all";
  $("sort").value = view.sort; $("state").value = view.state;
  for (const b of $("show").children) b.setAttribute("aria-pressed", b.dataset.v === view.show);
  const pool = tab === "grab" ? (roll()?.drops || []).filter(d => byId[d.item] && !byId[d.item].extra && d.state !== "done" && needers(d).length).map(d => [d.world, d.place]) : items.map(x => [x.w, x.a]);
  pick($("type"), "All types", [...new Set(items.map(x => x.t))], view.type);
  pick($("world"), "All worlds", [...new Set(pool.map(p => p[0]))].sort(), view.world, hereWorld());
  pick($("area"), "All areas", [...new Set(pool.filter(p => !view.world || p[0] === view.world).map(p => p[1]))].filter(Boolean).sort(), view.area, roll()?.currentPlace);
  pick($("build"), "All builds", Object.keys(marks.builds).sort(), view.build);
  drawMore(tab === "grab");
  Host.party?.draw();
  drawPins();
  if (tab === "grab") drawGrab(); else if (tab === "all") drawAll(); else if (tab === "extras") drawExtras(); else if (tab === "mystats") Facts.you(); else if (tab === "builds") Builds.draw(); else if (tab === "prism") Prism.draw(); else if (tab === "madman") Madman.draw(); else if (tab === "atlas") Atlas.draw(); else if (guide) Guide.draw();
  $("clear").disabled = !(!lone && view.q || !$("show").hidden && view.show !== "all" || ["need", "type", "world", "area", "build", "state"].some(k => $(k) && !$(k).hidden && view[k]) || { all: view.type, extras: view.xtype, builds: view.btag }[tab]);
  drawCard();
}
// ---------- one item in a window, opened from a link ----------
let trail = [];
function drawCard() {
  const x = byId[trail.at(-1)]; if (!x || !$("card").open) return;
  const [no, where] = has(x.i) || x.info ? ["", ""] : whereNow(x);
  $("cardbody").innerHTML = `<h2>${typeIcon(x)}${esc(x.n)}${coop(x)}</h2><small>${esc([onPrismName(x), x.t, Facts.own(x), x.w, x.a].filter(Boolean).join(", "))}</small>${x.info ? onPrism(x) ? `<p class="ok">${esc(prismText(x))}.</p>` : "" : `<p class="${has(x.i) ? "ok" : "loc no"}">${has(x.i) ? x.t === FRAGMENT && fragmentText(x) ? `${esc(fragmentText(x))}.` : "You have it." : "You still need it."}</p>`}${tags(x)}<p>${linked(x.h, x.i)}</p>${where ? `<p class="loc ${no}">${esc(where)}</p>` : ""}${full(x)}`;
  $("cardpin").hidden = x.info || has(x.i) && !lacked(x.i); $("cardpin").dataset.pin = x.i; $("cardpin").textContent = pinned(x.i) ? "Unpin" : "Pin";
  $("cardback").hidden = trail.length < 2;
}
function show(i) { trail.push(i); if (!$("card").open) $("card").showModal(); drawCard(); $("card").scrollTop = 0; }
const set = o => { if (FILTERS.some(k => k in o && o[k] !== view[k])) { asked = true; for (const k in view.shut) if (view.shut[k]) delete view.shut[k]; } Object.assign(view, o); shown = PAGE; draw(); };

// ---------- reading the save ----------
/** Takes a parsed save, tells what is new, and unpins what was found. */
function take(state, at) {
  const old = who() && slot(who()), before = new Set(items.concat(extras).filter(x => has(x.i)).map(x => x.i)), seen = save?.seen || {};
  for (const c of state.characters) {
    // Five lasting items gone at once means another character took this place, so nothing is carried over.
    const was = chars().find(o => slot(o) === c.slot), other = was && was.obtained.filter(i => byId[i] && !byId[i].m && !c.obtained.includes(i)).length >= 5;
    seen[seenKey(c)] = [...new Set([...(other ? [] : seenBy(seen, c)), ...c.obtained.filter(i => byId[i]?.m)])];
  }
  save = { state, at, seen };
  if (!state.characters.some(c => slot(c) === marks.who)) marks.who = -1;
  refresh();
  const same = old === (who() && slot(who())), fresh = same && !moved ? items.filter(x => has(x.i) && !before.has(x.i)) : [];
  const found = marks.pins.filter(i => has(i)); let tidy = found.length > 0;
  marks.pins = marks.pins.filter(i => !has(i));
  for (const i of Object.keys(marks.hand)) if (!marks.hand[i] || owned.has(i)) { delete marks.hand[i]; tidy = true; }
  if (fresh.length || found.length) {
    $("fresh").hidden = false;
    wide.delete("fresh"); ribbon = () => $("freshtext").innerHTML = `${fresh.length ? `Fresh loot: ${few("fresh", fresh.map(x => esc(x.n)), 8)}. ` : ""}${found.length ? `Unpinned: ${esc(found.map(i => byId[i].n).join(", "))}.` : ""}`; ribbon();
  }
  Facts.note(at); moved = false; draw(); Facts.cassNews(at); keep("save"); if (tidy) keep("marks");
  Host.party?.refresh(); Host.party?.exchange();
}
let ribbon = () => {}, found = null, lastKey = "", busy = null, timer = 0, moved = false, ready = false;     // moved: another save folder was just chosen, ready: the app holds a save it read
/** One look at the save folder. Reads it when it changed, or always when forced. */
async function look(force) {
  const now = await Saves.find(Host.pc, mem("path"));
  if (!now) throw new Error("ENOENT");
  found = now;
  if (force || now.key !== lastKey) {
    if (force) say("Reading your save."); else await wait(1200);              // the game writes its files in steps
    for (let n = 0; ; n++) {
      try { found = await Saves.find(Host.pc, mem("path")); const read = await Host.read(found); ready = true; take(read, found.at); lastKey = found.key; break; }
      catch (e) { if (n === 3) throw e; await wait(1200); }
    }
  }
  const none = save.state.unread || [];
  Trouble.clear();
  say(`${found.kind === "xbox" ? "Xbox" : "Steam"} save, last saved ${clock(save.at)}`, "Touch a World Stone or Checkpoint to save.", none.length ? `Character ${none.map(roman).join(" and ")} has nothing to show yet. Pick its archetype in the game first.` : "");
  await autoBackup();
}
function explain(e) {
  const m = String(e?.message || e);
  return /^ENOENT|There is no Remnant 2 save/.test(m) ? "No Remnant 2 save found." : m.startsWith("EPERM") ? "This app has no permission to read files." : "Your save could not be read. See below for what to try.";
}
/** Says what may be wrong when the save cannot be read, and what to try. */
const Trouble = (() => {
  let last = "", at = "";
  const STEAM = ["<b>Steam is still syncing.</b> Close the game and look at Remnant 2 in your Steam library. Wait until the cloud status next to Play says it is up to date. If Steam reports a sync conflict, solve that first."];
  const XBOX = ["<b>Xbox is still syncing.</b> This is the usual cause, above all after a new character. Close the game, keep the Xbox app open and signed in, and give it a few minutes.", "<b>You last played on another PC or console.</b> Start the game here once, so that Xbox brings your newest save to this PC."];
  const FRESH = "<b>Make the game write its save again.</b> Load your character, touch a World Stone or a Checkpoint, then quit to the main menu.";
  const NEW = "<b>A character is not finished.</b> A new character needs an archetype before there is anything to read. Pick one in the game, then come back.";
  return {
    clear() { last = ""; $("trouble").hidden = true; },
    show(e) {
      const m = String(e?.message || e), kind = /^ENOENT|There is no Remnant 2 save/.test(m) ? "none" : /There is no character/.test(m) ? "empty" : "read";
      if (m.startsWith("EPERM") || last === kind + m) return;                // it looks every 3 seconds, so the text is only drawn when it changes
      last = kind + m; at = found?.kind || "";
      const sync = at === "xbox" ? XBOX : at === "steam" ? STEAM : [...STEAM, ...XBOX.slice(0, 1)];
      const steps = kind === "none" ? ["<b>The game has not saved on this PC yet.</b> Start Remnant 2, load your character and quit to the main menu.", ...sync, "<b>Your save is somewhere else.</b> Press Change folder, then Browse. Steam keeps it in <i>Saved Games\\Remnant2\\Steam</i>, in your user folder."]
        : kind === "empty" ? [NEW, ...sync, FRESH]
        : [...sync, FRESH, NEW, `<b>The game was updated.</b> An update can change the save format.${Host.updates ? " Look in the Updates tab for a newer version of this app." : ""}`];
      $("troublebody").innerHTML = `<h2>${{ none: "No save found", empty: "No character to show yet", read: "Your save could not be read" }[kind]}</h2><p>Your save files are not touched. The app keeps trying by itself. Most often this fixes it:</p><ol>${steps.map(s => `<li>${s}</li>`).join("")}</ol>${save && kind !== "none" ? `<p>Until then you see your save from ${esc(clock(save.at))}.</p>` : ""}<details><summary>Technical details</summary><p>${esc(m)}</p></details>`;
      $("trouble").hidden = false;
    },
  };
})();
/** Looks now, then every 3 seconds. Only one look runs at a time. */
async function watch(force) {
  clearTimeout(timer);
  if (busy) await busy;
  clearTimeout(timer);
  busy = look(force).catch(e => { say(explain(e)); Trouble.show(e); if (String(e.message).startsWith("EPERM")) return "stop"; });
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
  $("bpanel").hidden = !Host.pc; $("backnote").textContent = Host.pc ? "Each backup is a folder named by date, time, character and item count." : "Backups work in the installed app only, because a web page cannot copy files on your PC.";
  $("bon").checked = auto.on; $("bmin").value = auto.minutes; $("bkeep").value = auto.keep; $("broot").value = root();
  if (!Host.pc || $("reload").hidden) return;
  try {
    const l = await Saves.list(Host.pc, root());
    const rows = l.map(n => [n, ...(/^(\S+) (\d\d)\.(\d\d) - (.+) - (\d+) items(?: - )?(.*)$/.exec(n)?.slice(1) || [])]);      // a folder that was renamed by hand shows its full name
    $("blist").innerHTML = l.length ? `<table class="mt"><thead><tr><th>Date</th><th>Time</th><th>Character</th><th class="n">Items</th><th class="n">New since the one before</th>${found?.kind === "steam" ? "<th></th>" : ""}</tr></thead><tbody>${rows.map(([n, day, h, m, who_, count_, more], at) => {
      const last = day && rows.slice(at + 1).find(r => r[4] === who_), gain = last ? count_ - last[5] : -1;                          // below zero after a change in what counts, so it says nothing
      return `<tr>${day ? `<td>${esc(day)}</td><td>${h}:${m}</td><td>${esc(who_)}${more ? `<small>${esc(more[0].toUpperCase() + more.slice(1))}</small>` : ""}</td><td class="n">${count_}</td><td class="n">${gain > 0 ? `+${gain}` : gain === 0 ? "0" : ""}</td>` : `<td colspan="5">${esc(n)}</td>`}${found?.kind === "steam" ? `<td><button data-restore="${esc(n)}" aria-label="Restore ${esc(n)}">Restore</button></td>` : ""}</tr>`; }).join("")}</tbody></table>` : `<p class="note">None yet. Living in Hardcore, are we?</p>`;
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
  try { bsay("Restoring."); const kept = await Saves.restore(Host.pc, found, root(), n, label()); bsay(`Restored. That death never happened. Your save from before is in "${kept}".`); }
  catch (e) { bsay(`Not restored: ${e.message}`); }
  await watch(true); drawBackups();
}

// ---------- buttons ----------
document.querySelector("nav").onclick = e => { const t = e.target.dataset.tab; if (t) { set({ tab: t, world: "", area: "", ...(view.need.startsWith("has:") && ["grab", "atlas"].includes(t) ? { need: "" } : {}) }); if (t === "backups") drawBackups(); } };
$("freshno").onclick = () => $("fresh").hidden = true;
$("roll").onclick = e => { if (!e.target.dataset.r) return; set({ roll: e.target.dataset.r === mapOwner().activeRoll ? "" : e.target.dataset.r, world: "", area: "" }); Host.party?.refresh(); };
$("who").onchange = e => { marks.who = +e.target.value; wide.clear(); view.roll = ""; $("fresh").hidden = true; refresh(); draw(); keep("marks"); Host.party?.refresh(); };
$("reload").onclick = async () => { mem("nosave", false); $("reload").disabled = true; await watch(true); $("reload").disabled = false; };
/** Forgets what the app read from the save, and waits. Marks, pins and builds stay. The game's files are not touched. */
async function removeSave() {
  if (!await ask("Remove the save from this profile?", `<p>The loot is safe, only our notes go.</p><p>The app forgets what it read from your save, and every item shows as missing. Your pins, builds and the items you marked by hand stay.${mem("sync")?.on ? " Your file in the shared folder stays as it is." : ""}</p><p>Nothing in the game changes. Press Reload to load your save again.</p>`, "Remove the save")) return false;
  clearTimeout(timer); if (busy) await busy; clearTimeout(timer);
  mem("nosave", true); mem("state", null); mem("since", null); save = null; found = null; lastKey = ""; ready = false; moved = true;
  Object.assign(view, { map: "", roll: "", world: "", area: "" }); $("fresh").hidden = $("pathrow").hidden = true; Trouble.clear();
  refresh(); say("No save loaded. Press Reload to look for your save."); draw(); drawBackups(); Host.party?.refresh(); return true;
}
$("unsave").onclick = removeSave;
$("troubleretry").onclick = () => $("reload").onclick(); $("troublefolder").onclick = () => { $("pathrow").hidden = true; $("folder").onclick(); $("path").focus(); };
$("folder").onclick = () => { $("pathrow").hidden = !$("pathrow").hidden; $("path").value = mem("path") || found?.dir || ""; $("unsave").hidden = !save; };
for (const [b, field] of [["browse", "path"], ["bbrowse", "broot"]]) {
  $(b).hidden = !Host.browse;
  $(b).onclick = async () => { const p = await Host.browse($(field).value); if (p) { $(field).value = p; if (field === "broot") $(field).onchange({ target: $(field) }); } };
}
$("pathrow").onsubmit = e => { e.preventDefault(); mem("nosave", false); mem("path", $("path").value.trim()); moved = true; $("fresh").hidden = $("pathrow").hidden = true; watch(true); };
// Ctrl+F would open the search of the browser inside the app. It goes to the search field of the tab instead, and does nothing where there is none.
document.addEventListener("keydown", e => {
  const k = e.keyCode, find = k === 114 || (e.ctrlKey || e.metaKey) && !e.altKey && (k === 70 || k === 71); if (!find) return;   // F3, F, G. The key and not its letter, which differs per keyboard
  e.preventDefault(); const window_ = document.querySelector("dialog[open]"), box = [...(window_ || $("bar")).querySelectorAll('input[type="search"]')].find(b => b.offsetParent);
  if (box) { box.focus(); box.select(); }
}, true);
$("q").oninput = e => set({ q: e.target.value.trim() });
$("show").onclick = e => e.target.dataset.v && set({ show: e.target.dataset.v });
for (const k of ["type", "area", "build", "sort", "state"]) $(k).onchange = e => set({ [k]: e.target.value });
$("more").onclick = () => { moreOpen = !moreOpen; draw(); };
$("ons").onclick = e => { const k = e.target.closest("[data-off]")?.dataset.off; if (k) { set({ [k]: "" }); ($("ons").querySelector("button") || $("more")).focus(); } };
$("status").onclick = e => { if (e.target.closest("#tips")) { tips = !tips; drawStatus(); $("tips").focus(); } };
$("world").onchange = e => set({ world: e.target.value, area: "" });
$("frags").onclick = $("types").onclick = e => { const b = e.target.closest("[data-t]"); if (b) set({ type: view.type === b.dataset.t ? "" : b.dataset.t }); };
$("xtypes").onclick = e => { const b = e.target.closest("[data-t]"); if (b) set({ xtype: view.xtype === b.dataset.t ? "" : b.dataset.t }); };
$("next").onclick = () => { shown += PAGE; draw(); };
document.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return; const { nm, ob, pin: p, build, i, restore: r, fold: f, go: g, few: w } = b.dataset;
  if (nm) { open = open === nm ? null : nm; draw(); document.querySelector(`[data-nm="${CSS.escape(nm)}"]`)?.focus({ preventScroll: true }); }
  else if (f) { view.shut[f] = b.getAttribute("aria-expanded") === "true" ? 1 : 0; draw(); document.querySelector(`[data-fold="${CSS.escape(f)}"]`)?.focus({ preventScroll: true }); }
  else if (g) show(g);
  else if (w) { if (!wide.delete(w)) wide.add(w); ribbon(); draw(); document.querySelector(`[data-few="${CSS.escape(w)}"]`)?.focus({ preventScroll: true }); }
  else if (p) {
    if (pinned(p)) for (const l of ["pins", "gpins"]) marks[l] = marks[l].filter(x => x !== p); else marks[has(p) ? "gpins" : "pins"].push(p);
    draw(); keep("marks");
  }
  else if (ob) {
    if (owned.has(ob)) return say(`${byId[ob].n} is in your save, so it stays obtained.`);
    if (marks.hand[ob]) delete marks.hand[ob]; else { marks.hand[ob] = true; marks.pins = marks.pins.filter(x => x !== ob); }
    draw(); keep("marks");
  }
  else if (build) { Builds.toggle(build, i); draw(); keep("marks"); }
  else if (r) restore(r);
  else if (b.dataset.folds) {
    const { folds: id, to } = b.dataset; if (id === "builds") Builds.foldAll(+to);
    for (const f of $(id).querySelectorAll(".fold[data-fold]")) view.shut[f.dataset.fold] = +to;
    if (+to) for (const k in view.shut) if ({ lbody: /^area:/, vbody: /^vendor:/ }[id]?.test(k)) delete view.shut[k];   // the areas and vendors inside close too
    draw(); document.querySelector(`[data-folds="${id}"][data-to="${to}"]`)?.focus({ preventScroll: true });
  }
  else if (b.dataset.levels) { set({ tab: "prism" }); $("prfrags").open = true; $("prfrags").scrollIntoView(); }
  else if (b.id === "cardback") { trail.pop(); drawCard(); }
  else if (b.id === "cardclose") $("card").close();
  else if (b.id === "clear") { $("q").value = ""; set({ q: "", show: "all", type: "", world: "", area: "", build: "", state: "", need: "", xtype: "", btag: "" }); if (!$("q").hidden) $("q").focus({ preventScroll: true }); }
});
$("bon").onchange = e => { auto.on = e.target.checked; mem("backup", auto); if (auto.on && found) autoBackup(); };
$("bmin").onchange = e => { auto.minutes = Math.min(720, Math.max(1, Math.round(+e.target.value) || 10)); e.target.value = auto.minutes; mem("backup", auto); };
$("bkeep").onchange = e => { auto.keep = e.target.value === "" ? 100 : Math.max(0, Math.round(+e.target.value) || 0); e.target.value = auto.keep; mem("backup", auto); };
$("broot").onchange = e => { auto.root = e.target.value.trim(); mem("backup", auto); drawBackups(); };
$("bnow").onclick = async () => { if (!found) return bsay("Load your save first."); $("bnow").disabled = true; try { found = await Saves.find(Host.pc, mem("path")); bsay(`Backed up: ${await backupNow()}. You may now make bad decisions.`); } catch (e) { bsay(`Not backed up: ${e.message}`); } $("bnow").disabled = false; };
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
  let numbers, guide, pairs;
  try { [items, extras, numbers, guide, pairs] = await Promise.all(["items.json", "extras.json", "stats.json", "guide.json", "pairs.json"].map(async f => (await fetch(f)).json())); }
  catch { $("count").textContent = "Items did not load"; return say("Reload the page to try again."); }
  for (const x of extras) { x.extra = true; if (INFO.includes(x.t)) x.info = true; }
  for (const x of [...items, ...extras]) { byId[x.i] = x; x.find = [...allNames(x), x.o, x.t, x.w, x.a, x.h, x.f, x.e].filter(Boolean).join(" ").toLowerCase(); }
  // Longer names first, so "Corrupted Nebula" does not become a link to "Nebula". Some boss names hold an item name and are left out.
  for (const x of items) nameId[x.n] ??= x.i;
  for (const x of extras) if (x.n.split(" ").some(w => Object.hasOwn(nameId, w))) nameId[x.n] ??= x.i;     // "Fortune Hunter" is a skill, not the Hunter
  names = new RegExp(`(?<![\\w'’-]|Restless |Cinderclad |big )(${Object.keys(nameId).sort((a, b) => b.length - a.length).map(n => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(?![\\w-])`, "g");
  for (const i in marks.hand) if (byId[i]?.info) delete marks.hand[i];       // from before 1.3.0, when these could be marked
  $("card").onclose = () => { trail = []; };
  Stats.take(numbers); Bench.take(pairs); Guide.take(guide);
  $("q").value = view.q; Builds.tidy(); refresh(); draw();
  Host.doc("state/marks", d => { marks = { hand: {}, builds: {}, pins: [], gpins: [], who: -1, ...d }; Builds.tidy(); refresh(); draw(); }).then(d => marksDoc = d).catch(() => {});
  Host.doc("state/saves", d => { if (d.state && d.at > (save?.at || 0)) { save = d; refresh(); draw(); } }).then(d => saveDoc = d).catch(() => {});
  const how = await Host.start(icon).catch(() => "web");
  offer(how); if (how === "ready") { if (mem("nosave")) say("No save loaded. Press Reload to look for your save."); else watch(true); } drawBackups(); draw(); Builds.start(); Stats.start(); Atlas.start(); Guide.start(); Host.updates?.start(); Host.party?.start(); if (Host.party) { Profiles.start(); Prism.start(); Madman.start(); News.start(); } Bench.start(); Next.start(); Facts.start(); Challenges.start(); Help.start();
})();
