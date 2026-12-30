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
  const chip = x => `<li class="${has(x.i) ? "yes" : ""}">${Icons(x.t, x.t)}<span>${go(x.i)}</span>${group.partners.length ? tags(x) : `<em>${has(x.i) ? "Have" : "Need"}</em>`}</li>`;
  const chips = list => `<ul class="gear">${list.map(chip).join("")}</ul>`;
  const words = () => view.q.toLowerCase().split(/\s+/).filter(Boolean), hit = (...t) => { const s = t.flat(9).join(" ").toLowerCase(); return words().every(w => s.includes(w)); };
  const inRoll = a => (roll()?.places || []).some(p => find(p.name).includes(a));
  const num = l => `${count(l)} of ${l.length} item${l.length === 1 ? "" : "s"}`;
  const quest = q => `<div class="gitem"><h4>${esc(q.n)}${q.c ? ` <small>${esc(q.c)}</small>` : ""}</h4><p><b>Where:</b> ${linked(q.a)}</p><p><b>What to do:</b> ${linked(q.t)}</p></div>`;
  const person = p => `<div class="gitem"><h4>${esc(p.n)}</h4><p>${linked(p.t)}</p>${p.g.length ? chips(p.g.map(([i]) => byId[i]).filter(Boolean)) : ""}</div>`;

  function area(a) {
    const key = `area:${a.n}${a.b || ""}`, gear = stock.get(a) || [], vendors = at(G.vendors, a), people = at(G.people, a), quests = questAt(a), opened = view.shut[key] === 0, here = inRoll(a);
    const facts = [gear.length && num(gear), vendors.length && `${vendors.length} vendor${vendors.length > 1 ? "s" : ""}`, people.length && (people.length > 1 ? `${people.length} people` : "1 person"), quests.length && `${quests.length} quest item${quests.length > 1 ? "s" : ""}`].filter(Boolean).join(", ");
    return `<section class="garea"><header><h3><button class="fold" data-guide="${esc(key)}" aria-expanded="${opened}">${CHEVRON}${esc(a.n)}</button></h3><small>${esc([a.b || a.k, a.s].filter(Boolean).join(", "))}</small>${here ? `<em>In ${foreign() ? `${esc(view.map)}'s` : "your"} ${esc(roll().mode.toLowerCase())}</em>` : ""}<b>${facts}</b></header><p>${linked(a.t)}</p>${opened ? `<div class="gmore">${gear.length ? `<h4>Items here</h4>${chips(gear)}` : ""}${vendors.length ? `<h4>Vendors</h4><p>${vendors.map(v => `<button class="go" data-vendor="${esc(v.n)}">${esc(v.n)}</button>`).join(", ")}</p>` : ""}${people.length ? `<h4>People</h4>${people.map(person).join("")}` : ""}${quests.length ? `<h4>Quest items</h4>${quests.map(quest).join("")}` : ""}${facts ? "" : "<p>Nothing to collect is tied to this area.</p>"}</div>` : ""}</section>`;
  }
  const pages = (id, list, on) => $(id).innerHTML = list.map(([k, t]) => `<button data-page="${k}" aria-pressed="${on === k}">${t}</button>`).join("");
  const nothing = '<div class="empty"><h2>Nothing matches</h2><p>Try another word or world.</p></div>';
  const byWorld = (list, one, key) => [...new Set(G.areas.map(a => a.w))].map(w => { const l = list.filter(x => x.w === w), k = `${key}:${w}`; return l.length ? `<section class="place">${fold(k, w, "", l.length)}${view.shut[k] ? "" : l.map(one).join("")}</section>` : ""; }).join("") || nothing;
  const W = x => !view.world || x.w === view.world;

  function drawLocations() {
    const page = view.lpage || "areas"; pages("lpages", [["areas", "Areas"], ["quest", "Quest items"]], page);
    if (page === "quest") { $("lnote").textContent = `${G.quest.length} quest items, where they are and what to do with them. Most only last for one run.`; $("lbody").innerHTML = byWorld(G.quest.filter(q => W(q) && hit(q.n, q.a, q.t)), q => `<div class="gpad">${quest(q)}</div>`, "quest"); return; }
    $("lnote").textContent = "Every area of the game. Press a name to see its items, vendors, people and quest items. This gives away things you may want to find yourself.";
    $("lbody").innerHTML = byWorld(G.areas.filter(a => W(a) && hit(a.n, a.k, a.b || "", a.s, a.t, (stock.get(a) || []).map(x => x.n), at(G.vendors, a).map(v => v.n), at(G.people, a).map(p => p.n), questAt(a).map(q => q.n))), area, "areas");
  }
  function vendor(v) {
    const key = `vendor:${v.n}`, list = v.g.map(([i, c]) => [byId[i], c]).filter(([x]) => x), opened = view.shut[key] === 0 || words().length > 0 && list.length > 0, types = [...new Set(list.map(([x]) => x.t))];
    const goods = types.map(t => `<h4>${Icons(t)}${esc(t)}</h4><ul class="gear">${list.filter(([x]) => x.t === t).map(([x, c]) => `<li class="${has(x.i) ? "yes" : ""}"><span>${go(x.i)}${c ? `<small>${esc(c)}</small>` : ""}</span>${group.partners.length ? tags(x) : `<em>${has(x.i) ? "Have" : "Need"}</em>`}</li>`).join("")}</ul>`).join("");
    return `<section class="garea" data-name="${esc(v.n)}"><header><h3>${list.length ? `<button class="fold" data-guide="${esc(key)}" aria-expanded="${opened}">${CHEVRON}${esc(v.n)}</button>` : esc(v.n)}</h3><small>${esc(v.a.join(", "))}</small><b>${list.length ? num(list.map(([x]) => x)) : ""}</b></header><p>${linked(v.t)}</p>${opened && goods ? `<div class="gmore">${goods}</div>` : ""}</section>`;
  }
  function drawVendors() {
    const page = view.vpage || "vendors", list = page === "people" ? G.people : G.vendors; pages("vpages", [["vendors", "Vendors"], ["people", "People"]], page);
    $("vnote").textContent = page === "people" ? "Characters you can talk to who are not vendors, and what they can give you." : "What each vendor sells, makes or trades. Some items only show up once you meet a condition. Press an item to read it.";
    $("vbody").innerHTML = byWorld(list.filter(v => W(v) && hit(v.n, v.a, v.t, v.g.map(([i]) => byId[i]?.n || ""))), vendor, page);
  }
  return {
    people: name => find(name).flatMap(a => at(G.people, a)), find,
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
        const b = e.target.closest("[data-guide],[data-vendor],[data-quest]"); if (!b) return; const { guide: k, vendor: v, quest: w } = b.dataset;
        if (k) { if (view.shut[k] === 0) delete view.shut[k]; else view.shut[k] = 0; draw(); document.querySelector(`[data-guide="${CSS.escape(k)}"]`)?.focus({ preventScroll: true }); }
        else if (v) { $("q").value = ""; view.shut[`vendor:${v}`] = 0; for (const n of G.vendors.filter(n => n.n === v)) delete view.shut[`vendors:${n.w}`]; set({ tab: "vendors", vpage: "vendors", q: "", world: "" }); document.querySelector(`#vbody [data-name="${CSS.escape(v)}"]`)?.scrollIntoView({ block: "start" }); }
        else { $("q").value = ""; set({ tab: "locations", lpage: "quest", world: w, q: "" }); $("page")?.scrollTo(0, 0); }
      });
    },
  };
})();
