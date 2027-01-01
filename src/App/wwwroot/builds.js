"use strict";
// Builds: loadouts with one slot per piece of gear, filled by hand or from a toolkit CSV file.
// The files come from a website, so every value is checked against the item list and nothing else is kept.
// A build is { slots: { slot: item id }, traits: { item id: level }, more: [item id], lv: { slot: level } }. "more" holds wanted items that
// have no free slot. "note" is how to play it, and "or" holds swaps: { slot: [item id] }. "tags" are short words to find it by. "lv" holds the levels of fragments and prism bonuses that are not at their highest.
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
    for (const k in b.or || {}) { b.or[k] = b.or[k].filter(i => i !== b.slots[k] && fitsIn(b, k, byId[i])); if (!b.slots[k] || !b.or[k].length) delete b.or[k]; }
    if (b.or && !Object.keys(b.or).length) delete b.or;
  }
  /** Slots without an item. Concoctions and consumables have no fixed number, and a built-in mod fills its slot. */
  const vacant = b => Object.keys(S).filter(k => !b.slots[k] && !/^con[cs]\d/.test(k) && !(/^(long|hand)mod$/.test(k) && builtIn(b.slots[k.slice(0, 4)]))).length;
  const empty = () => ({ slots: {}, traits: {}, more: [] });
  const ORDER = ["Archetype", "Long gun", "Melee", "Handgun"];
  const filled = list => { const b = empty(); for (const { x, level } of [...list].sort((p, q) => (ORDER.indexOf(q.x.t) >= 0) - (ORDER.indexOf(p.x.t) >= 0))) add(b, x, level); neat(b); return b; };
  /** Builds from before the slots were plain lists of ids. Anything unknown is dropped. */
  function tidy() { for (const [n, b] of Object.entries(marks.builds)) marks.builds[n] = Array.isArray(b) ? filled(b.map(i => byId[i]).filter(Boolean).map(x => ({ x }))) : clean(b); }
  const list = v => Array.isArray(v) ? v.slice(0, 500) : [], known = i => typeof i === "string" && Object.hasOwn(byId, i);
  /** A copy of a build with only what the app knows. With strict, for builds from other people, every item must also fit its slot. */
  function clean(b, strict) {
    const c = { slots: {}, traits: {}, more: [...new Set(list(b?.more).filter(known))] };
    for (const k in S) { const i = b?.slots?.[k]; if (known(i) && (!strict || fitsIn(c, k, byId[i]))) c.slots[k] = i; }
    for (const i in b?.traits || {}) if (known(i) && byId[i].t === "Trait") c.traits[i] = Math.min(10, Math.max(1, b.traits[i] | 0));
    for (const k in b?.lv || {}) if (Stats.levelled(k) && c.slots[k] && b.lv[k] >= 1) (c.lv ||= {})[k] = Math.min(Stats.most(k), b.lv[k] | 0);
    const tags = [...new Set(list(b?.tags).map(tagName).filter(Boolean))].slice(0, TAGS); if (tags.length) c.tags = tags;
    if (typeof b?.note === "string" && b.note.trim()) c.note = b.note.replace(/[\u0000-\u0008\u000b-\u001f]/g, "").slice(0, NOTE);
    for (const k in S) { const l = [...new Set(list(b?.or?.[k]).filter(known))].filter(i => c.slots[k] && i !== c.slots[k] && fitsIn(c, k, byId[i])).slice(0, SWAPS); if (l.length) (c.or ||= {})[k] = l; }
    const on = [...new Set(list(b?.on).filter(known))].slice(0, 80); if (on.length) c.on = on;
    if (strict) neat(c); return c;
  }
  const NOTE = 2000, SWAPS = 4, TAGS = 8, READY = ["Tank", "Mods", "Skills", "Melee", "Ranged", "Support", "Boss Rush", "Easy to play"];
  const tagName = t => typeof t === "string" ? t.replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 20) : "";
  const tagsOf = n => marks.builds[n].tags || [];
  const idsOf = b => [...new Set([...Object.keys(S).map(k => b.slots[k]).filter(Boolean), ...Object.keys(b.traits), ...b.more])];
  const own = n => Object.hasOwn(marks.builds, n), safe = n => n === "__proto__" ? "Build" : n;
  const ids = n => own(n) ? idsOf(marks.builds[n]) : [];
  const sorted = () => Object.keys(marks.builds).sort((a, b) => a.localeCompare(b)), current = () => own(view.pick) ? view.pick : sorted()[0], now = () => marks.builds[current()];
  /** Whether a build fits the search: its name, tags, notes and item names together, or one item with its description. */
  const finds = n => !view.q || hit(n, tagsOf(n), marks.builds[n].note || "", all(n).map(x => x.n)) || all(n).some(search);
  const all = n => ids(n).map(i => byId[i]).filter(Boolean), gear = n => all(n).filter(x => !x.info);   // gear: without what cannot be collected
  const save = () => { draw(); keep("marks"); };                              // draw is the page's own: other tabs show builds too

  // ---------- toolkit files ----------
  const plain = t => t.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
  let index = null;
  const byName = () => index ||= [...items, ...extras].flatMap(x => allNames(x).map(n => [plain(n), x])).reduce((m, [n, x]) => m.set(n, [...(m.get(n) || []), x]), new Map());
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
  const KIND = "Flop & Loot build";
  /** A build file from this app: { kind, format, name, build }. It comes from someone else, so nothing in it is trusted. */
  function shared(text) {
    let f; try { f = JSON.parse(text); } catch { throw new Error("that file is damaged."); }
    if (f?.kind !== KIND) throw new Error("that is not a build from Flop & Loot.");
    if (f.format !== 1) throw new Error("that build comes from a newer version of the app. Update first.");
    const b = clean(f.build, true); if (!idsOf(b).length) throw new Error("that build is empty.");
    return { name: safe(String(f.name ?? "").replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, MAX) || "Build"), b };
  }
  /** The build as plain lines to paste in a chat. */
  function asText(n) {
    const b = marks.builds[n], nm = k => byId[b.slots[k]]?.n, lv = k => Stats.levelled(k) && b.slots[k] ? ` ${Stats.levelOf(b, k)}` : "", or = k => b.or?.[k] ? ` (or ${b.or[k].map(i => byId[i].n).join(", ")})` : "", row = (t, keys) => { const l = keys.filter(nm).map(k => nm(k) + lv(k) + or(k)); return l.length ? `${t}: ${l.join(", ")}` : ""; };
    const traits = Object.entries(b.traits).map(([i, v]) => `${byId[i].n} ${v}`).sort().join(", ");
    return [n, tagsOf(n).join(", "), row("Archetypes", ["arch1", "arch2"]), row("Skills", ["skill1", "skill2"]), row("Long gun", ["long", "longmod", "longmut"]), row("Melee", ["melee", "meleemut"]), row("Handgun", ["hand", "handmod", "handmut"]), row("Armor", ["helmet", "torso", "legs", "gloves"]),
      row("Amulet", ["amulet"]), row("Rings", RINGS), row("Relic", ["relic", ...FRAGMENTS]), row("Prism", ["prism", ...BONUSES, "legendary"]), row("Concoctions", CONC), row("Consumables", CONS), traits && `Traits: ${traits}`, b.note && `\n${b.note}`].filter(Boolean).join("\n");
  }
  async function load(files) {
    const done = [];
    for (const f of files) {
      try {
        if (/\.flopbuild$/i.test(f.name)) {
          if (f.size > 1e5) throw new Error("that file is too big to be a build.");
          const { name, b } = shared(await f.text());
          if (own(name) && !await ask("Replace this build?", `<p>You already have <b>${esc(name)}</b>. The one from the file takes its place.</p>`, "Replace")) continue;
          marks.builds[name] = b; Object.assign(view, { pick: name, btag: "" }); done.push(`Imported ${name}.`); continue;
        }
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
  const loadouts = () => [...(who()?.worn?.length ? [who().worn] : []), ...(who()?.loadouts || [])], title = n => { const k = +n + (who()?.worn?.length ? 0 : 1); return k ? `Loadout ${k}` : "Worn now"; }, archs = b => ["arch1", "arch2"].map(k => byId[b.slots[k]]?.n).filter(Boolean).join(", ");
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
  let slot = null, kind = "", keys = new Set(), told = new Set();                              // keys: chosen filter words. told: rows with the whole text open. slot: the open one, or "trait"
  const label = key => key === "trait" ? "trait" : { bonus: "prism bonus" }[key.replace(/\d$/, "")] || S[key].toLowerCase().replace("prism legendary", "legendary bonus");
  const a = t => /^[aeiou]/.test(t) ? `an ${t}` : /^(gloves|leg armor|torso armor)$/.test(t) ? t : `a ${t}`;
  function openPicker(key) { slot = key; kind = ""; keys.clear(); told = new Set([now().slots[key]]); $("pickq").value = ""; drawPicker(); $("picker").showModal(); $("pickq").focus(); $("pickrows").scrollTop = 0; }
  function drawPicker() {
    const b = now(), words = $("pickq").value.toLowerCase().split(/\s+/).filter(Boolean), isTrait = slot === "trait", picked = isTrait ? "" : b.slots[slot];
    const named = x => words.every(w => x.n.toLowerCase().includes(w));         // names that match go above texts that match
    const pool = [...items, ...extras].filter(x => isTrait ? x.t === "Trait" && !b.traits[x.i] : fitsIn(b, slot, x));
    const list = pool.filter(x => [...keys].every(k => keysOf(x).has(k)) && (!kind || has(x.i) === (kind === "yes")) && words.every(w => x.find.includes(w))).sort((p, q) => (q.i === picked) - (p.i === picked) || named(q) - named(p) || p.n.localeCompare(q.n));   // what is in the slot comes first
    $("pickh").textContent = `Choose ${a(label(slot))}`; $("pickclear").hidden = !picked;
    const counts = [...KEYS.map(([k]) => k), SPECIAL].map(k => [k, pool.filter(x => keysOf(x).has(k)).length, list.filter(x => keysOf(x).has(k)).length]).filter(([, n]) => n);
    $("pickkeys").innerHTML = /^arch/.test(slot) || counts.length < 2 ? "" : counts.map(([k, , n]) => `<button class="chip" data-key="${esc(k)}" aria-pressed="${keys.has(k)}"${n || keys.has(k) ? "" : " disabled"}>${esc(k)} <small>${n}</small></button>`).join("") + (keys.size ? '<button class="link" id="pickall">Clear keywords</button>' : "");
    const lv = !isTrait && picked && Stats.levelled(slot); $("picklv").hidden = !lv;
    if (lv) { $("picklv").firstElementChild.textContent = `Level of ${byId[picked].n} (1 to ${Stats.most(slot)})`; const f = $("picklv").lastElementChild; f.max = Stats.most(slot); if (document.activeElement !== f) f.value = Stats.levelOf(b, slot); }
    for (const s of $("pickshow").children) s.setAttribute("aria-pressed", s.dataset.v === kind);
    const was = Stats.compute(b), swaps = b.or?.[slot] || [], what = x => { if (x.i === picked || slot.startsWith("arch") || slot.startsWith("skill")) return ""; const c = structuredClone(b); if (isTrait) c.traits[x.i] = 10; else { c.slots[slot] = x.i; delete c.lv?.[slot]; neat(c); } return Stats.brief(was, Stats.compute(c)); };
    $("pickwhat").hidden = !list.length || slot.startsWith("arch") || slot.startsWith("skill");
    $("pickrows").innerHTML = list.map(x => { const w = what(x), swap = picked && !isTrait && x.i !== picked, on = told.has(x.i); return `<div class="optrow${x.i === picked ? " on" : ""}${on || words.length ? " whole" : ""}"><button class="opt" data-pick="${esc(x.i)}" aria-pressed="${x.i === picked}">${Icons(x.t)}<span><b>${esc(x.n)}</b>${x.i === picked ? '<em class="inslot">In this slot</em>' : ""}${x.t !== S[slot] && !isTrait ? `<small>${esc(x.t)}</small>` : ""}<small>${esc(x.e || x.h)}</small>${w ? `<small class="diff">${w}</small>` : ""}</span>${state(x)}</button>${swap ? `<button class="orb" data-or="${esc(x.i)}" aria-pressed="${swaps.includes(x.i)}" title="Keep ${esc(x.n)} as a swap for this slot"${swaps.length >= SWAPS && !swaps.includes(x.i) ? " disabled" : ""}>Or</button>` : ""}<button class="tell" data-tell="${esc(x.i)}" aria-expanded="${on}" aria-label="More about ${esc(x.n)}" title="${on ? "Show less" : "Show everything"}">${CHEVRON}</button>${on ? about(x) : ""}</div>`; }).join("") || `<p class="note">Nothing fits. Not even with a shoehorn.</p>`;
  }
  /** Under an open row: how to get it, and whether it is on your maps now. The description above it is then shown in full. */
  function about(x) {
    const [no, t] = has(x.i) || x.info ? ["", ""] : whereNow(x);
    return `<div class="optmore">${x.e ? `<p><b>How to get it:</b> ${linked(x.h, x.i)}</p>` : ""}${t ? `<p class="loc ${no}">${esc(t)}</p>` : ""}<p>${go(x.i, "Show all details")}</p></div>`;
  }
  const state = x => x.info ? onPrism(x) ? `<em class="yes">${esc(prismText(x))}</em>` : "<em>Not on your prism</em>" : has(x.i) ? '<em class="yes">Have</em>' : '<em class="no">Need</em>';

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
  // The long parts of a build start folded, for every build again. What is opened stays open while the same build is on the page.
  let opened = { build: null, parts: new Set() };
  const isOpen = part => { const n = current(); if (opened.build !== n) opened = { build: n, parts: new Set() }; return opened.parts.has(part); };
  /** One folded part. Its content is only made when it is open. */
  const folding = (part, title, small, body, cls = "") => `<details class="slots wide mine ${cls}" data-part="${part}"${isOpen(part) ? " open" : ""}><summary>${CHEVRON}<b>${title}</b>${small ? ` <small>${small}</small>` : ""}</summary>${isOpen(part) ? body() : ""}</details>`;
  function tile(key) {
    const i = now().slots[key], x = i && byId[i];
    return x ? `<button class="tile ${has(i) && (!/^bonus/.test(key) || onPrism(x)) ? "has" : "lacks"}" data-slot="${key}" title="${esc(x.e || x.h)}">${Icons(x.t)}<b>${esc(x.n)}</b>${now().lv?.[key] ? `<small>Level ${now().lv[key]}</small>` : ""}${now().or?.[key] ? `<small>or ${esc(now().or[key].map(i => byId[i].n).join(", "))}</small>` : ""}${/^bonus/.test(key) ? `<em class="${onPrism(x) ? "yes" : ""}">${esc(prismText(x) || "Not on your prism")}</em>` : state(x)}</button>`
      : `<button class="tile void" data-slot="${key}">${Icons(S[key] === "Prism bonus" ? "Relic fragment" : S[key])}<b>${esc(label(key)[0].toUpperCase() + label(key).slice(1))}</b><em>Choose</em></button>`;
  }
  const fixed = (x, why) => `<button class="tile fixed" data-go="${esc(x.i)}" title="${esc(x.e || "")}">${Icons(x.t)}<b>${esc(x.n)}</b><em>${why}</em></button>`;
  const growing = keys => { const n = keys.filter(k => now().slots[k]).length; return keys.slice(0, Math.min(keys.length, n + 1)).map(tile).join(""); };
  const box = (title, body, cls = "", foot = "") => `<section class="slots ${cls}"><h3>${title}</h3><div class="tiles">${body}</div>${foot}</section>`;
  const dog = i => byId[i]?.n === "Handler" ? '<p class="note foot">Yes, you can pet the dog.</p>' : "";
  const gun = (w, title) => { const i = now().slots[w], own = builtIn(i); return box(title, `${tile(w)}${own ? fixed(own, "Built in") : w === "melee" ? "" : tile(`${w}mod`)}${tile(`${w}mut`)}`, "gun"); };
  function traits() {
    const b = now(), list = Object.keys(b.traits).map(i => byId[i]).sort((p, q) => p.n.localeCompare(q.n)), sum = Object.values(b.traits).reduce((p, q) => p + q, 0);
    return `<section class="slots wide"><h3>Traits <small class="${sum > POINTS ? "over" : ""}">${sum} of ${POINTS} points</small></h3><div class="traits">${list.map(x => `<div class="trait">${Icons("Trait")}<b>${go(x.i)}</b>${state(x)}<span class="step"><button data-level="-1" data-t="${esc(x.i)}" aria-label="${esc(x.n)}: one point less">&minus;</button><i>${b.traits[x.i]}</i><button data-level="1" data-t="${esc(x.i)}" aria-label="${esc(x.n)}: one point more"${b.traits[x.i] > 9 ? " disabled" : ""}>+</button></span></div>`).join("")}<button class="trait addtrait" data-slot="trait">Add a trait</button></div></section>`;
  }
  const row = x => {
    const [no, t] = has(x.i) ? ["", ""] : whereNow(x);
    return `<div class="item"><div>${name(x, x.t, "b")}</div><div><p>${linked(x.h, x.i)}</p>${t ? `<p class="loc ${no}">${esc(t)}</p>` : ""}</div><div class="ends">${owned.has(x.i) && !x.info ? '<span class="have">You have it</span>' : button(x)}<button class="gone" data-gone="${esc(x.i)}" title="Take out of this build" aria-label="Take ${esc(x.n)} out of this build">&times;</button></div>${more(x, "b")}</div>`;
  };
  const part = (key, title, list) => list.length ? `<section class="place"><header><h2><button class="fold" data-bpart="${key}" aria-expanded="${isOpen(key)}">${CHEVRON}${title}</button></h2><b>${list.length}</b></header>${isOpen(key) ? list.map(row).join("") : ""}</section>` : "";
  return {
    ids, tidy, load, clean, asText, kit: { isOpen, folding, S, fitsIn, neat, keysOf, byName, plain, current, now, own, safe, nameIt, empty, save, say, gear, sorted, builtIn, MAX },
    /** Opens (0) or folds (1) every long part of the build on the page. */
    foldAll(shut) { isOpen(""); opened.parts = new Set(shut ? [] : [...$("builds").querySelectorAll("[data-part],[data-bpart]")].map(e => e.dataset.part || e.dataset.bpart)); },
    toggle(n, i) { const b = marks.builds[n]; if (ids(n).includes(i)) remove(b, i); else { add(b, byId[i]); neat(b); } },
    draw() {
      $("bsave").hidden = !loadouts().length;
      const n = current(); $("bone").hidden = !n; $("bnone").hidden = !!n;
      const used = [...new Set(sorted().flatMap(tagsOf))].sort((a, b) => a.localeCompare(b)); if (view.btag && !used.includes(view.btag)) view.btag = "";
      $("btags").innerHTML = used.map(t => `<button class="chip" data-tag="${esc(t)}" aria-pressed="${view.btag === t}">${esc(t)}</button>`).join("");
      $("blds").innerHTML = sorted().filter(k => (!view.btag || tagsOf(k).includes(view.btag)) && finds(k)).map(k => { const l = gear(k), g = count(l); return `<button class="meter" data-b="${esc(k)}" aria-pressed="${k === n}"><span><em>${esc(k)}</em><b>${g}/${l.length}</b></span><i><u style="width:${l.length ? 100 * g / l.length : 0}%"></u></i></button>`; }).join("");
      const inside = n && view.q ? all(n).filter(search) : [], others = sorted().filter(finds).length; $("bfound").hidden = !n || !view.q;
      $("bfound").innerHTML = `${others} of your ${sorted().length} build${sorted().length === 1 ? "" : "s"} match${others === 1 ? "es" : ""}. ${inside.length ? `<b>In ${esc(n)}:</b> ${few("bfound", inside.map(x => go(x.i)), 8)}.` : `${esc(n || "")} has nothing with these words.`}`;
      if (!n) return;
      const b = now(), list = gear(n), info = all(n).filter(x => x.info), need = list.filter(x => !has(x.i)), near = x => whereNow(x)[0] === "" && !x.extra;
      const roll = [...BONUSES, "legendary"].map(k => byId[b.slots[k]]).filter(Boolean), rolled = roll.filter(onPrism).length;
      $("btitle").textContent = n;
      $("bcount").textContent = !list.length ? "This build is empty. Press a slot to fill it." : `You have ${list.length - need.length} of ${list.length}${[need.length && `need ${need.length}`, vacant(b) && `${vacant(b)} slot${vacant(b) === 1 ? " is" : "s are"} empty`].filter(Boolean).map((t, n, l) => (n === l.length - 1 ? ", and " : ", ") + t).join("") || ". The build is complete"}.${roll.length ? ` ${rolled} of the ${roll.length} prism bonuses ${rolled === 1 ? "is" : "are"} on your prism.` : ""}${!list.length ? "" : !need.length && !vacant(b) ? " Everything in the bag. Go and flop in style." : ["helmet", "torso", "legs", "gloves"].every(k => !b.slots[k]) ? " No armor. Bold. Fashionable. Very dead soon." : ""}`;
      $("bone-tags").innerHTML = tagsOf(n).map(t => `<span class="btag">${esc(t)}</span>`).join("");
      $("bshare").disabled = !all(n).length; $("btest").hidden = !all(n).length; $("bmain").innerHTML = all(n).length ? Stats.main(b) : "";
      $("bpin").hidden = !need.length; $("bpin").disabled = !need.some(x => !pinned(x.i));
      const perk = perkOf(b.slots.arch1);
      $("bslots").innerHTML = box("First archetype", tile("arch1") + tile("skill1") + (perk ? fixed(perk, "Prime perk") : ""), "", dog(b.slots.arch1)) + box("Second archetype", tile("arch2") + tile("skill2"), "", dog(b.slots.arch2))
        + gun("long", "Long gun") + gun("melee", "Melee") + gun("hand", "Handgun")
        + box("Armor", ["helmet", "torso", "legs", "gloves"].map(tile).join("")) + box("Amulet and rings", ["amulet", ...RINGS].map(tile).join("")) + box("Relic", ["relic", ...FRAGMENTS].map(tile).join(""))
        + folding("prismslots", "Prism", esc([byId[b.slots.prism]?.n || "no prism chosen", `${BONUSES.filter(k => b.slots[k]).length} of ${BONUSES.length} bonuses`, byId[b.slots.legendary]?.n].filter(Boolean).join(", ")), () => `<div class="tiles">${["prism", ...BONUSES, "legendary"].map(tile).join("")}</div>`, "seven") + box("Concoctions", growing(CONC)) + box("Consumables", growing(CONS)) + traits();
      if (document.activeElement !== $("bnote")) $("bnote").value = b.note || "";
      Bench.draw(n, b); $("bstats").innerHTML = Stats.draw(b);
      $("brows").innerHTML = part("build:open", "You need, in your current maps", nearFirst(need.filter(near))) + part("build:later", "You need, not in your current maps", need.filter(x => !near(x))) + part("build:have", "You have", list.filter(x => has(x.i))) + part("build:prism", "For the prism", info);
    },
    start() {
      $("bfolds").innerHTML = folds("builds"); $("bfile").onchange = e => { const f = [...e.target.files]; e.target.value = ""; load(f); };
      $("bnew").onclick = async () => { const n = await nameIt(""); if (n) { marks.builds[n] = empty(); view.pick = n; say(""); save(); } };
      $("bsave").onclick = () => { $("loadwhen").innerHTML = `<b>Last saved ${esc(lastSaved())}.</b> Changed your gear since? Touch a World Stone first.`; $("loadrows").innerHTML = loadouts().map((g, n) => { const b = fromSave(g); return `<button class="opt" data-load="${n}">${Icons("Archetype")}<span><b>${title(n)}: ${esc(archs(b) || "no archetype")}</b><small>${esc(["long", "hand", "melee", "amulet"].map(k => byId[b.slots[k]]?.n).filter(Boolean).join(", "))}</small></span></button>`; }).join(""); $("loads").showModal(); };
      $("loadno").onclick = () => $("loads").close();
      $("loadrows").onclick = async e => {
        const n = e.target.closest("[data-load]")?.dataset.load; if (n === undefined) return; $("loads").close();
        const b = fromSave(loadouts()[n]), name = `${title(n)} / ${archs(b)}`.slice(0, MAX);
        if (own(name) && !await ask("Replace this build?", `<p>You already have <b>${esc(name)}</b>. The gear from your save takes its place.</p>`, "Replace")) return;
        marks.builds[name] = b; view.pick = name; save(); say(`Filled from your save: ${name}.`);
      };
      const drawTags = () => { const on = now().tags || [], all = [...new Set([...READY, ...sorted().flatMap(tagsOf)])]; $("tagrows").innerHTML = all.map(t => `<button class="chip" data-tag="${esc(t)}" aria-pressed="${on.includes(t)}"${on.length >= TAGS && !on.includes(t) ? " disabled" : ""}>${esc(t)}</button>`).join(""); };
      const flip = t => { const b = now(), on = b.tags || []; b.tags = on.includes(t) ? on.filter(x => x !== t) : [...on, t].slice(0, TAGS); if (!b.tags.length) delete b.tags; save(); drawTags(); };
      $("btag").onclick = () => { drawTags(); $("tagtext").value = ""; $("tagger").showModal(); }; $("tagno").onclick = () => $("tagger").close();
      $("tagrows").onclick = e => { const t = e.target.closest("[data-tag]")?.dataset.tag; if (t) { flip(t); $("tagrows").querySelector(`[data-tag="${CSS.escape(t)}"]`)?.focus(); } };
      $("tagform").onsubmit = e => { e.preventDefault(); const t = tagName($("tagtext").value); $("tagtext").value = ""; if (t && !(now().tags || []).includes(t)) flip(t); };
      $("btags").onclick = e => { const t = e.target.closest("[data-tag]")?.dataset.tag; if (!t) return; view.btag = view.btag === t ? "" : t; if (view.btag && !tagsOf(current()).includes(t)) view.pick = sorted().find(n => tagsOf(n).includes(t)); draw(); };
      $("bshare").onclick = () => { $("sharesay").textContent = ""; $("sharefile").hidden = !Host.saveText; $("sharer").showModal(); }; $("shareno").onclick = () => $("sharer").close();
      $("sharetext").onclick = () => navigator.clipboard.writeText(asText(current())).then(() => { $("sharesay").textContent = "Copied. Paste it where you like."; }, () => { $("sharesay").textContent = "Windows did not allow the copy. Try again."; });
      $("sharefile").onclick = async () => { const n = current(); try { const f = await Host.saveText(`${n}.flopbuild`, JSON.stringify({ kind: KIND, format: 1, name: n, build: marks.builds[n] })); if (f) $("sharesay").textContent = `Saved: ${f}.`; } catch (x) { $("sharesay").textContent = `Not saved: ${x.message}`; } };
      $("bren").onclick = async () => {
        const old = current(), n = await nameIt(old); if (!n || n === old) return;
        marks.builds[n] = marks.builds[old]; delete marks.builds[old]; view.pick = n; if (view.build === old) view.build = n; save();
      };
      $("bdel").onclick = async () => {
        const n = current(); if (!await ask("Delete this build?", `<p><b>${esc(n)}</b> is removed from the app. Your items stay as they are.</p>`, "Delete")) return;
        delete marks.builds[n]; view.pick = ""; if (view.build === n) view.build = ""; say(`Deleted: ${n}. We never speak of it again.`); save();
      };
      $("bpin").onclick = () => { for (const x of gear(current())) if (!has(x.i) && !pinned(x.i)) marks.pins.push(x.i); save(); say("Pinned. It cannot run now. Pins show on top of Grab now."); };
      $("blds").onclick = e => { const b = e.target.closest("[data-b]"); if (b) { say(""); set({ pick: b.dataset.b }); } };
      $("bslots").onclick = e => {
        const b = e.target.closest("button"); if (!b) return;
        if (b.dataset.slot) return openPicker(b.dataset.slot); if (!b.dataset.t) return;   // a name opens its card, see app.js
        const t = b.dataset.t, d = +b.dataset.level, traits = now().traits, v = traits[t] + d;
        if (v < 1) delete traits[t]; else traits[t] = Math.min(10, v);
        save(); $("bslots").querySelector(`[data-t="${CSS.escape(t)}"][data-level="${d}"]:not(:disabled)`)?.focus({ preventScroll: true });
      };
      $("pickkeys").onclick = e => { const b = e.target.closest("button"), k = b?.dataset.key; if (!b) return; if (!k) keys.clear(); else if (!keys.delete(k)) keys.add(k); drawPicker(); $("pickrows").scrollTop = 0; (k ? $("pickkeys").querySelector(`[data-key="${CSS.escape(k)}"]`) : $("pickq"))?.focus(); };
      $("picklv").lastElementChild.onchange = e => { const b = now(), top = Stats.most(slot), v = Math.min(top, Math.max(1, Math.round(+e.target.value) || top)); e.target.value = v; b.lv ||= {}; if (v === top) delete b.lv[slot]; else b.lv[slot] = v; save(); };
      $("pickq").oninput = drawPicker; $("pickshow").onclick = e => { if (e.target.dataset.v !== undefined) { kind = e.target.dataset.v; drawPicker(); } };
      const put = i => { const b = now(); if (slot === "trait") b.traits[i] = 10; else { if (b.lv && b.slots[slot] !== i) delete b.lv[slot]; if (i) b.slots[slot] = i; else delete b.slots[slot]; } neat(b); say(""); $("picker").close(); save(); $("bslots").querySelector(`[data-slot="${slot}"]`)?.focus({ preventScroll: true }); };
      $("bnote").maxLength = NOTE; $("bnote").onchange = e => { const b = now(), t = e.target.value.trim(); if (t) b.note = t; else delete b.note; save(); };
      $("pickrows").onclick = e => {
        const o = e.target.closest("[data-or]")?.dataset.or, was = now();
        if (o) { const l = was.or?.[slot] || []; (was.or ||= {})[slot] = l.includes(o) ? l.filter(i => i !== o) : [...l, o].slice(0, SWAPS); neat(was); const y = $("pickrows").scrollTop; save(); drawPicker(); $("pickrows").scrollTop = y; $("pickrows").querySelector(`[data-or="${CSS.escape(o)}"]`)?.focus({ preventScroll: true }); return; }
        const m = e.target.closest("[data-tell]")?.dataset.tell; if (m) { if (!told.delete(m)) told.add(m); const y = $("pickrows").scrollTop; drawPicker(); $("pickrows").scrollTop = y; $("pickrows").querySelector(`[data-tell="${CSS.escape(m)}"]`)?.focus({ preventScroll: true }); return; }
        const b = e.target.closest("[data-pick]"); if (b) put(b.dataset.pick);
      };
      $("pickclear").onclick = () => put(null); $("pickno").onclick = () => $("picker").close();
      $("builds").addEventListener("toggle", e => { const p = e.target.dataset?.part; if (!p || isOpen(p) === e.target.open) return; opened.parts[e.target.open ? "add" : "delete"](p); const y = $("page").scrollTop; draw(); $("page").scrollTop = y; document.querySelector(`#builds [data-part="${p}"]>summary`)?.focus({ preventScroll: true }); }, true);
      $("brows").addEventListener("click", e => { const p = e.target.closest("[data-bpart]")?.dataset.bpart; if (!p) return; opened.parts[isOpen(p) ? "delete" : "add"](p); draw(); $("brows").querySelector(`[data-bpart="${p}"]`)?.focus({ preventScroll: true }); });
      $("brows").addEventListener("click", e => { const i = e.target.closest("[data-gone]")?.dataset.gone; if (i) { remove(now(), i); say(`Taken out: ${byId[i].n}.`); save(); } });
      addEventListener("dragover", e => e.preventDefault());
      addEventListener("drop", e => { e.preventDefault(); const f = [...e.dataTransfer.files].filter(x => /\.(csv|flopbuild)$/i.test(x.name)); if (f.length) { set({ tab: "builds" }); load(f); } });
    },
  };
})();
