"use strict";
// What the save says besides the collection: the Stats tab, achievements, quests, what Cass sells, what you can pay for,
// what is new since the last time you played, and what a partner missed on your map. The numbers come from Facts.cs. They never go into a party file.
const Facts = (() => {
  const of = c => c?.facts, nr = n => n.toLocaleString("en"), plural = (n, t) => `${nr(n)} ${t}${n === 1 ? "" : "s"}`, hours = h => h < 1 ? `${Math.round(h * 60)} min` : `${nr(Math.round(h))} h`;
  const part = (t, right, id, body, extra = "", start = 1) => `<section class="place">${fold(id, t, extra, right, start)}${isShut(id, start) ? "" : `<div class="gpad facts">${body()}</div>`}</section>`;

  // ---------- the Stats tab ----------
  const cell = ([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`, meter = (a, b, t) => `<progress max="${b || 1}" value="${a}" aria-label="${esc(t)}"></progress>`;
  /** A table of progress: [name, html of the name, have, all, color, on the maps now]. */
  const table = (head, rows) => `<table class="tally"><thead><tr><th>${head}</th><th class="tb"></th><th>Done</th><th>Left</th>${rows[0]?.[5] === undefined ? "" : '<th title="Left to get on your own maps, nothing needed first">On your maps</th>'}</tr></thead><tbody>${rows.map(([t, html, a, b, c, near]) => `<tr class="${c}"><td>${html}</td><td class="tb">${meter(a, b, t)}</td><td>${nr(a)} <small>of ${nr(b)}</small></td><td>${b - a ? nr(b - a) : CHECK}</td>${near === undefined ? "" : `<td>${near || "<small>none</small>"}</td>`}</tr>`).join("")}</tbody></table>`;
  /** The same without bars, in up to three columns. A bar needs a color that means something: a world or a player. */
  const short = (head, rows) => { const maps = rows[0]?.[5] !== undefined; const n = Math.ceil(rows.length / 3); return `<div class="trio">${[0, 1, 2].map(k => rows.slice(k * n, k * n + n)).filter(l => l.length).map(l => `<table class="tally"><thead><tr><th>${head}</th><th>${maps ? "Have" : "Done"}</th><th>Left</th>${maps ? '<th title="Left to get on your own maps, nothing needed first">On your maps</th>' : ""}</tr></thead><tbody>${l.map(([, html, a, b, , near]) => `<tr><td>${html}</td><td>${nr(a)} <small>of ${nr(b)}</small></td><td>${b - a ? nr(b - a) : CHECK}</td>${maps ? `<td>${near || '<small aria-label="none">-</small>'}</td>` : ""}</tr>`).join("")}</tbody></table>`).join("")}</div>`; };
  const waiting = t => `<div class="empty"><h2>${t}</h2><p>This shows once your save is read. Touch a World Stone in the game, then press Reload.</p></div>`;
  function you() {
    const c = who(), f = of(c), box = $("youbox"); if (!f) { box.innerHTML = waiting("No numbers yet"); return; }
    const all = counted(), can = all.filter(affords).length, mats = [...f.materials].sort((a, b) => (b.name === "Scrap") - (a.name === "Scrap") || a.name.localeCompare(b.name)), won = f.feats.filter(a => a.have >= a.goal).length, tried = Challenges.tally(c), quests = f.log.filter(q => q.done).length;
    const cells = [["Items", `${nr(count(all))} <small>of ${nr(all.length)}</small>`], ["Played", f.hours > 0 && hours(f.hours)], ...c.rolls.map(r => [r.mode, r.hours > 0 && hours(r.hours)]), ["Power level", f.powerLevel > 0 && f.powerLevel], ["Item level", f.itemLevel > 0 && f.itemLevel], ["Trait points", f.traitPoints > 0 && f.traitPoints], ["Scrap", mats[0]?.name === "Scrap" && nr(mats[0].count)]].filter(([, v]) => v);
    const near = new Set(c.rolls.flatMap(r => r.drops.filter(d => d.state === "open" && !has(d.item)).map(d => d.item))), least = (p, q) => (q[3] - q[2]) - (p[3] - p[2]) || p[0].localeCompare(q[0]);
    const share = (k, t, l, icon, color) => [t, `<button class="go" data-missing="${esc(k)}" data-v="${esc(t)}">${k === "world" ? mark(t) : icon + esc(t)}</button>`, count(l), l.length, color, l.filter(x => near.has(x.i)).length], plain = (t, icon, a, b, color) => [t, `<span>${icon}${esc(t)}</span>`, a, b, color];
    const buys = all.filter(affords).sort((p, q) => p.a.localeCompare(q.a) || p.n.localeCompare(q.n));
    const types = [...new Set(all.map(x => x.t))].map(t => [t, all.filter(x => x.t === t)]), worlds = [...new Set(all.map(x => x.w))].map(w => [w, all.filter(x => x.w === w)]).sort((a, b) => b[1].length - a[1].length);
    const bag = Object.entries(f.bag).filter(([i, n]) => /^(Consumable|Concoction)$/.test(byId[i]?.t) && n > 0).sort((a, b) => byId[a[0]].n.localeCompare(byId[b[0]].n)), gear = Object.entries(f.levels).filter(([i]) => byId[i]).sort((a, b) => b[1] - a[1] || byId[a[0]].n.localeCompare(byId[b[0]].n)), guns = gear.filter(([i]) => /gun|Melee/i.test(byId[i].t)), muts = gear.filter(([i]) => !/gun|Melee/i.test(byId[i].t));
    const lit = r => (r.places || []).flatMap(p => p.lit || []).length, stones = r => new Set((r.places || []).flatMap(p => p.stones)).size, owns = o => { const s = new Set(o.obtained); for (const i of seenBy(save?.seen, o)) s.add(i); return all.filter(x => s.has(x.i)).length; };
    const list = l => `<ul class="ledger">${l.map(([i, n, t]) => `<li>${Icons(byId[i].t, byId[i].t)}<span>${go(i)}${t ? `<small>${esc(t)}</small>` : ""}</span><b>${n}</b></li>`).join("")}</ul>`;
    box.innerHTML = `<div class="who"><h2>${esc(charName(c))}</h2><p class="note">${c.hardcore ? "Hardcore. " : ""}From your save of ${esc(lastSaved())}. ${folds("youbox")}</p></div><dl class="facts-line">${cells.map(cell).join("")}</dl>
      ${part("Items by type", `${nr(all.length - count(all))} left`, "st:done", () => short("Type", types.map(([t, l]) => share("type", t, l, Icons(t), "")).sort(least)))}
      ${part("Items by world", plural(worlds.length, "place"), "st:world", () => table("World", worlds.map(([w, l]) => share("world", w, l, "", WORLD[w] || "")).sort(least)))}
      ${part("Challenges, quests and World Stones", `${nr(tried.all - tried.done + f.feats.length - won + f.log.length - quests)} left`, "st:more", () => short("What", [plain("Challenges that unlock items", Icons("boss"), tried.done, tried.all, ""), plain("Achievements", Icons("Prism legendary"), won, f.feats.length, ""), plain("Quests and bosses", Icons("overworld POI"), quests, f.log.length, ""), ...c.rolls.filter(stones).map(r => plain(`World Stones lit, ${r.mode.toLowerCase()}`, Icons("stone"), lit(r), stones(r), ""))]))}
      ${part("Materials and what you can buy", can ? `${plural(can, "missing item")} in reach` : "", "you", () => `<ul class="ledger">${mats.map(m => `<li><span>${esc(m.name)}</span><b>${nr(m.count)}</b></li>`).join("") || "<li>None yet.</li>"}</ul>
        ${can ? `<h4>You can pay for these now</h4><ul class="ledger wide">${buys.map(x => `<li>${Icons(x.t, x.t)}<span>${go(x.i)}<small>${esc(x.a || x.w)}</small></span><b>${esc(say_(price(x)))}</b></li>`).join("")}</ul><p><button class="link" data-afford="1">Show them in All items</button></p>` : "<p>None of the missing items with a known price is in reach right now.</p>"}
        <p class="note">Prices are known for most vendors, but not for what McCabe and the Blood Moon Altar craft. Each item counts on its own, so you may not have enough for all of them.</p>`)}
      ${bag.length ? part("Consumables and concoctions you hold", plural(bag.length, "kind"), "st:bag", () => list(bag.map(([i, n]) => [i, ENDLESS.includes(i) ? "&infin;" : nr(n)]))) : ""}
      ${guns.length ? part("Weapon levels", `${plural(guns.length, "weapon")}, highest +${guns[0][1]}`, "st:guns", () => list(guns.map(([i, n]) => [i, `+${n}`, byId[i].t]))) : ""}
      ${muts.length ? part("Mod and mutator levels", plural(muts.length, "item"), "st:muts", () => list(muts.map(([i, n]) => [i, `+${n}`, byId[i].t]))) : ""}
      ${chars().length > 1 ? part("All your characters", plural(chars().length, "character"), "st:chars", () => short("Character", chars().map(o => plain(`${charName(o)}${o.hardcore ? " (Hardcore)" : ""}${of(o)?.hours > 0 ? `, ${hours(of(o).hours)}` : ""}`, "", owns(o), all.length, "")))) : ""}
      ${together() ? part("Your group", plural(group.partners.length + 1, "player"), "st:group", () => table("Player", [plain(group.me, "", count(all), all.length, "p1"), ...group.partners.map(p => plain(p.player, "", all.filter(x => p.owned.has(x.i)).length, all.length, color(p.player)))])) : ""}`;
  }
  // From the community: these two never run out, and of each Thaen Fruit you can hold one. The game has no limit worth showing for the rest.
  const ENDLESS = ["Consumable_LiquidEscape", "Consumable_OrbOfUndoing"], MOST = { Consumable_ThaenFruit_Mature: 1, Consumable_ThaenFruit_Elder: 1, Consumable_ThaenFruit_Celestial: 1 };

  // ---------- prices ----------
  const ALIAS = { "Lumenite Crystals": "Lumenite Crystal", "Corrupted Shards": "Corrupted Shard", scrap: "Scrap" }, NAMES = "Scrap|scrap|Relic Dust|Forged Iron|Galvanized Iron|Hardened Iron|Iron|Lumenite Crystals?|Corrupted Shards?";
  const known = new Map();
  /** "7 Lumenite Crystal, 1,500 scrap" as [[name, count]]. */
  const parse = t => t === "Free" ? [] : t.split(/,\s+/).map(p => { const m = p.match(/^([\d,]+)x?\s+(.+)$/), n = m ? m[2] : p; return [ALIAS[n] || n, m ? +m[1].replace(/,/g, "") : 1]; });
  /** What an item costs, or null when nobody wrote it down. The vendor lists come first, then the price in the how-to text. */
  function price(x) {
    if (!/^(Buy from|Craft at|Exchange)/.test(x.h || "")) return null;       // a vendor may sell an item again that you have to find first
    if (known.has(x.i)) return known.get(x.i);
    const sold = Guide.price(x.i); let p = sold ? parse(sold) : null;
    if (!p) { const l = [...x.h.matchAll(new RegExp(`([\\d,]*\\d)x? (${NAMES})\\b`, "g"))]; if (l.length) p = l.map(m => [ALIAS[m[2]] || m[2], +m[1].replace(/,/g, "")]); }
    known.set(x.i, p); return p;
  }
  const say_ = p => p.length ? listed.format(p.map(([n, k]) => `${nr(k)} ${n}`)) : "Free";
  /** A missing item the player can buy now: the price is known, the materials are there, and the vendor has it on one of the player's own maps. */
  function affords(x) {
    const c = who(), f = of(c); if (!f || x.extra || has(x.i)) return false; const p = price(x); if (!p) return false;
    if (!p.every(([n, k]) => (f.materials.find(m => m.name === n)?.count ?? (f.bag[nameId[n]] || 0)) >= k)) return false;
    return c.rolls.some(r => r.drops.some(d => d.item === x.i && d.state === "open" && (d.source !== "Cass" || f.cass.includes(x.i))));
  }

  // ---------- achievements and finished quests, in Extras ----------
  let page = "todo";                                                          // the achievements that show: todo or done
  function lists() {
    const f = of(who()), box = $("factbox"); if (!f) { box.innerHTML = part("Achievements", "", "feats", () => waiting("No achievements yet")) + part("Quests and bosses", "", "log", () => waiting("No quests yet")); return; }
    const KIND = { story: "Stories", boss: "World bosses", miniboss: "Bosses", dungeon: "Dungeons", special: "Special" }, start = asked && view.q ? 0 : 1;
    const feats = f.feats.filter(a => hit(a.name, a.text)), log = f.log.filter(q => hit(q.name, q.place || "", q.world, KIND[q.kind] || "", byId[q.item]?.find || ""));   // what the search leaves
    const won = feats.filter(a => a.have >= a.goal), going = feats.filter(a => a.have < a.goal).sort((a, b) => b.have / b.goal - a.have / a.goal);
    const row = a => `<li>${OPEN}<div><b>${esc(a.name)}</b><p>${esc(a.text)}</p>${a.goal > 1 ? meter(a.have, a.goal, a.name) : ""}</div>${a.goal > 1 ? `<em>${nr(a.have)} of ${nr(a.goal)}</em>` : ""}</li>`;
    const got = a => `<li><details><summary>${CHECK}<b>${esc(a.name)}</b>${CHEVRON}</summary><p>${esc(a.text)}</p></details></li>`, now = page === "done" && won.length || !going.length ? "done" : "todo";
    const worlds = [...new Set(log.map(q => q.world))], done = l => l.filter(q => q.done).length;
    box.innerHTML = (feats.length ? part("Achievements", `${won.length} of ${feats.length} done`, "feats", () => `<div class="seg pages">${[["todo", "Still to do", going], ["done", "Done", won]].map(([k, t, l]) => `<button data-feats="${k}" aria-pressed="${k === now}">${t} ${l.length}</button>`).join("")}</div>${now === "todo" ? `<ul class="feats">${going.map(row).join("")}</ul>` : `<ul class="won">${won.map(got).join("")}</ul>`}<p class="note">${now === "done" ? "Press one to see what it was for. " : ""}Counted for this character. Steam and Xbox count all your characters together, so they can show more.</p>`, "", start) : "") +
      (log.length ? part("Quests and bosses", `${done(log)} of ${log.length} finished`, "log", () => `<p class="note">A check: finished at least once. A dashed circle: not finished yet. "Elsewhere" means the game counted the kill, but not in a world you hosted: you were in the session of someone else, or it was in Boss Rush. For stories and dungeons the game only notes the ones you hosted. There you see an item you have from it, if there is one.</p>${worlds.map(w => { const l = log.filter(q => q.world === w).sort((a, b) => a.done - b.done || a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name)); return `<section class="qworld ${WORLD[w] || ""}"><h4>${esc(w)}</h4>${meter(done(l), l.length, w)}<b>${done(l)} of ${l.length}</b>${Object.keys(KIND).map(k => [k, l.filter(q => q.kind === k)]).filter(([, m]) => m.length).map(([k, m]) => `<h5>${KIND[k]} <small>${done(m)} of ${m.length}</small></h5><ul class="done-log">${m.map(q => `<li class="${q.done ? "yes" : "no"}">${q.done ? CHECK : OPEN}<span>${esc(q.name)}${q.done ? q.elsewhere ? "<small>elsewhere</small>" : "" : `${q.place && q.place !== q.name ? `<small>${esc(q.place)}</small>` : ""}${byId[q.item] ? `<small>You have ${go(q.item)} from here</small>` : ""}`}</span></li>`).join("")}</ul>`).join("")}</section>`; }).join("")}`, "", start) : "");
  }
  const CHECK = '<svg class="ck" viewBox="0 0 24 24" role="img" aria-label="Done"><circle cx="12" cy="12" r="10"/><path d="M7.500 12.500l3 3 6-6.500"/></svg>', OPEN = '<svg class="ck open" viewBox="0 0 24 24" role="img" aria-label="Not finished"><circle cx="12" cy="12" r="9"/></svg>';

  // ---------- Cass has something new ----------
  // cass: { [slot]: [ids] }, what the window has shown and is still for sale. Only she changes her stock by the clock, every 30 minutes.
  const FRESH = 30 * 60e3;
  function cassNews(at) {
    const c = who(), stock = of(c)?.cass, box = $("cassnews"); if (!stock || !box?.showPopover) return;
    const all = mem("cass") || {}, k = slot(c), lack = stock.filter(i => byId[i] && !byId[i].extra && !has(i)), news = lack.filter(i => !(all[k] || []).includes(i));
    if (box.matches(":popover-open") && !lack.length) box.hidePopover();
    if (!news.length || Date.now() - at > FRESH) return;                      // an old save says nothing about what she sells now
    const window_ = document.querySelector("dialog[open]"); if (window_) return window_.addEventListener("close", () => cassNews(at), { once: true });
    all[k] = lack; mem("cass", all);
    const f = of(c), pays = x => { const p = price(x); return p && p.every(([n, k]) => (f.materials.find(m => m.name === n)?.count ?? 0) >= k); };
    box.innerHTML = `<div class="chead">${Icons("vendor")}<div><h2>Cass has something for you</h2><p>${lack.length === 1 ? "An item" : `${lack.length} items`} you still need. Her stock changes every 30 minutes.</p></div><button data-cass="no" aria-label="Close" title="Close">&times;</button></div>
      <ul>${lack.map(i => byId[i]).map(x => `<li>${Icons(x.t, x.t)}<span><b>${go(x.i)}</b><small>${esc([x.t, price(x) && say_(price(x))].filter(Boolean).join(", "))}</small></span>${dots(x, undefined, true)}${pays(x) ? '<em class="ok">You can pay for it</em>' : ""}</li>`).join("")}</ul>${key(false, true)}<div class="do"><button data-cass="no">Close</button><button class="solid" data-cass="go">Show Cass</button></div>`;
    if (!box.matches(":popover-open")) box.showPopover();
  }

  // ---------- since last time ----------
  // since: { [slot]: { base, last } }, each a snapshot. A pause of more than three hours starts a new count.
  const GAP = 3 * 3600e3;
  const map_ = r => r.places?.map(p => p.name).join() || "";
  function snap(c, at) {
    const f = of(c);
    return { at, name: c.name, items: c.obtained.filter(i => byId[i]), steps: Object.fromEntries((c.challenges || []).map(o => [o.id, o.shared ? o.goal : o.have])), feats: f?.feats.filter(a => a.have >= a.goal).map(a => a.name) || [], scrap: f?.materials.find(m => m.name === "Scrap")?.count ?? null, hours: f?.hours ?? null,
      maps: Object.fromEntries(c.rolls.map(r => [r.mode, { map: map_(r), lit: (r.places || []).flatMap(p => p.lit || []) }])) };
  }
  /** Called for every save that was read. */
  function note(at) {
    const all = mem("since") || {};
    for (const c of chars()) {
      const k = slot(c), now = snap(c, at), was = all[k];
      const other = was && (at < was.last.at || was.last.items.filter(i => byId[i] && !byId[i].m && !now.items.includes(i)).length >= 5);   // an older save, or someone new in this place
      all[k] = !was || other ? { base: now, last: now } : { base: at - was.last.at > GAP ? was.last : was.base, last: now };
    }
    mem("since", all);
  }
  function since() {
    const s = mem("since")?.[slot(who())]; if (!s || foreign()) return "";
    const { base, last } = s, got = last.items.filter(i => byId[i] && !byId[i].extra && !base.items.includes(i)), steps = Challenges.steps(base.steps, last.steps), feats = last.feats.filter(n => !base.feats.includes(n));
    const lit = [], fresh = []; for (const m in last.maps) if (base.maps[m]?.map === last.maps[m].map) lit.push(...last.maps[m].lit.filter(n => !base.maps[m].lit.includes(n))); else fresh.push(m.toLowerCase());
    const scrap = last.scrap === null || base.scrap === null ? 0 : last.scrap - base.scrap, time = (last.hours ?? 0) - (base.hours ?? 0);
    const rows = [
      got.length && `<p><b>${plural(got.length, "new item")}:</b> ${few("since", got.map(i => go(i)), 12)}.</p>`,
      steps.length && `<p><b>Challenges:</b> ${steps.map(([t, a, b, g]) => `${esc(t)} ${b >= g ? "done" : `${nr(a)} to ${nr(b)} of ${nr(g)}`}`).join(", ")}.</p>`,
      feats.length && `<p><b>${plural(feats.length, "achievement")}:</b> ${esc(feats.join(", "))}.</p>`,
      lit.length && `<p><b>World Stones lit:</b> ${esc(lit.join(", "))}.</p>`, fresh.length && `<p><b>New map:</b> ${esc(listed.format(fresh))}.</p>`,
      scrap && `<p><b>Scrap:</b> ${scrap > 0 ? "+" : "-"}${nr(Math.abs(scrap))}.</p>`, time >= .1 && `<p><b>Played:</b> ${hours(time)}.</p>`,
    ].filter(Boolean);
    return part("Since last time", got.length ? plural(got.length, "new item") : rows.length ? "No new items" : "Nothing new yet", "since", () => `${rows.join("") || "<p>Nothing changed yet. Touch a World Stone so the game saves.</p>"}<p class="note">Counted from your save of ${esc(clock(base.at))}. After a pause of more than three hours the count starts again by itself. <button class="link" data-since="1">Count from now</button></p>`);
  }

  // ---------- what a partner missed on your map ----------
  function missed() {
    const c = who(); if (!c || !group.partners.length) return "";
    return `<h2>What your partners missed</h2><p class="note">Items that are gone from your maps, that you have and they do not. They can only get them after a reroll, or on a map of their own. ${folds("pmiss")}</p>` + group.partners.map(p => {
      const l = new Map();
      for (const r of c.rolls) for (const d of r.drops) { const x = byId[d.item]; if (x && !x.extra && x.t !== FRAGMENT && d.state === "done" && !d.personal && d.world !== "Anywhere" && d.place !== "Ward 13" && d.place !== "Ready to craft" && has(x.i) && !p.owned.has(x.i)) l.set(x.i, { x, d, own: p.character.rolls.some(r => r.drops.some(o => o.item === x.i && o.state === "open")) }); }
      return part(p.player, l.size ? plural(l.size, "item") : "Nothing", `miss:${p.player}`, () => l.size ? `<ul class="wants">${[...l.values()].map(({ x, d, own }) => `<li>${Icons(x.t, x.t)}<span>${go(x.i)}<small>${esc(d.place)}${own ? `, also open on their map` : ""}</small></span></li>`).join("")}</ul>` : `<p>${esc(p.player)} has everything you took from your maps.</p>`, `<i class="dot ${color(p.player)}"></i>`);
    }).join("");
  }
  return {
    you, lists, note, cassNews, since, missed, affords, price: x => { const p = price(x); return p ? say_(p) : ""; },
    /** What Cass has for sale right now, or null when the save does not say. */
    cass: () => of(who())?.cass || null,
    /** Behind the type of an item: how many you hold, or its level. */
    own(x) {
      const f = of(who()), n = f?.bag[x.i], l = f?.levels[x.i]; if (n === undefined) return l && has(x.i) ? `+${l}` : "";
      return ENDLESS.includes(x.i) && n ? "\u221e, never runs out" : MOST[x.i] ? `you hold ${n} of ${MOST[x.i]}` : n ? `you hold ${nr(n)}` : "none left";
    },
    start() {
      document.addEventListener("click", e => {
        const b = e.target.closest("[data-afford],[data-missing],[data-since],[data-feats],[data-cass]"); if (!b) return;
        if (b.dataset.missing) { $("q").value = ""; set({ tab: "all", q: "", type: "", world: "", area: "", build: "", need: "", show: "no", [b.dataset.missing]: b.dataset.v }); $("note").scrollIntoView({ block: "center" }); return; }
        if (b.dataset.feats) { page = b.dataset.feats; draw(); document.querySelector(`[data-feats="${page}"]`)?.focus({ preventScroll: true }); return; }
        if (b.dataset.cass) { $("cassnews").hidePopover(); if (b.dataset.cass === "go") { $("q").value = ""; for (const n of ["vendors:Ward 13"]) view.shut[n] = 0; view.shut["vendor:Cass"] = 0; set({ tab: "vendors", vpage: "vendors", q: "", world: "" }); document.querySelector("#vbody [data-name=Cass]")?.scrollIntoView({ block: "start" }); } return; }
        if (b.dataset.since) { const all = mem("since"), k = slot(who()); all[k].base = all[k].last; mem("since", all); draw(); }
        else { $("q").value = ""; set({ tab: "all", q: "", type: "", world: "", area: "", build: "", need: "", show: "afford" }); $("note").scrollIntoView({ block: "center" }); }
      });
    },
  };
})();
