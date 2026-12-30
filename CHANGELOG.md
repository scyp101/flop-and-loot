# Changelog

Every release of this tool, newest first. Version numbers are `MAJOR.MINOR.PATCH`.

## 1.2.0 (2026-12-31)

### Added

- Builds: the numbers of a build, in the order of the stats page in the game. Press a number to see where it comes from. Bonuses that need a trigger are listed apart.
- Builds: every number behind this can be changed in the app, for when a game update changes something.
- Builds: fill a build from a loadout saved in the game.
- Builds: filter each slot by the 23 keywords the game uses, such as Melee, Weakspot or Shield.
- Builds: levels for relic fragments and prism bonuses.
- Locations: every area with a short text, its items, vendors, people and quest items. Quest items say where they are and what to do with them.
- Vendors: what each vendor sells or trades, with prices where known, and the people who are not vendors.
- Map: people such as Nimue on the area where they are, and a text for each area.
- Co-op: All items, Extras and the item window say who has an item and who needs it. All items and Extras can be filtered by player.

### Changed

- New icons for item types, drawn after the pictures in the game.

### Fixed

- A build with empty slots no longer says it is complete.
- Pins on perks and prism bonuses named partners as missing them when the app could not know.
- With partners loaded, the Co-op tab could say "Load your save first" right after the start.

## 1.1.0 (2026-12-30)

### Added

- Builds: a loadout with a slot for every archetype, skill, weapon, mod, mutator, armor piece, amulet, ring, relic, fragment, prism bonus, concoction, consumable and trait. Fill it by hand or import a CSV from the Remnant 2 Toolkit. Shows what you have, what you need and where it is.
- Map: every area in the campaign or adventure and how the areas connect, with a choice of how much it shows. Off until you turn it on. Works for a partner's map too.
- Icons for each type of item, and a mark on items you can only get in co-op.
- Help when a save does not load, with the likely causes and what to do.
- Grab now: close and open areas, sort by travel order, area, item type or name.
- Item names inside texts open that item.
- Pins for items a co-op partner needs, even if you own them.
- A cross to close the bar with new items.

### Changed

- The area you are in is on top of Grab now in every sort order, also when nothing is left there.
- Blocked items are in the main list with a Blocked tag, and say what is missing.
- Every player in a group has a fixed colour. The host is always the first.
- Characters show their number from the game, so two with the same archetypes are easy to tell apart.
- Longer filter rows wrap, so their labels are not cut off.

### Fixed

- Saves could not be read after making a new character. This happened on Steam when a character was made but not started, and on Xbox until the game had synced the new character.
- "Any time" items did not list everyone in the group who needs them.
- Items you can get in one of two ways showed as blocked when only the second way was open.
- Text and arrows in the dropdowns at the top were out of line.
- Headings in dialogs were too close to the text field below, and tab names broke into two lines in a small window.

## 1.0.0 (2026-12-30)

First release.

### Added

- Grab now: missing items in the current campaign or adventure map, area by area, with how to get each one.
- All items: 849 collectibles with progress, search and filters. Another 269 extras in their own tab.
- Co-op for up to three players with party files: whose map, and who still needs what.
- Pins for items you are hunting.
- Save backups with readable names, and Restore for Steam saves.
- Steam and Xbox app (PC) saves, found automatically.
- Light and dark mode. Follows Windows, with a button to switch.
- Updates from inside the app, off by default.
- Installer and portable zip for 64-bit Windows.

### Notes

- The app is not code signed, so Windows SmartScreen may warn you the first time.
