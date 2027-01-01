"use strict";
// Everything that is specific to the Windows app. It asks the app (MainForm.cs) for file actions, one message per call.
const Host = (() => {
  const shell = window.chrome.webview, open = new Map(); let last = 0;
  const call = (op, ...args) => new Promise((done, fail) => { open.set(++last, { done, fail }); shell.postMessage({ id: last, op, args }); });
  const el = id => document.getElementById(id), say = t => el("usay").textContent = t;
  shell.addEventListener("message", ({ data: m }) => {
    if (m.maximized !== undefined) return frame(m);
    if (m.progress !== undefined) return say(`Downloading the update: ${m.progress}%`);
    const o = open.get(m.id); open.delete(m.id);
    if (m.error) o?.fail(new Error(m.error)); else o?.done(m.result);
  });
  // The page draws the window buttons, since the window has no title bar.
  const frame = m => { el("winmax").classList.toggle("on", m.maximized); el("winmax").setAttribute("aria-label", m.maximized ? "Restore" : "Maximize"); };
  for (const w of ["min", "max", "close"]) el("win" + w).onclick = () => call("window", w).then(r => w === "max" && frame(r));
  const edge = () => call("window", "#" + getComputedStyle(document.querySelector("header")).backgroundColor.match(/\d+/g).slice(0, 3).map(n => (+n).toString(16).padStart(2, "0")).join("")).then(frame);
  const night = matchMedia("(prefers-color-scheme: dark)"), root = document.documentElement;
  const themed = () => { const dark = root.dataset.theme ? root.dataset.theme === "dark" : night.matches; el("wintheme").setAttribute("aria-label", el("wintheme").title = dark ? "Switch to light mode" : "Switch to dark mode"); el("wintheme").classList.toggle("on", dark); edge(); return dark; };
  // The app follows Windows until the player picks the other look. Picking the Windows look again goes back to following it.
  el("wintheme").onclick = () => { const next = themed() ? "light" : "dark"; if ((next === "dark") === night.matches) delete root.dataset.theme; else root.dataset.theme = next; localStorage.setItem("r2c.theme", root.dataset.theme || ""); themed(); };
  night.addEventListener("change", themed); themed();
  // Only the part below the tabs scrolls, so the window buttons stay in reach. A new tab starts at its top.
  document.querySelector("nav").addEventListener("click", e => { if (e.target.dataset.tab) el("page").scrollTop = 0; }); el("page").focus();

  const pc = {};
  for (const op of ["readdir", "stat", "exists", "mkdir", "copyFile", "rename", "trash", "reveal", "gameRunning"]) pc[op] = (...a) => call(op, ...a.filter(x => typeof x === "string"));
  let info = null, found = null;
  return {
    pc, call,
    async start() {
      const { backups } = await call("about");                                // only a debug build has its own place for backups
      if (backups) { if (!auto.root || auto.root === Saves.BACKUPS) auto.root = backups; Saves.BACKUPS = backups; }
      return "ready";
    },
    saveText: (name, text) => call("saveText", name, text),
    read: save => call("read", save.dir),
    browse: from => call("browse", from),
    doc: async () => null,

    updates: {
      async start() {
        info = await call("about");
        el("uversion").textContent = `You have version ${info.version}. Named after the best move in the game.`;
        el("uauto").checked = info.autoUpdate; el("uautorow").hidden = !info.installed;
        if (!info.installed) el("uautonote").textContent = "The app goes online only when you press the button below. If there is a new version, it opens the download page on GitHub.";
        el("uauto").onchange = e => call("autoUpdate", String(e.target.checked)).catch(x => say(x.message));
        el("ucheck").onclick = () => this.check(true);
        el("uget").onclick = () => this.get();
        if (info.autoUpdate && info.installed && await this.check(false)) {
          if (found.version !== info.triedUpdate) this.get();
          else say(`The update to ${found.version} did not install last time. Press the button to try again.`);
        }
      },
      async check(byHand) {
        el("ucheck").disabled = true; if (byHand) say("Checking GitHub.");
        try {
          found = await call("checkUpdate");
          say(found ? `Version ${found.version} is out.` : "Newest version. Brabus has nothing newer in stock either.");
          el("uget").hidden = !found; el("uget").textContent = info.installed ? `Update to ${found?.version}` : "Open the download page";
          el("tabupdates").textContent = found ? "Updates (1)" : "Updates";
        } catch (e) { found = null; if (byHand) say(`Could not check: ${e.message}`); }
        el("ucheck").disabled = false; return found;
      },
      async get() {
        el("uget").disabled = true;
        try { if (info.installed) say("Downloading the update."); await call("getUpdate"); if (info.installed) say("Updating. Please hold your dodge. The app closes and opens again by itself."); }
        catch (e) { say(`Not updated: ${e.message}`); }
        el("uget").disabled = false;
      },
    },
  };
})();
