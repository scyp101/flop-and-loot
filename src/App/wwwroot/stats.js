"use strict";
// The numbers of a build, worked out the way the game's own stats page does it. The rules were checked against that page.
// Every number comes from stats.json and can be changed by the player: changes are kept apart, as { path: number }.
const Stats = (() => {
  // key: [name, unit, place in the game's list]. No place means the game does not list it.
  const NAMES = {
    bleed: ["Bleed Resistance", "", 1], fire: ["Fire Resistance", "", 1], shock: ["Shock Resistance", "", 1], toxin: ["Toxin Resistance", "", 1], blight: ["Blight Resistance", "", 1],
    hp: ["Health", "", 1], st: ["Stamina", "", 1], armor: ["Armor", "", 1], weight: ["Weight", "", 1],
    ghr: ["Grey Health Regeneration", "/s", 1], stregen: ["Stamina Regeneration", "/s", 1], stcost: ["Stamina Cost", "%", 1], dr: ["Damage Reduction", "%", 1], armordr: ["Armor Damage Reduction", "%", 1], totaldr: ["Total Damage Reduction", "%", 1],
    modregen: ["Mod Power Regeneration", "/s", 2], modcost: ["Mod Power Requirement", "%", 2], cdr: ["Skill Cooldown", "%", 2], modgen: ["Mod Power Generation", "%", 2], firerate: ["Fire Rate", "%", 2], critdmg: ["Critical Damage", "%", 2], ranged: ["Ranged Damage", "%", 2], melee: ["Melee Damage", "%", 2], dmg: ["All Damage", "%", 2], elem: ["Elemental Damage", "%", 2], moddmg: ["Mod Damage", "%", 2], skilldmg: ["Skill Damage", "%", 2], weak: ["Weakspot Damage", "%", 2],
    crit: ["Critical Chance", "%", 2], rangedcrit: ["Ranged Critical Chance", "%", 2], meleecrit: ["Melee Critical Chance", "%", 2], modcrit: ["Mod Critical Chance", "%", 2], skillcrit: ["Skill Critical Chance", "%", 2],
    reload: ["Reload Speed", "%", 2], move: ["Movement Speed", "%", 2], revive: ["Revive Speed", "%", 2], cast: ["Cast Speed", "%", 2], aoe: ["AOE Size", "%", 2], aura: ["Aura Range", "%", 2], xp: ["Experience", "%", 2], usespeed: ["Relic Use Speed", "%", 2], shield: ["Shield Amount", "%", 2], moddur: ["Mod Duration", "%", 2], spread: ["Weapon Spread", "%", 2], recoil: ["Weapon Recoil", "%", 2], heat: ["Heat Generation", "%", 2], threshold: ["Dodge Weight Threshold", "", 2],
    meleespd: ["Melee Speed", "%"], expl: ["Explosive Damage", "%"], status: ["Status Damage", "%"], statusdur: ["Status Duration", "%"],
    meleegen: ["Mod Power from Melee", "%"], hr: ["Health Regeneration", "/s"], heal: ["Healing Effectiveness", "%"], relicheal: ["Relic Healing", "%"], lifesteal: ["Lifesteal", "%"], leech: ["Lifesteal Efficacy", "%"], greyconv: ["Grey Health Conversion", "%"],
    charge: ["Firearm Charge Speed", "%"], swap: ["Firearm Swap Speed", "%"], proj: ["Projectile Speed", "%"], range: ["Ideal Range", " m"], rangep: ["Ideal Range", "%"], ammo: ["Ammo Reserves", "%"], aimmove: ["Movement Speed while aiming", "%"], evspeed: ["Evade Speed", "%"], evdist: ["Evade Distance", "%"], evwin: ["Evade Window", "%"],
    consdur: ["Consumable Duration", "%"], skilldur: ["Skill Duration", "%"], shielddur: ["Shield Duration", "%"], bulwark: ["BULWARK", " stacks"], stagger: ["Stagger Damage", "%"],
    carrymove: ["Movement Speed while carrying a heavy weapon", "%"], carryspeed: ["Evade Speed while carrying a heavy weapon", "%"], carrydist: ["Evade Distance while carrying a heavy weapon", "%"],
  };
  // Numbers that go into another one of the list above.
  const PARTS = { armorf: "Armor", armorp: "Armor in %", hpp: "Health in %", stp: "Stamina in %", hpcap: "Maximum Health lost in %", weightp: "Weight in %", stpen: "Stamina penalty of the weight class in %", allres: "All resistances", elemres: "Fire, Shock and Toxin Resistance", bulwmax: "Most BULWARK stacks", cdrx: "Skill Cooldown, after all other reductions, in %" };
  const PER = { class: "per weight class above Light", light: "in the Light weight class", conc: "per active concoction", bulw: "per BULWARK stack", bulwdr: "per 1% damage reduction from BULWARK", empty: "per empty armor slot", burden: "per Burden ring", weight: "per 1 weight", w5: "per 5 weight", fly: "at 0 weight, falling to nothing at 50", drt: "per 1% total damage reduction", dr5: "per 5% total damage reduction", comp: "while your companion is out" };
  const CLASSES = ["Light", "Medium", "Heavy", "Ultra"], ARMOR = ["armor", "weight", "bleed", "fire", "shock", "toxin", "blight"], CORE = ["Trait_Vigor", "Trait_Endurance", "Trait_Spirit", "Trait_Expertise"];
  const TOP = 31, BONUS = 10;                                                 // the highest level of a fragment and of a prism bonus
  let raw = null, D = null, own = {};

  // ---------- numbers and changes to them ----------
  const named = ([stat, , per]) => `~${stat}/${typeof per === "string" ? per : ""}`;
  /** One step into the numbers. "~stat/per" finds an entry by what it is, so a change stays with its stat when a new version sorts the list differently. */
  const step = (p, k) => k[0] === "~" ? Array.isArray(p) ? p.find(a => named(a) === k) : undefined : p && Object.hasOwn(p, k) ? p[k] : undefined;
  const at = (o, path) => path.split("|").reduce(step, o);
  /** Puts the player's own numbers over the ones that came with the app. Paths that no longer exist are dropped. */
  function apply() {
    D = structuredClone(raw); own = {};
    for (const [path, v] of Object.entries(mem("numbers") || {})) {
      const keys = path.split("|"), last = keys.pop(), box = keys.reduce(step, D);
      if (box && Object.hasOwn(box, last) && typeof box[last] === "number" && Number.isFinite(v)) { box[last] = v; own[path] = v; }
    }
  }
  const base = k => D.base[k][0];

  // ---------- levels ----------
  /** How far a fragment has come at a level: the game uses a curve and not a straight line. */
  function curve(t) {
    if (t <= 0 || t >= 1) return Math.max(0, Math.min(1, t));
    const a = Math.atan(.6837475), b = Math.atan(2.4205856), p = [Math.cos(a) * .20159891, Math.sin(a) * .20159891], q = [1 - Math.cos(b) * .7202413, 1 - Math.sin(b) * .7202413];
    const f = (i, u) => 3 * (1 - u) ** 2 * u * p[i] + 3 * (1 - u) * u * u * q[i] + u ** 3;
    let lo = 0, hi = 1; for (let n = 0; n < 50; n++) { const m = (lo + hi) / 2; if (f(0, m) < t) lo = m; else hi = m; }
    return f(1, lo);
  }
  const fragment = (i, level) => { const [, min, max, top] = D.frag[i]; return level >= TOP ? top : min + curve(level / TOP) * (max - min); };
  const levelOf = (b, key) => b.lv?.[key] || (key.startsWith("bonus") ? BONUS : TOP), most = key => key.startsWith("bonus") ? BONUS : TOP;
  const levelled = key => /^(fragment|bonus)\d$/.test(key);
  /** Trait levels with the points that the archetypes give: core traits from the first one, and each archetype's own trait at 10. */
  function traitsOf(b) {
    const out = { ...b.traits }, first = D.arch[b.slots.arch1], up = (i, n) => { if (byId[i]) out[i] = Math.max(out[i] || 0, n); };
    for (const [i, n] of Object.entries(first?.core || {})) up(i, n);
    for (const k of ["arch1", "arch2"]) if (D.arch[b.slots[k]]) up(D.arch[b.slots[k]].own, 10);
    if (byId[b.slots.legendary]?.n === "Traitor") for (const i of CORE) up(i, 10);
    return out;
  }
  /** Every perk that works. The prime perk of the second archetype needs Prime Time. */
  function perksOf(b) {
    const out = []; for (const k of ["arch1", "arch2"]) { const n = byId[b.slots[k]]?.n; if (n) out.push(...extras.filter(x => x.t === "Perk" && x.h.includes(` perk of the ${n}.`) && (k === "arch1" || !x.h.startsWith("Prime") || byId[b.slots.legendary]?.n === "Prime Time"))); }
    return out;
  }

  // ---------- the sum ----------
  /** on: ids of effects that count as active, on top of what always works. */
  function compute(b, on = []) {
    const s = b.slots, adds = [], worn = [], gift = Object.values(s).includes("Amulet_GiftOfTheUnbound");
    const give = (from, list, times = 1, note = "") => { for (const [stat, v, per, bad] of list) if (!(bad && gift)) adds.push({ from, stat, v: v * times, per: per || "", note }); };
    for (const [key, i] of Object.entries(s)) {
      const x = byId[i]; if (!x || /^(arch|long$|hand$|melee$)/.test(key)) continue;
      if (levelled(key) && D.frag[i]) {
        const level = levelOf(b, key), up = key.startsWith("bonus") ? Math.floor(TOP * (level - 1) / 9 + .5) : level;
        give(x.n, [[D.frag[i][0], fragment(i, up)]], 1, `level ${level}`); continue;
      }
      if (levelled(key) && D.fusion[i]) { const level = levelOf(b, key); give(x.n, D.fusion[i].map(([stat, first, more]) => [stat, first + more * (level - 1)]), 1, `level ${level}`); continue; }
      if (D.armor[i]) { D.armor[i].forEach((v, n) => v && adds.push({ from: x.n, stat: ["armorf", "armorweight", ...ARMOR.slice(2)][n], v, per: "", note: "" })); continue; }
      worn.push(x); if (D.items[i]) give(x.n, D.items[i][1]);
    }
    for (const x of perksOf(b)) { worn.push(x); if (D.items[x.i]) give(x.n, D.items[x.i][1]); }
    const traits = traitsOf(b);
    for (const [i, n] of Object.entries(traits)) if (byId[i]) { if (D.items[i]) give(byId[i].n, D.items[i][1], n, `level ${n}`); if (!D.items[i] || D.items[i][0] !== "=") worn.push(byId[i]); }

    for (const x of worn) if (on.includes(x.i) && D.active[x.i]) give(x.n, D.active[x.i][0], 1, D.active[x.i][1]);

    const is = { "": 1, comp: 1, conc: Object.keys(s).filter(k => /^conc\d/.test(k)).length, empty: ["helmet", "torso", "legs", "gloves"].filter(k => !s[k]).length, burden: Math.min(4, Object.values(s).filter(i => /^Ring_BurdenOf/.test(i)).length) };
    const part = a => a.v * (is[a.per] ?? 0), sum = (...stats) => adds.filter(a => stats.includes(a.stat)).reduce((t, a) => t + part(a), 0), three = n => Math.round(n * 1000) / 1000;
    // Weight comes first: the weight class decides other numbers.
    const weight = Math.max(0, sum("armorweight", "weight") * (1 + sum("weightp") / 100)), threshold = sum("threshold"), over = three(weight - threshold);
    const cls = over <= base("medium") ? 0 : over <= base("heavy") ? 1 : over <= base("ultra") ? 2 : 3, pen = cls ? base(`pen${cls}`) : 0;
    Object.assign(is, { class: cls, light: cls ? 0 : 1, weight, w5: Math.floor(weight / 5), fly: Math.max(0, 1 - weight / 50) });
    const stacks = Math.min(sum("bulwark"), base("bulwmax") + sum("bulwmax")), bulw = stacks > 0 ? base("bulwa") * stacks - base("bulwb") * stacks ** 2 : 0;
    Object.assign(is, { bulw: stacks, bulwdr: bulw });
    const armor = sum("armorf") * (1 + sum("armorp") / 100), armordr = armor > 0 ? armor / (armor + base("armorhalf")) : 0, dr = sum("dr") + bulw, tenth = n => Math.round(n * 10 + 1e-9) / 1000;   // the game works with the two parts as it shows them
    const total = Math.min(base("drcap"), (1 - (1 - tenth(armordr * 100)) * (1 - tenth(dr))) * 100);
    Object.assign(is, { drt: Math.max(0, total), dr5: Math.max(0, Math.floor(total / 5)) });

    const start = (from, v) => ({ from, v }), from = (...stats) => adds.filter(a => stats.includes(a.stat) && part(a)).map(a => ({ from: a.from, v: part(a), stat: a.stat, note: [a.note, a.per && `${short(a.v)} ${PER[a.per]}`].filter(Boolean).join(", ") }));
    const out = {}, put = (key, value, sources) => { out[key] = { value, sources }; };
    put("hp", (base("hp") + sum("hp")) * (1 + sum("hpp") / 100) * (1 - sum("hpcap") / 100), [start("Without gear", base("hp")), ...from("hp", "hpp", "hpcap")]);
    put("st", (base("st") + sum("st")) * (1 + sum("stp") / 100), [start("Without gear", base("st")), ...from("st", "stp")]);
    put("armor", armor, from("armorf", "armorp")); put("weight", weight, from("armorweight", "weight", "weightp"));
    for (const k of ["bleed", "fire", "shock", "toxin", "blight"]) { const l = [k, "allres", ...(["fire", "shock", "toxin"].includes(k) ? ["elemres"] : [])]; put(k, sum(...l), from(...l)); }
    put("ghr", base("ghr") + sum("ghr"), [start("Without gear", base("ghr")), ...from("ghr")]); put("stregen", base("stregen") + sum("stregen"), [start("Without gear", base("stregen")), ...from("stregen")]);
    put("stcost", Math.max(-100, pen * (1 + sum("stpen") / 100) + sum("stcost")), [...(pen ? [start(`Weight class ${CLASSES[cls]}`, pen)] : []), ...from("stpen", "stcost")]);
    put("dr", dr, [...from("dr"), ...(bulw ? [start(`${short(stacks)} stacks of BULWARK`, bulw)] : [])]); put("armordr", armordr * 100, [start("From your Armor", armordr * 100)]); put("totaldr", total, [start("Armor Damage Reduction", armordr * 100), start("Damage Reduction", dr)]);
    put("cdr", (1 + Math.max(-base("cdrcap"), sum("cdr")) / 100) * (100 + sum("cdrx")) - 100, from("cdr", "cdrx")); put("move", Math.min(base("movecap"), sum("move")), from("move")); put("critdmg", base("critdmg") + sum("critdmg"), [start("Without gear", base("critdmg")), ...from("critdmg")]);
    put("bulwark", stacks, from("bulwark", "bulwmax")); put("aimmove", Math.min(base("movecap"), sum("aimmove")), from("aimmove"));
    put("statusdur", (adds.filter(a => a.stat === "statusdur").reduce((t, a) => t * (1 + part(a) / 100), 1) - 1) * 100, from("statusdur"));   // these multiply
    for (const k in NAMES) if (!out[k]) put(k, sum(k), from(k));

    // Items without a line in stats.txt work only at certain moments. "+" and "*" items have a lasting effect that is no number.
    const kind = x => D.items[x.i]?.[0] ?? (x.t === "Trait" ? "*" : "~"), text = x => x.e && !(x.t === "Relic fragment" || x.t === "Prism" || x.t === "Prism fusion");
    const over_ = [["Skill Cooldown", -sum("cdr"), base("cdrcap"), "%"], ["Movement Speed", sum("move"), base("movecap"), "%"], ["Total Damage Reduction", (1 - (1 - tenth(armordr * 100)) * (1 - tenth(dr))) * 100, base("drcap"), "%"], ["BULWARK", sum("bulwark"), base("bulwmax") + sum("bulwmax"), " stacks"]];
    const caps = over_.filter(([, have, cap]) => have > cap + .05).map(([name, have, cap, unit]) => ({ name, have, cap, unit }));
    return { out, caps, worn, cls: CLASSES[cls], over, threshold, tier: cls, pen: pen * (1 + sum("stpen") / 100), always: worn.filter(x => text(x) && "+*".includes(kind(x))), when: worn.filter(x => text(x) && kind(x) === "~"), traits };
  }
  const short = n => String(+(+n).toFixed(2)), show = n => String(+(+n).toFixed(1));

  // ---------- the panel in a build ----------
  const opened = new Set();                                                   // rows that show their sources
  const PLAIN = new Set(["hp", "st", "armor", "weight", "bleed", "fire", "shock", "toxin", "blight", "ghr", "stregen", "threshold", "armordr", "totaldr", "bulwark"]);
  const value = (key, n) => `${!PLAIN.has(key) && +show(n) > 0 ? "+" : ""}${show(n)}${NAMES[key][1]}`;
  function line(key, o) {
    const [name] = NAMES[key], src = o.sources, sub = a => a.stat && PARTS[a.stat] && a.stat.endsWith("p") ? "%" : "";
    if (!src.length) return `<div class="stat"><span>${esc(name)}</span><b>${esc(value(key, o.value))}</b></div>`;
    return `<details class="stat" data-stat="${key}"${opened.has(key) ? " open" : ""}><summary><span>${CHEVRON}${esc(name)}</span><b>${esc(value(key, o.value))}</b></summary><ul>${src.map(a => `<li><span>${esc(a.from)}${a.note ? ` <small>${esc(a.note)}</small>` : ""}</span><i>${a.v > 0 ? "+" : ""}${esc(short(a.v))}${sub(a)}</i></li>`).join("")}</ul></details>`;
  }
  // ---------- the main numbers, above the slots ----------
  const MAIN = [["hp", "Health"], ["st", "Stamina"], ["armor", "Armor"], ["totaldr", "Total damage reduction"], ["bleed", "Bleed"], ["fire", "Fire"], ["shock", "Shock"], ["toxin", "Toxin"], ["blight", "Blight"]], DODGE = ["Fast dodge", "Normal dodge", "Slow dodge", "You flop instead of dodging"];
  /** Weight with the four classes in color. The limits move with items such as Strong Back. */
  function weightBar(r) {
    const w = r.out.weight.value, limits = ["medium", "heavy", "ultra"].map(k => Math.max(0, base(k) + r.threshold)), end = Math.max(limits[2] + 25, w * 1.04), at = n => `${+(100 * n / end).toFixed(2)}%`;
    const next = limits[r.tier], below = limits[r.tier - 1], cost = r.pen ? `stamina cost +${show(r.pen)}%` : "no extra stamina cost";
    const text = `${DODGE[r.tier]}, ${cost}.${[" Barely dressed, hard to hit.", " The sensible shoes of armor.", " You roll like a fridge down the stairs.", " We named an app after this."][r.tier]}${next !== undefined ? ` ${show(next - w + .1)} more makes you ${CLASSES[r.tier + 1]}.` : ""}${r.tier ? ` ${show(Math.max(.1, w - below))} less makes you ${CLASSES[r.tier - 1]}.` : ""}`;
    return `<section class="weight"><h3>${Icons("weight")}Weight <b>${show(w)}, ${CLASSES[r.tier]}</b></h3><div class="wbar" aria-hidden="true">${CLASSES.map((c, n) => `<i class="w${n}" style="left:${at(limits[n - 1] || 0)};right:${n < 3 ? `calc(100% - ${at(limits[n])})` : 0}"><span>${c}</span></i>`).join("")}<u style="left:${at(w)}"></u></div><p>${text}</p></section>`;
  }
  function main(b) {
    const r = compute(b), on = active(b), a = on.length ? compute(b, on) : r, big = (x, k) => `${show(x.out[k].value)}${k === "totaldr" ? "%" : ""}`;
    return `<dl class="facts-line mains">${MAIN.map(([k, t]) => `<div class="main-n"><dt>${Icons(k)}${t}</dt><dd>${big(r, k)}${big(a, k) !== big(r, k) ? ` <em>${big(a, k)} active</em>` : ""}</dd></div>`).join("")}</dl>${weightBar(r)}`;
  }
  // ---------- comparing two builds ----------
  const LESS = new Set(["weight", "stcost", "cdr", "modcost", "spread", "recoil", "heat"]);     // here a lower number is the better one
  /** Every number that differs between two results of compute: [{ key, name, a, b, up }]. up: b is better than a. */
  const diff = (r, q) => Object.keys(NAMES).filter(k => show(r.out[k].value) !== show(q.out[k].value)).map(k => ({ key: k, name: NAMES[k][0], a: value(k, r.out[k].value), b: value(k, q.out[k].value), d: q.out[k].value - r.out[k].value, up: q.out[k].value > r.out[k].value !== LESS.has(k) }));
  /** "Health +20, Weight -3": the changes that matter most, for a list. */
  function brief(r, q, most = 4) {
    const l = diff(r, q).filter(x => x.key !== "armordr" && x.key !== "stcost" || Math.abs(x.d) >= 5).sort((a, b) => ["totaldr", "hp", "armor", "weight"].includes(b.key) - ["totaldr", "hp", "armor", "weight"].includes(a.key)), c = r.cls !== q.cls ? [`${q.cls} weight`] : [];
    return [...l.slice(0, most).map(x => `<i class="${x.up ? "up" : "down"}">${esc(x.name)} ${x.d > 0 ? "+" : "\u2212"}${show(Math.abs(x.d))}${/%/.test(NAMES[x.key][1]) ? "%" : ""}</i>`), ...(l.length > most ? [`${l.length - most} more`] : []), ...c].join(", ");
  }
  const adds = i => D.active[i][0].map(([k, v]) => `${NAMES[k]?.[0] || PARTS[k]} ${v > 0 ? "+" : "\u2212"}${short(Math.abs(v))}${NAMES[k]?.[1] || ""}`).join(", ");
  const effect = (x, on) => `<li><b>${Icons(x.t)}${go(x.i)}</b><p>${esc(x.e)}</p>${on && D.active[x.i] ? `<label class="switch small act"><input type="checkbox" data-on="${esc(x.i)}"${on.includes(x.i) ? " checked" : ""}><span>${esc(adds(x.i))}<small>${esc(D.active[x.i][1])}</small></span></label>` : ""}</li>`;
  /** The effects of a build that are switched on and that it still wears. */
  const active = b => (b.on || []).filter(i => D.active[i]);
  /** The switches for effects that need a trigger, and what the numbers become with them. */
  function whenActive(b, r) {
    if (!r.when.length && !r.worn.some(x => D.active[x.i])) return "";
    const can = r.worn.filter(x => D.active[x.i]), list = [...new Set([...can, ...r.when])], on = active(b).filter(i => can.some(x => x.i === i)), d = on.length ? diff(r, compute(b, on)) : [];
    return Builds.kit.folding("active", "When active", `${list.length} bonus${list.length === 1 ? "" : "es"} that need${list.length === 1 ? "s" : ""} something to happen first${on.length ? `, ${on.length} ticked` : ""}`, () => `<p class="note">These need something to happen first, so they are not in the numbers above. Tick one to see your numbers while it is active, at the most stacks. HASTE, SHIELD and mutators are not counted.</p>${can.length ? `<div class="do left"><button data-allon="1"${on.length === can.length ? " disabled" : ""}>Tick all ${can.length}</button><button data-allon=""${on.length ? "" : " disabled"}>Untick all</button></div>` : ""}
      ${on.length ? `<table class="cmp"><thead><tr><th></th><th>Always</th><th>With the ${on.length} ticked</th></tr></thead><tbody>${d.map(x => `<tr><td>${esc(x.name)}</td><td>${esc(x.a)}</td><td class="${x.up ? "up" : ""}">${esc(x.b)}</td></tr>`).join("") || '<tr><td colspan="3">No change. Something is at its limit already.</td></tr>'}</tbody></table>` : ""}<ul>${list.map(x => effect(x, on)).join("")}</ul>`, "fx");
  }
  const listOf = (key, title, note, list) => list.length ? Builds.kit.folding(key, title, `${list.length}`, () => `<p class="note">${note}</p><ul>${list.map(x => effect(x)).join("")}</ul>`, "fx") : "";
  function draw(b) {
    const r = compute(b), changed = Object.keys(own).length, rows = n => Object.keys(NAMES).filter(k => NAMES[k][2] === n && (n === 1 || +show(r.out[k].value))).map(k => line(k, r.out[k])).join("");
    const other = rows(undefined), low = ["fragment1", "fragment2", "fragment3", "bonus1", "bonus2", "bonus3", "bonus4", "bonus5"].some(k => b.slots[k] && !b.lv?.[k]);
    return `<div class="bhead"><div><h2>Numbers of this build</h2><p class="note">Still being tested. So far they matched the stats page of the game for the builds we compared, but there are many more items. Trust the game when it shows something else. Only what always works is counted. Archetypes count as level 10${low ? ", and prism bonuses and fragments as their highest level unless you set one in their slot" : ""}.</p></div><div class="do"><button id="numopen">Edit the numbers${changed ? ` (${changed} changed)` : ""}</button></div></div>
      <details class="allnums" data-part="nums"${Builds.kit.isOpen("nums") ? " open" : ""}><summary>${CHEVRON}All numbers <small>in the order of the stats page in the game. Press a number to see where it comes from</small></summary><div class="stats"><section class="slots"><h3>Character <small>${esc(r.cls)} weight class</small></h3>${rows(1)}</section><section class="slots"><h3>Damage and more</h3>${rows(2)}</section>${other ? `<section class="slots"><h3>Also always on <small>not seen on the game's page</small></h3>${other}</section>` : ""}</div></details>
      ${listOf("always", "Always on, without a number", "These work all the time, but the stats page has no line for them.", r.always)}${whenActive(b, r)}`;
  }

  // ---------- the dialog with all numbers ----------
  const ROOT = { base: "Rules of the game", trait: "Traits, per level", core: "Trait points from archetypes", items: "Items and perks", armor: "Armor", frag: "Relic fragments", fusion: "Prism fusions" }, LIMIT = 150;
  let table = null;
  const partName = k => NAMES[k]?.[0] || PARTS[k] || k, unit = k => (NAMES[k]?.[1] || "").trim();
  /** One row for every number that can be changed: [group, path, name, what it is]. */
  function rowsOf() {
    if (table) return table; const out = [], n = i => byId[i]?.n || i;
    for (const k in raw.base) out.push(["base", `base|${k}|0`, raw.base[k][1], ""]);
    for (const [i, [, l]] of Object.entries(raw.items)) l.forEach(([k, , per], j) => out.push([byId[i].t === "Trait" ? "trait" : "items", `items|${i}|1|${named(l[j])}|1`, n(i), `${partName(k)}${unit(k) ? ` in ${unit(k)}` : ""}${per ? `, ${PER[per]}` : ""}`]));
    for (const [i, o] of Object.entries(raw.arch)) for (const t in o.core) out.push(["core", `arch|${i}|core|${t}`, n(i), `${n(t)}, as first archetype`]);
    for (const [i, l] of Object.entries(raw.armor)) l.forEach((_, j) => out.push(["armor", `armor|${i}|${j}`, n(i), NAMES[ARMOR[j]][0]]));
    for (const [i, l] of Object.entries(raw.frag)) ["at level 0", "just before the highest level", "at the highest level"].forEach((t, j) => out.push(["frag", `frag|${i}|${j + 1}`, n(i), `${partName(l[0])} ${t}`]));
    for (const [i, l] of Object.entries(raw.fusion)) l.forEach(([k]) => ["at level 1", "for every level more"].forEach((t, j) => out.push(["fusion", `fusion|${i}|~${k}/|${j + 1}`, n(i), `${partName(k)} ${t}`])));
    return table = out;
  }
  function drawNumbers() {
    const words = $("numq").value.toLowerCase().split(/\s+/).filter(Boolean), g = $("numgroup").value;
    const list = rowsOf().filter(([k, p, a, t]) => (g === "changed" ? p in own : words.length && !g || k === (g || "base")) && words.every(w => `${a} ${t} ${byId[p.split("|")[1]]?.find || ""}`.toLowerCase().includes(w)));
    $("numrows").innerHTML = list.slice(0, wide.has("nums") ? list.length : LIMIT).map(([, p, a, t]) => `<label class="num${p in own ? " changed" : ""}"><span><b>${esc(a)}</b>${t ? `<small>${esc(t)}</small>` : ""}${p in own ? `<small class="was">Came as ${esc(at(raw, p))}</small>` : ""}</span><input type="number" step="any" data-num="${esc(p)}" value="${esc(at(D, p))}"><button type="button" class="gone" data-back="${esc(p)}" title="Back to ${esc(at(raw, p))}" aria-label="Reset ${esc(a)}"${p in own ? "" : " disabled"}>&#8634;</button></label>`).join("") + (list.length > LIMIT && !wide.has("nums") ? `<p class="note"><button type="button" class="link" data-allnums="1">Show the other ${list.length - LIMIT}</button></p>` : "") || `<p class="note">${g === "changed" ? "You have not changed any number." : "Nothing matches."}</p>`;
    $("numreset").disabled = !Object.keys(own).length; $("numreset").textContent = `Reset all${Object.keys(own).length ? ` (${Object.keys(own).length})` : ""}`;
  }
  /** Saves a build after a tick, and keeps the page and the focus where they are. */
  const keep = i => { const y = $("page").scrollTop; Builds.kit.save(); $("page").scrollTop = y; if (i) $("bstats").querySelector(`[data-on="${CSS.escape(i)}"]`)?.focus({ preventScroll: true }); };
  const change = f => { const o = { ...own }; f(o); mem("numbers", o); apply(); window.draw(); };
  return {
    compute, draw, main, diff, active, brief, base, CLASSES, levelOf, levelled, most, traitsOf, get data() { return D; },
    take(json) { raw = json; apply(); },
    start() {
      $("numgroup").innerHTML = `<option value="">${ROOT.base}, or search all</option>` + Object.entries(ROOT).filter(([k]) => k !== "base").map(([k, t]) => `<option value="${k}">${t}</option>`).join("") + '<option value="changed">Only what I changed</option>';
      $("bstats").addEventListener("click", e => { if (e.target.id === "numopen") { $("numq").value = ""; $("numgroup").value = ""; wide.delete("nums"); drawNumbers(); $("numbers").showModal(); $("numrows").scrollTop = 0; } });
      $("bstats").addEventListener("toggle", e => { const k = e.target.dataset?.stat; if (k) opened[e.target.open ? "add" : "delete"](k); }, true);
      $("bstats").addEventListener("change", e => { const i = e.target.dataset?.on; if (!i) return; const b = Builds.kit.now(), l = active(b).filter(x => x !== i); if (e.target.checked) l.push(i); if (l.length) b.on = l; else delete b.on; keep(i); });
      $("bstats").addEventListener("click", e => { const k = e.target.dataset?.allon; if (k === undefined) return; const b = Builds.kit.now(); if (k) b.on = compute(b).worn.filter(x => D.active[x.i]).map(x => x.i); else delete b.on; keep(); });
      $("numq").oninput = $("numgroup").onchange = () => { drawNumbers(); $("numrows").scrollTop = 0; };
      $("numrows").onchange = e => {
        const p = e.target.dataset.num, v = e.target.valueAsNumber; if (!p) return;
        const bad = !Number.isFinite(v) || Math.abs(v) > 1e5; if (bad) { e.target.value = at(D, p); return; }
        change(o => { if (v === at(raw, p)) delete o[p]; else o[p] = v; });
        const row = e.target.closest(".num"), on = p in own; row.classList.toggle("changed", on); row.querySelector(".gone").disabled = !on; row.querySelector(".was")?.remove();
        if (on) row.querySelector("span").insertAdjacentHTML("beforeend", `<small class="was">Came as ${esc(at(raw, p))}</small>`);
        $("numreset").disabled = !Object.keys(own).length; $("numreset").textContent = `Reset all${Object.keys(own).length ? ` (${Object.keys(own).length})` : ""}`;
      };
      $("numrows").onclick = e => { if (e.target.dataset.allnums) { wide.add("nums"); return drawNumbers(); } const p = e.target.closest("[data-back]")?.dataset.back; if (p) { e.preventDefault(); change(o => { delete o[p]; }); drawNumbers(); } };
      $("numreset").onclick = async () => { if (await ask("Reset all numbers?", "<p>Every number goes back to what came with the app.</p>", "Reset all")) { change(o => { for (const k in o) delete o[k]; }); drawNumbers(); } };
      $("numclose").onclick = () => $("numbers").close();
    },
  };
})();
