"use strict";
// Builds: loadouts with one slot per piece of gear, filled by hand or from a toolkit CSV file.
// The files come from a website, so every value is checked against the item list and nothing else is kept.
// A build is { slots: { slot: item id }, traits: { item id: level }, more: [item id], lv: { slot: level } }. "more" holds wanted items that
// have no free slot. "lv" holds the levels of fragments and prism bonuses that are not at their highest.
const Builds = (() => {
  const say = t => $("bdsay").textContent = t, MAX = 60, POINTS = 110;
  const TYPES = {
    archetype: ["Archetype"], concoction: ["Concoction"], consumable: ["Consumable"], fusion: ["Prism fusion"], mod: ["Weapon mod", "Built-in mod"], mutator: ["Mutator"], perk: ["Perk"],
    relicfragment: ["Relic fragment", "Prism legendary"], ring: ["Ring"], amulet: ["Amulet"], skill: ["Skill"], trait: ["Trait"], weapon: ["Long gun", "Handgun", "Melee"], relic: ["Relic"], prism: ["Prism"],
    helm: ["Helmet"], torso: ["Torso armor"], legs: ["Leg armor"], gloves: ["Gloves"],
  };
  // ---------- slots ----------
  const S = { arch1: "Archetype", skill1: "Skill", arch2: "Archetype", skill2: "Skill", helmet: "Helmet", torso: "Torso armor", legs: "Leg armor", gloves: "Gloves", relic: "Relic", amulet: "Amulet",
    long: "Long gun", longmod: "Weapon mod", longmut: "Mutator", melee: "Melee", meleemut: "Mutator", hand: "Handgun", handmod: "Weapon mod", handmut: "Mutator", prism: "Prism", legendary: "Prism legendary" };
  const many = (key, n, type) => Array.from({ length: n }, (_, i) => (S[key + (i + 1)] = type, key + (i + 1)));
  const RINGS = many("ring", 4, "Ring"), FRAGMENTS = many("fragment", 3, "Relic fragment"), BONUSES = many("bonus", 5, "Prism bonus"), CONC = many("conc", 7, "Concoction"), CONS = many("cons", 8, "Consumable");
  const extraOf = (() => { let map; return key => (map ||= new Map(extras.flatMap(x => x.t === "Built-in mod" ? [[`mod:${x.w}`, x]] : x.h.startsWith("Prime perk of the ") ? [[`perk:${x.h.slice(18).split(".")[0]}`, x]] : []))).get(key); })();
  const builtIn = i => i && extraOf(`mod:${i}`), perkOf = i => i && extraOf(`perk:${byId[i].n}`);
  const skillOf = (x, arch) => x.h === `Level up the ${byId[arch].n}.`;
  /** Whether an item can go in a slot of this build. */
  function fitsIn(b, key, x) {
    const want = S[key], s = b.slots, others = group => group.some(k => k !== key && s[k] === x.i);
    if (key.startsWith("bonus")) return (x.t === "Relic fragment" || x.t === "Prism fusion") && !others(BONUSES);
    if (x.t !== want) return false;
    if (key.startsWith("skill")) { const a = s[`arch${key.at(-1)}`]; return !a || skillOf(x, a); }
    if (want === "Mutator") return (x.k === "Melee") === (key === "meleemut");
    if (key === "longmod" || key === "handmod") return !builtIn(s[key.replace("mod", "")]);
    for (const g of [["arch1", "arch2"], RINGS, FRAGMENTS, CONC, CONS]) if (g.includes(key)) return !others(g);
    return true;
  }
  /** Puts an item in the first slot it fits. Perks and built-in mods come with their archetype and weapon, so they need no slot. */
  function add(b, x, level = 10) {
    if (x.t === "Trait") { b.traits[x.i] = Math.min(10, Math.max(1, level)); return; }
    if (x.t === "Perk" || x.t === "Built-in mod") return;
    let free = Object.keys(S).filter(k => !b.slots[k] && fitsIn(b, k, x));
    if (x.t === "Skill") free = [...free.filter(k => b.slots[`arch${k.at(-1)}`]), ...free];       // next to its own archetype
    if (free.length) b.slots[free[0]] = x.i; else if (!b.more.includes(x.i) && !Object.values(b.slots).includes(x.i)) b.more.push(x.i);
  }
  const remove = (b, i) => { for (const k in b.slots) if (b.slots[k] === i) delete b.slots[k]; delete b.traits[i]; b.more = b.more.filter(x => x !== i); neat(b); };
  /** Closes gaps in the lists that grow, and drops what no longer fits after a change. */
  function neat(b) {
    for (const g of [CONC, CONS]) { const l = g.map(k => b.slots[k]).filter(Boolean); g.forEach((k, n) => { if (l[n]) b.slots[k] = l[n]; else delete b.slots[k]; }); }
    for (const n of [1, 2]) { const a = b.slots[`arch${n}`], k = `skill${n}`; if (a && b.slots[k] && !skillOf(byId[b.slots[k]], a)) delete b.slots[k]; }
    for (const w of ["long", "hand"]) if (builtIn(b.slots[w])) delete b.slots[`${w}mod`];
    for (const k in b.lv || {}) if (!b.slots[k]) delete b.lv[k];
  }
  /** Slots without an item. Concoctions and consumables have no fixed number, and a built-in mod fills its slot. */
  const vacant = b => Object.keys(S).filter(k => !b.slots[k] && !/^con[cs]\d/.test(k) && !(/^(long|hand)mod$/.test(k) && builtIn(b.slots[k.slice(0, 4)]))).length;
  const empty = () => ({ slots: {}, traits: {}, more: [] });
  const ORDER = ["Archetype", "Long gun", "Melee", "Handgun"];
  const filled = list => { const b = empty(); for (const { x, level } of [...list].sort((p, q) => (ORDER.indexOf(q.x.t) >= 0) - (ORDER.indexOf(p.x.t) >= 0))) add(b, x, level); neat(b); return b; };
  /** Builds from before the slots were plain lists of ids. Anything unknown is dropped. */
  function tidy() {
    for (const [n, b] of Object.entries(marks.builds)) {
      if (Array.isArray(b)) { marks.builds[n] = filled(b.map(i => byId[i]).filter(Boolean).map(x => ({ x }))); continue; }
      const c = marks.builds[n] = { slots: {}, traits: {}, more: (b?.more || []).filter(i => byId[i]) };
      for (const k in b?.slots || {}) if (S[k] && byId[b.slots[k]]) c.slots[k] = b.slots[k];
      for (const i in b?.traits || {}) if (byId[i]?.t === "Trait") c.traits[i] = Math.min(10, Math.max(1, b.traits[i] | 0));
      for (const k in b?.lv || {}) if (Stats.levelled(k) && c.slots[k] && b.lv[k] >= 1) (c.lv ||= {})[k] = Math.min(Stats.most(k), b.lv[k] | 0);
    }
  }
  const idsOf = b => [...new Set([...Object.keys(S).map(k => b.slots[k]).filter(Boolean), ...Object.keys(b.traits), ...b.more])];
  const own = n => Object.hasOwn(marks.builds, n), safe = n => n === "__proto__" ? "Build" : n;
  const ids = n => own(n) ? idsOf(marks.builds[n]) : [];
  const sorted = () => Object.keys(marks.builds).sort((a, b) => a.localeCompare(b)), current = () => own(view.pick) ? view.pick : sorted()[0], now = () => marks.builds[current()];
  const all = n => ids(n).map(i => byId[i]).filter(Boolean);
  const save = () => { draw(); keep("marks"); };                              // draw is the page's own: other tabs show builds too

  // ---------- toolkit files ----------
  const plain = t => t.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
  let index = null;
  const byName = () => index ||= [...items, ...extras].reduce((m, x) => m.set(plain(x.n), [...(m.get(plain(x.n)) || []), x]), new Map());
  /** Splits CSV text into rows of cells. Cells may be quoted. */
  function cells(text) {
    const rows = [[]]; let cell = "", quoted = false;
    const end = () => { rows.at(-1).push(cell); cell = ""; };
    for (let n = 0; n < text.length; n++) {
      const c = text[n];
      if (quoted) { if (c !== '"') cell += c; else if (text[n + 1] === '"') { cell += c; n++; } else quoted = false; }
      else if (c === '"' && cell === "") quoted = true;
      else if (c === ",") end();
      else if (c === "\n") { end(); rows.push([]); }
      else if (c !== "\r") cell += c;
    }
    end(); return rows;
  }
  /** Finds the items of a toolkit file. In trait rows the id and name have changed places, and the level is in the name. */
  function parse(text) {
    const [head, ...rows] = cells(text.replace(/^\uFEFF/, "")), at = k => head.findIndex(h => plain(h) === k), [id, nm, cat] = ["id", "name", "category"].map(at);
    if (id < 0 || nm < 0 || cat < 0) throw new Error("that is not a build file from the toolkit.");
    const list = [], lost = [];
    for (const r of rows.slice(0, 500)) {
      if (!r[cat]) continue;
      const kinds = TYPES[plain(r[cat])] || [], trait = plain(r[cat]) === "trait", raw = trait ? [r[id], r[nm]].find(v => / - \d+$/.test(v)) || r[nm] : r[nm];
      const title = trait ? raw.replace(/ - \d+$/, "") : raw, level = trait ? +(raw.match(/ - (\d+)$/)?.[1] || 10) : 10;
      const same = byName().get(plain(title || "")) || [], x = same.find(x => kinds.includes(x.t)) || (kinds.length ? null : same[0]);
      if (x) list.push({ x, level }); else lost.push((title || "?").slice(0, 60));
    }
    if (!list.length) throw new Error("no known items are in that file.");
    return { list, lost };
  }
  /** "remnant2_builder_The Royal Toxicologist _ Archon, Alchemist (1).csv" becomes "The Royal Toxicologist / Archon, Alchemist". */
  const titleOf = file => file.replace(/\.csv$/i, "").replace(/ \(\d+\)$/, "").replace(/^remnant2_builder_/i, "").replace(/ _ /g, " / ").replace(/_/g, " ").replace(/\s+/g, " ").trim().slice(0, MAX) || "Build";
  async function load(files) {
    const done = [];
    for (const f of files) {
      try {
        if (f.size > 1e6) throw new Error("that file is too big to be a build.");
        const { list, lost } = parse(await f.text()), name = safe(titleOf(f.name));
        if (own(name) && !await ask("Replace this build?", `<p>You already have <b>${esc(name)}</b>. The file takes its place, and what you picked by hand is gone from it.</p>`, "Replace")) continue;
        const b = marks.builds[name] = filled(list); view.pick = name;
        const none = [["armor", "helmet"], ["amulet", "amulet"], ["relic", "relic"], ["prism", "prism"]].filter(([, k]) => !b.slots[k]).map(([t]) => t);
        done.push(`Imported ${name}.${lost.length ? ` Not found: ${lost.join(", ")}.` : ""}${none.length ? ` The file has no ${new Intl.ListFormat("en", { type: "disjunction" }).format(none)}, so pick ${none.length > 1 ? "those" : "it"} in the empty slots.` : ""}`);
      } catch (e) { done.push(`${f.name}: ${e.message}`); }
    }
    save(); say(done.join(" "));
  }
  // ---------- loadouts in the save ----------
  /** A build from a loadout. Trait points in the save leave out what the archetypes give, so those are added. */
  function fromSave(gear) {
    const b = empty(); let w = "";
    for (const g of gear) {
      const x = byId[g.id.replace(/^Archetype_/, "Engram_")] || (g.name && byName().get(plain(g.name))?.find(x => /^Prism (fusion|legendary)$/.test(x.t))); if (!x || g.id.startsWith("Engram_")) continue;
      if (g.name && x.t !== "Prism legendary") { const k = BONUSES.find(k => !b.slots[k]); if (k) { b.slots[k] = x.i; if (g.level < Stats.most(k)) (b.lv ||= {})[k] = Math.max(1, g.level); } continue; }
      if (x.t === "Trait") { if (g.level > 0) b.traits[x.i] = Math.min(10, g.level); continue; }
      w = { "Long gun": "long", "Handgun": "hand", "Melee": "melee" }[x.t] || w;
      if (x.t === "Mutator" && w) { b.slots[`${w}mut`] = x.i; continue; } if (x.t === "Weapon mod" && w && w !== "melee") { b.slots[`${w}mod`] = x.i; continue; }
      const before = new Set(Object.keys(b.slots)); add(b, x);
      const k = Object.keys(b.slots).find(k => !before.has(k)); if (k && Stats.levelled(k) && g.level < Stats.most(k)) (b.lv ||= {})[k] = Math.max(1, g.level);
    }
    const arch = Stats.data.arch, first = arch[b.slots.arch1];
    for (const [i, n] of Object.entries(first?.core || {})) b.traits[i] = Math.min(10, (b.traits[i] || 0) + n);
    for (const k of ["arch1", "arch2"]) if (arch[b.slots[k]]) b.traits[arch[b.slots[k]].own] = 10;
    b.more = []; neat(b); return b;
  }
  const loadouts = () => who()?.loadouts || [], archs = b => ["arch1", "arch2"].map(k => byId[b.slots[k]]?.n).filter(Boolean).join(", ");
  const nameIt = old => new Promise(done => {
    let name = null; $("namedtext").value = old; $("namedtext").setCustomValidity(""); $("named").showModal(); $("namedtext").select();
    $("namedno").onclick = () => $("named").close(); $("named").onclose = () => { if (!$("named").open) done(name); };
    $("namedform").onsubmit = e => {
      e.preventDefault(); const n = safe($("namedtext").value.replace(/\s+/g, " ").trim()); if (!n) return;
      const taken = n !== old && own(n); $("namedtext").setCustomValidity(taken ? "You already have a build with that name." : "");
      if (taken) return $("namedtext").reportValidity(); name = n; $("named").close();
    };
    $("namedtext").oninput = () => $("namedtext").setCustomValidity("");
  });

  // ---------- choosing an item for one slot ----------
  let slot = null, kind = "", keys = new Set();                              // keys: chosen filter words. slot: the open one, or "trait"
  const label = key => key === "trait" ? "trait" : { bonus: "prism bonus" }[key.replace(/\d$/, "")] || S[key].toLowerCase().replace("prism legendary", "legendary bonus");
  const a = t => /^[aeiou]/.test(t) ? `an ${t}` : /^(gloves|leg armor|torso armor)$/.test(t) ? t : `a ${t}`;
  function openPicker(key) { slot = key; kind = ""; keys.clear(); $("pickq").value = ""; drawPicker(); $("picker").showModal(); $("pickq").focus(); $("pickrows").scrollTop = 0; }
  function drawPicker() {
    const b = now(), words = $("pickq").value.toLowerCase().split(/\s+/).filter(Boolean), isTrait = slot === "trait", picked = isTrait ? "" : b.slots[slot];
    const named = x => words.every(w => x.n.toLowerCase().includes(w));         // names that match go above texts that match
    const pool = [...items, ...extras].filter(x => isTrait ? x.t === "Trait" && !b.traits[x.i] : fitsIn(b, slot, x));
    const list = pool.filter(x => [...keys].every(k => keysOf(x).has(k)) && (!kind || has(x.i) === (kind === "yes")) && words.every(w => x.find.includes(w))).sort((p, q) => named(q) - named(p) || p.n.localeCompare(q.n));
    $("pickh").textContent = `Choose ${a(label(slot))}`; $("pickclear").hidden = !picked;
    const counts = [...KEYS.map(([k]) => k), SPECIAL].map(k => [k, pool.filter(x => keysOf(x).has(k)).length, list.filter(x => keysOf(x).has(k)).length]).filter(([, n]) => n);
    $("pickkeys").innerHTML = /^arch/.test(slot) || counts.length < 2 ? "" : counts.map(([k, , n]) => `<button class="chip" data-key="${esc(k)}" aria-pressed="${keys.has(k)}"${n || keys.has(k) ? "" : " disabled"}>${esc(k)} <small>${n}</small></button>`).join("") + (keys.size ? '<button class="link" id="pickall">Clear keywords</button>' : "");
    const lv = !isTrait && picked && Stats.levelled(slot); $("picklv").hidden = !lv;
    if (lv) { $("picklv").firstElementChild.textContent = `Level of ${byId[picked].n} (1 to ${Stats.most(slot)})`; const f = $("picklv").lastElementChild; f.max = Stats.most(slot); if (document.activeElement !== f) f.value = Stats.levelOf(b, slot); }
    for (const s of $("pickshow").children) s.setAttribute("aria-pressed", s.dataset.v === kind);
    $("pickrows").innerHTML = list.map(x => `<button class="opt" data-pick="${esc(x.i)}" aria-pressed="${x.i === picked}">${Icons(x.t)}<span><b>${esc(x.n)}</b>${x.t !== S[slot] && !isTrait ? `<small>${esc(x.t)}</small>` : ""}<small>${esc(x.e || x.h)}</small></span>${state(x)}</button>`).join("") || `<p class="note">Nothing matches.</p>`;
  }
  const state = x => has(x.i) ? '<em class="yes">Have</em>' : '<em class="no">Need</em>';

  // ---------- the game's own filter words ----------
  const KEYS = Object.entries({
    "All Damage": /\ball damage\b/i, "Ranged": /ranged|ammo|magazine|reload|firearm|projectile|(weapon|gradually reduces) spread|recoil|\bheat\b|ideal range|falloff|charge weapon/i, "Fire Rate / Firearm Charge": /fire rate|(charge|charging) (time|speed)|charge weapon/i, "Melee": /melee|unarmed/i,
    "Mod": /\bmods?\b/i, "Skill": /\bskills?\b/i, "Elemental": /elemental|acid|burning|\bfire (damage|resistance)|shock|overload|corro/i, "Status Effects": /status|bleed|burning|overload|corroded|\bcurse\b|root rot|suppression/i,
    "Critical Chance": /crit(ical)?( hit)? chance|cannot critical hit/i, "Critical Damage": /crit(ical)? damage/i, "Weakspot": /weakspot/i, "Defense": /damage reduction|bulwark|resistance|armor|incoming damage|damage taken|stagger level/i, "Shield": /shield/i,
    "Dodge": /dodg|evad|evasion|invulnerab/i, "Relic": /relic/i, "Health": /\bhealth\b|healing/i, "Stamina": /stamina/i, "Grey Health": /gr[ea]y health/i, "Lifesteal": /lifesteal/i, "Summon": /summon|minion/i, "AOE / Aura Size": /\baoe\b|aura/i, "Movement Speed": /movement speed|haste/i,
  });
  const SPECIAL = "Special Effects", WORDS = /\b(BULWARK|HASTE|SLOW|EXPOSED|STONESKIN|CURSED?|OPPORTUNITY|FLYWEIGHT|MARKED)\b/;
  const keysOf = (memo => x => { if (!memo.has(x)) { const t = `${x.n} ${x.e || ""}`, l = KEYS.filter(([, r]) => r.test(t)).map(([k]) => k); if (!l.length || WORDS.test(t)) l.push(SPECIAL); memo.set(x, new Set(l)); } return memo.get(x); })(new WeakMap());

  // ---------- drawing ----------
  function tile(key) {
    const i = now().slots[key], x = i && byId[i];
    return x ? `<button class="tile ${has(i) ? "has" : "lacks"}" data-slot="${key}" title="${esc(x.n)}: change">${Icons(x.t)}<b>${esc(x.n)}</b>${now().lv?.[key] ? `<small>Level ${now().lv[key]}</small>` : ""}${state(x)}</button>`
      : `<button class="tile void" data-slot="${key}">${Icons(S[key] === "Prism bonus" ? "Relic fragment" : S[key])}<b>${esc(label(key)[0].toUpperCase() + label(key).slice(1))}</b><em>Choose</em></button>`;
  }
  const fixed = (x, why) => `<div class="tile fixed" title="${esc(x.e || "")}">${Icons(x.t)}<b>${esc(x.n)}</b><em>${why}</em></div>`;
  const growing = keys => { const n = keys.filter(k => now().slots[k]).length; return keys.slice(0, Math.min(keys.length, n + 1)).map(tile).join(""); };
  const box = (title, body, cls = "") => `<section class="slots ${cls}"><h3>${title}</h3><div class="tiles">${body}</div></section>`;
  const gun = (w, title) => { const i = now().slots[w], own = builtIn(i); return box(title, `${tile(w)}${own ? fixed(own, "Built in") : w === "melee" ? "" : tile(`${w}mod`)}${tile(`${w}mut`)}`, "gun"); };
  function traits() {
    const b = now(), list = Object.keys(b.traits).map(i => byId[i]).sort((p, q) => p.n.localeCompare(q.n)), sum = Object.values(b.traits).reduce((p, q) => p + q, 0);
    return `<section class="slots wide"><h3>Traits <small class="${sum > POINTS ? "over" : ""}">${sum} of ${POINTS} points</small></h3><div class="traits">${list.map(x => `<div class="trait">${Icons("Trait")}<b>${esc(x.n)}</b>${state(x)}<span class="step"><button data-level="-1" data-t="${esc(x.i)}" aria-label="${esc(x.n)}: one point less">&minus;</button><i>${b.traits[x.i]}</i><button data-level="1" data-t="${esc(x.i)}" aria-label="${esc(x.n)}: one point more"${b.traits[x.i] > 9 ? " disabled" : ""}>+</button></span></div>`).join("")}<button class="trait addtrait" data-slot="trait">Add a trait</button></div></section>`;
  }
  const row = x => {
    const [no, t] = has(x.i) ? ["", ""] : whereNow(x);
    return `<div class="item"><div>${name(x, x.t, "b")}</div><div><p>${linked(x.h, x.i)}</p>${t ? `<p class="loc ${no}">${esc(t)}</p>` : ""}</div><div class="ends">${owned.has(x.i) ? '<span class="have">You have it</span>' : button(x)}<button class="gone" data-gone="${esc(x.i)}" title="Take out of this build" aria-label="Take ${esc(x.n)} out of this build">&times;</button></div>${more(x, "b")}</div>`;
  };
  const part = (key, title, list) => list.length ? `<section class="place">${fold(key, title, "", list.length)}${view.shut[key] ? "" : list.map(row).join("")}</section>` : "";
  return {
    ids, tidy, load,
    toggle(n, i) { const b = marks.builds[n]; if (ids(n).includes(i)) remove(b, i); else { add(b, byId[i]); neat(b); } },
    draw() {
      $("bsave").hidden = !loadouts().length;
      const n = current(); $("bone").hidden = !n; $("bnone").hidden = !!n;
      $("blds").innerHTML = sorted().map(k => { const l = all(k), g = count(l); return `<button class="meter" data-b="${esc(k)}" aria-pressed="${k === n}"><span><em>${esc(k)}</em><b>${g}/${l.length}</b></span><i><u style="width:${l.length ? 100 * g / l.length : 0}%"></u></i></button>`; }).join("");
      if (!n) return;
      const b = now(), list = all(n), need = list.filter(x => !has(x.i)), near = x => whereNow(x)[0] === "" && !x.extra;
      const unsaid = need.filter(x => /^Prism (fusion|legendary)$/.test(x.t)).length;
      $("btitle").textContent = n;
      $("bcount").textContent = !list.length ? "This build is empty. Press a slot to fill it." : `You have ${list.length - need.length} of ${list.length}${[need.length && `need ${need.length}`, vacant(b) && `${vacant(b)} slot${vacant(b) === 1 ? " is" : "s are"} empty`].filter(Boolean).map((t, n, l) => (n === l.length - 1 ? ", and " : ", ") + t).join("") || ". The build is complete"}.${unsaid ? ` The save does not list prism bonuses, so mark those ${unsaid} by hand once you have them.` : ""}`;
      $("bpin").hidden = !need.length; $("bpin").disabled = !need.some(x => !pinned(x.i));
      const perk = perkOf(b.slots.arch1);
      $("bslots").innerHTML = box("First archetype", tile("arch1") + tile("skill1") + (perk ? fixed(perk, "Prime perk") : "")) + box("Second archetype", tile("arch2") + tile("skill2"))
        + gun("long", "Long gun") + gun("melee", "Melee") + gun("hand", "Handgun")
        + box("Armor", ["helmet", "torso", "legs", "gloves"].map(tile).join("")) + box("Amulet and rings", ["amulet", ...RINGS].map(tile).join("")) + box("Relic", ["relic", ...FRAGMENTS].map(tile).join(""))
        + box("Prism", ["prism", ...BONUSES, "legendary"].map(tile).join("")) + box("Concoctions", growing(CONC)) + box("Consumables", growing(CONS)) + traits();
      $("bstats").innerHTML = Stats.draw(b);
      $("brows").innerHTML = part("build:open", "You need, in your current maps", need.filter(near)) + part("build:later", "You need, not in your current maps", need.filter(x => !near(x))) + part("build:have", "You have", list.filter(x => has(x.i)));
    },
    start() {
      $("bfile").onchange = e => { const f = [...e.target.files]; e.target.value = ""; load(f); };
      $("bnew").onclick = async () => { const n = await nameIt(""); if (n) { marks.builds[n] = empty(); view.pick = n; say(""); save(); } };
      $("bsave").onclick = () => { $("loadrows").innerHTML = loadouts().map((g, n) => { const b = fromSave(g); return `<button class="opt" data-load="${n}">${Icons("Archetype")}<span><b>Loadout ${n + 1}: ${esc(archs(b) || "no archetype")}</b><small>${esc(["long", "hand", "melee", "amulet"].map(k => byId[b.slots[k]]?.n).filter(Boolean).join(", "))}</small></span></button>`; }).join(""); $("loads").showModal(); };
      $("loadno").onclick = () => $("loads").close();
      $("loadrows").onclick = async e => {
        const n = e.target.closest("[data-load]")?.dataset.load; if (n === undefined) return; $("loads").close();
        const b = fromSave(loadouts()[n]), name = `Loadout ${+n + 1} / ${archs(b)}`.slice(0, MAX);
        if (own(name) && !await ask("Replace this build?", `<p>You already have <b>${esc(name)}</b>. The loadout takes its place.</p>`, "Replace")) return;
        marks.builds[name] = b; view.pick = name; save(); say(`Filled from your save: ${name}.`);
      };
      $("bren").onclick = async () => {
        const old = current(), n = await nameIt(old); if (!n || n === old) return;
        marks.builds[n] = marks.builds[old]; delete marks.builds[old]; view.pick = n; if (view.build === old) view.build = n; save();
      };
      $("bdel").onclick = async () => {
        const n = current(); if (!await ask("Delete this build?", `<p><b>${esc(n)}</b> is removed from the app. Your items stay as they are.</p>`, "Delete")) return;
        delete marks.builds[n]; view.pick = ""; if (view.build === n) view.build = ""; say(`Deleted: ${n}.`); save();
      };
      $("bpin").onclick = () => { for (const x of all(current())) if (!has(x.i) && !pinned(x.i)) marks.pins.push(x.i); save(); say("Pinned. Pins show on top of Grab now."); };
      $("blds").onclick = e => { const b = e.target.closest("[data-b]"); if (b) { say(""); set({ pick: b.dataset.b }); } };
      $("bslots").onclick = e => {
        const b = e.target.closest("button"); if (!b) return;
        if (b.dataset.slot) return openPicker(b.dataset.slot);
        const t = b.dataset.t, d = +b.dataset.level, traits = now().traits, v = traits[t] + d;
        if (v < 1) delete traits[t]; else traits[t] = Math.min(10, v);
        save(); $("bslots").querySelector(`[data-t="${CSS.escape(t)}"][data-level="${d}"]:not(:disabled)`)?.focus({ preventScroll: true });
      };
      $("pickkeys").onclick = e => { const b = e.target.closest("button"), k = b?.dataset.key; if (!b) return; if (!k) keys.clear(); else if (!keys.delete(k)) keys.add(k); drawPicker(); $("pickrows").scrollTop = 0; (k ? $("pickkeys").querySelector(`[data-key="${CSS.escape(k)}"]`) : $("pickq"))?.focus(); };
      $("picklv").lastElementChild.onchange = e => { const b = now(), top = Stats.most(slot), v = Math.min(top, Math.max(1, Math.round(+e.target.value) || top)); e.target.value = v; b.lv ||= {}; if (v === top) delete b.lv[slot]; else b.lv[slot] = v; save(); };
      $("pickq").oninput = drawPicker; $("pickshow").onclick = e => { if (e.target.dataset.v !== undefined) { kind = e.target.dataset.v; drawPicker(); } };
      const put = i => { const b = now(); if (slot === "trait") b.traits[i] = 10; else { if (b.lv && b.slots[slot] !== i) delete b.lv[slot]; if (i) b.slots[slot] = i; else delete b.slots[slot]; } neat(b); say(""); $("picker").close(); save(); $("bslots").querySelector(`[data-slot="${slot}"]`)?.focus({ preventScroll: true }); };
      $("pickrows").onclick = e => { const b = e.target.closest("[data-pick]"); if (b) put(b.dataset.pick); };
      $("pickclear").onclick = () => put(null); $("pickno").onclick = () => $("picker").close();
      $("brows").addEventListener("click", e => { const i = e.target.closest("[data-gone]")?.dataset.gone; if (i) { remove(now(), i); say(`Taken out: ${byId[i].n}.`); save(); } });
      addEventListener("dragover", e => e.preventDefault());
      addEventListener("drop", e => { e.preventDefault(); const f = [...e.dataTransfer.files].filter(x => /\.csv$/i.test(x.name)); if (f.length) { set({ tab: "builds" }); load(f); } });
    },
  };
})();
