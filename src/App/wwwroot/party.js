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
    const need = view.need.replace(/^has:/, ""); if (need && (need === "all:" ? !files.length : need !== "me:" && !partner(need))) view.need = "";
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

  // ---------- the shared folder ----------
  // sync: { on, dir, id, skip }. id names this player's one file in the folder, skip lists players that are left out.
  const sync = () => ({ on: false, dir: "", id: "", skip: [], ...mem("sync") }), setSync = o => mem("sync", { ...sync(), ...o }), ssay = t => $("syncsay").textContent = t;
  let clock = 0, running = false, seen = [];
  /** Writes the own file and takes the others' files. Runs every 15 seconds and after each new save. Nothing to do costs next to nothing. */
  async function exchange(byHand) {
    clearTimeout(clock); const s = sync(); if (!s.on || !s.dir || running) return;
    clock = setTimeout(exchange, 15000);
    if (!who() || !ready) return byHand && ssay("Waits for your save.");
    if (!myName()) return ssay("Enter your name first.");
    running = true;
    try {
      const r = await call("partySync", s.dir, s.id, myName(), String(chars().indexOf(who())), String($("pmap").checked), s.skip.join("\n"));
      const was = seen.join("\n"); seen = r.seen;
      if (was !== seen.join("\n")) drawSync(); if (r.changed.length) await reload();
      const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      ssay(r.tooMany ? "There are more players in this folder than fit in a group. Untick the ones you do not play with." : `Up to date at ${time}. Everybody knows what you do not have. ${seen.filter(n => !s.skip.includes(n)).length ? `In your group: ${seen.filter(n => !s.skip.includes(n)).join(" and ")}.` : "No one else is in this folder yet."}${r.problems.length ? ` Not used: ${r.problems.join(" ")}` : ""}`);
    } catch (e) { ssay(e.message); }
    running = false;
  }
  function drawSync() {
    const s = sync(); $("syncon").checked = s.on; $("syncdir").value = s.dir; $("syncset").hidden = !s.on;
    $("syncwho").innerHTML = s.on && seen.length ? seen.map(n => `<label class="switch small"><input type="checkbox" data-sync="${esc(n)}"${s.skip.includes(n) ? "" : " checked"}> Play with ${esc(n)}</label>`).join("") : "";
  }
  function startSync() {
    const useFolder = d => { if (!d) return; seen = []; setSync({ dir: d, id: sync().id || Array.from(crypto.getRandomValues(new Uint8Array(10)), n => "abcdefghijkmnpqrstuvwxyz23456789"[n % 32]).join(""), skip: [] }); drawSync(); exchange(true); };
    $("syncon").onchange = async e => { setSync({ on: e.target.checked }); ssay(""); drawSync(); if (!e.target.checked) return clearTimeout(clock); if (sync().dir) exchange(true); else useFolder(await Host.browse("")); };
    $("syncbrowse").onclick = async () => useFolder(await Host.browse(sync().dir));
    $("syncdir").onchange = e => useFolder(e.target.value.trim());
    $("syncwho").onchange = async e => {
      const n = e.target.dataset.sync, skip = sync().skip.filter(x => x !== n); if (!e.target.checked) { skip.push(n); if (partner(n)) await call("partyRemove", n); }
      setSync({ skip }); await reload(); drawSync(); exchange(true);
    };
    drawSync(); exchange();
  }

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

  /** Who can help whom: what one has and the other misses. Only a map with the item can give it, so this is a hint and not a promise. */
  const help = p => { const n = (he, me) => `<td class="n">${counted().filter(x => p.owned.has(x.i) === he && has(x.i) === me).length}</td>`; return n(true, false) + n(false, true) + n(false, false); };
  function drawTab() {
    const list = group.partners;
    $("map").hidden = !list.length; $("need").hidden = !list.length || !["grab", "atlas", "all", "extras"].includes(view.tab);
    const lists = ["all", "extras"].includes(view.tab);
    $("map").innerHTML = [["", "My map"], ...list.filter(p => p.character.rolls.length).map(p => [p.player, `${p.player}'s map`])].map(([v, t]) => `<option value="${esc(v)}"${v === view.map ? " selected" : ""}>${esc(t)}</option>`).join("");
    $("need").innerHTML = [["", lists ? "All players" : "Someone needs it"], ...(list.length ? [["all:", "Everyone needs it"]] : []), ["me:", `Needed by ${group.me}`], ...list.map(p => [p.player, `Needed by ${p.player}`]), ...(lists ? [["has:me:", `${group.me} ${group.me === "You" ? "have" : "has"} it`], ...list.map(p => [`has:${p.player}`, `${p.player} has it`])] : [])].map(([v, t]) => `<option value="${esc(v)}"${v === view.need ? " selected" : ""}>${esc(t)}</option>`).join("");
    $("pname").textContent = myName();
    $("pload").classList.toggle("off", list.length >= 2);
    const of = n => `<td class="n">${n} of ${counted().length}</td>`, nl = list.length ? "" : `<p class="note">No partner loaded yet. Nobody to revive, nobody to blame.</p>`;
    $("plist").innerHTML = `<table class="mt"><thead><tr><th>Player</th><th>Plays</th><th class="n">Items</th>${list.length ? `<th class="n">Has, you miss</th><th class="n">Misses, you have</th><th class="n">You both miss</th><th>Map</th><th>File from</th><th></th>` : ""}</tr></thead><tbody>
      <tr><td><b>${list.length ? `<i class="dot ${color("")}"></i>` : ""}${esc(group.me)}</b> (you)</td><td>${who() ? esc(charName(who())) : "No save loaded"}</td>${of(count(counted()))}${list.length ? '<td colspan="6"></td>' : ""}</tr>${list.map(p => `
      <tr><td><b><i class="dot ${color(p.player)}"></i>${esc(p.player)}</b>${p.character.challenges ? "" : "<small>This file is from an older version, so it has no challenge progress. Ask for a new one.</small>"}</td><td>${esc(p.character.name)}</td>${of(counted().filter(x => p.owned.has(x.i)).length)}${help(p)}<td>${p.character.rolls.length ? "Shared" : "None<small>Travels light.</small>"}</td><td>${esc(new Date(p.savedAt).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }))}</td><td><button data-premove="${esc(p.player)}" aria-label="Remove ${esc(p.player)}">Remove</button></td></tr>`).join("")}</tbody></table>${nl}`;
    $("pfull").hidden = list.length < 2; $("pmiss").innerHTML = view.tab === "party" ? Facts.missed() : "";
  }

  return {
    refresh, draw: drawTab, exchange,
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
        mem("name", n); group.me = n; $("hello").close(); draw(); exchange(true); Help.first();
      };
      $("pexport").onclick = async () => {
        if (!who()) return say("Load your save first.");
        try { const f = await call("partyExport", myName(), String(chars().indexOf(who())), String(count(counted())), String($("pmap").checked)); if (f) say(`Saved: ${f}. Send it to your partners.`); }
        catch (e) { say(`Not saved: ${e.message}`); }
      };
      $("pfile").onchange = e => { const f = [...e.target.files]; e.target.value = ""; load(f); };
      $("plist").onclick = async e => { const n = e.target.dataset.premove; if (n) { await call("partyRemove", n); if (sync().on && seen.includes(n)) { setSync({ skip: [...new Set([...sync().skip, n])] }); drawSync(); } say(`Removed: ${n}. Nobody saw a thing.`); await reload(); } };
      addEventListener("dragover", e => e.preventDefault());
      addEventListener("drop", e => { e.preventDefault(); const f = [...e.dataTransfer.files].filter(x => /\.floploot$/i.test(x.name)); if (f.length) { set({ tab: "party" }); load(f); } });
      await call("profile", Profiles.now());
      if (!myName()) askName(true);
      await reload(); startSync();
    },
  };
})();
