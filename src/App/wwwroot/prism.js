"use strict";
// The Prism tab, Windows app only. A number in the save decides every choice a prism will offer, so the app (Prisms.cs) can work out
// what to feed and what to pick to reach the bonuses a player wants. It shows nothing of what is to come before a button asks for it.
const Prism = (() => {
  const SINGLES = 5, NEW = "The game has not set up this prism yet, so nobody can know its choices. Equip it in the game, touch a World Stone, and come back.", WHY = {
    Empty: "Pick at least one bonus.", TooManyFusions: "A prism can hold four fusions at most. The fifth bonus has to be a single one.",
    SingleIsFusionPart: "A single bonus you picked is also part of a fusion you picked. The fusion uses it up, so you cannot have both.",
    SharedFusionPart: "Two of the fusions need the same bonus, and a prism can only hold it once.", DuplicateSegment: "You picked the same bonus twice.",
    AbsorbedPart: "A bonus you want is already used up by a fusion on this prism.", ExcessWildcards: "This prism holds too many bonuses that are not in your goal.",
    SlotLocked: "This prism has too few free places left to make the fusions you want.",
  };
  let parts = null, chosen = 0, turn = 0, drawn = "", planned = false, last = null, sure = "";
  const prisms = () => who()?.prisms || [], part = row => parts.find(p => p.row === row), nameOf = row => part(row)?.name || row;
  const full = p => p.kind === "fusion" ? `${p.name} (${p.parts.map(nameOf).join(" + ")})` : p.name;
  const nr = new Intl.NumberFormat("en"), rowOf = x => (x && (parts.find(p => p.id === x.i) || parts.find(p => p.name === x.n && (x.t === "Prism legendary") === (p.kind === "legendary"))))?.row;
  const bag = row => who().fragments[part(row)?.id], fragment = row => byId[part(row)?.id]?.n || nameOf(row), feedKey = s => JSON.stringify([slot(who()), chosen, s.feed.map(f => [f, bag(f)])]);
  const bar = fed => !fed ? 0 : Math.round(fed >= 32 ? 100 : 1 + fed * 79 / 31);
  /** How full the bar under Roll Chances is once a fragment is fed, in percent. The same curve as the game: a fed level of 15 fills 39%. */
  const chance = (p, row) => { const l = bag(row), fed = (p.fed.find(f => f.row === row)?.level || 0) + (l <= 1 ? 1 : l + 1); return bar(fed); };
  /** The goal of a prism is kept with the marks, so it is still there after hours of play. */
  const keyOf = () => `${slot(who())}:${prisms()[chosen].id}`, store = () => { (marks.prisms ||= {})[keyOf()] = picks().map(s => s.value).filter(Boolean); keep("marks"); };
  const picks = () => [...$("prgoal").querySelectorAll("select")], say = html => $("prout").innerHTML = html;
  const fill = rows => { const l = rows.filter(r => part(r)?.kind !== "legendary"); picks().forEach((s, n) => s.value = s.id === "prleg" ? rows.find(r => part(r)?.kind === "legendary") || "" : l[n] || ""); clear(); };
  const clear = () => { turn++; planned = false; facts(); say('<h2>Steps</h2><p class="note">Choose what you want on the prism, then press Work it out. The steps show up here.</p>'); };
  const levels = n => `${n} level${n === 1 ? "" : "s"}`, level = (slots, row) => slots.find(s => s.row === row)?.level;
  /** The line on top and the levels next to the goal. r is a plan, once there is one. */
  function facts(r) {
    const p = prisms()[chosen], end = r?.steps.at(-1)?.slots, feeds = r?.steps.reduce((n, s) => n + s.feed.length, 0), cell = (t, v) => `<div><dt>${t}</dt><dd>${v}</dd></div>`; let left = p.experience, reach = 0;
    if (r) for (const s of r.steps) { left -= s.cost; if (left < 0) break; reach++; }
    $("prnow").innerHTML = cell("Stored experience", nr.format(p.experience)) + cell("For the next level", nr.format(p.needed)) + (end ? cell("Enough for", levels(reach)) + cell("Whole plan", `${nr.format(r.cost)} <small>for ${levels(r.steps.length)}</small>`) + cell("Still missing", r.cost > p.experience ? nr.format(r.cost - p.experience) : "Nothing") + cell("Fragments to feed", feeds || "None") : "");
    for (const s of picks()) { const [now, after] = s.closest("tr").querySelectorAll(".n"), on = p.slots.some(x => x.row === s.value), leg = s.id === "prleg"; now.textContent = !s.value ? "" : !on ? "None" : leg ? "Yes" : level(p.slots, s.value); after.textContent = !s.value || !end ? "" : leg ? "Yes" : level(end, s.value) || ""; }
    return reach;
  }
  /** The stones of the prism screen in the game, clockwise: eight outer and seven inner ones per color. Each has its fragment and its place in the picture. */
  const RING = "CriticalDamage,905,402 WeakspotDamage,985,310 RangedDamage,1088,235 MeleeDamage,1208,205 ModDamage,1332,195 SkillDamage,1463,215 ExplosiveDamage,1577,267 StatusDamage,1668,350 RangedCritChance,1018,460 MeleeCritChance,1082,392 ModCritChance,1184,345 SkillCritChance,1285,320 RangedFireRate,1398,325 RangedChargeSpeed,1488,368 MeleeAttackSpeed,1577,432 Health,1743,455 HealthFlat,1780,575 HealthRegen,1787,707 HealingEffectiveness,1768,830 GreyHealthRate,1717,945 Stamina,1637,1035 StaminaFlat,1527,1110 DamageReduction,1410,1145 ArmorEffectiveness,1633,518 ArmorFlat,1659,622 ShieldEffectiveness,1662,735 ShieldDuration,1632,826 EvadeSpeed,1570,920 EvadeDistance,1490,985 ReviveSpeed,1385,1015 MovementSpeed,1280,1152 WeaponSpread,1152,1138 IdealRange,1033,1075 ReloadSpeed,947,995 WeaponSwapSpeed,875,895 AmmoReserves,836,772 ProjectileSpeed,828,645 HeatGenReduction,853,510 CastSpeed,1280,1025 ModGeneration,1175,1005 ModDuration,1083,952 SkillCooldown,1008,880 SkillDuration,970,775 ConsumableSpeed,956,668 ConsumableDuration,970,568".split(" ").map((s, n) => { const [id, x, y] = s.split(","), c = ["Red", "Blue", "Yellow"][Math.floor(n / 15)], k = n % 15; return { id: "RelicFragment_" + id, x: +x, y: +y, c, where: `${c}, ${k < 8 ? "outer" : "inner"} ring, stone ${k < 8 ? k + 1 : k - 7} of ${k < 8 ? 8 : 7}` }; });
  const stone = row => RING.find(s => s.id === part(row)?.id), titled = id => byId[id]?.n || id;
  /** The map of the prism screen. The rows to feed are numbered, and a pressed stone says its name below. */
  const ring = (rows = []) => `<figure class="ring"><svg viewBox="770 130 1080 1090" role="group" aria-label="The fragments around a prism, as in the game"><circle cx="1310" cy="672" r="482"/><circle cx="1310" cy="672" r="354"/><circle cx="1310" cy="672" r="245"/><text x="1310" y="684">Your prism</text>${RING.map(s => { const n = rows.findIndex(r => part(r)?.id === s.id) + 1; return `<g class="stone ${s.c}${n ? " feed" : ""}" data-stone="${s.id}" role="button" tabindex="0" aria-pressed="false" aria-label="${esc(titled(s.id))}. ${s.where}"><title>${esc(titled(s.id))}</title><path transform="translate(${s.x} ${s.y}) rotate(${Math.round(Math.atan2(s.y - 672, s.x - 1310) * 180 / Math.PI + 90)})" d="M-30-38L26-42L38-4L2 46L-34 2Z"/>${n ? `<text x="${s.x}" y="${s.y + 13}">${n}</text>` : ""}</g>`; }).join("")}</svg><figcaption role="status">Press a stone to see its name.</figcaption></figure>`;
  function press(e) {
    const g = e.target.closest?.("[data-stone]"); if (!g || e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return; e.preventDefault();
    const f = g.closest(".ring"), l = who().fragments?.[g.dataset.stone]; for (const o of f.querySelectorAll("[data-stone]")) o.setAttribute("aria-pressed", o === g);
    f.querySelector("figcaption").innerHTML = `<b>${esc(titled(g.dataset.stone))}</b>${l === undefined ? "" : `, ${quality(l)} in your bag`}<br>${RING.find(s => s.id === g.dataset.stone).where}, clockwise${byId[g.dataset.stone]?.o ? `<br>${esc(onPrismName(byId[g.dataset.stone]))}` : ""}`;
  }
  /** Every fragment with its quality and level, the best first, and how full its bar is on the prism that is chosen. */
  function bagTable() {
    const c = who(), box = $("prfragbody"); $("prfrags").hidden = !c?.fragments; if (!c?.fragments) return;
    const all = items.filter(x => x.t === FRAGMENT).map(x => ({ x, l: c.fragments[x.i], bar: bar(prisms()[chosen]?.fed.find(f => part(f.row)?.id === x.i)?.level || 0) })).sort((a, b) => (b.l ?? -1) - (a.l ?? -1) || a.x.n.localeCompare(b.x.n));
    const names = [0, 1, 2, 3, 4, 5, 6].map(n => [quality(n * 5 + 1), n === 6 ? "31" : `${n * 5 + 1} to ${n * 5 + 5}`, all.filter(o => o.l !== undefined && Math.floor((Math.max(o.l, 1) - 1) / 5) === n).length]), k = Math.ceil(all.length / 3), fed = all.some(o => o.bar);
    const row = o => `<tr><td>${go(o.x.i)}</td><td>${o.l === undefined ? `<span class="gone_">${esc(fragmentText(o.x) || "Not found")}</span>` : quality(o.l)}</td><td>${o.l === undefined ? "" : Math.max(o.l, 1)}</td>${fed ? `<td>${o.bar ? `${o.bar}%` : ""}</td>` : ""}</tr>`;
    box.innerHTML = `<div class="ringed"><div><p>A fragment has 31 levels. The game shows them as a name with +1 to +4, so Solid +3 is level 14.</p><table class="mt"><thead><tr><th>Name</th><th class="n">Levels</th><th class="n">You have</th></tr></thead><tbody>${names.map(([t, l, n]) => `<tr><td><b>${t}</b></td><td class="n">${l}</td><td class="n">${n || ""}</td></tr>`).join("")}</tbody></table></div><div><p>Where each fragment is around a prism in the game.</p>${ring()}</div></div>
      ${fed ? `<p>The last column is the bar under Roll Chances in the game, for the fragments you fed to your ${esc(byId[prisms()[chosen].id]?.n || "prism")}.</p>` : ""}<div class="trio">${[0, 1, 2].map(n => `<table class="tally"><thead><tr><th>Fragment</th><th>Quality</th><th>Level</th>${fed ? "<th>Bar</th>" : ""}</tr></thead><tbody>${all.slice(n * k, n * k + k).map(row).join("")}</tbody></table>`).join("")}</div>`;
  }
  const buildRows = () => { const b = Builds.kit.current() && Builds.kit.now(); return b ? Object.keys(b.slots).filter(k => /^bonus|^legendary$/.test(k)).map(k => rowOf(byId[b.slots[k]])).filter(Boolean) : []; };

  async function draw() {
    const none = !prisms().length; $("prbox").hidden = none; $("prnone").hidden = !none; if (none) { drawn = ""; bagTable(); return; }
    if (!parts) { parts = await Host.call("prismParts"); if (!prisms().length) return; }
    if (!prisms()[chosen]) chosen = 0;
    bagTable();
    $("prbuild").hidden = !buildRows().length;
    const p = prisms()[chosen], sign = JSON.stringify([slot(who()), chosen, prisms()]); if (sign === drawn) return;
    const again = planned && drawn.startsWith(JSON.stringify([slot(who()), chosen]).slice(0, -1)); drawn = sign;
    const options = kind => parts.filter(x => x.kind === kind).sort((a, b) => a.name.localeCompare(b.name)).map(x => `<option value="${esc(x.row)}">${esc(full(x))}</option>`).join("");
    $("prwhich").innerHTML = prisms().map((x, n) => `<button data-n="${n}" aria-pressed="${n === chosen}">${esc(byId[x.id]?.n || "Prism")}, level ${x.level}</button>`).join("");
    const row = (name, id, list) => `<tr><td><select aria-label="${name}"${id}><option value="">${name}: anything</option>${list}</select></td><td class="n"></td><td class="n"></td></tr>`;
    $("prgoal").innerHTML = `<thead><tr><th>Bonus you want</th><th class="n">Now</th><th class="n">After</th></tr></thead><tbody>${Array.from({ length: SINGLES }, (_, n) => row(`Bonus ${n + 1}`, "", `<optgroup label="Fusions">${options("fusion")}</optgroup><optgroup label="Single">${options("single")}</optgroup>`)).join("")}${row("Legendary bonus", ' id="prleg"', options("legendary"))}</tbody>`;
    $("prnext").hidden = !p.next.length; const kept = marks.prisms?.[keyOf()];
    fill(Array.isArray(kept) ? kept.filter(part) : p.slots.map(s => s.row)); if (again) plan();                 // the save moved on, so the steps follow
  }
  function result(r, p) {
    if (r.state === "new") return `<p class="bad">${NEW}</p>`;
    if (r.state === "goal") return `<p class="bad">${WHY[r.reason] || "No prism can hold these together."}</p>`;
    if (r.state === "blocked") return `<p class="bad">${WHY[r.reason]} Cleanse the prism in the game to start over, touch a World Stone so the game saves, then plan again.</p>`;
    if (r.state === "slow") return "<p class=\"bad\">This one takes too long to work out. Try it with fewer bonuses.</p>";
    if (r.state === "none" && r.missing.length) return `<p class="bad">No way found with the fragments in your bag.</p><p>It should work with ${r.missing.length === 1 ? "one more fragment" : "these fragments"} in your bag: ${r.missing.map(f => `<b>${esc(fragment(f))}</b>`).join(" and ")}. Do not level this prism before that. The next level can block your goal for good.</p>`;
    if (r.state === "none") return "<p class=\"bad\">No way found from here. Try fewer bonuses, or other ones.</p>";
    if (!r.steps.length) return "<p>This prism already has all of that.</p>";
    const reach = facts(r), [first, ...rest] = r.steps, ANY = "Take any of the three, then cleanse one level.", feed = s => s.feed.length ? `First feed ${s.feed.map(f => `<b>${esc(fragment(f))}</b> (${quality(bag(f))})`).join(" and ")}.` : "";
    const stop = n => n === reach ? '<tr class="stop"><td colspan="5">Your stored experience ends here. The steps below need more.</td></tr>' : "";
    const rows = rest.map((s, n) => `${stop(n + 1)}<tr${n + 1 >= reach ? ' class="later"' : ""}><td class="n">${s.level}</td><td>${s.feed.length ? `<small>${feed(s)}</small>` : ""}${s.pick ? `<b>${esc(nameOf(s.pick))}</b>` : ANY}</td><td class="n">${level(s.slots, s.pick) || ""}</td><td>${s.offer.filter(o => o !== s.pick).map(o => esc(nameOf(o))).join(", ")}</td><td class="n">${nr.format(s.cost)}</td></tr>`).join("");
    const food = first.feed.length ? `<h2>Before level ${first.level}: feed ${first.feed.length === 1 ? "this fragment" : "these fragments"}</h2><div class="ringed"><div><table class="mt"><thead><tr><th>Fragment</th><th>In your bag</th><th class="n">Roll Chances bar after</th></tr></thead><tbody>${first.feed.map((f, n) => `<tr><td>${n + 1}. <b>${esc(fragment(f))}</b>${stone(f) ? `<small>${stone(f).where}, clockwise</small>` : ""}${byId[part(f)?.id]?.o ? `<small>${esc(onPrismName(byId[part(f).id]))}</small>` : ""}</td><td>${quality(bag(f))}</td><td class="n">${chance(p, f)}%</td></tr>`).join("")}</tbody></table></div>${ring(first.feed)}</div>` : "";
    if (food && sure !== feedKey(first)) return `${food}<p>Does the game show the same quality? One level of difference can change what it offers, and a fragment you feed is gone.</p><div class="do"><button class="solid" id="prsame">Yes, it is the same</button><button id="prother">No, it is different</button></div><p id="prwarn" role="status"></p>`;
    return `${food}<h2>Now: level ${first.level}</h2><p class="note">${food ? "After feeding, the" : "The"} game offers these three. If it shows others, stop, touch a World Stone and look again.${reach ? "" : " Your stored experience is not enough for this level yet."}</p>${offer(p, first)}${first.pick ? "" : `<p>${ANY}</p>`}
      ${rest.length ? `<h2>After that</h2>${r.rerolls ? `<p class="note">The legendary bonus takes ${r.rerolls} more roll${r.rerolls === 1 ? "" : "s"} at the top: cleanse one level and level up again.</p>` : ""}${r.state === "partial" ? '<p class="note">There may be a shorter way, but this one works.</p>' : ""}<table class="mt"><thead><tr><th class="n">Level</th><th>Pick</th><th class="n">Becomes</th><th>Also offered</th><th class="n">Experience</th></tr></thead><tbody>${rows}</tbody><tfoot><tr><td colspan="4">All experience for this plan, with level ${first.level}</td><td class="n">${nr.format(r.cost)}</td></tr><tr><td colspan="4">You have stored</td><td class="n">${nr.format(p.experience)}</td></tr><tr><td colspan="4">${r.cost > p.experience ? "You still need" : "You have enough"}</td><td class="n">${r.cost > p.experience ? nr.format(r.cost - p.experience) : ""}</td></tr></tfoot></table><p class="note">The list follows your save. A fragment you feed is gone from your bag.</p>` : ""}`;
  }
  /** The three choices of one level, as the game shows them. With a plan, the right one is marked. */
  const offer = (p, s) => `<ul class="offer">${s.offer.map(o => { const on = level(p.slots, o), yes = o === s.pick, to = yes && level(s.slots, o); return `<li${yes ? ' class="yes"' : ""}><b>${esc(nameOf(o))}</b>${on ? to ? `${on} to ${to}` : `${on} now` : "Not on it yet"}${yes ? "<em>Pick this one</em>" : ""}</li>`; }).join("")}</ul>`;
  async function plan() {
    const now = ++turn, p = prisms()[chosen], goal = picks().map(s => s.value).filter(Boolean); if (new Set(goal).size < goal.length) return say(`<p class="bad">${WHY.DuplicateSegment}</p>`);
    say("<p>Working it out. This can take up to 15 seconds.</p>"); $("prgo").disabled = true;
    try { store(); const r = await Host.call("prismPlan", String(chars().indexOf(who())), String(chosen), goal.join("\n")); if (now === turn) { planned = true; last = r; say(result(r, p)); } }
    catch (e) { if (now === turn) say(`<p class="bad">That did not work: ${esc(e.message)}</p>`); }
    finally { $("prgo").disabled = false; }
  }
  return {
    draw,
    start() {
      const how = $("prhow"); how.open = !mem("prhow"); how.addEventListener("toggle", () => mem("prhow", 1));   // open until the player folds it once, then every start has it folded
      $("prwhich").onclick = e => { const n = e.target.dataset.n; if (n) { chosen = +n; planned = false; draw(); $("prwhich").children[n]?.focus(); } };
      $("prgoal").onchange = () => { store(); clear(); };
      $("prnext").onclick = () => { clear(); say(`<h2>Your next choice</h2><p class="note">Feeding a fragment first can change it.</p>${offer(prisms()[chosen], { offer: prisms()[chosen].next })}`); };
      const set = rows => { fill(rows); store(); };
      $("prkeep").onclick = () => set(prisms()[chosen].slots.map(s => s.row)); $("prbuild").onclick = () => set(buildRows()); $("prclear").onclick = () => set([]);
      $("prgo").onclick = plan; for (const t of ["click", "keydown"]) $("prism").addEventListener(t, press);
      $("prout").onclick = e => {
        if (e.target.id === "prsame") { sure = feedKey(last.steps[0]); say(result(last, prisms()[chosen])); $("prout").querySelector(".offer").scrollIntoView({ block: "nearest" }); }
        if (e.target.id === "prother") $("prwarn").textContent = "Do not feed it. Touch a World Stone, so the game saves, and the list follows. If it is still different after that, do not use this plan.";
      };
    },
  };
})();
