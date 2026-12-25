# Install on her Mac

For Codex. Read `PLAN.md` and `FINDINGS.md` first. Don't edit app code, change macOS security settings, or print secrets. Show her what you plan to change and wait for her OK.

**Written on Linux.** The app, its rules and the window were tested there. Keychain, `codesign`, `open` and everything in "Mac tests" below have never run.

## Needs

- macOS 13 or later, Apple silicon. On an Intel Mac, use `--x64` in place of `--arm64` in `package.json`.
- Node 22.12 or later (built with Node 22 and 24).
- Xcode command line tools, for `codesign`.
- About 2 GB free for the build. The app itself is about 260 MB.
- Ollama with the Qwen model Foxiper already uses. The app works by hand without it, but no ad can be approved until the wording review runs.

## Before you start

1. Fill in the open rows of `FINDINGS.md`.
2. Back up Foxiper: copy its code folder and `~/Desktop/Foxiper`.
3. If the app is already installed, open Settings, press **Back up now**, then quit it.

## Build and install

```
npm ci
npm test
npm run package:mac
```

The result is `release/mac-arm64/Foxiper Real Estate.app`. Quit any running copy, then:

```
rm -rf "/Applications/Foxiper Real Estate.app"
ditto "release/mac-arm64/Foxiper Real Estate.app" "/Applications/Foxiper Real Estate.app"
open -a "Foxiper Real Estate"
```

It is signed only for the Mac that built it. Don't copy the built app to another Mac.

## Where things are

| What | Where |
|---|---|
| Records and backups | `~/Library/Application Support/Foxiper Real Estate/` |
| Port and process id while running | `service.json` in that folder |
| Token for Foxiper | Keychain, service `Foxiper Real Estate`, account `foxiper-link` |

The database must stay out of iCloud Drive.

## Connect Foxiper

The open command is `open -a "Foxiper Real Estate"`. macOS brings the running copy forward, so it never starts a second one. To start the service with no window: `open -g -a "Foxiper Real Estate" --args --background`. With no window, it quits after 10 idle minutes.

From Foxiper's folder, after its backup:

```
git apply --check <this repo>/integration/foxiper/foxiper-e24654b.patch
git apply <this repo>/integration/foxiper/foxiper-e24654b.patch
for t in test_*.js; do node "$t" || echo "FAILED $t"; done
```

If the check fails, her Foxiper differs from `e24654b`. Make the same changes by hand and save your version as a new patch in `integration/foxiper/`. `test_commands.js` fails on Fridays even without the patch.

The six tools are described in `integration/foxiper/README.md`.

## Mac tests

Use made-up people.

1. `open -a` twice gives one window.
2. The Real Estate button in Foxiper opens the app, both when it is closed and when it is running without a window.
3. `security find-generic-password -s "Foxiper Real Estate" -a foxiper-link >/dev/null && echo found` prints `found`. Don't add `-w`; that prints the token.
4. In Foxiper: `/desk showed Maple St to the Garcias, send roof info by Friday`. A card appears on Today in the app. Then `/desk what's on today`.
5. Afterwards, `grep -c Garcia ~/Desktop/Foxiper/data/history.json` prints `0`.
6. Ask Foxiper to approve, send or delete something. It can't.
7. Close the lid for a minute, open it, press the button. Leave it closed overnight once and check that Today has moved on and a new daily backup exists.
8. Quit the app, then chat with Foxiper about something else. Foxiper still works.
9. Press the dictation key in the note box and talk.
10. Time "Sort it out" and "Write 1 draft", first run and second. Record both. Watch memory pressure in Activity Monitor.
11. Read ten real drafts against their facts, and compare ten messy notes with their cards. `qwen3:8b` was tried on Linux with a handful of made-up notes, messages and listings, through llama.cpp instead of Ollama. It missed one appointment in a note, and invented a roof date and a "quiet location" that the app then stopped or now stops. Note any new kind of mistake.
12. Settings says whether FileVault is on. If it is off, tell her and let her decide.
13. Make a backup, delete a made-up person, restore, and check they are back.

Write `INSTALL_REPORT.md` with what passed, what failed and exact errors. Leave out names, notes and tokens. If app code is the cause, stop there. If Foxiper is broken, restore its backup and tell her.

## Update

Press **Back up now** in Settings, quit the app, pull, then repeat "Build and install". Records are outside the app, so replacing it leaves them alone. The database upgrades itself on first open. Check that a person she knows is still there.

## Remove

1. In Foxiper's folder: `git apply -R <this repo>/integration/foxiper/foxiper-e24654b.patch`
2. Quit the app and delete it from Applications.
3. `security delete-generic-password -s "Foxiper Real Estate" -a foxiper-link`
4. Her records remain. Ask her before deleting them, and offer **Export to spreadsheets** first. Texas brokers have record-keeping duties, so she should check with her broker.
