# Architecture and verification

[Nightglass](../README.md) · [Connection guide](connections.md) · [Privacy and security](SECURITY.md)

## From an event to a gesture

```mermaid
flowchart LR
    A[Codex sessions] --> R[Local reader]
    B[Claude Code projects] --> R
    R --> I[Bounded event index]
    I --> H[Loopback server]
    H --> T[Live view or replay]
    T --> W[World and offices]
    T --> M[Motion tracks]
    M --> W
    H -->|On request| C[Visible conversation]
```

1. [The reader](../server/reader.mjs) surveys recognized JSONL files. It tracks size and file identity, keeps incomplete trailing records for a later read and handles a replaced file. It skips symlink entries during directory traversal.
2. [Identity](../server/identity.mjs) builds a time-ordered model history from reported metadata. [Edit summaries](../server/changes.mjs) reduce supported changes to counts. A requested operation and its completion remain distinguishable.
3. [The server](../server/server.mjs) serves the compiled app and a local snapshot. An unchanged state can return a conditional HTTP response. [Visible messages](../server/conversation.mjs) have a separate on-demand request.
4. [The browser model](../src/model.js) projects events and identity at the chosen timestamp. Replay fixes its end time so new activity does not move the window under the playhead.
5. [The motion controller](../src/space/motions.js) matches each agent to an action track. It gives short operations time to register, handles an outcome and settles. [The message layer](../src/space/links.js) keeps relationship lines separate from recorded transfers.

## Working limits

| Scope | Current behavior |
| --- | --- |
| Discovery | Up to 64 recent files across both sources. Each source gets a first pass of up to 10 candidates. |
| Timeline | A rolling day and up to 800 events per agent. A recent event is less than two minutes old without a subsequent end or error. |
| Large input | The initial scan can sample the beginning and end of a file. Oversized or malformed records can be omitted. |
| Messages | Up to 60 recent recognized entries, plus the first user message if available. Each can be clipped at 2,200 characters. |
| Refresh | Approximately 1.5 seconds between file scans and 1.6 seconds between browser requests. Background tabs poll less often. |
| Playback | 15 minutes, one hour, six hours or 24 hours. Gaps can be skipped and gestures condensed at high replay speeds. |

These limits support a visual history. Use the original client to confirm a specific command, file change or process state.

## Rendering

The [world](../src/space/world.js) shares camera state between scales. The [rail alignment](../src/space/skyrail.js) stores camera-specific paths, focal scale, supports and building silhouettes. [Each carriage](../src/space/transit.js) uses two contact points to follow a curve. The same departure clock drives landscape, portrait and city cameras.

The 3D path uses WebGL 2 where available. Lite combines Canvas drawing, cached light and geometry passes, and pre-rendered poses. The city sizes its background once and translates it without scaling the moving layer on each frame. The [pose player](../src/space/reels.js) loads transition sheets on demand and bounds its cache. There are two cameras and two lighting palettes.

[The solar close-up](../src/space/flame.js) layers animated details over local archival media. [The planet materials](../src/space/planets3d.js) use the same light direction as their system view. The [art credits](CREDITS.txt) include source links. The Studio release contains the editable artwork. You do not need Blender or Sculta to build the viewer.

## Local checks

Use Node.js 24. From the repository root, run `npm ci`, `npm run build` and `npm test`. Tests use synthetic records and a temporary directory. The HTTP suite starts a temporary server on a free loopback port.

| Suite | Coverage |
| --- | --- |
| [Reader](../tests/reader.test.mjs) | Both formats, partial writes, attempted edits, results, ownership, model changes and missing logs |
| [Server](../tests/server.test.mjs) | Local request checks, conditional responses, message isolation and media byte ranges |
| [Motion](../tests/motion.test.mjs) | Pose bounds, short actions, replay time, quiet sessions and addressed handoffs |
| [Orbit](../tests/orbit.test.mjs) | Lighting continuity, solar approach and differential galactic motion |
| [Skyrail](../tests/skyrail.test.mjs) | Full crossings, direction and continuity across camera changes |

For an isolated manual check, set both provider variables to separate, empty scratch folders and choose an unused port before running `npm run serve`. A fresh observer should show **Connect your agents**. Use artificial input for recordings. Do not publish a trace captured from your own accounts.

### Version 1.1.0 checks

The test badge records the results for this release. Run the commands above to check your own build.

| Check | Result | Scope |
| --- | --- | --- |
| Node.js 24.24.0 | 20 of 20 passed | Five test suites covering the reader, server, motion, orbits and rail routes |
| Windows x64 download | Passed | Extracted the release, loaded 13 synthetic sessions across both clients, verified every served asset and stopped the server |
| Chromium and WebKit on Windows | Passed | Connections with empty and populated folders, desktop and phone layouts, editing, replay and command results |
| macOS package | Inspected | Verified the Intel and Apple silicon runtimes, executable flags and shell syntax. Native launch on Mac hardware remains untested. |
| Studio | Passed | Reopened all nine Blender scenes and checked their cameras and dependencies. Verified that three Sculta projects are present. |

### Release checks

- Start each portable build on a supported device when available. Check the saved archive digest, script line endings, permissions and architecture.
- Inspect the first connection flow at desktop and phone widths. Drag Earth, pin a desk and change viewing scale during a train crossing.
- Compare an edit, its result and an addressed handoff against a fixture timeline. Verify that passive viewing leaves the conversation endpoint idle.
- Exercise Lite and WebGL paths, replay and reduced motion. Confirm that the observer stops without affecting a client.
- Check release files for credentials, local paths and user data. Keep build output, raw project files and dependency folders out of the Git tree.
