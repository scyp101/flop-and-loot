"use strict";
// The guide: Locations (areas and quest items) and Vendors (vendors and people), from guide.json. Also tells the map what is in an area.
const Guide = (() => {
  let G = { areas: [], vendors: [], people: [], quest: [] }, places = new Map(), stock = new Map();
  const bare = t => t.toLowerCase().replace(/^the /, "").replace(/[’‘]/g, "'").replace(/ \(.*$/, "").trim();
  const ALIAS = { "bloodmoon altar": "blood moon altar", "glittering grotto": "ancient canopy" };
  /** The areas an item or a save calls by this name. One name can hold two areas, as in "Ancient Canopy/Luminous Vale". */
  const find = t => t.split(/[\/,]/).map(p => places.get(ALIAS[bare(p)] || bare(p))).filter(Boolean);
  const at = (list, a) => list.filter(p => p.a.some(n => bare(n) === bare(a.n)));
  const questAt = a => a.k === "Event" ? [] : G.quest.filter(q => q.w === a.w && (bare(a.n) === a.w.toLowerCase() || bare(q.a).startsWith(bare(a.n)) || q.a.includes(a.n)));
  /** One item of an area or a vendor. The dots say who needs it, or Have and Need when you play alone. */
  const chip = (x, price = "", extra = "") => `<li class="${has(x.i) ? "yes" : ""}">${Icons(x.t, x.t)}<span>${go(x.i)}${price ? `<small>${esc(price)}</small>` : ""}${extra}</span>${dots(x) || `<em>${has(x.i) ? "Have" : "Need"}</em>`}</li>`;
  const chips = list => `<ul class="gear">${list.map(x => chip(x)).join("")}</ul>`;
  const words = () => view.q.toLowerCase().split(/\s+/).filter(Boolean);
  /** What the search found inside an area or at a vendor, since a word can be in the description of an item that is folded away. */
  const hits = (key, gear, people = [], quests = []) => { if (!words().length) return ""; const l = [...gear.filter(search).map(x => go(x.i)), ...people.filter(p => hit(p.n, p.t)).map(p => esc(p.n)), ...quests.filter(q => hit(q.n, q.a, q.t)).map(q => esc(q.n))]; return l.length ? `<p class="hits"><b>Found here:</b> ${few(`hit:${key}`, l, 6)}</p>` : ""; };
  const inRoll = a => (roll()?.places || []).some(p => find(p.name).includes(a));
  /** The areas the player is in now. Their world, and they themselves, come first in every list. */
  const hereAreas = () => { const h = roll()?.currentPlace; return h ? find(h) : []; };
  const isHere = x => hereAreas().some(a => x === a || x.w === a.w && Array.isArray(x.a) && x.a.some(n => bare(n) === bare(a.n)) || G.quest.includes(x) && questAt(a).includes(x));
  /** Rows only say "You are here" when their section holds other places too. Otherwise its header has said it already. */
  const single = w => G.areas.filter(a => a.w === w && a.k !== "Event").length === 1;
  const hereTag = on => on ? `<em>${esc(hereText())}</em>` : "";
  const num = l => `${count(l)} of ${l.length} item${l.length === 1 ? "" : "s"}`;
  // ---------- quest items of this run, as the save knows them ----------
  /** The save has "Assassin Dagger (Teal Jewel)" and "High Councilor Savan's Key" where the guide has one entry for all of them. */
  const plainQuest = t => t.toLowerCase().replace(/[’‘]/g, "'").replace(/\s*\(.*?\)/g, "").replace(/^(high councilor) \w+'s /, "$1's ").replace(/^(stone-carved doll) i+$/, "$1").trim();
  const questNamed = n => G.quest.find(q => plainQuest(q.n) === plainQuest(n));
  const run = () => (roll()?.quests || []).filter(q => questNamed(q.name));
  const SAYS = { held: () => "You hold it", open: q => `In your run: ${q.place}`, done: () => "Taken in this run" };
  /** What the save says about a quest item of the guide. Most that a person hands over are not listed until they are held. */
  function inRun(q) {
    if (foreign()) return ""; const l = run().filter(x => questNamed(x.name) === q), s = ["held", "open", "done"].find(k => l.some(x => x.state === k)); if (!s) return "";
    return `<em class="qs ${s}">${esc(SAYS[s](l.find(x => x.state === s)))}</em>`;
  }
  /** The card on top of Locations: where the player is, what is left there, and the quest items of this run. */
  function runCard() {
    const r = roll(); if (!r || view.q || view.world) return "";
    const own = !foreign(), l = run(), of = s => l.filter(q => q.state === s), mode = r.mode.toLowerCase(), h = r.currentPlace, left = h ? new Set(r.drops.filter(d => d.place === h && d.state !== "done" && byId[d.item] && !byId[d.item].extra && missing(d).some(n => !n.blocked)).map(d => d.item)).size : 0;
    // The save lists the dagger once for each jewel it can have, and a doll once for each part. That is one entry here.
    const same = new Map(); for (const q of of("open")) { const g = questNamed(q.name); same.set(g, [...(same.get(g) || []), q]); }
    const open = [...same].map(([g, l]) => ({ ...(l.find(q => q.place === h) || l[0]), g, forms: l.map(q => q.name.match(/\((\w+) Jewel\)/)?.[1] || q.name.match(/ (I+)$/)?.[1]).filter(Boolean), all: l })).sort((a, b) => (b.place === h) - (a.place === h)), names = s => [...new Set(of(s).map(q => q.name))].map(esc).join(", ");
    const row = q => `<div class="gitem"><h4>${esc(q.all.length > 1 ? q.g.n : q.name)} <small>${esc([...new Set(q.all.map(o => o.place))].join(", "))}</small>${q.place === h ? hereTag(true) : ""}</h4>${q.forms.length > 1 ? `<p><b>${/Jewel/.test(q.name) ? `One dagger with one of ${q.forms.length} jewels:` : "Parts:"}</b> ${esc(q.forms.join(", "))}.</p>` : ""}<p>${linked(q.g.t)}</p></div>`;
    return `<section class="place here run">${fold("run", own ? `Your ${mode}` : `${view.map}'s ${mode}`, h ? `<em>${esc(hereText())}: ${esc(h)}</em>` : "", `${open.length} quest item${open.length === 1 ? "" : "s"} to pick up`)}${isShut("run") ? "" : `<div class="gpad">${h ? `<p>${left ? `<b>${left} item${left === 1 ? "" : "s"}</b> left to get in ${esc(h)}. <button class="link" data-tograb="1">Show in Grab now</button>` : `Nothing left to get in ${esc(h)}.`}</p>` : ""}
      ${r.quests ? "" : "<p>This file was made with an older version of the app, so it has no quest items.</p>"}${names("held") ? `<p><b>${own ? "You hold" : "Held"}:</b> ${names("held")}</p>` : ""}${names("done") ? `<p><b>Already taken:</b> ${names("done")}</p>` : ""}${open.map(row).join("")}<p class="note">From your last checkpoint. The save does not list quest items that a person gives you.</p></div>`}</section>`;
  }
  const quest = q => `<div class="gitem"><h4>${esc(q.n)}${q.c ? ` <small>${esc(q.c)}</small>` : ""}${inRun(q)}</h4><p><b>Where:</b> ${linked(q.a)}</p><p><b>What to do:</b> ${linked(q.t)}</p></div>`;
  const person = p => `<div class="gitem"><h4>${esc(p.n)}</h4><p>${linked(p.t)}</p>${p.g.length ? chips(p.g.map(([i]) => byId[i]).filter(Boolean)) : ""}</div>`;

  function area(a) {
    const key = `area:${a.n}${a.b || ""}`, gear = stock.get(a) || [], vendors = at(G.vendors, a), people = at(G.people, a), quests = questAt(a), opened = view.shut[key] === 0, here = inRoll(a), me = isHere(a);
    const facts = [gear.length && num(gear), vendors.length && `${vendors.length} vendor${vendors.length > 1 ? "s" : ""}`, people.length && (people.length > 1 ? `${people.length} people` : "1 person"), quests.length && `${quests.length} quest item${quests.length > 1 ? "s" : ""}`].filter(Boolean).join(", ");
    return `<section class="garea"><header><h3><button class="fold" data-guide="${esc(key)}" aria-expanded="${opened}">${CHEVRON}${esc(a.n)}</button></h3><small>${esc([a.b || a.k, a.s].filter(Boolean).join(", "))}</small>${hereTag(me && !single(a.w))}${here && !me ? `<em>In ${foreign() ? `${esc(view.map)}'s` : "your"} ${esc(roll().mode.toLowerCase())}</em>` : ""}<b>${facts}</b></header><p>${linked(a.t)}</p>${hits(key, gear, people, quests)}${opened ? `<div class="gmore">${gear.length ? `<h4>Items here</h4>${chips(gear)}` : ""}${vendors.length ? `<h4>Vendors</h4><p>${vendors.map(v => `<button class="go" data-vendor="${esc(v.n)}">${esc(v.n)}</button>`).join(", ")}</p>` : ""}${people.length ? `<h4>People</h4>${people.map(person).join("")}` : ""}${quests.length ? `<h4>Quest items</h4>${quests.map(quest).join("")}` : ""}${facts ? "" : "<p>Nothing to collect is tied to this area.</p>"}</div>` : ""}</section>`;
  }
  const pages = (id, list, on) => $(id).innerHTML = list.map(([k, t]) => `<button data-page="${k}" aria-pressed="${on === k}">${t}</button>`).join("");
  const nothing = '<div class="empty"><h2>Nothing matches</h2><p>Try another word or world.</p></div>';
  const byWorld = (list, one, key, [word, words_] = [key.replace(/s$/, ""), key]) => (w => [...new Set([...(w ? [w] : []), ...G.areas.map(a => a.w)])])(hereAreas()[0]?.w).map(w => { const now = hereAreas()[0]?.w === w, all = list.filter(x => x.w === w), l = now ? [...all.filter(isHere), ...all.filter(x => !isHere(x))] : all, k = `${key}:${w}`, start = asked && (view.q || view.world) ? 0 : 1; return l.length ? `<section class="place${now ? " here" : ""}">${fold(k, w, hereTag(now), `${l.length} ${l.length === 1 ? word : words_}`, start, true)}${isShut(k, start) ? "" : l.map(one).join("")}</section>` : ""; }).join("") || nothing;
  const W = x => !view.world || x.w === view.world;

  function drawLocations() {
    const page = view.lpage || "areas"; pages("lpages", [["areas", "Areas"], ["quest", "Quest items"]], page);
    if (page === "quest") { $("lnote").innerHTML = `${G.quest.length} quest items, where they are and what to do with them. Most only last for one run. ${folds("lbody")}`; $("lbody").innerHTML = runCard() + byWorld(G.quest.filter(q => W(q) && hit(q.n, q.a, q.t)), q => `<div class="gpad">${quest(q)}</div>`, "quest", ["quest item", "quest items"]); return; }
    $("lnote").innerHTML = `Every area of the game. Press a name to see its items, vendors, people and quest items. This gives away things you may want to find yourself. ${folds("lbody")}`;
    $("lbody").innerHTML = runCard() + byWorld(G.areas.filter(a => W(a) && hit(a.n, a.k, a.b || "", a.s, a.t, (stock.get(a) || []).map(x => x.n), at(G.vendors, a).map(v => v.n), at(G.people, a).map(p => p.n), questAt(a).map(q => q.n)) || W(a) && hits("", stock.get(a) || [], at(G.people, a), questAt(a))), area, "areas");
  }
  function vendor(v) {
    const key = `vendor:${v.n}`, list = v.g.map(([i, c]) => [byId[i], c]).filter(([x]) => x), opened = view.shut[key] === 0 || words().length > 0 && list.length > 0, types = [...new Set(list.map(([x]) => x.t))];
    const cass = v.n === "Cass" && !foreign() ? Facts.cass() : null, wares = cass && list.map(([x]) => x).filter(x => cass.includes(x.i)), lack = wares?.filter(x => !has(x.i));
    const stock_ = wares ? `<p class="instock"><b>In stock at your last save:</b> ${wares.length} of ${list.length} items. ${lack.length ? `You still need ${lack.map(x => go(x.i)).join(", ")}.` : "You have all of them."}</p>` : "";
    const goods = list.length ? `<ul class="gear">${types.flatMap(t => list.filter(([x]) => x.t === t)).map(([x, c]) => chip(x, c, wares?.includes(x) ? '<small class="ok">In stock</small>' : "")).join("")}</ul>` : "";
    return `<section class="garea" data-name="${esc(v.n)}"><header><h3>${list.length ? `<button class="fold" data-guide="${esc(key)}" aria-expanded="${opened}">${CHEVRON}${esc(v.n)}</button>` : esc(v.n)}</h3>${single(v.w) ? "" : `<small>${esc(v.a.join(", "))}</small>${hereTag(isHere(v))}`}<b>${list.length ? num(list.map(([x]) => x)) : ""}</b></header><p>${linked(v.t)}</p>${hits(key, list.map(([x]) => x))}${stock_}${opened && goods ? `<div class="gmore">${goods}</div>` : ""}</section>`;
  }
  function drawVendors() {
    const page = view.vpage || "vendors", list = page === "people" ? G.people : G.vendors; pages("vpages", [["vendors", "Vendors"], ["people", "People"]], page);
    $("vnote").innerHTML = `${page === "people" ? "Characters you can talk to who are not vendors, and what they can give you." : "What each vendor sells, makes or trades. Some items only show up once you meet a condition. Press an item to read it."} ${folds("vbody")}`;
    $("vbody").innerHTML = byWorld(list.filter(v => W(v) && (hit(v.n, v.a, v.t, v.g.map(([i]) => byId[i]?.n || "")) || v.g.some(([i]) => byId[i] && search(byId[i])))), vendor, page, page === "people" ? ["person", "people"] : ["vendor", "vendors"]);
  }
  return {
    /** What a vendor asks for an item, as written in the vendor lists. */
    price: i => { for (const v of G.vendors) for (const [k, c] of v.g) if (k === i && c) return c; return ""; },
    people: name => find(name).flatMap(a => at(G.people, a)), find, areas: () => G.areas,
    /** What the map says about an area. */
    about(name) {
      return find(name).map(a => { const people = at(G.people, a), quests = questAt(a); return `<p>${linked(a.t)}</p>${people.map(p => `<p><b>${esc(p.n)}:</b> ${linked(p.t)}</p>`).join("")}${quests.length ? `<p><b>Quest items:</b> ${quests.map(q => esc(q.n)).join(", ")}. <button class="link" data-quest="${esc(a.w)}">What to do with them</button></p>` : ""}`; }).join("");
    },
    draw() { if (view.tab === "locations") drawLocations(); else drawVendors(); },
    take(json) {
      G = json; places = new Map(G.areas.filter(a => a.k !== "Event").map(a => [bare(a.n), a])); stock = new Map(G.areas.map(a => [a, []]));
      const events = new Map(G.areas.filter(a => a.k === "Event").map(a => [`${a.n} (${a.b})`, a]));
      for (const x of items) if (x.a && x.w !== "Ward 13") for (const a of new Set(events.has(x.a) ? [events.get(x.a)] : find(x.a))) if (a.w === x.w) stock.get(a).push(x);
    },
    start() {
      $("lpages").onclick = e => e.target.dataset.page && set({ lpage: e.target.dataset.page }); $("vpages").onclick = e => e.target.dataset.page && set({ vpage: e.target.dataset.page });
      document.addEventListener("click", e => {
        const b = e.target.closest("[data-guide],[data-vendor],[data-quest],[data-tograb]"); if (!b) return; if (b.dataset.tograb) { view.shut[roll().currentPlace] = 0; set({ tab: "grab", world: "", area: "" }); $("page")?.scrollTo(0, 0); return; } const { guide: k, vendor: v, quest: w } = b.dataset;
        if (k) { if (view.shut[k] === 0) delete view.shut[k]; else view.shut[k] = 0; draw(); document.querySelector(`[data-guide="${CSS.escape(k)}"]`)?.focus({ preventScroll: true }); }
        else if (v) { $("q").value = ""; view.shut[`vendor:${v}`] = 0; for (const n of G.vendors.filter(n => n.n === v)) view.shut[`vendors:${n.w}`] = 0; set({ tab: "vendors", vpage: "vendors", q: "", world: "" }); document.querySelector(`#vbody [data-name="${CSS.escape(v)}"]`)?.scrollIntoView({ block: "start" }); }
        else { $("q").value = ""; set({ tab: "locations", lpage: "quest", world: w, q: "" }); $("page")?.scrollTo(0, 0); }
      });
    },
  };
})();
