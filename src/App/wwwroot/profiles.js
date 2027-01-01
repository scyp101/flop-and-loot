"use strict";
// Profiles, Windows app only. The profile in use lives under the normal names of localStorage. The others wait under "p.<id>.<name>".
// Backups and the update choice belong to the app and not to a profile.
const Profiles = (() => {
  const KEYS = ["marks", "numbers", "name", "sharemap", "theme", "state", "path", "nosave", "helped", "sync", "since", "colors", "news", "cass", "madman"], KIND = "Flop & Loot profile", MAX = 12;
  const KIND_OF = { look: ["numbers", "theme"], marks: ["marks"], all: KEYS };
  const get = k => localStorage.getItem("r2c." + k), put = (k, v) => v === null ? localStorage.removeItem("r2c." + k) : localStorage.setItem("r2c." + k, v);
  const book = () => { const b = mem("profiles"); return b?.list?.length ? b : { now: "", list: [{ id: "", name: "Main" }] }; };
  const say = t => $("profsay").textContent = t, id = () => Date.now().toString(36), cleanName = t => String(t ?? "").replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 30);
  const waiting = (i, k) => `p.${i}.${k}`;
  let naming = null;                                                         // the profile whose name is being changed

  /** Leaves the page as it is and opens it again. Nothing may be saved in between, or it would land in the wrong profile. */
  function reopen() { mem.off = true; location.reload(); }
  function change(to) {
    const b = book(); if (to === b.now) return;
    mem.off = true;
    for (const k of KEYS) { put(waiting(b.now, k), get(k)); put(k, get(waiting(to, k))); put(waiting(to, k), null); }
    b.now = to; localStorage.setItem("r2c.profiles", JSON.stringify(b)); reopen();
  }
  function add(name, values) {
    const b = book(); if (b.list.length >= MAX) { say(`There is room for ${MAX} profiles. Delete one first.`); return null; }
    const n = { id: id(), name }; b.list.push(n);
    for (const k in values) if (values[k] !== null) put(waiting(n.id, k), values[k]);
    mem("profiles", b); return n.id;
  }
  const taken = (name, but) => book().list.some(p => p.id !== but && p.name.toLowerCase() === name.toLowerCase());
  const free = name => { let n = name; for (let k = 2; taken(n); k++) n = `${name} ${k}`; return n; };

  function drawList() {
    const b = book();
    $("profrows").innerHTML = b.list.map(p => p.id === naming ? `<form class="prof" data-id="${esc(p.id)}"><b><input id="profnew" maxlength="30" value="${esc(p.name)}" aria-label="New name" autocomplete="off" spellcheck="false"></b><button>Save</button><button type="button" data-do="stop">Cancel</button></form>`
      : `<div class="prof" data-id="${esc(p.id)}"><b>${esc(p.name)}</b>${p.id === b.now ? "<em>In use</em>" : '<button data-do="use">Switch to it</button>'}<button data-do="copy">Copy</button><button data-do="name">Rename</button>${p.id === b.now ? "" : '<button data-do="drop">Delete</button>'}</div>`).join("");
    const now = b.list.find(p => p.id === b.now); $("profopen").innerHTML = `${Icons("profile")}${b.list.length > 1 ? `<b>${esc(now.name)}</b>` : ""}`; $("profopen").title = "Profiles and starting over"; $("profopen").setAttribute("aria-label", `Profiles. In use: ${now.name}`);
  }
  /** Takes the partners out of a profile's co-op group. */
  async function leaveGroup(of) {
    try { await Host.call("profile", of); for (const f of await Host.call("partyList")) await Host.call("partyRemove", f.player); } finally { await Host.call("profile", book().now); }
  }
  async function save() {
    const b = book(), name = b.list.find(p => p.id === b.now).name;
    try { const f = await Host.saveText(`${name}.flopprofile`, JSON.stringify({ kind: KIND, format: 1, name, marks, numbers: mem("numbers") || {}, theme: get("theme") || "" })); if (f) say(`Saved: ${f}. It holds your marks, pins, builds and changed numbers, not your save.`); return !!f; }
    catch (e) { say(`Not saved: ${e.message}`); return false; }
  }
  /** Loads a profile file as a new profile. The file can come from anyone, so only known items and plain values are kept. */
  async function load(file) {
    try {
      if (file.size > 5e6) throw new Error("That file is too big to be a profile.");
      let f; try { f = JSON.parse(await file.text()); } catch { throw new Error("That file is damaged."); }
      if (f?.kind !== KIND || f.format !== 1) throw new Error("That is not a profile file of this version of the app.");
      const m = f.marks || {}, ids = l => Array.isArray(l) ? [...new Set(l.filter(i => typeof i === "string" && Object.hasOwn(byId, i)))] : [], builds = {};
      for (const [n, v] of Object.entries(m.builds || {}).slice(0, 500)) { const k = cleanBuild(n); if (k) builds[k] = Builds.clean(v, true); }
      const hand = Object.fromEntries(ids(Object.keys(m.hand || {})).filter(i => m.hand[i] === true).map(i => [i, true]));
      const numbers = Object.fromEntries(Object.entries(f.numbers || {}).filter(([k, v]) => k.length < 200 && Number.isFinite(v)).slice(0, 5000));
      const n = free(cleanName(f.name) || "Loaded profile");
      if (add(n, { marks: JSON.stringify({ hand, builds, pins: ids(m.pins), gpins: ids(m.gpins), who: -1 }), numbers: JSON.stringify(numbers), theme: ["light", "dark"].includes(f.theme) ? f.theme : null, name: get("name") }) !== null) { drawList(); say(`Loaded as ${n}. Press Switch to it to use it.`); }
    } catch (e) { say(e.message); }
  }
  const cleanBuild = n => { const k = String(n).replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 60); return k === "__proto__" ? "" : k; };
  async function reset(what) {
    if (what === "save") { if (!save) return say("No save is loaded in this profile."); if (await removeSave()) say("The save is removed from this profile."); return; }
    const [title, text] = { look: ["Reset the settings?", "Light or dark, and the numbers you changed, go back to how they came."], marks: ["Reset marks and builds?", "Your pins, the items you marked by hand and all your builds are removed from this profile."], all: ["Reset everything?", "Not even the Labyrinth can bring it back. This profile becomes empty, and the app opens as if it were new."] }[what];
    const extra = what === "look" ? "" : "<p>You cannot undo this. Press Cancel and use <b>Save this profile to a file</b> first if you may want it back.</p>";
    if (!await ask(title, `<p>${text}</p>${extra}<p>Your game saves and backups stay as they are.</p>`, "Continue")) return;
    if (!await ask("Are you sure?", `<p>This is the last step. Profile: <b>${esc(book().list.find(p => p.id === book().now).name)}</b>.</p>`, "Yes, reset", 1000)) return;
    if (what === "all") await leaveGroup(book().now).catch(() => {});
    mem.off = true; for (const k of KIND_OF[what]) put(k, null); reopen();
  }
  async function act(p, what) {
    const b = book(); say("");
    if (what === "use") return change(p.id);
    if (what === "name" || what === "stop") { naming = what === "name" ? p.id : null; drawList(); if (naming !== null) { $("profnew").focus(); $("profnew").select(); } return; }
    if (what === "copy") { const n = free(`${p.name.slice(0, 24)} copy`), of = k => p.id === b.now ? get(k) : get(waiting(p.id, k)); if (add(n, Object.fromEntries(KEYS.filter(k => k !== "sync").map(k => [k, of(k)]))) !== null) say(`Made ${n}. A fresh start, with old habits. Its co-op group starts empty.`); return drawList(); }
    if (what === "drop" && await ask("Delete this profile?", `<p><b>${esc(p.name)}</b> with its marks, pins and builds is removed. You cannot undo this. Your game saves and backups stay as they are.</p>`, "Delete", 700)) {
      await leaveGroup(p.id).catch(() => {}); for (const k of KEYS) put(waiting(p.id, k), null);
      b.list = b.list.filter(x => x.id !== p.id); mem("profiles", b); drawList(); say(`Deleted: ${p.name}.`);
    }
  }
  return {
    now: () => book().now, change,
    start() {
      drawList();
      $("profopen").onclick = () => { naming = null; say(""); drawList(); $("profiles").showModal(); }; $("profno").onclick = () => $("profiles").close();
      $("profrows").onclick = e => { const what = e.target.dataset.do, i = e.target.closest("[data-id]")?.dataset.id, p = book().list.find(p => p.id === i); if (what && p) act(p, what); };
      $("profrows").onsubmit = e => {
        e.preventDefault(); const b = book(), p = b.list.find(p => p.id === e.target.dataset.id), n = cleanName($("profnew").value); if (!n || !p) return;
        if (taken(n, p.id)) return say("You already have a profile with that name."); p.name = n; naming = null; mem("profiles", b); say(""); drawList();
      };
      $("profform").onsubmit = e => {
        e.preventDefault(); const n = cleanName($("profname").value); if (!n) return $("profname").focus();
        if (taken(n)) return say("You already have a profile with that name.");
        const i = add(n, $("profwait").checked ? { nosave: "true" } : {}); if (i !== null) change(i);
      };
      $("profsave").onclick = save; $("proffile").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) load(f); };
      $("profiles").addEventListener("click", e => { const r = e.target.dataset.reset; if (r) reset(r); });
    },
  };
})();
