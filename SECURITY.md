# Security

## Which versions get fixes

Only the newest release. If you use an older one, update first and see if the problem is still there.

## Report a problem

Please do not describe a security problem in a public issue.

1. Open the [Security tab](https://github.com/scyp101/flop-and-loot/security) of this repository.
2. Press **Report a vulnerability**. Only you and the maintainer can read it.
3. Say what you found, which version you use, and how to repeat it. Do not send a real save if a made-up file shows the same thing.

If the button is not there, open an issue that only says you found a security problem, without details, and you will be told how to send the rest.

This is a free project by one person, so there is no fixed answer time and no reward. You are named in the changelog if you want to be.

## What is worth a report

- A party file, build file, profile or link that runs code, or changes something outside the app.
- A way to make the app write or delete files where it should not.
- A way to make the updater install something that did not come from this repository.
- Anything that sends data from your PC.

## How the app protects you

- It goes online only for updates, and only when you press the button or turn on automatic updates. Both use this repository on GitHub.
- A downloaded update is checked before it runs. Every release also lists its SHA-256 checksum.
- It reads your save and does not change it, unless you restore a backup yourself.
- Files from other players are checked and rebuilt before anything in them is shown.
- The installer is not signed, so Windows can show a warning. Compare the checksum if you want to be sure.
