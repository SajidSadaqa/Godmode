<div align="center">

<img src="public/favicon.svg" alt="" width="68" height="68">

# Godmode

**Watch Codex and Claude Code work in a city that runs on your computer.**

[Download for Windows](https://github.com/SajidSadaqa/Godmode/releases/latest/download/Godmode-Windows.zip) &nbsp;·&nbsp; [Download for Mac](https://github.com/SajidSadaqa/Godmode/releases/latest/download/Godmode-Mac.zip) &nbsp;·&nbsp; [Watch the tour](https://github.com/SajidSadaqa/Godmode/releases/latest/download/Godmode.mp4)

</div>

[![A train crosses the city below Earth while an agent runs a test inside a glass office](docs/media/overview.jpg)](https://github.com/SajidSadaqa/Godmode/releases/latest/download/Across-the-city.mp4)

<p align="center"><sub>Recorded in Godmode with fictional sessions. Select the image to download one uninterrupted train crossing.</sub></p>

When several agents share a task, it can be hard to tell who is editing a file, who is waiting and which test failed. Godmode gives each recorded session or subagent a desk. Start with the whole city, follow a handoff between offices, then open the receiving agent’s timeline.

The viewer reads local session files. Your coding clients keep their own sign-in and run the work. Godmode needs no model key, browser extension or cloud account.

[Get started](#get-started) · [Connect accounts and devices](docs/connections.md) · [Read the scene](#read-the-scene) · [Build](#build-from-source) · [Architecture](docs/architecture.md) · [Privacy](docs/SECURITY.md)

## Get started

Choose a [release](https://github.com/SajidSadaqa/Godmode/releases/latest). The portable downloads include the application, scene assets and a Node.js runtime. Extract the entire ZIP before opening the launcher.

| Computer | Download | Start | Stop |
| --- | --- | --- | --- |
| Windows x64 | [Godmode-Windows.zip](https://github.com/SajidSadaqa/Godmode/releases/latest/download/Godmode-Windows.zip) | `Open Godmode.cmd` | `Stop Godmode.cmd` |
| macOS 13.5+ on Apple silicon or Intel | [Godmode-Mac.zip](https://github.com/SajidSadaqa/Godmode/releases/latest/download/Godmode-Mac.zip) | `Open Godmode.command` | `Stop Godmode.command` |

1. **Start a local session.** Sign in through [Codex](https://developers.openai.com/codex/auth/) or [Claude Code](https://code.claude.com/docs/en/authentication) and ask it to summarize a project README. Either client works on its own.
2. **Open Godmode.** Keep the launcher running. If your browser does not open, visit [127.0.0.1:47832](http://127.0.0.1:47832/).
3. **Find your desk.** Press **S**, filter by client and select the session. Check the latest action, timestamp and model. Press **B** to see nearby agents.
4. **Stop watching.** In Godmode, choose **Settings → Stop local server → Confirm stop**. Closing the browser tab leaves the observer running. Stopping it leaves your agents alone.

> [!NOTE]
> The launchers are unsigned. Use the [checksums](https://github.com/SajidSadaqa/Godmode/releases/latest/download/SHA256SUMS.txt) to verify your download. If your device policy blocks a launcher, use the source build where permitted. The Mac package was checked for both CPU architectures and shell syntax. Testing in WebKit on Windows does not establish native macOS compatibility.

### Connect accounts and devices

Open **Settings → Connect accounts & devices** to see which session folders Godmode can read. An empty city also offers **Connect your agents**.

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

![Four offices at night. A message travels from the upper-left desk to the upper-right desk while two other agents keep working](docs/media/crew.jpg)

A branch line identifies a parent and child. An envelope appears when an event identifies a sender and a recipient. The recipient keeps its own activity on screen. If a pair are on different floors, **See both offices** brings them together for replay.

### Investigate a result

![An agent editing lights.ts with the model name on the second display and the recorded edit size above the main monitor](docs/media/office.jpg)

A robot types for an edit, reads for a file operation and reacts to the recorded outcome of a command. A requested edit alone cannot establish that it succeeded. Open **Activity** to check the order, duration or exit code when available. The model identifier, reasoning effort setting and client build are separate fields. Missing metadata stays unknown.

**Replay** covers 15 minutes, one hour, six hours or a day. Drag the timeline, change speed or skip quiet stretches. Select **Go live** to resume following events. **R** opens replay, **T** starts the tour, **H** hides controls and **F** toggles fullscreen.

## What the viewer can see

- The local reader checks for changes about every 1.5 seconds. A visible tab polls about every 1.6 seconds. A client may buffer its records. A quiet desk can still have a running task.
- The window covers up to 24 hours, 64 log files and 800 events per agent. Large files are sampled. Several rapid actions may share a short animation.
- Opening **Messages** or expanding a projection requests visible conversation text for that session. Godmode does not display private model reasoning. A parent may record a child without a separate transcript.
- The train, stars, orbital motion and sunlight are environmental animation. Only recorded activity drives the work gestures and handoffs.

> [!IMPORTANT]
> Project names, filenames and visible messages can be sensitive. The viewer listens on the local loopback interface and assumes a trusted computer. Software that can reach that port may read session data or stop the viewer. Review the [data boundaries](docs/SECURITY.md) before forwarding a port or sharing a screen.

## Build from source

Use **Node.js 24** with npm and a current desktop browser. Run these commands from a terminal.

```sh
git clone https://github.com/SajidSadaqa/Godmode.git
cd Godmode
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
| [Studio download](https://github.com/SajidSadaqa/Godmode/releases/latest/download/Godmode-Studio.zip) | Nine editable Blender scenes, Sculta projects and production scripts |
| [Art credits](docs/CREDITS.txt) · [Software notices](docs/THIRD-PARTY.txt) | Sources for the maps, solar film, fonts and libraries |

Godmode is an independent project. The solar close-up uses archival NASA/SDO imagery from May 2015. The city and sky are artistic representations.
