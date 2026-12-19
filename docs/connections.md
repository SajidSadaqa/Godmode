# Connect accounts and devices

[Nightglass](../README.md) · [Data boundaries](SECURITY.md) · [How the reader works](architecture.md)

Nightglass follows files that your coding clients save locally. Sign in with each client on the computer where the work runs. Nightglass has no separate account. You can use either client by itself or both together.

<img align="right" width="260" src="media/nightglass-connect.jpg" alt="The Codex guide in Settings showing the session count, sign-in command and folder location">

## First connection

1. Open the client you want to watch and sign in. Use a local workspace with session logging enabled.
2. Start Nightglass as the same operating-system user. Open **Settings → Connect accounts & devices**. If the city is empty, click **Connect your agents**.
3. Choose the client and inspect the folder status. A detected folder only means Nightglass could read that location. It cannot check the account’s billing or login state.
4. In the coding client, ask it to read the README of a test project and summarize it. Allow a few seconds after it writes the log.
5. In Nightglass, press **S**. Filter by the client and select the new session. Look for the project, a recent timestamp and a read action. Choose **Activity** to inspect the result.

<br clear="right">

## Codex

Open the desktop app and sign in with ChatGPT. If you use the [Codex CLI](https://developers.openai.com/codex/auth/), these commands start the official sign-in flow and check its status.

```sh
codex login
codex login status
```

Start a local session. The default source is the `sessions` subdirectory of `~/.codex`. A cloud-only task appears here only if a supported client writes its events to that directory.

## Claude Code

Open Claude Code and follow its sign-in prompt, or use [Claude Code’s terminal sign-in](https://code.claude.com/docs/en/authentication).

```sh
claude auth login
```

Run `claude` in a project and start a task. The default source is the `projects` subdirectory of `~/.claude`. A chat that only exists in the Claude website has no local Claude Code log to watch.

> Keep passwords, tokens, login codes and client credential files out of Nightglass. Existing managed sign-in arrangements remain with your client. Do not copy its auth folder to a viewing device.

## Custom profiles and locations

Nightglass checks one root per provider. The table shows the default paths and the variable to change when a client uses a different profile. Set each variable to the **parent** folder. The reader adds `sessions` or `projects` itself.

| Source | Windows | macOS and Linux | Override |
| --- | --- | --- | --- |
| Codex | `%USERPROFILE%\.codex\sessions` | `~/.codex/sessions` | `CODEX_HOME` |
| Claude Code | `%USERPROFILE%\.claude\projects` | `~/.claude/projects` | `CLAUDE_CONFIG_DIR` |

To switch profiles, stop any existing observer on the port you plan to use. Use the same profile values as the clients. Omit variables for clients that already use their default location. Run the following examples from an extracted portable folder after replacing the example paths.

**Windows PowerShell**

```powershell
$env:CODEX_HOME = 'D:\Profiles\Work\codex'
$env:CLAUDE_CONFIG_DIR = 'D:\Profiles\Work\claude'
.\Open Nightglass.cmd
```

**macOS Terminal**

```sh
CODEX_HOME="$HOME/Profiles/work/codex" \
CLAUDE_CONFIG_DIR="$HOME/Profiles/work/claude" \
"./Open Nightglass.command"
```

In a [source checkout](../README.md#build-from-source), use `npm start` in place of the launcher. To keep two profiles separate, open separate terminals with distinct profile variables and a different `NIGHTGLASS_PORT` per instance. Set these before starting the observer. Browser origin and storage are separate per port.

## Another computer, tablet or phone

### Watch the local agents on each computer

Install Nightglass on each computer alongside the coding clients. A Mac reads the files on that Mac. A PC reads files on that PC. Signing in on multiple devices does not merge their sessions in Nightglass.

For WSL, a remote development host or a container, identify where the client actually writes the logs. If they belong to a different operating system, run the source build in that environment when possible. If the browser runs elsewhere, use an approved local port forward. Avoid mounting an entire home directory into another environment.

### View the same running observer

Use an existing, authorized SSH connection from a trusted viewing device. This is optional. Nightglass does not start an SSH service, change firewall settings or expose a LAN endpoint.

1. On the computer that runs the agents, start Nightglass. Check [the local app](http://127.0.0.1:47832/) there first.
2. On the viewing device, make sure port `47832` is free. Stop a local copy of Nightglass if it already occupies this port.
3. Replace `user@host` with the SSH account and address of the computer running the agents. Verify the server’s identity through your usual trusted process.

```sh
ssh -N -o ExitOnForwardFailure=yes -L 127.0.0.1:47832:127.0.0.1:47832 user@host
```

4. On the viewing device, open [http://127.0.0.1:47832/](http://127.0.0.1:47832/). Leave SSH running. An SSH app on a phone or tablet needs to support local forwarding and keep the tunnel available while you use the browser.
5. End the tunnel with **Ctrl+C** in the SSH terminal or disconnect it in the SSH app. This closes remote access through that tunnel. The observer continues on the host until stopped there or from Settings.

Keep both addresses at `127.0.0.1`. The observer checks the exact host and port. When you use another `NIGHTGLASS_PORT`, use the same port at both ends and in the browser. An SSH tunnel gives the viewing device full access to the local viewer, including visible messages and the stop control. Only use it between trusted devices. [OpenSSH forwarding reference](https://man.openbsd.org/ssh.1)

## Verify a release

Download [SHA256SUMS.txt](https://github.com/SajidSadaqa/Nightglass/releases/latest/download/SHA256SUMS.txt) alongside the archive. Compare the full digest for the corresponding filename before extracting.

| Terminal | Command |
| --- | --- |
| Windows PowerShell | `Get-FileHash -Algorithm SHA256 .\Nightglass-Windows.zip` |
| macOS Terminal | `shasum -a 256 Nightglass-Mac.zip` |

A matching hash checks file integrity against the release list. The packages are unsigned. Follow your device policy for downloaded executables and scripts.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| **Folder unavailable** | Use the same OS account and profile as the client. Confirm that the client has started a session and can write its log. |
| **Waiting for a session** | Start a local task. The observer only includes the most recent day and recognized event types. Check system time on the host. |
| **Offline** | Restart the launcher on the host. If viewing remotely, reconnect the tunnel. |
| Browser returns **403** | Use the exact numeric loopback address and matching port. A hostname alias or a different forwarded port fails the origin check. |
| A model or version is missing | The client may omit the field. A child agent can appear in the parent’s log before its own file exists. |
| Conversation looks incomplete | Some clients buffer events. Long files are sampled and the message reader returns a bounded selection of visible text. |
| A project appears under a short name | The observer reduces common paths and avoids exposing raw directory strings. |
| The laptop runs hot | Try **Settings → Lite** and **Reduce motion**. Close extra viewer tabs. |
| No moving train | Select **Overview** or **City**, disable **Reduce motion** if comfortable and keep the tab visible. Services enter from the right after the previous train clears the left side. |
| Port already in use | If you have a running instance, use it or stop it in Settings. Otherwise select a free port from 1024 through 65535 with `NIGHTGLASS_PORT`. |

If the issue persists, share the platform, browser, client build, graphics setting and anonymous reproduction steps. Keep private screen captures and real session logs off public issues.
