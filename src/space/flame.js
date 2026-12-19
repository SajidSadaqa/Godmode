import { randomAt } from './galactic.js'
const { cos, sin, PI, max, min } = Math
export function spot(ctx, x, y, r, rgb, power = 1) {
  if (!(r > 0.02) || power < 0.001) return
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  for (const [a, k] of [
    [0, 1],
    [0.16, 0.64],
    [0.36, 0.23],
    [0.6, 0.068],
    [1, 0],
  ])
    g.addColorStop(a, 'rgba(' + rgb + ',' + Math.min(1, power * k) + ')')
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
}

// Both encodings combine SDO/AIA 304 with the local prominence render.
// The glow and the wisps of solar wind below respond to the current camera.
export function solarFilm(host) {
  const video = document.createElement('video')
  video.defaultMuted = true
  video.muted = true
  video.playsInline = true
  video.loop = true
  video.setAttribute('playsinline', '')
  video.setAttribute('muted', '')
  video.preload = 'metadata'
  video.disablePictureInPicture = true
  video.disableRemotePlayback = true
  host.append(video)
  const choices = [
    ['mp4', 'video/mp4; codecs="avc1.42E01E"'],
    ['webm', 'video/webm; codecs="vp9"'],
  ].filter((x) => video.canPlayType(x[1]))
  let closed = false,
    started = false,
    ready = false,
    index = 0,
    alarm,
    callback,
    invalid = 0
  function stopCheck() {
    clearTimeout(alarm)
    if (callback !== undefined) video.cancelVideoFrameCallback?.(callback)
    callback = undefined
  }
  function reveal() {
    if (closed || !started || ready) return
    if (!video.videoWidth || video.readyState < 2 || video.paused) return
    // A codec can claim support yet deliver only black frames. Probe once,
    // then let the browser compositor present the rest without CPU readbacks.
    const sample = document.createElement('canvas')
    sample.width = sample.height = 3
    const g = sample.getContext('2d', { willReadFrequently: true })
    let red = 0
    try {
      g.drawImage(video, 0, 0, 3, 3)
      red = g.getImageData(1, 1, 1, 1).data[0]
    } catch {}
    if (red < 41) {
      if (++invalid > 2) return alternate()
      return
    }
    stopCheck()
    ready = true
    host.classList.remove('fallback')
    host.classList.add('playing')
  }
  function fallback() {
    stopCheck()
    if (!started || closed) return
    video.pause()
    host.classList.remove('playing')
    host.classList.add('fallback')
  }
  function alternate() {
    if (!started || closed) return
    stopCheck()
    ready = false
    invalid = 0
    if (index >= choices.length) return fallback()
    video.src = '/scenes/solar.' + choices[index++][0]
    start()
  }
  function start() {
    if (!started || closed) return
    alarm = setTimeout(() => {
      if (!ready) fallback()
    }, 3500)
    if (video.requestVideoFrameCallback) callback = video.requestVideoFrameCallback(reveal)
    const target = video.src
    video.play().catch(() => {
      if (video.src === target && started && !closed && !ready && !video.error) fallback()
    })
  }
  video.addEventListener('playing', reveal)
  video.addEventListener('timeupdate', reveal)
  video.addEventListener('error', alternate)
  return {
    run(on) {
      if (on === started || closed) return
      started = on
      if (!on) {
        stopCheck()
        ready = false
        video.pause()
        host.classList.remove('playing', 'fallback')
      } else if (!video.getAttribute('src')) alternate()
      else if (video.error) alternate()
      else start()
    },
    close() {
      closed = true
      stopCheck()
      video.pause()
      video.removeEventListener('error', alternate)
      video.removeEventListener('timeupdate', reveal)
      video.removeEventListener('playing', reveal)
      video.removeAttribute('src')
      video.load()
      video.remove()
    },
  }
}
const seed = randomAt(2351)
const wind = Array.from({ length: 294 }, (_, i) => [
  [0.355, 1.36, 2.65, 3.704, 4.87, 5.872, 3.225, 0.656][i % 8],
  seed(),
  seed(),
  seed() - 0.5,
  seed() * 2 * PI,
  seed(),
])
let flare
function halo() {
  if (!flare) {
    flare = document.createElement('canvas')
    flare.width = flare.height = 512
    const ctx = flare.getContext('2d'),
      g = ctx.createRadialGradient(256, 256, 0, 256, 256, 256)
    for (const [u, c] of [
      [0, '#ff8b24ff'],
      [0.18, '#ff791eff'],
      [0.196, '#ff6b1bb7'],
      [0.239, '#f84a1266'],
      [0.358, '#ec3c0d35'],
      [0.515, '#d5280e19'],
      [0.714, '#de31070b'],
      [1, '#ee370000'],
    ])
      g.addColorStop(u, c)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 512, 512)
  }
  return flare
}
export function drawStar(c, body, t, high) {
  const { x, y, r } = body
  c.save()
  c.translate(x, y)
  c.globalCompositeOperation = 'lighter'
  c.globalAlpha = 0.93 + 0.033 * sin(t * 1.52) + 0.019 * cos(t * 2.17)
  const k = 5.49 * r
  c.drawImage(halo(), -k, -k, k * 2, k * 2)
  c.globalAlpha = 1
  c.globalCompositeOperation = 'source-over'
  c.beginPath()
  c.arc(0, 0, r * 0.996, 0, PI * 2)
  c.fillStyle = '#070101'
  c.fill()
  if (t > 0) {
    c.globalCompositeOperation = 'lighter'
    c.fillStyle = '#ffc87d'
    for (let i = 0; i < (high ? wind.length : 104); i++) {
      const [root, delay, v, lean, w, size] = wind[i]
      const p = (delay + t * (0.145 + 0.12 * v)) % 1
      const wave = sin(PI * p)
      const a = root + lean * (0.104 + p * 0.28) + 0.069 * wave * sin(w + t * 0.57)
      const q = r * (1.006 + 0.106 * p + (0.32 + v * 0.24) * p * p)
      const len = max(0.4, min(1.84, r * (0.0018 + 0.005 * size ** 3)))
      c.globalAlpha = wave * (1 - p) * (0.123 + 0.563 * v)
      c.fillRect(q * cos(a), q * sin(a), len, len)
    }
  }
  c.restore()
}
