"use strict";
// Co-op for up to three players, Windows app only. Everyone exports one party file and loads the others' files.
// Any of the maps can be shown, and every item says who still needs it.
Host.party = (() => {
  const call = Host.call, say = t => $("psay").textContent = t;
  const myName = () => mem("name") || "";
  let turn = 0;

  function prepare(files) {
    group.me = myName() || "You";
    group.partners = files.map(f => ({ ...f, owned: new Set(f.character.obtained) }));
    if (view.map && !partner(view.map)?.character.rolls.length) Object.assign(view, { map: "", roll: "" });   // gone, or sent without a map
    if (files.length) marks.gpins = marks.gpins.filter(lacked);
    const need = view.need.replace(/^has:/, ""); if (need && need !== "me:" && !partner(need)) view.need = "";
  }
  /** Asks the app what each player cannot get yet on the shown map. */
  async function refresh() {
    if (!who() || !ready) return draw();                                      // asked again once the save is read
    const now = ++turn;
    try {
      const r = await call("partyBlocked", view.map, roll().mode, String(chars().indexOf(who())));
      if (now !== turn) return;
      group.blocked = r;
    } catch (e) { say(`Could not work out what is blocked: ${e.message}`); }
    draw();
  }
  async function reload() { prepare(await call("partyList")); await refresh(); }

  async function load(files) {
    const done = [];
    for (const f of files) {
      try {
        if (f.size > 4e6) throw new Error("That file is too big to be a party file.");
        done.push((await call("partyAdd", await f.text(), myName())).player);
      } catch (e) { say(`${f.name}: ${e.message}`); await reload(); return; }
    }
    await reload();
    if (done.length) say(`Loaded: ${done.join(" and ")}. ${group.partners.some(p => done.includes(p.player) && p.character.rolls.length) ? "Open Grab now and choose whose map you are on." : "They sent no map, so Grab now shows what they need on yours."}`);
  }

  function askName(first) {
    $("helloname").value = myName(); $("hellono").hidden = first; $("hello").showModal();
    $("hello").oncancel = e => { if (first) e.preventDefault(); };
    $("hello").onclose = () => { if (!myName()) $("hello").showModal(); };   // a second Escape closes it without asking
  }

  function drawTab() {
    const list = group.partners;
    $("map").hidden = !list.length; $("need").hidden = !list.length || !["grab", "atlas", "all", "extras"].includes(view.tab);
    const lists = ["all", "extras"].includes(view.tab);
    $("map").innerHTML = [["", "My map"], ...list.filter(p => p.character.rolls.length).map(p => [p.player, `${p.player}'s map`])].map(([v, t]) => `<option value="${esc(v)}"${v === view.map ? " selected" : ""}>${esc(t)}</option>`).join("");
    $("need").innerHTML = [["", lists ? "All players" : "Needed by anyone"], ["me:", `Needed by ${group.me}`], ...list.map(p => [p.player, `Needed by ${p.player}`]), ...(lists ? [["has:me:", `${group.me} ${group.me === "You" ? "have" : "has"} it`], ...list.map(p => [`has:${p.player}`, `${p.player} has it`])] : [])].map(([v, t]) => `<option value="${esc(v)}"${v === view.need ? " selected" : ""}>${esc(t)}</option>`).join("");
    $("pname").textContent = myName();
    $("pload").classList.toggle("off", list.length >= 2);
    $("plist").innerHTML = `<div class="bk"><span><b>${list.length ? `<i class="dot ${color("")}"></i>` : ""}${esc(group.me)}</b> (you)<small>${esc(who() ? `Character ${charName(who())}` : "No save loaded")}, ${count(items)} of ${items.length} items</small></span></div>` +
      list.map(p => `<div class="bk"><span><b><i class="dot ${color(p.player)}"></i>${esc(p.player)}</b><small>${esc(p.character.name)}, ${items.filter(x => p.owned.has(x.i)).length} of ${items.length} items. ${p.character.rolls.length ? "Map shared." : "Items only, no map."} From ${esc(new Date(p.savedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }))}</small></span><button data-premove="${esc(p.player)}">Remove</button></div>`).join("");
  }

  return {
    refresh, draw: drawTab,
    async start() {
      $("pmap").checked = mem("sharemap") ?? true; $("pmap").onchange = e => mem("sharemap", e.target.checked);
      $("map").onchange = e => { Object.assign(view, { map: e.target.value, roll: "", world: "", area: "" }); refresh(); };
      $("need").onchange = e => set({ need: e.target.value });
      $("prename").onclick = () => askName(false);
      $("hellono").onclick = () => $("hello").close();
      $("helloform").onsubmit = e => {
        e.preventDefault();
        const n = $("helloname").value.replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().replace(/^\.+|\.+$/g, "").trim();
        if (!n) return $("helloname").focus();
        mem("name", n); group.me = n; $("hello").close(); draw();
      };
      $("pexport").onclick = async () => {
        if (!who()) return say("Load your save first.");
        try { const f = await call("partyExport", myName(), String(chars().indexOf(who())), String(count(items)), String($("pmap").checked)); if (f) say(`Saved: ${f}. Send it to your partners.`); }
        catch (e) { say(`Not saved: ${e.message}`); }
      };
      $("pfile").onchange = e => { const f = [...e.target.files]; e.target.value = ""; load(f); };
      $("plist").onclick = async e => { const n = e.target.dataset.premove; if (n) { await call("partyRemove", n); say(`Removed: ${n}.`); await reload(); } };
      addEventListener("dragover", e => e.preventDefault());
      addEventListener("drop", e => { e.preventDefault(); const f = [...e.dataTransfer.files].filter(x => /\.floploot$/i.test(x.name)); if (f.length) { set({ tab: "party" }); load(f); } });
      if (!myName()) askName(true);
      await reload();
    },
  };
})();
