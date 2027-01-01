"use strict";
// Tools for a build: compare it, find the best armor under a weight, fill it with what the player owns, and read a link of the loadout calculator.
const Bench = (() => {
  const K = Builds.kit, ARMOR = ["helmet", "torso", "legs", "gloves"], num = n => String(+(+n).toFixed(1));

  // ---------- compare ----------
  const slotName = k => ({ arch1: "First archetype", arch2: "Second archetype", skill1: "First skill", skill2: "Second skill", long: "Long gun", hand: "Handgun", longmod: "Long gun mod", handmod: "Handgun mod", longmut: "Long gun mutator", handmut: "Handgun mutator", meleemut: "Melee mutator", helmet: "Helmet", torso: "Torso", legs: "Legs", gloves: "Gloves" })[k];
  /** Slots of one kind, such as the rings, compare as a group: their order means nothing. */
  const GROUPS = [["Rings", /^ring\d/], ["Relic fragments", /^fragment\d/], ["Prism bonuses", /^bonus\d/], ["Concoctions", /^conc\d/], ["Consumables", /^cons\d/]];
  function rows(a, b) {
    const n = i => byId[i].n, out = [];
    for (const k in K.S) if (!GROUPS.some(([, r]) => r.test(k)) && a.slots[k] !== b.slots[k]) out.push([slotName(k) || K.S[k].replace("Prism legendary", "Legendary bonus"), a.slots[k] ? n(a.slots[k]) : "", b.slots[k] ? n(b.slots[k]) : ""]);
    for (const [t, r] of GROUPS) { const l = x => Object.keys(x.slots).filter(k => r.test(k)).map(k => x.slots[k]), p = l(a), q = l(b), x = p.filter(i => !q.includes(i)), y = q.filter(i => !p.includes(i)); if (x.length || y.length) out.push([t, x.map(n).join(", "), y.map(n).join(", ")]); }
    const ta = Stats.traitsOf(a), tb = Stats.traitsOf(b);
    for (const i of [...new Set([...Object.keys(ta), ...Object.keys(tb)])].filter(i => byId[i]).sort((x, y) => n(x).localeCompare(n(y)))) if (ta[i] !== tb[i]) out.push([n(i), ta[i] ? `Level ${ta[i]}` : "", tb[i] ? `Level ${tb[i]}` : ""]);
    return out;
  }
  const table = (one, two, list, cls = () => ["", ""]) => `<table class="cmp"><thead><tr><th></th><th>${esc(one)}</th><th>${esc(two)}</th></tr></thead><tbody>${list.map(r => { const [p, q] = cls(r); return `<tr><td>${esc(r[0])}</td><td class="${p}">${esc(r[1] || "Empty")}</td><td class="${q}">${esc(r[2] || "Empty")}</td></tr>`; }).join("")}</tbody></table>`;
  function compare(n, b) {
    const m = view.versus; if (!m || m === n || !K.own(m)) return "";
    const o = marks.builds[m], d = Stats.diff(Stats.compute(b), Stats.compute(o)), r = rows(b, o);
    return `<section class="slots wide compare"><h3>What differs <small>${esc(n)} and ${esc(m)}</small></h3>${d.length ? table(n, m, d.map(x => [x.name, x.a, x.b, x.up]), x => x[3] ? ["", "up"] : ["up", ""]) : "<p>All numbers are the same.</p>"}${d.length ? '<p class="note">Green is the better number. For weight, costs, cooldown, spread, recoil and heat, lower is better.</p>' : ""}${r.length ? `<h3>Gear and traits</h3>${table(n, m, r)}` : "<p>Both wear the same.</p>"}</section>`;
  }

  // ---------- the same build with what the player owns ----------
  const NEVER = /^(arch|skill|fragment|bonus|legendary)/;                      // other archetypes make another build, and a prism is not collected
  /** The owned item closest to a missing one: shared keywords first, then the smallest change in the numbers. */
  function closest(b, key) {
    const x = byId[b.slots[key]], want = K.keysOf(x), was = Stats.compute(b), used = new Set(Object.values(b.slots));
    const near = y => { const have = K.keysOf(y), both = [...want].filter(k => have.has(k)); return { y, both, score: both.length / (new Set([...want, ...have]).size || 1) }; };
    const swap = y => { const c = structuredClone(b); c.slots[key] = y.i; delete c.lv?.[key]; K.neat(c); return Stats.compute(c); };
    const size = r => Stats.diff(was, r).reduce((n, d) => n + Math.min(3, Math.abs(d.d) / 10), 0);
    return items.filter(y => has(y.i) && !used.has(y.i) && K.fitsIn(b, key, y)).map(near).sort((p, q) => q.score - p.score).slice(0, 12).map(o => { const r = swap(o.y); return { ...o, r, off: size(r) }; }).sort((p, q) => (q.score - q.off / 12) - (p.score - p.off / 12))[0];
  }
  const lacking = b => Object.keys(K.S).filter(k => b.slots[k] && !NEVER.test(k) && !has(b.slots[k]));
  function mine(b) {
    const need = lacking(b); if (!need.length) return "";
    const was = Stats.compute(b);
    const body = () => need.map(k => { const x = byId[b.slots[k]], c = closest(b, k); return `<li><b>${go(x.i)}</b> ${c ? `<span>closest: ${go(c.y.i)}</span><small>${c.both.length ? `Both: ${esc(c.both.join(", "))}. ` : ""}${Stats.brief(was, c.r) || "No change in the numbers"}</small>` : "<span>You own nothing for this slot yet.</span>"}</li>`; }).join("");
    return K.folding("mine", "With what I own", `the closest item you have for ${need.length === 1 ? "the one item" : `each of the ${need.length} items`} you miss`, () => `<ul>${body()}</ul><div class="do left"><button id="bmine">Make a copy with these</button></div><p class="note">Closest means the most keywords in common and the smallest change in the numbers. It does not know your play style. Archetypes, skills, fragments and the prism stay as they are.</p>`);
  }
  function copyMine() {
    const b = structuredClone(K.now()); for (const k of lacking(b)) { const c = closest(b, k); if (c) { b.slots[k] = c.y.i; delete b.lv?.[k]; } }
    K.neat(b); const from = K.current().slice(0, K.MAX - 12); let n = `${from} (mine)`; for (let k = 2; K.own(n); k++) n = `${from} (mine ${k})`;
    marks.builds[n] = b; view.pick = n; view.versus = ""; K.save(); K.say(`Made ${n}.`);
  }

  // ---------- best armor ----------
  const GOALS = [["armor", "Armor"], ["res", "Resistance, all five together"], ["bleed", "Bleed Resistance"], ["fire", "Fire Resistance"], ["shock", "Shock Resistance"], ["toxin", "Toxin Resistance"], ["blight", "Blight Resistance"]], INDEX = { armor: 0, bleed: 2, fire: 3, shock: 4, toxin: 5, blight: 6 };
  /** The best set of four pieces under a weight, by trying every combination. Returns { b, r } or null. most: the highest weight of the whole build. */
  function bestArmor(b, most, goal, owned) {
    const D = Stats.data.armor, pool = ARMOR.map(k => items.filter(x => x.t === K.S[k] && D[x.i] && (!owned || has(x.i))).map(x => ({ i: x.i, w: D[x.i][1], a: D[x.i][0], g: goal === "res" ? D[x.i].slice(2).reduce((p, q) => p + q, 0) : D[x.i][INDEX[goal]] })));
    if (pool.some(l => !l.length)) return null;
    const wear = l => { const c = structuredClone(b); ARMOR.forEach((k, n) => { c.slots[k] = l[n].i; }); return c; }, weigh = l => Stats.compute(wear(l)).out.weight.value, sum = l => l.reduce((n, p) => n + p.w, 0);
    // Other gear adds weight or takes a share off. Two sets tell how much, so not every set has to go through the whole sum.
    const heavy = pool.map(l => l.reduce((p, q) => q.w > p.w ? q : p)), light = pool.map(l => l.reduce((p, q) => q.w < p.w ? q : p)), top = heavy.map((p, n) => n ? p : light[0]);
    const wa = weigh(heavy), wb = weigh(top), factor = sum(heavy) - sum(top) > .01 ? (wa - wb) / (sum(heavy) - sum(top)) : 1, extra = wa - factor * sum(heavy), room = factor > 0 ? (most - extra) / factor + 1e-6 : Infinity;
    let best = null; const better = (g, a, w) => !best || g > best.g + 1e-9 || Math.abs(g - best.g) <= 1e-9 && (a > best.a + 1e-9 || Math.abs(a - best.a) <= 1e-9 && w < best.w);
    for (const h of pool[0]) for (const t of pool[1]) { const w1 = h.w + t.w; if (w1 > room) continue; for (const l of pool[2]) { const w2 = w1 + l.w; if (w2 > room) continue; for (const g of pool[3]) { const w = w2 + g.w; if (w > room) continue; const v = h.g + t.g + l.g + g.g, a = h.a + t.a + l.a + g.a; if (better(v, a, w)) best = { g: v, a, w, set: [h, t, l, g] }; } } }
    if (!best) return null; const c = wear(best.set); return { b: c, r: Stats.compute(c) };
  }
  let found = null;
  function drawArmor() {
    const b = K.now(), was = Stats.compute(b), limits = ["medium", "heavy", "ultra"].map(k => Math.max(0, Stats.base(k) + was.threshold)), at = $("armlimit").value;
    $("armlimit").innerHTML = limits.map((n, k) => `<option value="${k}">${Stats.CLASSES[k + 1]}: at most ${num(n)}, ${Stats.CLASSES[k]}</option>`).join("") + '<option value="own">A weight I choose</option>'; $("armlimit").value = at || String(Math.min(2, was.tier));
    const custom = $("armlimit").value === "own"; $("armmaxrow").hidden = !custom; if (custom && $("armmax").value === "") $("armmax").value = num(was.out.weight.value);
    const most = custom ? Math.max(0, +$("armmax").value || 0) : limits[+$("armlimit").value]; found = bestArmor(b, most, $("armgoal").value, $("armown").checked);
    const same = found && ARMOR.every(k => found.b.slots[k] === b.slots[k]);
    $("armrows").innerHTML = !found ? `<p>No set fits this weight. Have you tried a bathrobe? It has to stay under ${num(most)}, and your other gear already weighs something. Try a higher weight${$("armown").checked ? ", or look at all armor" : ""}.</p>`
      : `<ul>${ARMOR.map(k => { const x = byId[found.b.slots[k]]; return `<li>${Icons(x.t)}<b>${go(x.i)}</b><small>${esc(x.t)}${b.slots[k] === x.i ? ", worn now" : ""}</small>${has(x.i) ? '<em class="yes">Have</em>' : '<em class="no">Need</em>'}</li>`; }).join("")}</ul><p>${same ? "This is what the build wears already." : `<b>Compared with now:</b> ${Stats.brief(was, found.r, 8) || "no change"}`}</p><p class="note">Weight of the build: ${num(found.r.out.weight.value)}, ${found.r.cls}.</p>`;
    $("armuse").disabled = !found || same;
  }

  // ---------- what goes well together ----------
  const WORD = { bleeding: "BLEEDING", burning: "BURNING", overloaded: "OVERLOADED", corroded: "CORRODED", slow: "SLOW", status: "Status Effects on enemies", exposed: "EXPOSED", selfbleed: "BLEEDING on yourself", selfstatus: "a Status Effect on yourself", bulwark: "BULWARK", haste: "HASTE", shield: "SHIELD", grey: "Grey Health", summon: "Summons", heavy: "a Heavy Weapon", explosion: "Explosive Damage", lowhealth: "low Health" };
  const HARM = ["bleeding", "burning", "overloaded", "corroded", "slow"], SLOTS = new Set(["Ring", "Amulet", "Relic", "Mutator", "Trait", "Prism legendary"]), FEW = 6;
  let pairs = {};
  const bare = w => w.replace(/^[?+]/, ""), kinds = w => bare(w).split("|").flatMap(k => k === "status" ? ["status", ...HARM] : [k]), said = w => bare(w).split("|").map(k => WORD[k]).join(" or ");
  /** Everything in a build that causes something: Map(word, [items]). A "+" cause counts once something else meets the item's own need. */
  function causes(list) {
    const map = new Map(), add = (w, x) => { if (!(map.get(w) || []).includes(x)) { map.set(w, [...(map.get(w) || []), x]); return true; } return false; };
    for (const x of list) for (const g of pairs[x.i]?.[0] || []) if (g[0] !== "+") add(g, x);
    for (let more = true; more;) { more = false; for (const x of list) for (const g of pairs[x.i]?.[0] || []) if (g[0] === "+" && pairs[x.i][1].some(w => from(map, w, x).length) && add(bare(g), x)) more = true; }
    return map;
  }
  /** The items that meet a need. An item can meet its own, but not with a "+" cause. */
  const from = (map, want, self) => [...new Set(kinds(want).flatMap(k => (map.get(k) || []).filter(x => x !== self || pairs[x.i][0].includes(k))))];
  /** { works: [{ x, w, by }], idle: [{ x, w }], fits: [{ x, why, score }] } */
  function match(b) {
    const list = [...new Set([...Stats.compute(b).worn, ...["long", "hand", "melee"].map(k => byId[b.slots[k]]).filter(Boolean)])], map = causes(list), works = [], idle = [];
    for (const x of list) for (const w of pairs[x.i]?.[1] || []) { const by = from(map, w, x), others = by.filter(y => y !== x); if (others.length) works.push({ x, w, by: others }); else if (!by.length && w[0] !== "?") idle.push({ x, w }); }
    const keys = Object.keys(K.S), fits = [...items, ...extras].filter(x => SLOTS.has(x.t) && pairs[x.i]?.[1].length && !list.includes(x) && (x.t === "Trait" || keys.some(k => K.fitsIn(b, k, x)))).map(x => {
      const met = pairs[x.i][1].map(w => ({ w, by: from(map, w) })), good = met.filter(m => m.by.length);
      return { x, why: good, score: good.length && met.every(m => m.by.length || m.w[0] === "?") ? good.reduce((n, m) => n + (m.w[0] === "?" ? 1 : m.w.includes("status") ? 1.5 : 2.5) + Math.min(3, m.by.length) / 4, 0) : 0 };
    }).filter(o => o.score).sort((p, q) => q.score - p.score || p.x.n.localeCompare(q.x.n));
    return { works, idle, fits, list };
  }
  const links = (key, l) => few(`pair:${key}`, l.map(x => go(x.i)), 3);
  function together_(b) {
    const m = match(b), caps = Stats.compute(b).caps; if (!m.list.length) return "";
    const head = `${m.works.length ? `${m.works.length} ${m.works.length === 1 ? "pair works" : "pairs work"}` : "no pairs yet"}${m.idle.length ? `, ${m.idle.length} not used` : ""}${caps.length ? `, ${caps.length} over the limit` : ""}`;
    const cause = w => { const ok = kinds(w), l = [...items, ...extras].filter(x => (pairs[x.i]?.[0] || []).some(g => g[0] !== "+" && ok.includes(g)) && !["Perk", "Skill", "Built-in mod"].includes(x.t) && Object.keys(K.S).some(k => K.fitsIn(b, k, x))).sort((p, q) => has(q.i) - has(p.i)); return l.length ? ` Caused by, for example: ${few(`cause:${w}`, l.map(x => `${go(x.i)}${has(x.i) ? "" : " (need)"}`), 3)}.` : ""; };
    const group = (title, l, key) => l.length ? `<h4>${title} <small>${l.length}</small></h4><ul class="fits">${l.slice(0, view[key] ? 99 : FEW).map(o => `<li>${Icons(o.x.t, o.x.t)}<div>${go(o.x.i)} <small>${esc(o.x.t)}</small><p>${o.why.map(y => `${esc(said(y.w))} from ${links(`${o.x.i}:${y.w}`, y.by)}`).join(". ")}</p></div></li>`).join("")}</ul>${l.length > FEW ? `<button class="link" data-more="${key}">${view[key] ? "Show fewer" : `Show all ${l.length}`}</button>` : ""}` : "";
    return K.folding("pairs", "What goes well together", head, () => `
      ${m.works.length ? `<h4>Works together in this build</h4><ul>${m.works.map(o => `<li>${go(o.x.i)}: ${esc(said(o.w))} from ${links(`${o.x.i}:${o.w}`, o.by)}</li>`).join("")}</ul>` : ""}
      ${m.idle.length ? `<h4>Not used</h4><ul>${m.idle.map(o => `<li>${go(o.x.i)} needs ${esc(said(o.w))}, and nothing in this build causes it. Along for the ride.${cause(o.w)}</li>`).join("")}</ul>` : ""}
      ${caps.length ? `<h4>Over the limit</h4><ul>${caps.map(c => `<li>${esc(c.name)}: this build has ${num(c.have)}${c.unit}, and the game stops at ${num(c.cap)}${c.unit}.</li>`).join("")}</ul>` : ""}
      ${group("Would fit, and you have it", m.fits.filter(o => has(o.x.i)), "fitshave")}${group("Would fit, and you still need it", m.fits.filter(o => !has(o.x.i)), "fitsneed")}
      <p class="note">This matches what your items cause with what others need. It explains pairs and does not claim a best build. Teammates can cause things too.</p>`, "pairs");
  }

  // ---------- a link of the loadout calculator ----------
  const letters = t => K.plain(t).replace(/\bmark 1\b/g, "mark i").replace(/\bmark 2\b/g, "mark ii").replace(/[^a-z0-9]/g, "");
  let names = null;
  /** Reads https://cowaii.io/Remnant2/Calculator?... Each part of the link is a list of names in a fixed order. Nothing is fetched. */
  function readLink(text) {
    let u; try { u = new URL(text.trim()); } catch { throw new Error("That is not a link."); }
    if (!/^(www\.)?cowaii\.io$/i.test(u.hostname) || !/^\/Remnant2\/Calculator\/?$/i.test(u.pathname)) throw new Error("That is not a link of the loadout calculator. It starts with cowaii.io/Remnant2/Calculator.");
    if (u.search.length > 6000) throw new Error("That link is too long.");
    names ||= [...items, ...extras].flatMap(x => allNames(x).map(n => [letters(n), x])).reduce((m, [n, x]) => m.set(n, [...(m.get(n) || []), x]), new Map());
    const b = K.empty(), lost = [], part = k => (u.searchParams.get(k) || "").split(",").slice(0, 40).map(t => t.trim());
    const put = (keys, list) => keys.forEach((k, n) => { const t = list[n]; if (!t || !k) return; const x = (names.get(letters(t)) || []).find(x => K.fitsIn(b, k, x)); if (x) b.slots[k] = x.i; else lost.push(t); });
    const gun = (k, [w, mut, mod]) => { put([k], [w]); put([`${k}mut`], [mut]); if (mod && k !== "melee" && !K.builtIn(b.slots[k])) put([`${k}mod`], [mod]); };
    const many = (k, n) => Array.from({ length: n }, (_, i) => k + (i + 1));
    put(["arch1", "arch2", "skill1", "skill2"], part("archetype")); put(ARMOR, part("armor")); put(["amulet", ...many("ring", 4)], part("accessory")); put(["relic"], part("relic"));
    gun("long", part("primary")); gun("melee", part("melee")); gun("hand", part("secondary"));
    put([...many("fragment", 3), ...many("bonus", 5), "legendary"], part("prism")); put([...many("conc", 7), ...many("cons", 4)], part("consumable"));
    for (const t of part("trait")) { const m = t.match(/^(.*?)\s*(\d{1,2})$/), x = m && (names.get(letters(m[1])) || []).find(x => x.t === "Trait"); if (x) { if (+m[2] > 0) b.traits[x.i] = Math.min(10, +m[2]); } else if (t) lost.push(t); }
    K.neat(b); if (!Object.keys(b.slots).length && !Object.keys(b.traits).length) throw new Error("There is no build in that link.");
    return { b, lost };
  }

  return {
    readLink, bestArmor, closest, rows, match, take(json) { pairs = json; },
    draw(n, b) {
      const others = K.sorted().filter(k => k !== n); if (view.versus && !others.includes(view.versus)) view.versus = "";
      $("btools").innerHTML = `${others.length ? `<label>Compare with <select id="versus"><option value="">nothing</option>${others.map(k => `<option value="${esc(k)}"${k === view.versus ? " selected" : ""}>${esc(k)}</option>`).join("")}</select></label>` : ""}<button id="barmor">Best armor for a weight</button>`;
      $("bcompare").innerHTML = compare(n, b) + mine(b); $("bpairs").innerHTML = together_(b);
    },
    start() {
      $("btools").onchange = e => { if (e.target.id === "versus") { set({ versus: e.target.value }); $("versus").focus(); } };
      $("btools").onclick = e => { if (e.target.id !== "barmor") return; $("armlimit").innerHTML = ""; $("armmax").value = ""; $("armgoal").innerHTML = GOALS.map(([k, t]) => `<option value="${k}">${t}</option>`).join(""); drawArmor(); $("armory").showModal(); };
      for (const k of ["armlimit", "armmax", "armgoal", "armown"]) $(k).onchange = drawArmor;
      $("armno").onclick = () => $("armory").close();
      $("armuse").onclick = () => { const b = K.now(); for (const k of ARMOR) b.slots[k] = found.b.slots[k]; K.neat(b); $("armory").close(); K.save(); K.say("The armor is in the build."); };
      $("bcompare").addEventListener("click", e => { if (e.target.id === "bmine") copyMine(); });
      $("bpairs").addEventListener("click", e => { const k = e.target.dataset.more; if (k) set({ [k]: !view[k] }); });
      $("blink").onclick = () => { $("linktext").value = ""; $("linksay").textContent = ""; $("linker").showModal(); $("linktext").focus(); }; $("linkno").onclick = () => $("linker").close();
      $("linkform").onsubmit = async e => {
        e.preventDefault(); let r; try { r = readLink($("linktext").value); } catch (x) { $("linksay").textContent = x.message; return; }
        $("linker").close(); const n = await K.nameIt(["arch1", "arch2"].map(k => byId[r.b.slots[k]]?.n).filter(Boolean).join(", ")); if (!n) return;
        if (K.own(n) && !await ask("Replace this build?", `<p>You already have <b>${esc(n)}</b>. The one from the link takes its place.</p>`, "Replace")) return;
        marks.builds[n] = r.b; Object.assign(view, { pick: n, btag: "" }); K.save(); K.say(`Imported ${n}.${r.lost.length ? ` Not found: ${r.lost.join(", ")}.` : ""} The link does not say which prism it is, so pick that yourself.`);
      };
    },
  };
})();
