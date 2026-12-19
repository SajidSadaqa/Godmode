import React, { useState } from 'react'
import { ArrowLeft, ArrowUpRight, Check, Copy, FolderOpen, Monitor, Radio } from 'lucide-react'
import { age, providers } from '../model'
import './connections.css'

const clients = {
  codex: { folder: '.codex/sessions', variable: 'CODEX_HOME', command: 'codex login' },
  claude: { folder: '.claude/projects', variable: 'CLAUDE_CONFIG_DIR', command: 'claude auth login' },
}

function Snippet({ children }) {
  const [feedback, setFeedback] = useState('')
  async function copy() {
    try {
      await navigator.clipboard.writeText(children)
      setFeedback('Copied')
    } catch {
      setFeedback('Select the text to copy it')
    }
  }
  return (
    <>
      <div className="connectionCommand">
        <code>{children}</code>
        <button aria-label="Copy command" title="Copy command" onClick={copy}>
          {feedback === 'Copied' ? <Check size={16} /> : <Copy size={16} />}
        </button>
      </div>
      {feedback && <small role="status">{feedback}</small>}
    </>
  )
}

function Devices() {
  const port = location.port
  return (
    <>
      <h3>On another computer</h3>
      <p>
        Run Nightglass on the Windows PC or Mac where you use your agents. Each installation follows the
        local user’s files. Signing in on two computers leaves their histories separate.
      </p>
      <h3>View this computer remotely</h3>
      <p>
        Use a trusted device with existing SSH access to this computer. Leave Nightglass running here. On
        the viewing device, free port {port} and replace <code>user@host</code> with your SSH
        destination.
      </p>
      <Snippet>{`ssh -N -o ExitOnForwardFailure=yes -L 127.0.0.1:${port}:127.0.0.1:${port} user@host`}</Snippet>
      <p>
        Verify the host identity. Open <code>{location.origin}</code> on the viewing device. Leave the
        tunnel open while watching. Press Ctrl+C in that terminal when finished.
      </p>
      <p className="connectionAlert">
        Anyone who can use the forwarded port can read available messages and stop the server. Use
        trusted devices only. Keep both ends on 127.0.0.1.
      </p>
    </>
  )
}

function Client({ source, data, open }) {
  const config = clients[source]
  const label = providers[source]
  const sessions = data.sessions.filter((s) => s.provider === source)
  const available = data.ready && !data.offline && data.sources[source]
  const last = Math.max(0, ...sessions.map((s) => s.last))
  const status = data.offline
    ? 'Observer offline'
    : !data.ready
      ? 'Checking folder…'
      : !available
        ? 'Folder unavailable'
        : !sessions.length
          ? 'Waiting for a session'
          : sessions.length +
            (sessions.length === 1 ? ' session' : ' sessions') +
            ' · ' +
            age(data.now - last)
  return (
    <>
      <div className="sourceStatus" role="status">
        {available ? <Radio size={18} /> : <FolderOpen size={18} />}
        <div>
          <b>{status}</b>
          <span>{available ? 'Local folder detected' : 'Start the client under this OS account'}</span>
        </div>
      </div>
      <h3>1. Sign in through {label}</h3>
      <p>
        {source === 'codex'
          ? 'Open Codex on this computer and sign in with ChatGPT. If you use the Codex CLI, run the command below.'
          : 'Open Claude Code on this computer and follow its sign-in prompt. You can also sign in from the Claude Code CLI.'}
      </p>
      <Snippet>{config.command}</Snippet>
      <h3>2. Start a local task</h3>
      <p>
        Open a project in {label} and ask it to summarize the README. Leave session logging enabled. The
        desk appears a few seconds after the client writes a supported event.
      </p>
      <h3>3. Check the session folder</h3>
      <p>
        Under your home folder, Nightglass looks for <code>{config.folder}</code>. Using a custom profile?
        Start Nightglass with the same <code>{config.variable}</code> as {label}. Only the last 24 hours
        appear.
      </p>
      {!!sessions.length && (
        <button className="wideButton" onClick={() => open('sessions')}>
          Browse sessions <ArrowUpRight size={16} />
        </button>
      )}
      <p className="connectionAlert">
        Your client handles sign-in. Nightglass never needs your password, API key or login code.
      </p>
    </>
  )
}

export default function Connections({ data, open }) {
  const [tab, select] = useState('codex')
  return (
    <>
      <div className="tabs" role="group" aria-label="Connection guide">
        {Object.entries({ ...providers, devices: 'Devices' }).map(([key, title]) => (
          <button key={key} aria-pressed={tab === key} onClick={() => select(key)}>
            {key === 'devices' && <Monitor size={14} />}
            {title}
          </button>
        ))}
      </div>
      <div className="items prefs connections" key={tab}>
        {tab === 'devices' ? <Devices /> : <Client source={tab} data={data} open={open} />}
        <button className="wideButton" onClick={() => open('settings')}>
          <ArrowLeft size={14} /> Back to settings
        </button>
      </div>
    </>
  )
}
