# Flop & Loot

A free Windows app for Remnant 2. It reads your save and shows which missing items you can get right now, where they are, and how to get each one.

Named after the best move in the game.

![Grab now: missing items in the current map, area by area](docs/grab-now.png)

## What it is

Flop & Loot is a loot finder, a checklist and a build planner in one window. It finds your Steam or Xbox save by itself and updates each time the game saves. It runs next to the game, needs no account and works offline.

Only two versions of the game have been tested: Steam, and the Xbox app on PC, which includes Game Pass. Epic Games is not confirmed yet. That needs save data and a confirmation from someone who plays there, so [open an issue](../../issues) if that is you. "Xbox" here always means the Xbox app on a Windows PC. Saves from an Xbox or PlayStation console are not supported.

## Why it exists

Remnant 2 builds a different world for every campaign and adventure. The item you are missing may be in the next area, or not in this world at all, and the game does not tell you. A wiki knows how to get an item, but not whether your world has it. A checklist knows what you miss, but not where you are.

Your save knows both. This app puts them together, so you can spend your evening playing instead of looking things up.

How much it gives away is up to you. The map and everything it can show start off, so you can explore first and look things up when you want to. Turn on what you like, when you like. Grab now does list what is in your world, so leave that tab closed if you want to be surprised.

## Mission

- **Answer one question first.** What can I get here, now, and how?
- **For the whole group.** Up to three players see who still needs what on the host's map.
- **In plain words.** Short steps that make sense in the middle of a run.
- **Your save is yours.** The app reads it and changes nothing, unless you restore a backup yourself. Nothing about you or your save is sent anywhere.
- **Free and open.** No ads, no account, no tracking. Anyone can read the code and change it.

## Features

**Find items**

- Grab now: your missing items in the current map, area by area, with injectables and hidden items. The area you are in is always on top.
- How to get each item in plain steps, with a link to its wiki page. Item names inside the steps open that item.
- Blocked items say what is missing. Items that share one choice say so, so you know you can only take one per map.
- Map: every area in your roll and how the areas connect. The world you are in comes first. It is off until you turn it on, and you choose how much it shows.
- What to do next: the three areas with the most to get for you or your group, and where to reroll once the map runs dry.
- Since last time: what is new since you last played.
- Madman: a locked checklist for those who want every item, with every level at its highest.
- Pins keep the items you are hunting on top, and go away once you have them.

**Look things up**

- All items: 804 collectibles with progress per type, plus the 45 relic fragments with their level.
- Extras: 175 perks, skills and built-in mods. Prism fusions, legendary bonuses and Boss Rush pylons are there to look up.
- Stats: your progress per type and world, levels, play time, scrap and materials, and which missing items you can pay for.
- Challenges, achievements and finished quests, with how far you are.
- Locations and Vendors: what is in each area, who you meet, what to do with quest items, and what each vendor sells. The place you are in comes first. A window tells you when Cass has something you still need.
- Your run: the quest items that are in your map, where they are, and which ones you hold.
- A "How this works" window that explains every tab.

**Plan builds**

- A full loadout slot by slot, from scratch, from a loadout saved in the game, from another player's file, or from a file or link of the Remnant 2 Toolkit.
- Health, armor, resistances, damage reduction and weight at a glance, and every other number the stats page in the game has.
- What you have, what you still need and where it is. The closest item you own stands in for what you miss.
- Compare two builds, see what an item would change before you pick it, and find the best armor for a weight.
- What goes well together: which items use what your build causes, which ones do nothing in it, and what would fit.
- Your numbers in a fight: tick the bonuses that need a trigger to see what they add.
- Prism planner: choose the bonuses you want, and it says what to feed and what to pick at each level.
- Notes and swaps for each build.
- Tags to sort your builds. Share one as a file or as text.

**Play together**

- Co-op for up to three players: swap small files, or share one folder that keeps the group up to date by itself. See who still needs what on the host's map. Each player has a fixed colour.
- Show only what all of you need, and see who can help whom and what a partner missed on your map.

