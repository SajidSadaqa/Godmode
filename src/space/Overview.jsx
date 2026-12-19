import React from 'react'
import { ArrowUpRight, ChevronLeft, ChevronRight, Globe2, Radio, Pin } from 'lucide-react'
import Window from './Window'
import Office from './Office'
import Thought from './Thought'
import { engine, engineInfo } from '../identity'
import { age, detail, projectName } from '../model'
import { useBeat } from './beat'
import { cutout } from './horizon'
import './overview.css'

export function Earth({ portrait, choose, orbit, id }) {
  return (
    <button
      className="earthTarget"
      style={{ clipPath: cutout(portrait) }}
      title="Drag to turn Earth. Click to explore."
      aria-label="Explore Earth"
      onClick={() => {
        if (orbit.horizon)
          orbit.camera = {
            ...orbit.camera,
            angle: (orbit.horizon.spin - 0.07) * 2 * Math.PI - orbit.time * 0.061,
            pitch: -orbit.horizon.tilt,
            omega: 0,
          }
        choose(3, id, null, { earth: true })
      }}
    >
      <span className="grip">
        <Globe2 size={16} />
        Drag Earth
      </span>
    </button>
  )
}
export function SkyDesk({ portrait, selected, choose, inspect, reduced, offline, ts }) {
  if (!selected) return null
  return (
    <>
      <div className="skyDesk">
        <div className="deskBounce" />
        <Office panorama {...{ selected, reduced, offline, ts }} />
        {selected && (
          <>
            <button
              className="enterDesk"
              title={'Watch ' + selected.label + ' at work'}
              aria-label={'Watch ' + selected.label}
              onClick={(e) =>
                choose(6, selected.id, null, null, e.currentTarget.getBoundingClientRect())
              }
            />
            <Thought {...{ selected, ts, offline, inspect }} place="skyProjector" />
          </>
        )}
      </div>
      <Window portrait={portrait} />
    </>
  )
}
export function Follow({ view, choose, follow, pinned, ts, offline, open }) {
  const { selected, rows } = view
  const { s } = useBeat(selected)
  if (!s && !offline && !rows.length)
    return (
      <div className="follow">
        <div className="followTag">
          <Radio size={13} />
          Waiting for activity
        </div>
        <button className="mapPin watchDesk" onClick={() => open('connections')}>
          <span className="watchName">
            <strong>Connect your agents</strong>
            <ArrowUpRight size={16} />
          </span>
          <span className="watchEvent">Set up Codex or Claude Code</span>
        </button>
      </div>
    )
  const at = rows.indexOf(selected)
  const turn = (d) => follow(rows[(at + d + rows.length) % rows.length]?.id)
  return (
    <div className={'follow ' + (pinned ? 'locked' : '')}>
      <div className="watchLine">
        <button
          className="followTag"
          title={pinned ? 'Follow the most recent activity' : 'Keep watching this agent'}
          disabled={!s}
          onClick={() => follow(pinned ? null : s.id)}
        >
          {pinned ? <Pin size={13} /> : <Radio size={15} />}
          {pinned ? 'Pinned' : 'Following latest'}
        </button>
        {rows.length > 1 && (
          <div className="followSteps">
            <button aria-label="Previous agent" onClick={() => turn(-1)}>
              <ChevronLeft size={14} />
            </button>
            <button aria-label="Next agent" onClick={() => turn(1)}>
              <ChevronRight size={14} />
            </button>
          </div>
        )}
      </div>
      <button
        className="mapPin watchDesk"
        aria-label={s ? 'Enter ' + s.label + ' office' : 'Browse sessions'}
        title={
          s ? [s.label, projectName(s), engineInfo(s), detail(s.latest)].join(' · ') : 'Browse sessions'
        }
        onClick={() => (s ? choose(6, s.id) : open('sessions'))}
      >
        <span className="watchName">
          <i className={'indicator ' + (offline ? 'quiet' : s?.status)} />
          <strong>{s?.name || s?.label || 'No agents'}</strong>
          {s && <span>{engine(s, true)}</span>}
          <ArrowUpRight size={16} />
        </span>
        {s && (
          <span className="watchEvent">
            <span>{offline ? 'Offline' : detail(s.latest)}</span>
            <time>{age(ts - s.last)}</time>
          </span>
        )}
      </button>
    </div>
  )
}
