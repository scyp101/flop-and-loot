"use strict";
// Finds, watches, backs up and restores the save folder. Knows nothing about the page:
// `pc` is the small set of file actions that the host gives it (see host-app.js).
const Saves = (() => {
  const STEAM = "~/Saved Games/Remnant2/Steam";
  const XBOX = "~/AppData/Local/Packages/PerfectWorldEntertainment.GFREMP2_jrajkyc4tsa6w/SystemAppData/wgs";
  const BACKUPS = "~/Documents/Save Backups/Flop & Loot";
  const OURS = /^\d{4}-\d\d-\d\d \d\d\.\d\d - /, SAFE = " - before restore", PARTIAL = " - incomplete";
  const join = (...p) => p.map((x, n) => n ? x.replace(/^[\\/]+/, "") : x).map(x => x.replace(/[\\/]+$/, "")).join("/");
  const base = p => p.split(/[\\/]/).pop(), parent = p => p.replace(/[\\/][^\\/]*$/, "");
  const two = n => String(n).padStart(2, "0");
  const stamp = d => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}.${two(d.getMinutes())}`;

  /** Every save file under a folder with its size and time, or null when there is no save there. */
  async function scan(pc, dir, depth = 2) {
    const here = await pc.readdir(dir), names = here.filter(e => e.isFile).map(e => e.name);
    const kind = names.some(n => n.toLowerCase() === "profile.sav") ? "steam" : names.includes("containers.index") ? "xbox" : "";
    if (kind) {
      const files = [];
      const add = async (path, name) => { const s = await pc.stat(path); files.push({ path, name, size: s.size, at: s.mtimeMs }); };
      if (kind === "steam") for (const n of names.filter(n => /\.sav$/i.test(n))) await add(join(dir, n), n);
      else {
        for (const n of names) await add(join(dir, n), n);
        for (const e of here.filter(e => e.isDirectory)) for (const f of await pc.readdir(join(dir, e.name))) if (f.isFile) await add(join(dir, e.name, f.name), `${e.name}/${f.name}`);
      }
      return { kind, dir, files, at: Math.max(...files.map(f => f.at)), key: JSON.stringify(files.map(f => [f.name, f.size, f.at])) };
    }
    let best = null;
    if (depth) for (const e of here.filter(e => e.isDirectory)) {
      const s = await scan(pc, join(dir, e.name), depth - 1).catch(() => null);
      if (s && (!best || s.at > best.at)) best = s;
    }
    return best;
  }
  /** The chosen folder, or the newest of the usual Steam and Xbox ones. */
  async function find(pc, folder) {
    if (folder) return scan(pc, folder.replace(/[\\/]profile\.sav$/i, ""));
    const found = (await Promise.all([STEAM, XBOX].map(p => scan(pc, p).catch(e => { if (/^(EPERM|ENOSYS)/.test(e.message)) throw e; return null; })))).filter(Boolean);
    return found.sort((a, b) => b.at - a.at)[0] || null;
  }
  const load = (pc, save) => Promise.all(save.files.map(async f => ({ path: f.name, data: await pc.readFile(f.path) })));

  /** Copies the save into a new, readable folder name. The folder only gets that name once every file is complete. */
  async function backup(pc, save, root, label, safe = false) {
    await pc.mkdir(root, { recursive: true });
    const wanted = `${stamp(new Date())} - ${label.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim()}${safe ? SAFE : ""}`;
    let name = wanted;
    for (let n = 2; await pc.exists(join(root, name)); n++) name = `${wanted} (${n})`;
    const work = join(root, name + PARTIAL);
    await pc.mkdir(work, { recursive: true });
    try {
      for (const dir of new Set(save.files.map(f => f.name).filter(n => n.includes("/")).map(parent))) await pc.mkdir(join(work, dir), { recursive: true });
      for (const f of save.files) {
        await pc.copyFile(f.path, join(work, f.name));
        if ((await pc.stat(join(work, f.name))).size !== f.size) throw new Error("The game was saving at that moment.");
      }
      if ((await scan(pc, save.dir, 0))?.key !== save.key) throw new Error("The game was saving at that moment.");
    } catch (e) { await pc.trash(work).catch(() => {}); throw e; }
    await pc.rename(work, join(root, name));
    return name;
  }
  async function list(pc, root) {
    if (!await pc.exists(root)) return [];
    return (await pc.readdir(root)).filter(e => e.isDirectory && OURS.test(e.name) && !e.name.endsWith(PARTIAL)).map(e => e.name).sort().reverse();
  }
  /** Moves the oldest backups to the Recycle Bin. Copies made before a restore are never touched. */
  async function prune(pc, root, keep) {
    if (!keep) return;
    for (const name of (await list(pc, root)).filter(n => !n.includes(SAFE)).slice(keep)) await pc.trash(join(root, name));
  }
  /** Puts a Steam backup back. The current save is backed up first, so nothing is lost. Returns that backup's name. */
  async function restore(pc, save, root, name, label) {
    if (save.kind !== "steam") throw new Error("Restore works for Steam saves only.");
    if (await pc.gameRunning()) throw new Error("Remnant 2 is running. Close the game first.");
    const from = await scan(pc, join(root, name), 0);
    if (from?.kind !== "steam") throw new Error("That backup has no Steam save in it.");
    const kept = await backup(pc, await scan(pc, save.dir, 0), root, label, true);
    for (const f of from.files) {
      await pc.copyFile(f.path, join(save.dir, f.name));
      if ((await pc.stat(join(save.dir, f.name))).size !== f.size) throw new Error(`${f.name} was not copied fully. Your save from before is in "${kept}".`);
    }
    return kept;
  }
  return { STEAM, XBOX, BACKUPS, join, base, find, load, backup, list, prune, restore };
})();