**Keep it safe and tidy**

- Backups of your save in folders named by date, time, character and item count, with a Restore button for Steam saves.
- Profiles, each with its own marks, builds and settings, and a way to start over.
- Several characters, numbered as in the game. Light and dark mode.

## What you need

To use the app:

| What | Needed? | Notes |
| --- | --- | --- |
| Windows 11 or 10, 64-bit | Yes | Windows 11 is the safe choice. On Windows 10, use version 22H2. Microsoft lists only some Windows 10 editions for .NET 10, so Home and Pro should work but are not officially supported |
| Remnant 2 on this PC | Yes | Tested only with Steam and the Xbox app on PC, which includes Game Pass. Epic Games might work but has not been tested. Console saves do not work |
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

### Help in the app

Press the ? button to the right of the tabs. It opens on the part about the tab you are on.

### Grab now

What to do next is on top: up to three areas with the most items that you or your group can get right now. Where to reroll opens a list of every story and what you still need from it. Side dungeons and events are random, so their items are listed apart.

Before you reroll shows what you would lose with this map: quest items you hold, items you have not picked up yet, and items that are blocked. Items it has not rolled for you in a long time come first.

Tree and Blood Moon shows when the Thaen tree in Ward 13 grows next, and your chance for a Blood Moon. The app works it out from your last save and the clock of your PC, with the growing times and chances from the [Remnant 2 Wiki](https://remnant2.wiki.gg). The Blood Moon is a chance, so nobody can say when it comes.

Switch between Campaign and Adventure at the top. Press an item's name for its effect and full steps. Press the pin to keep it on top. Items you pick up leave the list the next time the game saves. Reload reads the save right away.

Each time the app starts, it starts fresh: no filters, everything folded, and the map off. Your pins, builds and prism goals stay. Press a heading to open it, or Open all. A search opens what it finds, and Ctrl+F goes to the search field. It looks through names and whole descriptions. Reset filters clears the search and every filter.

The game saves when you touch a World Stone (the large crystal you fast travel with) or a Checkpoint (the small crystal). In co-op, everyone in the group has to touch it. Players also report a save when you enter a new area or quit to the main menu. If something you just picked up still shows as missing, touch the next World Stone or Checkpoint.

Press an area's title to close or open it, or use Collapse all. The dropdowns filter and sort the list, with the rest under More filters. A Blocked item says what it needs first. Choose Open only to hide those.

### Map

![The Map tab: areas of one world and how they connect](docs/map.png)

The map gives away your roll, so it is off at first. Tick "Show the map" to turn it on. Nothing else is on at first. The worlds start folded. Then choose what it shows: injectables and events, bosses, vendors and people, World Stones, trait books and simulacrums, items to get. With all of them off you see only the areas and their names. World Stones show which ones are lit, so where you can travel to.

Press an area for a short text, the way there from where you are, its World Stones and the items to get. In co-op, pick whose map to show at the top.

The world of your last World Stone or Checkpoint comes first. It shows which areas connect, not the layout inside an area. The save does not hold that.

### All items

![All items with progress per type](docs/all-items.png)

Obtained items are green. The save always decides what is obtained, and it lists what is in your bag now:

- Consumables stay listed after you use the last one.
- Items you trade or craft away leave the bag. They then show as not obtained, so you can get them again.
- Relic fragments leave the bag when you feed them to a prism. They have their own line and are not in the count.

If your save does not list something you used up, press Need to mark it by hand.

With a partner's file loaded, each item has a dot per player: a full dot has it, a ring still needs it. The key is under the search field. The player dropdown shows only what one of you needs or has.

### Extras

![The Extras tab](docs/extras.png)

Challenges that unlock items shows how far you are with each one, such as 57 of 100 flops, and what you get for it. Awards count for all your characters. In co-op it also shows how far each partner is, if they sent their file with version 1.3.0 or newer.

Perks, skills and built-in mods, counted apart from the items.

Prism fusions, legendary bonuses and Boss Rush pylons are listed too, but only to look them up. A prism holds 5 bonuses and one legendary bonus, and pylons last for one run, so nobody can have them all. The app shows which bonuses are on your prism.

### Stats

![The Stats tab](docs/stats.png)

Everything the save says about your character: progress per type and world, play time, levels, scrap and materials, and the weapons and mods you have leveled. Materials and what you can buy lists the missing items you can pay for right now, where the price is known.

### Locations and Vendors

![The Locations tab](docs/locations.png)

At the top of Locations is your run: where you last touched a World Stone or Checkpoint, what is left to get there, and the quest items in your map. It says which ones you can pick up, hold or have taken. The save does not list quest items that a person gives you.

Locations lists every area by world. Press a name for its items, vendors, people and quest items. Quest items has its own page, with where each one is and what to do with it. Vendors lists what each vendor sells or trades. People lists the characters who are not vendors.

![The Vendors tab](docs/vendors.png)

These tabs give things away that you may want to find yourself.

### Builds

![The Builds tab](docs/builds.png)

Press New build, give it a name, and press a slot to fill it. Each slot lists only what fits: long guns for the long gun, melee mutators for the melee weapon, skills of the archetype you picked. A weapon with a built-in mod shows that mod and has no free mod slot. Traits have a level from 1 to 10, and the app counts the points.

At the top of a build are its main numbers and a bar for its weight. The bar shows the class you are in, what that does to your dodge, and how far the next class is.

To import a build from the toolkit:

1. Open a build on [remnant2toolkit.com](https://remnant2toolkit.com) and export it as CSV.
2. In the app, open Builds and press Import a build, or drop the file on the window.

The toolkit's CSV file leaves out the amulet, armor, relic and prism. The link has them:

1. Open a build on the toolkit and press Export to Loadout Calculator.
2. Copy the address of the page that opens.
3. In the app, press Import from a link and paste it. The app only reads the text of the link and does not go online.

The link does not say which prism it is, or the levels of fragments and prism bonuses. Those count as the highest.

To fill a build from the game, press From my save. Pick Worn now for what your character wears, or one of your saved loadouts.

Press the arrow next to an item in the slot list to read its whole text and how to get it. The search on top finds builds by name, tag, item or effect.

In a slot, press keywords such as Melee or Shield to see only the items that fit all of them. Relic fragments and prism bonuses count at their highest level unless you set one.

The numbers are still being tested. They matched the game for the builds we compared, but there are many more items. Do not take them as 100% right until you have seen them in the game.

The long parts of a build start folded. Press a heading to open one.

Open All numbers for the full list, in the order of the stats page in the game. Only what always works is counted. When active lists what needs a trigger. Tick one, or all, to see your numbers while it is active, at the most stacks. HASTE, SHIELD and mutators are not counted there. The rules were checked against the stats page in the game with five loadouts, and against the wiki and two community build calculators. A rare item can still be off. Press Edit the numbers to correct a value. You can always go back to the value that came with the app.

In a slot, the colored line under an item shows what your numbers become with it. Press Or to keep an item as a swap for that slot. Notes has room for how to play the build.

Tools above the slots:

- Compare with shows only the numbers and gear that differ between two builds.
- Best armor for a weight finds the four pieces with the most armor, or the most of a resistance, that stay under a weight class or a weight you type. It looks at what you own, or at all armor.
- With what I own shows the closest item you have for each one you miss, and can make a copy of the build with those.

What goes well together matches what your items cause with what others need. It lists the pairs that work, items that do nothing in this build, numbers past the limit of the game, and items that would fit. It explains pairs and does not claim a best build.

Below that, the app lists what you need that is in your current maps, what you need from other maps, and what you have. Pin what I need puts all missing items on top of Grab now.

Tags are short words such as Tank or Boss Rush. Give a build a few, and filter by them above the list.

Share saves a build as a small file that others can load with Import a build, or copies it as text for a chat. Numbers you changed yourself stay with you.

### Prism

![The Prism tab with a plan](docs/prism.png)

The three choices at each level of a prism look random, but a number in your save decides them. So the app can tell you how to get the bonuses you want. Pick up to five bonuses and a legendary one, and press Work it out. Your next choice is on top, with the right one marked. Below it is a table of every level after that, and where your stored experience ends. Do exactly that. If you do something else, let the game save, and the list starts again from there. It gives away what is to come, so it shows nothing until you ask.

1. Go to a world of your own. The app only knows what the game has saved, and in co-op your partners have to touch the World Stone too before it saves.
2. Touch a World Stone.
3. Choose your prism and the bonuses you want, then press Work it out.
4. If the plan names a fragment, check that the game shows the same quality, then feed only that one.
5. Level up once and take the marked bonus. If the game offers other bonuses than the app, stop there.
6. Touch the World Stone again. The list moves on to your next level.

The top line shows how much experience the whole plan needs and how much you are still missing. At the bottom is a list of your fragments, with the quality and level of each.

A map shows the fragments around your prism, as in the game. The ones to feed are numbered. Press a stone to see its name.

### Madman

A checklist for those who want everything: every item, and every weapon, mutator, archetype, fragment and prism at its highest level. It is locked. It opens when you wear the right 15 pieces in the game, and each piece has a clue.

### Co-op

![Co-op: who still needs what on the map](docs/co-op-map.png)

The map belongs to the host, so it is only in the host's save. Party files bring it to the rest of the group. Up to three players can compare what they are missing, on any of their maps.

1. Everyone enters a name the first time the app starts. It goes on the files they send. You can change it in the Co-op tab.
2. Everyone opens Co-op and presses Export my file. The file is called something like `Alex - Gunslinger Ritualist - 778 items - with map - 2026-12-30 14.39.floploot`, so you always know whose it is.
   - Host: tick "Include my map from my save". The others can then track what they need in your world.
   - Everyone else: your items are enough. The host then sees what you need. You can include your map too.
3. Send it to the others, for example on Discord.
4. Each of you presses Load a partner's file, or drops the files on the window. You can have two partners at a time. A newer file from the same player replaces the old one.
5. Open Grab now or Map and pick whose map you are on. Every item shows who still needs it. Set "Needed by" to your own name to track only your items, to "Someone needs it" for everything at least one of you misses, or to "Everyone needs it" for what none of you has yet. A name marked "blocked" is missing something that item needs first. The host is always the first colour, and the others keep theirs.

You can pin an item a partner needs, even if you own it. The pin goes away once nobody in the group needs it.

Export again after a reroll or after picking things up, or use a shared folder. Your own part updates by itself. The Co-op tab also shows who can help whom.

![The Co-op tab](docs/co-op.png)

#### Use a shared folder

A shared folder saves you from sending files. The app writes your file there after each save and takes the others' files when they change. It never changes or deletes a file of someone else. If the folder is not there, the app says so and keeps the files from before.

Google Drive:

1. Everyone installs [Google Drive for desktop](https://www.google.com/drive/download/) and signs in with a Google account. File Explorer then has a Google Drive entry, most often as drive G:, with `My Drive` in it.
2. One of you opens [drive.google.com](https://drive.google.com), presses New, then New folder, and calls it `Flop and Loot`, for example. Keep nothing else in it.
3. The same player right-clicks the folder, presses Share, and adds the Google email of each friend as Editor. A Viewer could not put a file in it. Leave General access on Restricted.
4. The others open drive.google.com and go to Shared with me. The folder is there, but not on their PC yet. Right-click it, then Organize, Add shortcut, and choose My Drive.
5. After a moment the folder shows up for them in File Explorer, under Google Drive, `My Drive`. It looks like a normal folder, and everyone sees the same files in it.
6. In the app, everyone opens Co-op, ticks "Use a shared folder" and picks that folder. Tick "Include my map from my save" to share your map too.
7. Leave Google Drive running while you play. The others show up in the app once theirs has written its file, often within a minute. With more than two of them in the folder, untick the ones you do not play with.

OneDrive works too if the shared folder opens in File Explorer with its files in it. With some personal accounts it only opens in the browser. Use Google Drive then.

#### What a party file holds

Your name, plus every item the app tracks, the archetype levels, the progress that some items ask for, and how far you are with the challenges that unlock items, for the character you have selected. Remnant 2 keeps items per character, so if you play several, select the one you are bringing before you export. If you include your map, also what your campaign and adventure hold, what is already taken and which World Stones are lit. It does not hold the save file itself, so nobody can load your world in the game. It does not hold your Steam or Xbox name, or any folder path. The app checks every file it loads and ignores anything it does not know.

### Backups

![Backups with readable folder names](docs/backups.png)

Tick "Back up my save automatically" and choose how many minutes to leave between backups and how many to keep. The oldest ones go to the Recycle Bin. Back up now makes one at once. The list shows how many items were new since the backup before.

> **Restore overwrites your current save files and takes your progress back to that backup.** Every item, level and bit of story progress you got after it is gone from the game.

The app asks you to confirm twice. Before it changes anything, it copies your current save to its own folder marked "before restore", so you can go back. Each new file is written in full before it takes the place of the old one. It does not run while the game is open. If Steam asks which save to keep afterwards, choose the one on this PC.

Xbox saves can be backed up but not restored from the app, because Xbox syncs them with the cloud in its own format.

### Profiles and starting over

Press the person button to the right of the tabs. Each profile has its own marks, pins, builds, changed numbers, look and co-op group. Use one per person on a shared PC, or an empty one to see the app as a new user does.

You can save a profile to a file and load it on another PC. The file does not hold your save.

Start over resets the settings, the marks and builds, or everything. It asks twice, and never touches your game saves, your backups or another profile.

### Updates

After an update, What is new opens once. It says what changed, what is still being worked on, and has a link for your ideas. A button in the Updates tab opens it again.

![The Updates tab](docs/updates.png)

The app does not check for updates unless you ask it to. Press Check for updates, or tick the box to let it update when it starts. It downloads the installer from this page, checks it against the published checksum, installs it and opens again.

## Is it safe?

- The app only reads your save. The one exception is Restore, which you have to press and confirm twice.
- The app sends nothing about you or your save. A party file goes only where you send it, or into the shared folder you picked. The app goes online only for updates, and only when you ask it to or turn that on. Links open in your own browser.
- Its settings are in `%LOCALAPPDATA%\FlopAndLoot`. The uninstaller removes them and leaves your backups alone.

## Good to know

- Grab now gives away what is in your map. Leave it closed if you want to be surprised. The Map tab stays off until you turn it on.
- To see a partner's map in the Map tab, they need version 1.1.0 or newer when they export their file.
- The icons are drawn for this app. They show the type of item, not the item itself.
- An archetype trait counts as obtained only when your save lists it. Other trackers may count it earlier.
- "You are here" is the last World Stone or Checkpoint you touched. It does not move with every step.
- A game update can change the save format. If the app stops reading your save, please open an issue. Do not attach your save unless you are happy for others to see it.

## Tested on

The app has only been tested with Steam and Xbox app (PC) saves. Epic Games might work, but needs data and a confirmation from someone who plays there. Console saves are not supported. If your save is not found, press Change folder and pick the folder that holds `profile.sav`.

- Steam saves (campaign on Survivor and Veteran, adventure on Veteran) and Xbox app saves (campaign on Apocalypse, adventure on Veteran), with one to four characters, one of them Hardcore.

## Build it yourself

You need the [.NET 10 SDK](https://dotnet.microsoft.com/download/dotnet/10.0) and [NSIS](https://nsis.sourceforge.io) 3. On Windows run `.\build.ps1`. On Linux or WSL run `./build.sh`. The installer and its checksum land in `dist/`.

To run only the tests: `dotnet run --project src/Tests`. Add a folder with a copy of your save to test the reader on it too. Add a second player's folder to test the co-op rules.

## Contributions

Contributions are welcome, and you do not have to write code to help. [Open an issue](https://github.com/scyp101/flop-and-loot/issues/new/choose) for a bug, a wrong text or number, or an idea. Do not attach your save unless you are happy for others to see it.

- [CONTRIBUTING.md](CONTRIBUTING.md): how to report something and how to send a change.
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md): how we treat each other.
- [SECURITY.md](SECURITY.md): how to report a security problem in private.
- [ACCESSIBILITY.md](ACCESSIBILITY.md): what works with a keyboard, larger text and a screen reader.

## Architecture

- [C#](https://learn.microsoft.com/dotnet/csharp/) and [.NET 10](https://dotnet.microsoft.com) for the app itself.
- Windows Forms for the window, and [WebView2](https://developer.microsoft.com/microsoft-edge/webview2/) to show the page inside it.
- Plain HTML, CSS and JavaScript for the page. No framework and no build step.
- [lib.remnant2.analyzer](https://github.com/AndrewSav/lib.remnant2.analyzer) to read the saves.
- [NSIS](https://nsis.sourceforge.io) for the installer.

| Folder | What is in it |
| --- | --- |
| `src/Core` | Reads saves and party files, works out what is blocked, and handles files and updates. No window code |
| `src/App` | The window, and the page in `wwwroot` |
| `src/App/wwwroot/*.json` | Items, extras, build numbers, item pairs, areas and vendors |
| `src/Tests` | Checks for the core, with or without a real save |
| `installer` | The NSIS script |

The page can only ask the app for a fixed list of actions. Writing is limited to backup folders, files you save yourself, your own file in a shared co-op folder, and the save folder during a restore. The page itself never goes online.

## Services

- [GitHub](https://github.com) hosts the code, the downloads and the version check. The app uses no other service.

## Credits

This app would not be possible without the people below.

| Source | What it gave |
| --- | --- |
| [lib.remnant2.analyzer](https://github.com/AndrewSav/lib.remnant2.analyzer) and [lib.remnant2.saves](https://github.com/AndrewSav/lib.remnant2.saves) by Andrew Savinykh | The code that reads the saves and works out what is in the map. Also many of the item notes. |
| [Remnant 2 Toolkit](https://github.com/joshpayette/remnant2-toolkit) by Josh Payette | Item effects, areas, wiki links and the extras. |
| [Remnant 2 Wiki](https://remnant.wiki) and its community | How items are obtained, and vendor prices. |
| [Remnant Save Guardian](https://github.com/Razzmatazzz/RemnantSaveGuardian) by Razzmatazz | The idea for save backups and for listing what is in a map. No code was copied. |
| [Remnant Overseer](https://github.com/angelore/remnant-two-overseer) by Angelore | Inspiration for matching missing items to the current map. No code was copied. |
| [remnant-item-finder](https://github.com/t1nky/remnant-item-finder) by t1nky, and [wgs-exporter](https://github.com/13xforever/wgs-exporter) by 13xforever | The save format and Xbox save research that the libraries above build on. |
| [r2prismeditor](https://github.com/kiamchyearktng/r2prismeditor) by kiamchyearktng | The order of the fragments around a prism. |
| [Barlow](https://github.com/jpt/barlow) by Jeremy Tribby | The typeface. |

The app was designed by Fish and built with the help of Claude.

### Testers

They play with every new version first and tell us what is wrong. New testers are added here and in the app.

- **Reckless Porra**, the first tester

## License

GPL-3.0. You can use, change and share this app. If you share a changed version, you must share its source under the same licence. The item data from the Remnant 2 Toolkit is GPL-3.0, so this app is too. See LICENSE and THIRD-PARTY-NOTICES.md.

This is a fan-made tool. It is not affiliated with or endorsed by Gunfire Games or Arc Games. Remnant 2 and its names belong to their owners.
