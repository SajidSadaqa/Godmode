import poses from './poses.json' with { type: 'json' }

// All curves are finite, in milliseconds. The same contacts drive the 3D rig,
// the Cycles sheets and the surfaces of both physical monitors.
export const frameNames = Object.keys(poses)
export const frameOf = new Map(frameNames.map((name, i) => [name, i]))
function track(str) {
  const keys = [],
    times = []
  let elapsed = 0
  for (const pair of str.split(' ')) {
    const [key, ms] = pair.split(':')
    elapsed += Number(ms) || 0
    if (!poses[key]) throw new Error('Unknown joint pose: ' + key)
    keys.push(key)
    times.push(elapsed)
  }
  return { keys, times, duration: elapsed, ms: Math.max(1, elapsed / keys.length) }
}
const sight = 'ready view1:245 view1:175 view2:365 view3:193 view3:122 view4:410 ready:373'
const returnKey = 'focus push:237 strike:136 strike:52 check:234 check:269 ready:290'
const chord = 'focus keyL:149 keyR:139 keyU:132 keyT:134 focus:145'
export const clips = {
  pass: track('ready cast:300 launch:258 launch:129 cast:291 ready:441'),
  catch: track('ready right:418 right:146 receive:309 ready:441'),
  arriving: track('settled rise:286 wake:315 ready:335'),
  receive: track('ready wake:251 wake:128 view1:276 view2:484 ready:321'),
  read: track(sight),
  write: track('ready focus:241 ' + chord.slice(6) + ' focus:218 ' + chord.slice(6) + ' ready:336'),
  edit: track(
    'ready view1:192 view1:135 focus:243 ' + chord.slice(6) + ' keyR:159 keyL:151 focus:183 ready:323'
  ),
  run: track('ready focus:238 ' + returnKey.slice(6)),
  search: track('ready scanL:283 scanC:314 scanR:394 scanC:288 ready:388'),
  internet: track(
    'ready scanL:256 scanC:347 scanR:280 scanR:149 scanC:337 view3:240 view4:388 ready:302'
  ),
  wait: track('ready check:269 check:338 ready:425'),
  prompt: track('ready ask:323 ask:364 ready:416'),
  message: track('ready focus:245 keyR:148 keyL:144 focus:167 push:211 strike:142 check:236 ready:327'),
  handoff: track('ready cast:347 launch:291 launch:123 cast:311 ready:443'),
  followup: track('ready receive:321 ready:276 cast:275 launch:286 cast:315 ready:386'),
  review: track('ready frame:318 frame:210 float:431 frame:346 ready:391'),
  render: track('ready create:332 create:158 frame:321 frame:225 float:366 frame:418 ready:351'),
  tool: track('ready create:298 frame:307 ready:354'),
  returned: track('ready check:203 check:146 ready:311'),
  passed: track('ready check:182 nod:210 ready:314'),
  failed: track('ready recoil:223 recoil:146 oops:427 oops:284 ready:515'),
  finish: track('ready nod:230 done:290 settled:392'),
  stop: track('ready settled:493 closed:243 sleep:423'),
  quiet: track('ready settled:634 closed:269 sleep:470'),
  rest: track('settled'),
  sleep: track('sleep'),
  watching: track('ready'),
}
export const lengthOf = (mode) => clips[mode].duration
export const smooth = (u) => {
  const t = Math.min(1, Math.max(0, u))
  return t * t * (3 - 2 * t)
}
// Gaze changes anticipate the swivel. Shoulders initiate a reach, then the
// elbows carry the forearms. The last few degrees of wrist travel meet a key.
export function travel(a, b, t) {
  const head = smooth(t * 1.17),
    shoulder = smooth((t - 0.063) * 1.17)
  const elbow = smooth((t - 0.112) * 1.153),
    wrist = smooth((t - 0.165) * 1.198)
  const eye = smooth(t * 1.91)
  return a.map(
    (v, i) =>
      v +
      (b[i] - v) *
        (i === 11
          ? eye
          : i < 3
            ? head
            : i === 6 || i === 10
              ? wrist
              : i === 5 || i === 9
                ? elbow
                : shoulder)
  )
}
