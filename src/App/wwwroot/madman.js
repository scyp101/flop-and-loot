"use strict";
// The Madman tab, Windows app only: every item, and everything with a level at its highest. It opens when a character wears the right
// loadout. The loadout is not in the app: the highest levels are encrypted with it (AES-GCM, PBKDF2), so only the right 15 pieces read them.
const Madman = (() => {
  const SLOTS = { Archetypes: [["Archetype", 2]], "Long gun": [["Long gun", 1]], Handgun: [["Handgun", 1]], Melee: [["Melee", 1]], Armor: [["Helmet", 1], ["Torso armor", 1], ["Gloves", 1], ["Leg armor", 1]], Amulet: [["Amulet", 1]], Relic: [["Relic", 1]], Rings: [["Ring", 4]] };
  const KINDS = [["Weapons", ["Long gun", "Handgun", "Melee"]], ["Mutators", ["Mutator"]], ["Archetypes", ["Archetype"]], ["Relic fragments", ["Relic fragment"]], ["Prisms", ["Prism"]]], FEW = 12;
  const nr = n => n.toLocaleString("en"), bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  let lock = null, open = null, tried = "", busy = false, kind = "", all = false;

  /** What the character wears in the places that count. Perks, traits, mods, fragments and prisms do not. */
  const worn = () => (who()?.worn || []).map(g => byId[g.id.replace(/^Archetype_/, "Engram_")]).filter(Boolean);
  const inPlace = p => SLOTS[p].flatMap(([t, n]) => { const l = worn().filter(x => x.t === t).slice(0, n); return [...l.map(x => x.n), ...Array(n - l.length).fill("")]; });
  const empty = () => Object.keys(SLOTS).flatMap(inPlace).filter(n => !n).length;
  const outfit = () => worn().filter(x => Object.values(SLOTS).flat().some(([t]) => t === x.t)).map(x => x.i).sort().join("|");

  async function unlock(text) {
    const raw = await crypto.subtle.importKey("raw", new TextEncoder().encode(text), "PBKDF2", false, ["deriveKey"]);
    const key = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: bytes(lock.salt), iterations: lock.rounds }, raw, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(lock.iv) }, key, bytes(lock.data))));
  }
  /** Tries a loadout once. The one that fits is kept, so the list stays open after you change clothes. */
  async function attempt(text) {
    busy = true; tried = text;
    try { open = await unlock(text); mem("madman", text); } catch { /* the wrong loadout */ }
    busy = false; if (view.tab === "madman") draw();
  }

  // ---------- the list ----------
  const levelOf = x => { const c = who(); if (!has(x.i)) return -1; return (x.t === "Archetype" ? c.levels[x.i.replace(/^Engram_/, "Archetype_")] : x.t === "Relic fragment" ? c.fragments?.[x.i] : x.t === "Prism" ? c.prisms?.find(p => p.id === x.i)?.level : c.facts?.levels[x.i]) || 0; };
  const topOf = x => open.top[x.t] || (open.ten.includes(x.i) ? open.top.ten : open.top.weapon);
  const show = (x, l) => x.t === "Relic fragment" ? l ? quality(l) : "Fed to a prism" : /Archetype|Prism/.test(x.t) ? `${l} of ${topOf(x)}` : `+${l} of +${topOf(x)}`;
  const TOP = { Weapons: () => `+${open.top.weapon}, or +${open.top.ten} for the ones with a fixed mod and special melee weapons`, Mutators: () => `+${open.top.Mutator}`, Archetypes: () => `Level ${open.top.Archetype}`, "Relic fragments": () => "Mythic, in your bag", Prisms: () => `Level ${open.top.Prism}` };
  function list() {
    const rows = KINDS.map(([name, types]) => { const l = items.filter(x => types.includes(x.t)).map(x => ({ x, top: topOf(x), l: Math.min(levelOf(x), topOf(x)) })); return { name, l, got: l.filter(r => r.l >= 0).length, full: l.filter(r => r.l === r.top).length }; });
    const every = rows.flatMap(r => r.l), levels = every.reduce((n, r) => n + r.top, 0), have = every.reduce((n, r) => n + Math.max(r.l, 0), 0), things = counted(), got = count(things), points = Math.min(Math.max(who().facts?.traitPoints || 0, 0), open.points);
    const done = (got + have + points) / (things.length + levels + open.points), cell = (a, b) => a === b ? `<span class="have_">${nr(a)} of ${nr(b)}</span>` : `${nr(a)} of ${nr(b)}`;
    // What is closest to its highest level comes first, then what is not found yet.
    const left = every.filter(r => r.l < r.top && (!kind || rows.find(k => k.name === kind).l.includes(r))).sort((a, b) => (b.l >= 0) - (a.l >= 0) || b.l / b.top - a.l / a.top || a.top - b.top || a.x.n.localeCompare(b.x.n)), shown = all ? left : left.slice(0, FEW);
    return `<h2>The madman's checklist</h2><p class="note">${done === 1 ? "Everything is done." : `${Math.floor(done * 100)}% done. ${nr(things.length - got)} items and ${nr(levels - have)} levels to go.`} This counts ${esc(charName(who()))} only.</p>
      <table class="mad"><thead><tr><th>What</th><th>Found</th><th>At the highest level</th><th>The highest level</th></tr></thead><tbody><tr><td><b>All items</b></td><td>${cell(got, things.length)}</td><td></td><td></td></tr>
      ${rows.map(r => `<tr><td><button class="go named" data-mad="${esc(r.name)}" aria-pressed="${kind === r.name}">${Icons(r.l[0].x.t)}${esc(r.name)}</button></td><td>${cell(r.got, r.l.length)}</td><td>${cell(r.full, r.l.length)}</td><td>${TOP[r.name]()}</td></tr>`).join("")}
      <tr><td><b>Trait points</b></td><td>${cell(points, open.points)}</td><td></td><td>The game does not allow more, so not every trait can be at 10</td></tr></tbody></table>
      <h2>${kind ? esc(kind) : "Closest to done"}</h2>${kind ? '<p class="note"><button data-mad="">Show every kind</button></p>' : ""}${left.length ? `<table class="mad two"><thead><tr><th>Item</th><th>Kind</th><th>Level</th></tr></thead><tbody>${shown.map(r => `<tr><td><span class="named">${Icons(r.x.t)}${go(r.x.i)}</span></td><td>${esc(r.x.t)}</td><td>${r.l < 0 ? '<span class="miss">Not found yet</span>' : show(r.x, r.l)}</td></tr>`).join("")}</tbody></table>${left.length > FEW ? `<p><button class="btn2" data-madall="1">${all ? "Show fewer" : `Show all ${nr(left.length)}`}</button></p>` : ""}` : '<p class="note">All of them are at their highest level.</p>'}`;
  }
  // ---------- the lock ----------
  function door() {
    const none = empty(), places = [...new Set(lock.clues.map(c => c[0]))];
    return `<h2>The madman's checklist</h2><p>Every item, and everything that has a level at its highest. It opens when you wear the right loadout in the game: 15 pieces, and the order does not matter. Put them on, touch a World Stone so the game saves, and come back. Mods, mutators, traits, fragments and prisms do not count.</p>${lock.theme ? `<p><b>${esc(lock.theme)}</b></p>` : ""}
      <table class="mad door"><thead><tr><th>Piece</th><th>Clue</th><th>You wear now</th></tr></thead><tbody>${places.map(p => `<tr><td><b>${esc(p)}</b></td><td>${lock.clues.filter(c => c[0] === p).map(c => `<div>${c[1] ? esc(c[1]) : '<span class="note">Not written yet</span>'}</div>`).join("")}</td><td>${inPlace(p).map(n => `<div>${n ? esc(n) : '<span class="note">Nothing</span>'}</div>`).join("")}</td></tr>`).join("")}</tbody></table>
      <p role="status"><b>${busy ? "Trying what you wear." : "Still locked."}</b> ${busy ? "" : none ? `${none} place${none === 1 ? " is" : "s are"} empty.` : "At least one piece is wrong. It does not say which."}</p>`;
  }
  function draw() {
    const box = $("madbox"); if (!lock) return;
    if (!who()?.worn) { box.innerHTML = `<div class="empty"><h2>Nothing to read yet</h2><p>This shows once your save is read. Touch a World Stone in the game, then press Reload.</p></div>`; return; }
    if (!open && !busy) { const kept = mem("madman"), now = empty() ? "" : outfit(), next = typeof kept === "string" && kept.length < 2000 && !tried ? kept : now; if (next && next !== tried) attempt(next); }
    box.innerHTML = open ? list() : door();
  }
  async function start() {
    $("madbox").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.mad !== undefined) { kind = kind === b.dataset.mad ? "" : b.dataset.mad; all = false; } else if (b.dataset.madall) all = !all; else return; draw(); });
    try { lock = await (await fetch("madman.json")).json(); } catch { $("madbox").innerHTML = '<p class="note">This list did not load. Start the app again.</p>'; return; }
    if (view.tab === "madman") draw();
  }
  return { draw, start };
})();
