# Contributing

Thank you for helping. You do not have to write code. A clear report of a wrong text is worth a lot.

Please read the short [Code of Conduct](CODE_OF_CONDUCT.md) first. First time on GitHub? That is fine. Ask in an issue and you will get help.

## Report something

Open an [issue](https://github.com/scyp101/flop-and-loot/issues/new/choose) and pick the form that fits.

- **A bug.** Say what you did, what you saw and what you expected.
- **A wrong text or number.** Name the item. For a build number, add a screenshot of the stats page in the game and the same build from the app: open the build, press Share, then Copy as text.
- **An idea.** Describe the problem it solves.

Issues are public. Do not attach your save or a co-op file, unless you are happy for others to see it. The folder of a Steam save has your Steam number in its name. For a security problem, see [SECURITY.md](SECURITY.md).

## Change the code

For something small, send a pull request. For something big, open an issue first, so nobody does work twice.

1. Fork the repository and make a branch.
2. Build the app and run the tests. The README shows how, under [Build it yourself](README.md#build-it-yourself).
3. Keep to one topic per pull request. Say what changed and how you checked it.
4. If you change how saves or party files are read, run the tests with a copy of a real save. Never test on the save you play with.

A few rules keep the app safe:

- The app never writes to the save folder, except when a player restores a backup.
- Party files and build files come from strangers. Check everything in them before you use it.
- The page never goes online. Only the update check does.
- Item ids stay as they are, because marks and builds use them.
- Texts are short and in plain words.

Your change is shared under the same licence as the app, GPL-3.0.
