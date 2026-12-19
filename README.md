<div align="center">

<h1><img src="https://raw.githubusercontent.com/SajidSadaqa/Nightglass/v1.1.0/public/favicon.svg" alt="" width="52" height="52" align="absmiddle"> Nightglass</h1>

**Watch Codex and Claude Code work in a city that runs on your computer.**

[![Release 1.1.0](docs/badges/release.svg)](https://github.com/SajidSadaqa/Nightglass/releases/tag/v1.1.0)
[![All 20 release tests passed](docs/badges/release-tests.svg)](docs/architecture.md#version-110-checks)
[![Privacy and local data access](docs/badges/local-first.svg)](docs/SECURITY.md)
[![Connect OpenAI Codex](docs/badges/openai-codex.svg)](docs/connections.md#codex)&nbsp;[![Connect Claude Code](docs/badges/anthropic-claude-code.svg)](docs/connections.md#claude-code)
[![Windows x64 download](docs/badges/windows-x64.svg)](https://github.com/SajidSadaqa/Nightglass/releases/latest/download/Nightglass-Windows.zip)&nbsp;[![macOS download for Apple silicon and Intel](docs/badges/apple-macos.svg)](https://github.com/SajidSadaqa/Nightglass/releases/latest/download/Nightglass-Mac.zip)

[**Windows ZIP**](https://github.com/SajidSadaqa/Nightglass/releases/latest/download/Nightglass-Windows.zip) &nbsp;·&nbsp; [**macOS ZIP**](https://github.com/SajidSadaqa/Nightglass/releases/latest/download/Nightglass-Mac.zip) &nbsp;·&nbsp; [**77s tour**](https://github.com/SajidSadaqa/Nightglass/releases/latest/download/Nightglass.mp4)

</div>

[![A train crosses the city below Earth while an agent runs a test inside a glass office](docs/media/nightglass-overview.jpg)](https://github.com/SajidSadaqa/Nightglass/releases/latest/download/Across-the-city.mp4)

<p align="center"><sub>Recorded in Nightglass with fictional sessions. Select the image to download one uninterrupted train crossing.</sub></p>

**Which agent changed the file? Did the tests pass? Who got the handoff?** Nightglass gives each recorded session or subagent a desk. Follow a message across the building, open the receiving agent’s timeline and replay the work leading up to a failure.

Nightglass reads the session files your clients save locally. Your clients keep their own sign-in and run the work. The viewer needs no model key, browser extension or cloud account.

[Get started](#get-started) · [Connect accounts and devices](docs/connections.md) · [Read the scene](#read-the-scene) · [Build](#build-from-source) · [Architecture](docs/architecture.md) · [Privacy](docs/SECURITY.md) · [Troubleshooting](docs/connections.md#troubleshooting)

## Get started

Choose a [release](https://github.com/SajidSadaqa/Nightglass/releases/latest). The portable downloads include the application, scene assets and a Node.js runtime. Extract the entire ZIP before opening the launcher.

| Computer | Download | Start | Stop |
| --- | --- | --- | --- |
| Windows x64 | [Nightglass-Windows.zip](https://github.com/SajidSadaqa/Nightglass/releases/latest/download/Nightglass-Windows.zip) | `Open Nightglass.cmd` | `Stop Nightglass.cmd` |
| macOS 13.5+ on Apple silicon or Intel | [Nightglass-Mac.zip](https://github.com/SajidSadaqa/Nightglass/releases/latest/download/Nightglass-Mac.zip) | `Open Nightglass.command` | `Stop Nightglass.command` |

1. **Start a local session.** Sign in through [Codex](https://developers.openai.com/codex/auth/) or [Claude Code](https://code.claude.com/docs/en/authentication) and ask it to summarize a project README. Either client works on its own.
2. **Open Nightglass.** Keep the launcher running. If your browser does not open, visit [127.0.0.1:47832](http://127.0.0.1:47832/).
3. **Find your desk.** Press **S**, filter by client and select the session. Check the latest action, timestamp and model. Press **B** to see nearby agents.
4. **Stop watching.** In Nightglass, choose **Settings → Stop local server → Confirm stop**. Closing the browser tab leaves the observer running. Stopping it leaves your agents alone.

> [!NOTE]
> The launchers are unsigned. Use the [checksums](https://github.com/SajidSadaqa/Nightglass/releases/latest/download/SHA256SUMS.txt) to verify your download. If your device policy blocks a launcher, use the source build where permitted. The Mac package was checked for both CPU architectures and shell syntax. Testing in WebKit on Windows does not establish native macOS compatibility.

### Connect accounts and devices

Open **Settings → Connect accounts & devices** to see which session folders Nightglass can read. An empty city also offers **Connect your agents**.

| Client | Terminal sign-in, if needed | Default location in your home folder |
| --- | --- | --- |
| Codex | `codex login` | `.codex/sessions` |
| Claude Code | `claude auth login` | `.claude/projects` |

Run the viewer where the session files live. On a second computer, install a separate copy to see that computer’s work or use an existing SSH connection to view the first one. Each installation reads its own history. [Set up profiles, a second device or a remote workspace →](docs/connections.md)

## Read the scene

| View | What it shows | Try this |
| --- | --- | --- |
| **0 · Overview** | The most recently observed agent, its model and last action | Pin a desk with **Following latest**, or drag Earth and let it coast |
| **1 · Galaxy** | A galaxy for each client | Select a source to see its projects |
| **2 · System** | Projects around a star | Choose a planet or inspect the solar surface |
| **3 · Planet** | Sessions within one project | Rotate the globe and choose a session |
| **4 · City** | Agents associated with that session | Follow a tower into its building |
| **5 · Crew** | Individual offices with model, status and activity | Filter by session and replay a handoff |
| **6 · Agent** | One desk with a timeline and projected task | Open the projector for the latest assistant-shared update |

### Follow the handoff

![Four offices at night. A message travels from the upper-left desk to the upper-right desk while two other agents keep working](docs/media/nightglass-crew.jpg)

A branch line identifies a parent and child. An envelope appears when an event identifies a sender and a recipient. The recipient keeps its own activity on screen. If a pair are on different floors, **See both offices** brings them together for replay.

### Investigate a result

![An agent editing lights.ts with the model name on the second display and the recorded edit size above the main monitor](docs/media/nightglass-office.jpg)

A robot types for an edit, reads for a file operation and reacts to the recorded outcome of a command. A requested edit alone cannot establish that it succeeded. Open **Activity** to check the order, duration or exit code when available. The model identifier, reasoning effort setting and client build are separate fields. Missing metadata stays unknown.

**Replay** covers 15 minutes, one hour, six hours or a day. Drag the timeline, change speed or skip quiet stretches. Select **Go live** to resume following events. Use <kbd>R</kbd> for replay, <kbd>T</kbd> for the tour, <kbd>H</kbd> to hide controls and <kbd>F</kbd> for fullscreen.

## What the viewer can see

- The local reader checks for changes about every 1.5 seconds. A visible tab polls about every 1.6 seconds. A client may buffer its records. A quiet desk can still have a running task.
- The window covers up to 24 hours, 64 log files and 800 events per agent. Large files are sampled. Several rapid actions may share a short animation.
- Opening **Messages** or expanding a projection requests visible conversation text for that session. Nightglass does not display private model reasoning. A parent may record a child without a separate transcript.
- The train, stars, orbital motion and sunlight are environmental animation. Only recorded activity drives the work gestures and handoffs.

> [!IMPORTANT]
> Project names, filenames and visible messages can be sensitive. The viewer listens on the local loopback interface and assumes a trusted computer. Software that can reach that port may read session data or stop the viewer. Review the [data boundaries](docs/SECURITY.md) before forwarding a port or sharing a screen.

## Build from source

The local server uses **Node.js 24**. The browser runs **React 19** with **Three.js** and **Canvas**. From a terminal with Git and npm installed, run the following commands.

```sh
git clone https://github.com/SajidSadaqa/Nightglass.git
cd Nightglass
npm ci
npm run build
npm test
npm start
```

The HTTP tests use the compiled build. Run `npm run build` after changing the front end. Use `npm run serve` to start without opening a browser. Use `npm.cmd` on Windows when PowerShell restricts script execution.

**Auto** adapts to the device. **Lite** uses Canvas and pre-rendered Blender poses. **Full 3D** enables articulated rigs and WebGL where available. Turn on **Reduce motion** for a stationary camera and quiet sky.

| Resource | Contents |
| --- | --- |
| [Connection guide](docs/connections.md) | Client sign-in, profiles, SSH, WSL, downloads and troubleshooting |
| [Architecture and tests](docs/architecture.md) | Log reader, local API, rendering, performance and verification |
| [Privacy and security](docs/SECURITY.md) | Exposure, retention limits and private reporting |
| [Studio download](https://github.com/SajidSadaqa/Nightglass/releases/latest/download/Nightglass-Studio.zip) | Nine editable Blender scenes, Sculta projects and production scripts |
| [Art credits](docs/CREDITS.txt) · [Software notices](docs/THIRD-PARTY.txt) | Sources for the maps, solar film, fonts and libraries |

## Support and contributions

- **Setup questions** — Start with [common issues](docs/connections.md#troubleshooting) and [release verification](docs/connections.md#verify-a-release).
- **Bugs** — [Open an issue](https://github.com/SajidSadaqa/Nightglass/issues/new) with the version, platform, browser, graphics mode and steps using fictional data. Keep real logs and conversations private.
- **Code changes** — Include a small test or a before-and-after recording with synthetic sessions. Run `npm run build` and `npm test`. See [verification results](docs/architecture.md#version-110-checks).
- **Security concerns** — Follow the [private reporting guidance](docs/SECURITY.md#reporting-a-concern).

---

Nightglass is an independent project. The solar close-up uses archival NASA/SDO imagery from May 2015. The city and sky are artistic representations.
