"use strict";
// The map: every area of the shown campaign or adventure and how the areas connect. Off until the player turns it on, since it gives the roll away.
// The save knows which areas touch, not how an area looks inside, so this is a map of areas and not of rooms.
const Atlas = (() => {
  const LAYERS = [["injectable", "Injectables and events", "injectable"], ["boss", "Bosses", "boss"], ["vendor", "Vendors and people", "vendor"], ["stones", "World Stones", "stone"], ["book", "Trait books and simulacrums", "book"], ["items", "Items to get", "Amulet"]];
  const KINDS = { injectable: ["Injectable", "injectable"], "overworld POI": ["Event", "injectable"], boss: ["World boss", "boss"], miniboss: ["Boss", "boss"] };
  const NAMES = 6;                                                            // items named on an area before the rest is a number
  let looked = "";                                                            // the place the map was last scrolled to
  let chosen = null;                                                          // the area whose details are open
  const places = () => roll()?.places || [], here = () => roll()?.currentPlace;
  /** The areas by world. The world the player is in comes first. */
  const worlds = () => { const m = places().reduce((m, p) => m.set(p.world, [...(m.get(p.world) || []), p]), new Map()), w = hereWorld(); return new Map([...m].sort((a, b) => (b[0] === w) - (a[0] === w))); };

  /** The neighbors of every area of one world, both ways, even when the save lists a link on one side only. */
  function neighbors(list) {
    const known = new Set(list.map(p => p.name)), next = new Map(list.map(p => [p.name, new Set()]));
    for (const p of list) for (const n of p.links) if (known.has(n) && n !== p.name) { next.get(p.name).add(n); next.get(n).add(p.name); }
    return next;
  }
  /** Columns by the number of steps from the first area. Areas without a link to it start again on the left. */
  function columns(list, next) {
    const depth = new Map(), cols = [];
    for (const first of list) {
      if (depth.has(first.name)) continue;
      const line = [first.name]; depth.set(first.name, 0);
      for (const n of line) { (cols[depth.get(n)] ||= []).push(n); for (const m of next.get(n)) if (!depth.has(m)) { depth.set(m, depth.get(n) + 1); line.push(m); } }
    }
    return cols;
  }
  /** The shortest way between two areas, both included. */
  function way(next, from, to) {
    const back = new Map([[from, null]]), line = [from];
    for (const n of line) { if (n === to) { const w = []; for (let k = to; k; k = back.get(k)) w.unshift(k); return w; } for (const m of next.get(n) || []) if (!back.has(m)) { back.set(m, n); line.push(m); } }
    return [];
  }
  const wayTo = (list, next, to) => { const home = list.some(p => p.name === here()); return { home, path: way(next, home ? here() : list[0].name, to) }; };

  /** How many areas lie between the player and an area. Infinity when it is in another world. */
  function steps(name) { const p = places().find(p => p.name === name), l = p ? worlds().get(p.world) : []; if (!l.some(q => q.name === here())) return Infinity; const w = way(neighbors(l), here(), name); return w.length ? w.length - 1 : Infinity; }
  const wanted = p => {
    const seen = new Set(), out = [];
    for (const d of roll().drops) {
      const x = byId[d.item]; if (d.place !== p.name || d.state === "done" || !x || x.extra || seen.has(d.item)) continue;
      const need = needers(d); if (need.length) { seen.add(d.item); out.push({ d, x, need, blocked: need.every(n => n.blocked) }); }
    }
    return out.sort((a, b) => a.blocked - b.blocked);
  };
  /** An event is done once everything it gives is taken. */
  const done = (p, s) => { const l = roll().drops.filter(d => d.place === p.name && d.source === s.name); return l.length > 0 && l.every(d => d.state === "done"); };
  const line = (icon, kind, text, off) => `<span class="spot${off ? " off" : ""}">${Icons(icon, kind)}<span>${esc(text)}${off ? " (done)" : ""}</span></span>`;
  /** A World Stone, lit or not. A file from an older version does not say, so then only the name shows. */
  const stone = (p, s) => { const lit = p.lit?.includes(s); return `<span class="spot${lit === false ? " off" : ""}">${Icons("stone", "World Stone")}<span>${esc(s)}${p.lit ? lit ? " (lit)" : " (not lit)" : ""}</span></span>`; };
  const stones = p => [...new Set(p.stones)];
  const spots = (p, on) => [
    ...(on.stones ? stones(p).map(s => stone(p, s)) : []),
    ...p.spots.filter(s => KINDS[s.type] && on[KINDS[s.type][1]]).map(s => line(s.type, KINDS[s.type][0], s.name, done(p, s))),
    ...(on.vendor ? p.vendors.filter(v => p.name !== "Ward 13" && v !== "Blood Moon Altar").map(v => line("vendor", "Vendor", v)) : []),
    ...(on.vendor && p.name !== "Ward 13" ? Guide.people(p.name).map(v => line("person", "Person", v.n)) : []),
    ...(on.vendor && p.bloodMoon ? [line("moon", "Blood Moon", "Blood Moon Altar")] : []),
    ...(on.book && p.book ? [line("book", "Trait book", "Trait book", p.book === "done")] : []),
    ...(on.book && p.simulacrum ? [line("simulacrum", "Simulacrum", "Simulacrum", p.simulacrum === "done")] : []),
  ].join("");
  function area(p, path) {
    const on = view.atlas, list = on.items ? wanted(p) : [], me = p.name === here();
    const names = list.slice(0, list.length > NAMES ? NAMES - 1 : NAMES).map(o => `<span class="spot item1${o.blocked ? " off" : ""}">${Icons(o.x.t, o.x.t)}<span>${esc(o.x.n)}</span></span>`).join("");
    return `<button class="area${me ? " me" : ""}${path.includes(p.name) ? " path" : ""}" data-area="${esc(p.name)}" aria-pressed="${chosen === p.name}"><b>${esc(p.name)}</b>${me ? `<em>${Icons("here")}${esc(hereText())}</em>` : ""}${spots(p, on)}${names ? `<span class="gets">${names}${list.length > NAMES ? `<small>and ${list.length - NAMES + 1} more, press to see</small>` : ""}</span>` : ""}</button>`;
  }
  function details(p, list, next) {
    const { home, path } = wayTo(list, next, p.name), get = wanted(p);
    const route = p.name === here() ? "" : path.length < 2 ? home ? "" : `<p><b>Way there:</b> travel to ${esc(p.world)} with a World Stone. This is its first area.</p>`
      : `<p><b>Way there:</b> ${home ? "from where you are" : `travel to ${esc(p.world)} with a World Stone, then start at ${esc(path[0])}`}: ${path.slice(1).map(esc).join(" &rsaquo; ")}. ${path.length === 2 ? "It is the next area." : `${path.length - 1} areas on.`}</p>`;
    return `<div class="detail"><div class="dhead"><h3>${esc(p.name)}</h3><button class="gone" data-area="${esc(p.name)}" aria-label="Close" title="Close">&times;</button></div>${Guide.about(p.name)}${route}${p.stones.length ? `<p><b>World Stones:</b> ${stones(p).map(s => `${esc(s)}${p.lit ? p.lit.includes(s) ? " (lit)" : " (not lit)" : ""}`).join(", ")}</p>` : ""}${view.atlas.items ? get.length ? get.map(entry).join("") : `<p class="none">Nothing to get here.</p>` : ""}</div>`;
  }
  /** Draws the links once the areas have their places on the screen. */
  function links() {
    for (const g of document.querySelectorAll("#atlasbody .graph")) {
      const list = worlds().get(g.dataset.world); if (!list) continue;
      const next = neighbors(list), box = n => g.querySelector(`[data-area="${CSS.escape(n)}"]`), path = chosen && list.some(p => p.name === chosen) ? wayTo(list, next, chosen).path : [];
      const drawn = new Set(); let lines = "", marked = "";
      for (const [a, set] of next) for (const b of set) {
        const key = [a, b].sort().join("|"); if (drawn.has(key)) continue; drawn.add(key);
        let p = box(a), q = box(b); if (!p || !q) continue; if (p.offsetLeft > q.offsetLeft) [p, q] = [q, p];
        const x1 = p.offsetLeft + p.offsetWidth, y1 = p.offsetTop + p.offsetHeight / 2, same = p.offsetLeft === q.offsetLeft, x2 = same ? q.offsetLeft + q.offsetWidth : q.offsetLeft, y2 = q.offsetTop + q.offsetHeight / 2, bend = same ? 26 : (x2 - x1) / 2;
        const d = `<path d="M${x1} ${y1}C${x1 + bend} ${y1} ${same ? x2 + bend : x2 - bend} ${y2} ${x2} ${y2}"`, at = Math.abs(path.indexOf(a) - path.indexOf(b)) === 1 && path.includes(a) && path.includes(b);
        if (at) marked += `${d} class="on"/>`; else lines += `${d}/>`;
      }
      const s = g.querySelector("svg.lines"); s.setAttribute("width", 0); s.setAttribute("height", 0);   // its old size must not count
      s.setAttribute("width", g.scrollWidth); s.setAttribute("height", g.scrollHeight); s.innerHTML = lines + marked;
    }
  }
  function draw() {
    const on = view.atlas.on, r = roll();
    $("mapon").checked = on; $("mapoff").hidden = on; $("maplayers").hidden = false;
    $("maplayers").innerHTML = LAYERS.map(([k, t, i]) => `<button class="chip" data-layer="${k}" aria-pressed="${!!view.atlas[k]}">${Icons(i)}${t}</button>`).join("");
    if (!on) { $("atlasbody").innerHTML = ""; return; }
    if (!r || !places().length) { $("atlasbody").innerHTML = `<div class="empty"><h2>${r ? "No areas to show yet" : "No save loaded yet"}</h2><p>${!r ? "The map shows once your save is read." : foreign() ? `${esc(view.map)} sent this file with an older version of the app. Ask for a new one.` : "Press Reload to read your save again."}</p></div>`; return; }
    if (!places().some(p => p.name === chosen)) chosen = null;
    const seen = new Map([...document.querySelectorAll("#atlasbody .graph")].map(g => [g.dataset.world, g.scrollLeft]));
    $("atlasbody").innerHTML = `<p class="note foldrow">${folds("atlasbody")}</p>` + [...worlds()].map(([world, list]) => {
      const next = neighbors(list), sel = list.find(p => p.name === chosen), path = sel ? wayTo(list, next, chosen).path : [], key = `map:${world}`;
      const story = list[0].story, title = story && story !== world && story !== `The ${world}` ? `<span>${esc(story)}</span>` : "", me = list.some(p => p.name === here());
      return `<section class="place${me ? " here" : ""}">${fold(key, world, title + (me ? `<em>${esc(hereText())}</em>` : ""), `${list.length} area${list.length === 1 ? "" : "s"}`, 1, true)}${isShut(key, 1) ? "" : `<div class="graph" data-world="${esc(world)}"><svg class="lines" aria-hidden="true"></svg>${columns(list, next).map(c => `<div class="col">${c.map(n => area(list.find(p => p.name === n), path)).join("")}</div>`).join("")}</div>${sel ? details(sel, list, next) : ""}`}</section>`;
    }).join("");
    links();
    // The map keeps its place while you click around. It moves to your area when that changed.
    const at = [view.map, r.mode, here()].join("|"), moved = at !== looked;
    for (const g of document.querySelectorAll("#atlasbody .graph")) { const me = g.querySelector(".area.me"); g.scrollLeft = moved && me ? me.offsetLeft - (g.clientWidth - me.offsetWidth) / 2 : seen.get(g.dataset.world) || 0; }
    looked = at;
  }
  return {
    draw, steps,
    start() {
      $("mapon").onchange = e => { view.atlas.on = e.target.checked; window.draw(); };
      $("maplayers").onclick = e => { const k = e.target.closest("[data-layer]")?.dataset.layer; if (!k) return; view.atlas[k] = view.atlas[k] ? 0 : 1; window.draw(); $("maplayers").querySelector(`[data-layer="${k}"]`).focus({ preventScroll: true }); };
      $("atlasbody").addEventListener("click", e => {
        const n = e.target.closest("[data-area]")?.dataset.area; if (!n) return;
        chosen = chosen === n ? null : n; window.draw(); const b = document.querySelector(`.area[data-area="${CSS.escape(n)}"]`); b?.focus({ preventScroll: true });
        if (chosen) document.querySelector("#atlasbody .detail")?.scrollIntoView({ block: "nearest" });
      });
      new ResizeObserver(links).observe($("atlasbody")); document.fonts?.ready.then(links);
    },
  };
})();
