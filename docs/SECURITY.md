# Privacy and security

[Nightglass](../README.md) · [Connection guide](connections.md) · [Architecture](architecture.md)

## Where to run it

Nightglass is a personal viewer for a trusted machine. Run it under the same unprivileged account as your coding clients. Only observe sessions that you are authorized to read. On a shared computer, anyone with local access to the listening port may be able to view the same data.

The HTTP listener binds to `127.0.0.1`, normally port `47832`. It checks the exact host, rejects a conflicting origin and requires a custom header for API calls. These checks limit browser cross-site requests. The local API has no user authentication or role separation. A local process can send its own requests.

- Keep the listener on loopback. Do not put it behind a public reverse proxy or publish the port from a container.
- A forwarded port extends access to the other end of the connection. Use only trusted machines and approved [SSH forwarding](connections.md#view-the-same-running-observer). Disconnect when done.
- There are no model credentials to enter into Nightglass. Keep your provider accounts and tokens in the official clients.
- To turn off access, choose **Settings → Stop local server → Confirm stop**, or stop the foreground process. Close open tabs as well if they still display a session.

## What crosses the local connection

| When | Data the browser can receive |
| --- | --- |
| Opening and following the map | Short session IDs, source, project labels, available agent or model details, time, action summaries, sanitized filenames, recorded counts, status and relationships |
| Opening **Messages** or expanding the task projection | The selected session’s recognized visible user and assistant messages and available session identifier |
| Replaying the day | A timeline derived from the activity already available to the viewer. The browser filters entries to the selected time. |
| Changing preferences | Preferences such as motion and graphics quality are stored by the browser on that origin. |

The reader scans local files, so it encounters source text while parsing records. It selects known fields for activity and keeps conversation bodies out of the normal state response. The message endpoint uses the selected session in the current index. The viewer never needs a user-supplied file path, shell command or credential.

Known setup blocks, reasoning entries, raw tool output and several common secret formats are filtered. This is a best-effort filter. Ordinary language can reveal sensitive information, and a project name or screenshot may identify the client you work for. Check your screen and any captured media before sharing.

## Retention and limits

Nightglass holds its working state in memory and does not write back to the original session files. Your clients control how long those files remain on disk. Opening older turns within an indexed conversation can show text from before the activity window. Closing the service does not remove your clients’ logs or clear an already open page.

The viewer serves its own scripts, fonts, maps and media. It includes no analytics or hosted synchronization. Your coding clients, web browser, package manager, operating system and any remote access tools operate under their own network policies.

## Reporting a concern

Please keep sensitive details out of public issues. Use **Security → Report a vulnerability** on the repository if private reporting is available. Otherwise request a private contact channel without including the sensitive details. Share the version, affected component, impact and a minimal example made with invented session content. Never include authentication files, real log files or unredacted screenshots.
