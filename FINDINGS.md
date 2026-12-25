# Findings

Read from Foxiper's source at `e24654b`, in the cloud. Nobody has inspected her Mac yet, so the second table is open.

## Answered by the source

| Question | Answer |
|---|---|
| Framework | Electron 33, plain CommonJS, no build step, started with `npm start` |
| Where a button goes | `chat.html`, the `#cmds` grid, after `#superBtn`. The call goes through `preload.js` and `main.js`. |
| How it calls tools | A `TOOLS` list and `runTool` in `assistant.js`. No MCP or HTTP server. |
| Model | Local Qwen through Ollama at `127.0.0.1:11434`, 8,192-token context, unloaded after 10 minutes. LM Studio also works. |
| Lesson-plan app | None in this version of the source |

## For Codex to check on her Mac

| Check | Answer |
|---|---|
| Chip and memory | |
| Free disk space | |
| macOS version (13 or later needed) | |
| FileVault on or off | |
| Whether iCloud syncs the Desktop | |
| Which Foxiper commit is installed, and any local changes | |
| Model name and address in Foxiper's settings | |
| Node version, Xcode command line tools | |

## Where PLAN.md needed a change

1. **Chat history.** Foxiper writes every chat message as plain JSON to `~/Desktop/Foxiper/data/history.json`, and iCloud may sync the Desktop. The patch gives real estate messages their own turn and saves only a marker. Client details typed into ordinary chat are still saved there.
2. **Super Foxiper runs in the cloud.** It sends text to Codex. Real estate requests are never offered to it, and `/desk` is refused while it is on. If she types client details into Super Foxiper without `/desk`, they still go.
3. **Dictation.** macOS dictation works in every text box, so the app has no microphone code and asks for no permission.
4. **Two agreement dates.** PLAN.md has the app warn about ads after a listing agreement ends or a sale closes. Past the 10-day limit the app now blocks approval.
5. **Restoring a backup** keeps any opt-out or "do not contact" recorded after that backup was made.
6. **Foxiper changes.** PLAN.md gives these to Codex. `integration/foxiper/` holds a draft to review and correct. It has not been run on a Mac.

One of Foxiper's own tests, `test_commands.js`, fails on Fridays with or without the patch. It expects "tomorrow" to come before "Friday".
