# Flop & Loot

A Windows app for Remnant 2 that reads your save and shows which missing items you can get right now, where they are, and how to get each one.

Named after the best move in the game.

![Grab now: missing items in the current map, area by area](docs/grab-now.png)

## What it does

- Grab now: your missing items in the current campaign or adventure map, area by area. The area you are in is always on top, then the areas with the most to get. You can also sort by travel order, area, item type or name, and close the areas you are done with. This includes injectables and hidden items, because they are in your save.
- How to get each item in plain steps, with a link to its wiki page. Item names inside the steps open that item.
- A warning when items share one choice, so you know you can only take one per map.
- Items you cannot get yet are marked Blocked, with what is missing.
- Map: every area in your roll and how the areas connect, with bosses, injectables, vendors and the items you still need. It is off until you turn it on, and you choose how much it shows.
- Pins: keep items you are hunting on top. The app says whether they are in your current map, and unpins them once you have them.
- All items: 849 collectibles with progress per type, search and filters.
- Extras: 269 perks, skills, built-in mods, prism bonuses and Boss Rush pylons in their own tab.
- Builds: put together a full loadout slot by slot, or import one from the Remnant 2 Toolkit. See what you have, what you still need and where it is, and the numbers of the build as the game counts them.
- Locations and Vendors: what is in each area, who you meet, what to do with quest items, and what each vendor sells.
- An icon for each type of item, and a mark on items you can only get in co-op.
- Co-op for up to three players: swap small files and see who still needs what on the host's map. Each player has a fixed colour.
- Backups: copies of your save in folders named by date, time, character and item count, with a Restore button for Steam saves.
- Help when a save does not load, with the likely causes and what to do.
- Updates by itself each time the game saves. Works with several characters, numbered as in the game.
- Light and dark mode. It follows Windows until you press the sun or moon button at the top right.

## What you need

To use the app:

