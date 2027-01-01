"use strict";
// Challenges that unlock items: how far the character is, and what they give. The save counts them, the app only shows it. On top of Extras,
// in the details of an item, and behind a challenge that blocks an item in Grab now.
const Challenges = (() => {
  const AWARD = "AccountAward_", LEVELS = { Survivor: "Survivor", Veteran: "Veteran", Nightmare: "Nightmare", Apocalypse: "Apocalypse", Hardcore: "Hardcore", Hardcore_Veteran: "Hardcore Veteran" };
  const TITLES = {
    [`${AWARD}Complete5Biomes`]: "Finish 5 biomes", [`${AWARD}Complete15Biomes`]: "Finish 15 biomes", [`${AWARD}Complete30Biomes`]: "Finish 30 biomes", [`${AWARD}DefeatXWorldBosses`]: "Defeat 10 world bosses",
    [`${AWARD}DefeatAllBosses`]: "Defeat every boss of the base game", [`${AWARD}Die15Times`]: "Die 15 times", [`${AWARD}FlopDodge`]: "Flop 100 times", [`${AWARD}HighFiveTeamate`]: "High five a teammate",
    [`${AWARD}HardcoreYaesha`]: "Defeat a world boss of Yaesha in Hardcore", [`${AWARD}HardcoreLosomn`]: "Defeat a world boss of Losomn in Hardcore", [`${AWARD}HardcoreNerud`]: "Defeat a world boss of N'Erud in Hardcore", [`${AWARD}HardcoreLabyrinth`]: "Defeat the Labyrinth Sentinel in Hardcore",
    "1856B8B3-49AA2901-48AE90B8-B3C89533": "Die to a boss on Apocalypse 10 times", "BCD29B16-4AD4F664-467B11B8-40B71EC6": "Revive teammates 15 times", "D627C628-4F497780-F6BC269E-A815E1FC": "Break your statue 15 times",
    "A2B810D7-4341BABE-D2BB1C9B-D5F918C8": "Defeat 50 bosses in Boss Rush", "115F6BF6-41A6EFA1-344FCFB9-9909A3B4": "Defeat 200 bosses in Boss Rush", "F70CDC55-4C3C3957-DC98CCB3-7AAB2E21": "Defeat 500 bosses in Boss Rush",
    ...Object.fromEntries(Object.entries(LEVELS).map(([k, t]) => [`${AWARD}FinishCampaign_${k}`, `Finish the campaign on ${t}`])),
  };
  const PLACES = { "Jungle World Boss": "Yaesha", "Fae World Boss": "Losomn", "Nerud World Boss": "N'Erud", "Lab Boss": "the Labyrinth", "Labyrinth World Boss": "Labyrinth Sentinel", "Final Boss": "Root Earth" };
  const campaign = c => c.id.includes("FinishCampaign");
  const steps = c => c.left.map(t => t.replace(/^Kill /, "").replace(/ - .*$/, "")).map(t => campaign(c) ? PLACES[t] || t : t === "Final Boss" ? "the last boss" : PLACES[t] || t);
  const left = c => !c.left.length ? "" : campaign(c) ? `Boss still open: ${listed.format(steps(c))}.` : `Still open: ${listed.format(steps(c))}.`;
  const title = c => TITLES[c.id] || "A challenge";
  const isDone = c => c.shared || c.have >= c.goal, wants = c => c.gives.map(i => byId[i]).filter(x => x && !has(x.i));
  const QUIPS = {
    [`${AWARD}FlopDodge`]: ["Our favorite.", "Certified flopper."], [`${AWARD}Die15Times`]: ["This one does itself."], "1856B8B3-49AA2901-48AE90B8-B3C89533": ["Taking part is what counts."],
    [`${AWARD}HighFiveTeamate`]: ["Do not leave them hanging."], "D627C628-4F497780-F6BC269E-A815E1FC": ["Take it for granite."],
  };
  Object.assign(QUIPS, {
    [`${AWARD}DefeatAllBosses`]: ["", "They had health bars. Had."], "A2B810D7-4341BABE-D2BB1C9B-D5F918C8": ["What's the rush?"], "F70CDC55-4C3C3957-DC98CCB3-7AAB2E21": ["At this point they are afraid of you."],
    "BCD29B16-4AD4F664-467B11B8-40B71EC6": ["Your friends should pay rent for the floor."], [`${AWARD}FinishCampaign_Hardcore`]: ["One life. No pressure.", "Not one flop too many."], [`${AWARD}Complete30Biomes`]: ["You should get a stamp card for this."],
  });
  const known = l => (l || []).filter(c => TITLES[c.id]), all = () => known(who()?.challenges);
  /** The same challenge of each partner: [{ p, c }]. Files from before challenges are left out. */
  const others = id => group.partners.map(p => ({ p, c: known(p.character.challenges).find(c => c.id === id) })).filter(o => o.c);
  const lacks = (c, p) => c.gives.filter(i => byId[i] && !p.owned.has(i)).length;
  const count = c => c.goal > 1 ? `${c.have.toLocaleString("en")} of ${c.goal}` : "not done yet";
  const older = () => group.partners.filter(p => !p.character.challenges).map(p => p.player);
  /** How far a partner is, in a few words. */
  const theirs_ = ({ p, c }) => { const mine = all().find(o => o.id === c.id), same = mine && !isDone(mine) && c.left.length && mine.left.join() === c.left.join(); return isDone(c) ? lacks(c, p) ? "done, item not picked up yet" : "done" : `${count(c)}${same ? `, the same still open as ${group.me === "You" ? "you" : group.me}` : c.left.length ? `. ${left(c).replace(/\.$/, "")}` : ""}`; };
  const team = c => others(c.id).length ? `<ul class="team">${others(c.id).map(o => `<li class="need"><span class="${color(o.p.player)}">${esc(o.p.player)}</span> ${esc(theirs_(o))}</li>`).join("")}</ul>` : "";
  /** One bar per player with the number behind it: the player first, then every partner in their own color. */
  function bars(c) {
    const line = (o, name, cls) => { const d = isDone(o), t = d ? "done" : o.goal > 1 ? count(o) : "0 of 1"; return `<progress class="${cls}" max="${o.goal}" value="${d ? o.goal : o.have}" title="${esc(`${name}: ${t}`)}" aria-label="${esc(`${title(c)}, ${name}`)}"></progress><b class="${cls}">${esc(t)}</b>`; };
    return `<div class="bars">${line(c, group.me, "p1")}${others(c.id).map(o => line(o.c, o.p.player, color(o.p.player))).join("")}</div>`;
  }
  const gives = (c, l) => few(`ch:${c.id}`, l.map(x => go(x.i)), 2);
  let page = "", opened = "";                                                  // the group that shows, and the challenge that is open
  function row(c) {
    const l = wants(c), done = isDone(c), on = opened === c.id;
    return `<li class="${on ? "open" : ""}"><button class="nm" data-chal="${esc(c.id)}" aria-expanded="${on}">${esc(title(c))}${CHEVRON}</button>${bars(c)}<p>${gives(c, l.length ? l : c.gives.map(i => byId[i]).filter(Boolean))}</p>${on ? `<div class="chmore">${done ? `<p>${l.length ? "Done. Now you can get what is listed above." : "Done, and you have everything from it."}</p>` : ""}${c.shared ? "<p>Another of your characters did this, and it counts for all of them.</p>" : ""}${!done && c.left.length ? `<p>${esc(left(c))}</p>` : ""}${!done && !c.left.length ? `<p>Unlocks ${plural_(c.gives.filter(i => byId[i]).length)}.</p>` : ""}${team(c)}${QUIPS[c.id]?.[done ? 1 : 0] ? `<p class="quip">${QUIPS[c.id][done ? 1 : 0]}</p>` : ""}</div>` : ""}</li>`;
  }
  const plural_ = n => `${n} item${n === 1 ? "" : "s"}`;
  return {
    draw() {
      const list = all().filter(c => hit(title(c), left(c)) || c.gives.some(i => byId[i] && search(byId[i]))), start = asked && view.q ? 0 : 1; $("chalbox").hidden = !list.length; if (!list.length) return;
      const get = list.filter(c => isDone(c) && wants(c).length), going = list.filter(c => !isDone(c)).sort((a, b) => b.have / b.goal - a.have / a.goal), rest = list.filter(c => isDone(c) && !wants(c).length), help = rest.filter(c => others(c.id).some(o => !isDone(o.c) || lacks(o.c, o.p))), done = rest.filter(c => !help.includes(c));
      const pages = [["todo", "Still to do", going], ["get", "Pick up the item", get], ["help", "Help a partner", help], ["done", "Done", done]].filter(([, , l]) => l.length), now = pages.find(([k]) => k === page) || pages[0];
      $("chalbox").innerHTML = `<section class="place">${fold("challenges", "Challenges that unlock items", "", `${list.length - going.length} of ${list.length} done`, start)}${isShut("challenges", start) ? "" : `<div class="gpad"><div class="seg pages">${pages.map(([k, t, l]) => `<button data-chpage="${k}" aria-pressed="${k === now[0]}">${t} ${l.length}</button>`).join("")}</div>${going.length || view.q ? "" : `<p>${list.length} of ${list.length} done. Now go outside. Mind the Root.</p>`}<ul class="cards">${now[2].map(row).join("")}</ul><p class="note">Counted by the game, read from your save. Press a challenge to see what is still open. Most of these unlock an item for sale in Ward 13.${older().length ? ` ${esc(listed.format(older()))} sent a file from an older version, so ask for a new one.` : ""}</p></div>`}</section>`;
    },
    /** How many a character has done: { done, all }. */
    tally: c => { const l = known(c?.challenges); return { done: l.filter(isDone).length, all: l.length }; },
    start() {
      $("chalbox").addEventListener("click", e => {
        const b = e.target.closest("[data-chal],[data-chpage]"); if (!b) return; const { chal: c, chpage: p } = b.dataset;
        if (p) page = p; else opened = opened === c ? "" : c;
        draw(); $("chalbox").querySelector(p ? `[data-chpage="${p}"]` : `[data-chal="${CSS.escape(c)}"]`)?.focus({ preventScroll: true });
      });
    },
    /** For the details of an item. */
    line(x) {
      const mates = group.partners.filter(p => theirs(p, x) === false).flatMap(p => known(p.character.challenges).filter(c => c.gives.includes(x.i)).map(c => `<p><b>${esc(p.player)}:</b> ${esc(title(c))}, ${esc(theirs_({ p, c }))}.</p>`)).join("");
      return (has(x.i) ? "" : all().filter(c => c.gives.includes(x.i)).map(c => `<p><b>Your progress:</b> ${esc(title(c))}, ${isDone(c) ? "done" : `${count(c)}. ${esc(left(c))}`.trim().replace(/\.$/, "")}.</p>`).join("")) + mates;
    },
    /** What moved between two snapshots: [title, before, now, goal]. */
    steps: (was, now) => all().filter(c => (now[c.id] ?? 0) > (was[c.id] ?? 0)).map(c => [title(c), was[c.id] ?? 0, now[c.id], c.goal]),
    /** Behind the name of a challenge that blocks an item: " (57 of 100)". */
    count(id, player = "") { const c = id && known(player ? group.partners.find(p => p.player === player)?.character.challenges : who()?.challenges).find(c => c.id === id); return c && !isDone(c) && c.goal > 1 ? ` (${count(c)})` : ""; },
  };
})();
