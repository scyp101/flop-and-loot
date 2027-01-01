"use strict";
// What to do next, on top of Grab now: the areas with the most to get, and where to reroll when the map runs dry.
// It counts for the whole group. The save knows this map. What another roll can hold comes from the area lists of the guide.
const Next = (() => {
  const TOP = 3, RARE = 5, LOW = 12;                                                 // LOW: with this many items or fewer left, the reroll part opens by itself
  const SPECIAL = ["Any time", "Ready to craft"], CAMPAIGN = ["Labyrinth", "Root Earth"];
  const plural = (n, t) => `${n} ${t}${n === 1 ? "" : "s"}`;
  /** What the group can take right now on this map, by area: [{ name, world, list: [{ x, need }] }]. */
  function open() {
    const map = new Map(), r = roll();
    for (const d of r.drops) {
      const x = byId[d.item]; if (!x || x.extra || d.state === "done" || SPECIAL.includes(d.place)) continue;
      const need = missing(d).filter(n => !n.blocked), p = map.get(d.place) || { name: d.place, world: d.world, list: [] };
      if (need.length && !p.list.some(o => o.x === x)) { p.list.push({ x, need }); map.set(d.place, p); }
    }
    return [...map.values()];
  }
  const weight = p => p.list.reduce((n, o) => n + o.need.length, 0);          // an item that two players need counts twice
  /** The best areas first: the most for the group, then the nearest. */
  const ranked = () => open().map(p => ({ ...p, sum: weight(p), far: Atlas.steps(p.name) })).sort((a, b) => b.sum - a.sum || a.far - b.far || a.name.localeCompare(b.name));
  const some = (key, l, n) => few(`next:${key}`, l.map(o => go(o.x.i)), n);
  /** In a group: one line for every set of players that needs the same items, what most of them need first. */
  function lines(p) {
    const by = new Map(); for (const o of p.list) { const k = o.need.map(n => n.key).join("\n"); by.set(k, { need: o.need, list: [...(by.get(k)?.list || []), o] }); }
    return [...by.values()].sort((a, b) => b.need.length - a.need.length || b.list.length - a.list.length).map(g => `<p class="need who">${g.need.map(n => `<span class="${color(n.key)}">${esc(n.name)}</span>`).join("")}<i>${some(`${p.name}:${g.need.map(n => n.key).join()}`, g.list, 4)}</i></p>`).join("");
  }
  function step(p, n) {
    const far = p.name === roll().currentPlace ? hereText() : p.far === Infinity ? p.world === p.name ? "" : p.world : `${p.world}, ${plural(p.far, "area")} away`;
    return `<li><b class="rank">${n + 1}</b><div><button class="nm" data-jump="${esc(p.name)}">${esc(p.name)}</button> <small>${esc([far, plural(p.list.length, "item")].filter(Boolean).join(", "))}</small>${together() ? lines(p) : `<p>${some(p.name, p.list, 4)}</p>`}</div></li>`;
  }

  // ---------- where to reroll ----------
  /** Everyone in the group who misses an item. */
  const lack = x => [...(has(x.i) ? [] : [group.me]), ...group.partners.filter(p => !p.owned.has(x.i)).map(p => p.player)];
  /** All missing items by where a roll can bring them: { stories: Map(name, { world, list }), random: Map(world, list), campaign: [], here: [] }. Every item is in one place. */
  function sort() {
    const now = new Set(open().flatMap(p => p.list.map(o => o.x.i))), out = { stories: new Map(), random: new Map(), campaign: [], here: [] };
    for (const a of Guide.areas()) for (const s of stories(a)) if (!CAMPAIGN.includes(a.w)) out.stories.set(s, { world: a.w, list: [] });
    for (const x of counted()) {
      if (!lack(x).length || x.w === "Ward 13") continue;
      if (now.has(x.i)) { out.here.push(x); continue; }
      if (CAMPAIGN.includes(x.w)) { out.campaign.push(x); continue; }
      const at = Guide.find(x.a || "").filter(a => a.w === x.w), s = at.length && at.every(a => stories(a).length) ? stories(at[0]) : [];
      if (s.length === 1) out.stories.get(s[0]).list.push(x); else (out.random.get(x.w) || out.random.set(x.w, []).get(x.w)).push(x);
    }
    return out;
  }
  const stories = a => a.k === "Event" ? [] : a.s.split(", ").filter(s => s && s !== "Always" && s !== "Campaign");
  const items_ = l => l.map(x => `<li>${Icons(x.t, x.t)}${go(x.i)}${together() ? `<small>${esc(listed.format(lack(x)))}</small>` : ""}</li>`).join("");
  const more_ = (key, title, note, l) => `<details class="story" data-story="${esc(key)}"${view.shut[`story:${key}`] === 0 ? " open" : ""}><summary>${CHEVRON}<b>${title}</b><span>${note}</span></summary><ul class="wants">${items_(l) || "<li>Nothing</li>"}</ul></details>`;
  function advice() {
    const s = sort(), any = s.random.get("Any world") || [], list = [...s.stories].map(([name, o]) => ({ name, ...o, luck: s.random.get(o.world) || [] })).sort((a, b) => b.list.length - a.list.length || b.luck.length - a.luck.length);
    const best = list[0], mine = who()?.passed || {}, long = counted().filter(x => !has(x.i) && mine[x.i] > 0 && !s.here.includes(x)).sort((a, b) => mine[b.i] - mine[a.i]).slice(0, 3);
    if (!list.some(o => o.list.length || o.luck.length)) return `<p>${together() ? "Your group has" : "You have"} it all. The next reroll is just for the view.</p>`;
    return `<p><b>Best next roll: ${esc(best.world)} with ${esc(best.name)}.</b> ${plural(best.list.length, "item")} that ${together() ? "someone in your group still needs" : "you still need"} ${best.list.length === 1 ? "belongs" : "belong"} to this story, and ${best.luck.length} more can show up in ${esc(best.world)}. Some of a story's items share one choice, so one run may not give them all.</p>
      <p>An adventure rolls one world, so it is the quick way.${s.campaign.length ? ` The campaign is the only way to ${plural(s.campaign.length, "item")} in the Labyrinth and on Root Earth.` : ""} You choose the world of an adventure in the game, but not the story. Roll again if another story comes up.</p>
      <h4>By story</h4>${list.map(o => more_(o.name, `${esc(o.world)}: ${esc(o.name)}`, plural(o.list.length, "item"), o.list)).join("")}
      <h4>By world: these can show up, whatever the story</h4>${[...s.random].filter(([w]) => w !== "Any world").map(([w, l]) => more_(w, esc(w), `${plural(l.length, "item")}, in side dungeons, events and other random spots`, l)).join("")}${any.length ? more_("any", "Any world", `${plural(any.length, "item")}, not tied to one world`, any) : ""}${s.campaign.length ? more_("campaign", "Campaign only", `${plural(s.campaign.length, "item")}, Labyrinth and Root Earth`, s.campaign) : ""}
      ${long.length ? `<p class="note">Passed over most in your rolls: ${long.map(x => `${go(x.i)} (${plural(mine[x.i], "time")})`).join(", ")}. The game counts this, and a high count seems to raise the chance. That is not certain, and the dice are not sorry.</p>` : ""}`;
  }

  // ---------- before you reroll ----------
  /** What is lost with this map. Quest items and open drops go away with a reroll, what the player owns does not. */
  function before() {
    const r = roll(), own = !foreign(), quests = s => [...new Set((r.quests || []).filter(q => q.state === s).map(q => q.name.replace(/ \(\w+ Jewel\)$/, "")))], held = quests("held"), lying = quests("open");
    const all = open(), now = new Set(all.flatMap(p => p.list.map(o => o.x.i))), home = new Set(r.drops.filter(d => d.place === "Ward 13" || d.world === "Ward 13").map(d => d.item)), list = s => [...new Set(r.drops.filter(d => byId[d.item] && !byId[d.item].extra && !SPECIAL.includes(d.place) && !now.has(d.item) && !home.has(d.item) && s(d)).map(d => byId[d.item]))];
    const stuck = list(d => d.state !== "done" && missing(d).some(n => n.blocked)), closed = list(d => d.state === "done" && lack(byId[d.item]).length).filter(x => !stuck.includes(x));
    const left = [...now].filter(i => !home.has(i)).map(i => byId[i]), mine = who()?.passed || {}, rare = left.filter(x => mine[x.i] >= RARE).sort((a, b) => mine[b.i] - mine[a.i]), who_ = together() ? "someone in your group needs" : "you still need";
    const rows = [
      left.length && more_("b:left", "Still to get", plural(left.length, "item"), left), stuck.length && more_("b:stuck", "Blocked, but on this map", plural(stuck.length, "item"), stuck), closed.length && more_("b:closed", "Closed on this map", `${plural(closed.length, "item")}, taken by another choice or missed`, closed),
    ].filter(Boolean).join("");
    return `<p><b>${left.length || held.length ? `Not yet: this map still has ${[left.length && `${plural(left.length, "item")} ${who_}`, held.length && `${plural(held.length, "quest item")} ${own ? "you hold" : `${esc(view.map)} holds`}`].filter(Boolean).join(" and ")}.` : "Go ahead. Nothing on this map is left to lose."}</b> A reroll of the ${esc(r.mode.toLowerCase())} takes its quest items and everything not picked up yet. What you own stays, and so does what Ward 13 sells.</p>
      ${held.length ? `<p><b>Quest items that go away:</b> ${held.map(esc).join(", ")}. Use them first if you still can.</p>` : ""}${lying.length ? `<p><b>Quest items not picked up:</b> ${lying.map(esc).join(", ")}.</p>` : ""}
      ${rare.length ? `<p><b>Take these first:</b> ${few("rare", rare.map(x => `${go(x.i)} (not in your last ${plural(mine[x.i], "roll")})`), 4)}.</p>` : ""}${rows}
      <p class="note">Not sure? Make a backup in Backups first. Restoring it brings this map back, along with everything else as it was then.${r.quests ? "" : " This partner file is from an older version, so it lists no quest items."}</p>`;
  }

  // ---------- the clock: the tree in Ward 13 and the Blood Moon ----------
  const TREE = ["Just planted", "Seedling", "Half grown", "Full grown", "Mature Fruit", "Elder Fruit", "Celestial Fruit"], WAIT = [30, 60, 60, 120, 60, 60], MIN = 60e3;
  const at = t => new Date(t).toLocaleString([], new Date(t).toDateString() === new Date().toDateString() ? { hour: "2-digit", minute: "2-digit" } : { weekday: "short", hour: "2-digit", minute: "2-digit" });
  const inside = t => { const m = Math.ceil((t - Date.now()) / MIN); return m >= 60 ? `in ${Math.floor(m / 60)} h ${m % 60} min` : `in ${m} min`; };
  function tree() {
    const t = who()?.tree; if (!t || !TREE[t.stage]) return "";
    const from = +new Date(t.at), next = from + (WAIT[t.stage] || 0) * MIN, last = from + WAIT.slice(t.stage).reduce((a, b) => a + b, 0) * MIN, heart = items.find(x => x.n === "Ripened Heart"), top = t.stage === TREE.length - 1;
    return `<div class="timer"><h4>Thaen tree in Ward 13 <small>${TREE[t.stage]} since ${esc(at(from))}</small></h4><p>${top ? "<b>The Celestial Fruit is ready.</b> It does not get better than this, so pick it." : next <= Date.now() ? `<b>It should have grown by now.</b> It only changes when you walk into Ward 13 from another area.` : `${TREE[t.stage + 1]} from ${esc(at(next))}, ${inside(next)}.`}${top || t.stage === TREE.length - 2 ? "" : ` Celestial Fruit from ${esc(at(last))} at the earliest.`}</p>
      ${heart && !has(heart.i) ? `<p>Picked ${plural(t.picked, "time")} so far. The 4th full harvest gives ${go(heart.i)}, so let it reach Celestial each time.</p>` : ""}</div>`;
  }
  function moon() {
    const m = foreign() ? null : roll()?.moon; if (!m) return "";
    const last = m.last ? +new Date(m.last) : 0, tried = m.tried ? +new Date(m.tried) : 0, over = last + 20 * MIN, free = Math.max(last && over + 60 * MIN, tried && tried + 6 * MIN), altar = roll().places?.find(p => p.bloodMoon)?.name, want = counted().filter(x => x.a === "Blood Moon Altar" && !has(x.i));
    return `<div class="timer"><h4>Blood Moon on Yaesha <small>${last ? `last seen ${esc(new Date(last).toLocaleDateString())}` : "not seen on this map yet"}</small></h4><p>${last && Date.now() < over ? `<b>It should be up right now,</b> until about ${esc(at(over))}.` : `<b>${Math.round(m.chance)}% chance on the next try.</b> The game tries when you enter an area on Yaesha that can have one, at most every 6 minutes. Each miss adds 10%.${free > Date.now() ? ` Next try from ${esc(at(free))}, ${inside(free)}.` : ""}`}</p>
      <p>${altar ? `The altar is in ${esc(altar)}. ` : ""}${want.length ? `You still need ${want.map(x => go(x.i)).join(", ")} from it.` : "You have everything it sells."}</p></div>`;
  }
  const late = t => t && t.stage < TREE.length - 1 && +new Date(t.at) + WAIT[t.stage] * MIN <= Date.now();
  const clock = () => { const t = tree() + moon(); return t && `<section class="place nextbox" id="clock">${fold("clock", "Tree and Blood Moon", "", late(who()?.tree) ? "Should have grown" : esc(TREE[who()?.tree?.stage] || ""))}${isShut("clock") ? "" : `<div class="gpad">${t}<p class="note">Worked out from your last save and the clock of this PC. The times and chances come from the <a href="https://remnant2.wiki.gg" target="_blank" rel="noopener">Remnant 2 Wiki</a>. The Blood Moon is a chance, not a promise.</p></div>`}</section>`; };
  return {
    sort, ranked,
    draw() {
      const list = ranked(), left = new Set(list.flatMap(p => p.list.map(o => o.x.i))).size, low = left <= LOW, on = view.reroll ?? low;
      $("nextbox").innerHTML = `<section class="place nextbox">${fold("next", "What to do next", together() ? "<span>for your group</span>" : "", list.length ? `Start with ${esc(list[0].name)}` : "")}${isShut("next") ? "" : `<div class="gpad">${list.length ? `<ol>${list.slice(0, TOP).map(step).join("")}</ol>` : `<p>Clean sweep. This map has nothing left in its areas.</p>`}<button id="reroll" aria-expanded="${on}">${CHEVRON}Where to reroll</button> <button id="before" aria-expanded="${!!view.before}">${CHEVRON}Before you reroll</button>${view.before ? `<div class="advice">${before()}</div>` : ""}${on ? `<div class="advice">${low && list.length ? `<p>Only ${plural(left, "item")} left on this map.</p>` : ""}${advice()}</div>` : ""}</div>`}</section>${clock()}${Facts.since()}`;
    },
    start() {
      $("nextbox").addEventListener("click", e => {
        const b = e.target.closest("button"); if (!b) return;
        if (b.id === "reroll") { view.reroll = b.getAttribute("aria-expanded") !== "true"; draw(); $("reroll").focus({ preventScroll: true }); }
        else if (b.id === "before") { view.before = !view.before; draw(); $("before").focus({ preventScroll: true }); }
        else if (b.dataset.jump) {
          const n = b.dataset.jump; view.shut[n] = 0; $("q").value = "";
          set({ q: "", type: "", world: "", area: "", build: "", state: "", need: "", ...(["type", "name"].includes(view.sort) ? { sort: "most" } : {}) });
          [...document.querySelectorAll("#places .fold")].find(f => f.dataset.fold === n)?.scrollIntoView({ block: "center" });
        }
      });
      setInterval(() => { const c = $("clock"); if (c && !document.hidden && !$("grab").hidden && !c.contains(document.activeElement)) c.outerHTML = clock(); }, 60e3);
      $("nextbox").addEventListener("toggle", e => { const k = e.target.dataset?.story; if (k) { if (e.target.open) view.shut[`story:${k}`] = 0; else delete view.shut[`story:${k}`]; } }, true);
    },
  };
})();
