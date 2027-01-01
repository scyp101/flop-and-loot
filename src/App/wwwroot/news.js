"use strict";
// "What is new": opens once after an update, and from the Updates tab. Windows app only. Every release needs its own text here:
// 6-build-app-page.py stops when VERSION is not the newest one in CHANGELOG.md. Keep it to what a player notices.
const News = (() => {
  const VERSION = "1.3.0", IDEAS = "https://github.com/scyp101/flop-and-loot/issues/new/choose", ALL = "https://github.com/scyp101/flop-and-loot/blob/main/CHANGELOG.md";
  // The biggest one first. [tab, icon, title, text]
  const NEW = [
    ["grab", "injectable", "Know what to do next", "Grab now starts with the three best areas for you, where to reroll, and what you would lose before you do. It also tells you what is new since the last time you played, and when the Thaen tree grows."],
    ["prism", "Prism", "Prism planner", "Choose the bonuses you want. It lists what to feed, where that is in the game, and what to pick at each level."],
    ["builds", "armor", "Bigger builds", "Compare two builds, find the best armor for a weight, and fill one from what you wear or from a link."],
    ["extras", "boss", "Challenges and achievements", "How far you are with each one, with a bar for everyone in your group."],
    ["mystats", "Archetype", "A tab with your stats", "Progress per type and world, materials, levels and play time. It also shows the missing items you can pay for."],
    ["party", "coop", "Better co-op", "A shared folder keeps your group up to date. It also shows what your partners missed on your map."],
    ["atlas", "stone", "World Stones on the map", "Which ones you have lit, your last checkpoint, and the quest items of your run."],
    ["madman", "lock", "A locked checklist", "For those who want everything at its highest level. Wear the right 15 pieces in the game to open it."],
  ];
  const CHANGED = ["The search looks through whole descriptions, and Reset filters clears everything at once.", "Shorter lists: one line per item, and a dot for each player that shows who has it.", "The filters of Grab now that you use less are under More filters.", "Each start is a fresh one: no filters, and everything folded. Press a heading, or Open all.", "Each world has its own color in every tab.", "A window tells you when Cass has something you still need.", "Relic fragments have their own count, because feeding a prism takes them out of your bag. So the total went from 849 to 804 items.", "A fragment you fed to a prism no longer counts as missing.", "You always have the first color in co-op, and each partner keeps theirs."];
  const OPEN = [["Build numbers", "They matched the game for the builds we compared."], ["Shared folder", "It works in our tests, but few groups have used it yet."], ["Prism planner", "Checked against real saves. Tell us if the game offers something else."]];
  function open() {
    mem("news", VERSION);
    $("newsbody").innerHTML = `<h2>What is new in ${VERSION}</h2><p class="note">Press a line to go to that tab.</p>
      <ul class="nlist">${NEW.map(([tab, icon, t, d]) => `<li><button data-goto="${tab}">${Icons(icon)}<b>${esc(t)}</b><span>${esc(d)}</span></button></li>`).join("")}</ul>
      <div class="ncols"><section><h3>Changed</h3><ul>${CHANGED.map(t => `<li>${esc(t)}</li>`).join("")}</ul></section><section><h3>Still being tested</h3><ul>${OPEN.map(([a, b]) => `<li><b>${esc(a)}.</b> ${esc(b)}</li>`).join("")}</ul></section></div>
      <div class="nidea"><div><h3>What should come next?</h3><p>Send an idea or report a bug on GitHub. You need a free account there.</p></div><a href="${IDEAS}" target="_blank" rel="noopener">Send an idea or a bug</a></div>
      <p class="nall"><a href="${ALL}" target="_blank" rel="noopener">Every change in this version</a></p>`;
    $("news").showModal(); $("newsbody").scrollTop = 0; $("newsno").focus();
  }
  return {
    open,
    start() {
      $("newsno").onclick = () => $("news").close(); $("unews").onclick = open;
      $("newsbody").onclick = e => { const t = e.target.closest("[data-goto]")?.dataset.goto; if (t) { $("news").close(); document.querySelector(`nav [data-tab=${t}]`).click(); } };
      if (!mem("name")) mem("news", VERSION);                                 // a new player gets the help instead, there is nothing to compare with
      else if (mem("news") !== VERSION && !document.querySelector("dialog[open]")) open();
    },
  };
})();