| What | Needed? | Notes |
| --- | --- | --- |
| Windows 11 or 10, 64-bit | Yes | Windows 11 is the safe choice. On Windows 10, use version 22H2. Microsoft lists only some Windows 10 editions for .NET 10, so Home and Pro should work but are not officially supported |
| Remnant 2 on this PC | Yes | Tested only with Steam and the Xbox app on PC, which includes Game Pass. Other versions, such as Epic Games, might work but have not been tested |
| [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) | Yes, usually there already | Part of Windows 11 and on most Windows 10 PCs. If it is missing, the app says so and opens the download page. Pick Evergreen Bootstrapper |
| .NET | No | Built into the app |
| Admin rights | No | It installs for your Windows user only |
| Internet | No | Only for updates and wiki links |
| [Google Drive for desktop](https://www.google.com/drive/download/) | No | Only for a shared co-op folder |

The app takes about 50 MB. Co-op partners need the app too.

To build it yourself, see [Build it yourself](#build-it-yourself).

## Setup

1. Open the [Releases page](https://github.com/scyp101/flop-and-loot/releases) and download the latest setup file. Its name ends in `_setup.exe`.
2. Run it. It does not need admin rights.
3. Windows SmartScreen may warn you, because the app is not code signed. Press More info, then Run anyway.
4. Start the app and enter your name. It is only used on co-op files. The app finds your Steam or Xbox save by itself.
5. If it finds nothing, press Change folder, then Browse, and pick the folder with your save:
   - Steam: `Saved Games\Remnant2\Steam\<number>` in your user folder
   - Xbox app: `AppData\Local\Packages\PerfectWorldEntertainment.GFREMP2_jrajkyc4tsa6w\SystemAppData\wgs` in your user folder

If your save does not load, the app shows what to try. Most often Steam or the Xbox app has not finished syncing.

To check a download, compare it with `SHA256SUMS.txt` on the Releases page.

## How to use it

### Grab now

Switch between Campaign and Adventure at the top. Press an item's name for its effect and full steps. Press the pin to keep it on top. Items you pick up leave the list the next time the game saves. Reload reads the save right away.

Press an area's title to close or open it, or use Collapse all. The dropdowns filter and sort the list. A Blocked item says what it needs first. Choose Open only to hide those.

### Map

![The Map tab: areas of one world and how they connect](docs/map.png)

The map gives away your roll, so it is off at first. Tick "Show the map" to turn it on. Then choose what it shows: injectables and events, bosses, vendors and people, trait books and simulacrums, items to get. With all of them off you see only the areas and their names.

Press an area for a short text, the way there from where you are, its world stones and the items to get. In co-op, pick whose map to show at the top.

It shows which areas connect, not the layout inside an area. The save does not hold that.

### All items

![All items with progress per type](docs/all-items.png)

Obtained items are green. The save always decides what is obtained. If your save does not list something you used up, press No to mark it by hand.

With a partner's file loaded, each item says who has it and who needs it. The player dropdown shows only what one of you needs or has.

### Extras

![The Extras tab](docs/extras.png)

Perks, skills, built-in mods, prism bonuses and Boss Rush pylons, counted apart from the 849.

### Locations and Vendors

![The Locations tab](docs/locations.png)

Locations lists every area by world. Press a name for its items, vendors, people and quest items. Quest items has its own page, with where each one is and what to do with it. Vendors lists what each vendor sells or trades. People lists the characters who are not vendors.

![The Vendors tab](docs/vendors.png)

These tabs give things away that you may want to find yourself.

### Builds

![The Builds tab](docs/builds.png)

Press New build, give it a name, and press a slot to fill it. Each slot lists only what fits: long guns for the long gun, melee mutators for the melee weapon, skills of the archetype you picked. A weapon with a built-in mod shows that mod and has no free mod slot. Traits have a level from 1 to 10, and the app counts the points.

To import a build from the toolkit:

1. Open a build on [remnant2toolkit.com](https://remnant2toolkit.com) and export it as CSV.
2. In the app, open Builds and press Import from Remnant 2 Toolkit, or drop the file on the window.

The toolkit's CSV file leaves out the amulet, armor, relic and prism. The app tells you, so you can pick them in the empty slots.

To fill a build from the game, press From my save and pick one of your saved loadouts.

In a slot, press keywords such as Melee or Shield to see only the items that fit all of them. Relic fragments and prism bonuses count at their highest level unless you set one.

Numbers of this build shows health, armor, damage reduction, damage and the rest, in the order of the stats page in the game. Only what always works is counted. When active lists what needs a trigger. The rules were checked against the game with one full build, and against the wiki and two community build calculators. A rare item can still be off. Press Edit the numbers to correct a value. You can always go back to the value that came with the app.

Below that, the app lists what you need that is in your current maps, what you need from other maps, and what you have. Pin what I need puts all missing items on top of Grab now.

### Co-op

![Co-op: who still needs what on the map](docs/co-op-map.png)

The map belongs to the host, so it is only in the host's save. Party files bring it to the rest of the group. Up to three players can compare what they are missing, on any of their maps.

1. Everyone enters a name the first time the app starts. It goes on the files they send. You can change it in the Co-op tab.
2. Everyone opens Co-op and presses Export my file. The file is called something like `Alex - Gunslinger Ritualist - 778 items - with map - 2026-12-30 14.39.floploot`, so you always know whose it is.
   - Host: tick "Include my map from my save". The others can then track what they need in your world.
   - Everyone else: your items are enough. The host then sees what you need. You can include your map too.
3. Send it to the others, for example on Discord.
4. Each of you presses Load a partner's file, or drops the files on the window. You can have two partners at a time. A newer file from the same player replaces the old one.
5. Open Grab now or Map and pick whose map you are on. Every item shows who still needs it. Set "Needed by" to your own name to track only your items. A name marked "blocked" is missing something that item needs first. The host is always the first colour, and the others keep theirs.

You can pin an item a partner needs, even if you own it. The pin goes away once nobody in the group needs it.

Export again after a reroll or after picking things up. Your own part updates by itself.

![The Co-op tab](docs/co-op.png)

#### Use a shared folder

A shared folder saves you from sending files each time. Everyone exports into it and loads from it.

Google Drive:

1. Everyone installs [Google Drive for desktop](https://www.google.com/drive/download/) and signs in.
2. One of you makes a new folder on drive.google.com, for example `Flop and Loot`. Keep nothing else in it.
3. Press Share and add the others by email as Editor. Leave General access on Restricted.
4. The others open drive.google.com, go to Shared with me, right-click the folder, then Organize, Add shortcut, My Drive.
5. In the app, press Export my file and save it in that folder. Press Load a partner's file to pick the others' files from it.

OneDrive works too if the shared folder opens in File Explorer with its files in it. With some personal accounts it only opens in the browser. Use Google Drive then.

#### What a party file holds

Your name, plus every item the app tracks, the archetype levels and the progress that some items ask for, for the character you have selected. Remnant 2 keeps items per character, so if you play several, select the one you are bringing before you export. If you include your map, also what your campaign and adventure hold and what is already taken. It does not hold the save file itself, so nobody can load your world in the game. It does not hold your Steam or Xbox name, or any folder path. The app checks every file it loads and ignores anything it does not know.

### Backups

![Backups with readable folder names](docs/backups.png)

Tick "Back up my save automatically" and choose how many minutes to leave between backups and how many to keep. The oldest ones go to the Recycle Bin. Back up now makes one at once.

> **Restore overwrites your current save files and takes your progress back to that backup.** Every item, level and bit of story progress you got after it is gone from the game.

The app asks you to confirm twice. Before it changes anything, it copies your current save to its own folder marked "before restore", so you can go back. It does not run while the game is open. If Steam asks which save to keep afterwards, choose the one on this PC.

Xbox saves can be backed up but not restored from the app, because Xbox syncs them with the cloud in its own format.

### Updates

![The Updates tab](docs/updates.png)

The app does not check for updates unless you ask it to. Press Check for updates, or tick the box to let it update when it starts. It downloads the installer from this page, checks it against the published checksum, installs it and opens again.

## Is it safe?

- The app only reads your save. The one exception is Restore, which you have to press and confirm twice.
- The app sends nothing about you or your save. A party file goes only where you send it. The app goes online only for updates, and only when you ask it to or turn that on. Links open in your own browser.
- Its settings are in `%LOCALAPPDATA%\FlopAndLoot`. The uninstaller removes them and leaves your backups alone.

## Good to know

- Grab now gives away what is in your map. Leave it closed if you want to be surprised. The Map tab stays off until you turn it on.
- To see a partner's map in the Map tab, they need version 1.1.0 or newer when they export their file.
- The icons are drawn for this app. They show the type of item, not the item itself.
- An archetype trait counts as obtained only when your save lists it. Other trackers may count it earlier.
- Prism bonuses, fusions and Boss Rush pylons are not in the save, so tick those by hand.
- A game update can change the save format. If the app stops reading your save, please open an issue. Do not attach your save unless you are happy for others to see it.

## Tested on

The app has only been tested with Steam and Xbox app (PC) saves. Other versions of the game might be compatible, but have not been tested. If your save is not found, press Change folder and pick the folder that holds `profile.sav`.

- Steam saves (campaign on Survivor and Veteran, adventure on Veteran) and Xbox app saves (campaign on Apocalypse, adventure on Veteran), with one to four characters, one of them Hardcore.

## Build it yourself

You need the [.NET 10 SDK](https://dotnet.microsoft.com/download/dotnet/10.0) and [NSIS](https://nsis.sourceforge.io) 3. On Windows run `.\build.ps1`. On Linux or WSL run `./build.sh`. The installer and its checksum land in `dist/`.

To run only the tests: `dotnet run --project src/Tests`. Add a folder with a copy of your save to test the reader on it too. Add a second player's folder to test the co-op rules.

## Where this came from

This tool stands on other people's work. Here is what came from where.

| Source | What it gave |
| --- | --- |
| [lib.remnant2.analyzer](https://github.com/AndrewSav/lib.remnant2.analyzer) and [lib.remnant2.saves](https://github.com/AndrewSav/lib.remnant2.saves) by Andrew Savinykh | The code that reads the saves and works out what is in the map. Also many of the item notes. |
| [Remnant 2 Toolkit](https://github.com/joshpayette/remnant2-toolkit) by Josh Payette | Item effects, areas, wiki links and the extras. |
| [Remnant 2 Wiki](https://remnant.wiki) and its community | How items are obtained, and vendor prices. |
| [Remnant Save Guardian](https://github.com/Razzmatazzz/RemnantSaveGuardian) by Razzmatazz | The idea for save backups and for listing what is in a map. No code was copied. |
| [Remnant Overseer](https://github.com/angelore/remnant-two-overseer) by Angelore | Inspiration for matching missing items to the current map. No code was copied. |
| [remnant-item-finder](https://github.com/t1nky/remnant-item-finder) by t1nky, and [wgs-exporter](https://github.com/13xforever/wgs-exporter) by 13xforever | The save format and Xbox save research that the libraries above build on. |
| [Barlow](https://github.com/jpt/barlow) by Jeremy Tribby | The typeface. |

The app was designed by Fish and built with the help of Claude.

## License

GPL-3.0. You can use, change and share this app. If you share a changed version, you must share its source under the same licence. The item data from the Remnant 2 Toolkit is GPL-3.0, so this app is too. See LICENSE and THIRD-PARTY-NOTICES.md.

This is a fan-made tool. It is not affiliated with or endorsed by Gunfire Games or Arc Games. Remnant 2 and its names belong to their owners.
