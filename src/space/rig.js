import * as T from 'three'
import { joints } from './motions'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

// Sample the authored trajectory directly. The elapsed time is the event clock,
// so an interrupted frame, an idle pointer or a different screen has no effect.
export function hinges(pilot) {
  const link = (n) => pilot.getObjectByName(n)
  const neck = link('Neck'),
    arms = [link('ArmL'), link('ArmR')],
    hands = [link('HandL'), link('HandR')],
    elbows = [link('ElbowL'), link('ElbowR')],
    eyes = [link('EyeL'), link('EyeR')]
  const rad = Math.PI / 180
  return (motion) => {
    const state = joints(motion)
    neck.rotation.set(state[0] * rad, state[1] * rad, -state[2] * rad, 'YZX')
    for (const eye of eyes) eye.scale.y = Math.max(0.095, state[11])
    for (let i = 0; i < 2; i++) {
      const j = 3 + i * 4
      arms[i].rotation.set(state[j] * rad, state[j + 1] * rad, 0, 'YZX')
      elbows[i].rotation.x = state[j + 2] * rad
      hands[i].rotation.x = state[j + 3] * rad
    }
  }
}

export function reflection() {
  const env = document.createElement('canvas')
  env.width = 512
  env.height = 256
  const c = env.getContext('2d')
  const shade = c.createLinearGradient(0, 0, 0, 256)
  shade.addColorStop(0, '#2a4970')
  shade.addColorStop(0.45, '#0b182d')
  shade.addColorStop(0.8, '#110b0c')
  shade.addColorStop(1, '#57372b')
  c.fillStyle = shade
  c.fillRect(0, 0, 512, 256)
  function card(x, y, w, h, color) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  card(18, 65, 58, 42, '#91d5ff')
  card(85, 71, 26, 54, '#8ad3ff')
  card(132, 72, 6, 60, '#fff')
  card(300, 59, 39, 76, '#ffb269')
  card(225, 57, 12, 85, '#98b5e9')
  card(126, 46, 209, 4, '#ffdbad')
  card(325, 152, 65, 26, '#734a26')
  const envMap = new T.CanvasTexture(env)
  envMap.colorSpace = T.SRGBColorSpace
  envMap.mapping = T.EquirectangularReflectionMapping
  return envMap
}

function robot(origin, studio) {
  const copy = origin.clone()
  const find = (n) => copy.getObjectByName(n)
  const model = find('Pilot')
  if (!model) throw Error('No pilot in the room')
  // The chest and chair are already sampled by Cycles. The shoulders, wrists,
  // elbow hinges, visor and eyes sit at their physical pivots over the light pass.
  for (const o of [...model.children]) if (!['Neck', 'ArmL', 'ArmR'].includes(o.name)) model.remove(o)
  const map = new Map(),
    trim = []
  copy.traverse((obj) => {
    if (!obj.isMesh) return
    const src = obj.material
    if (!map.has(src)) {
      const m = src.clone()
      if (['Signal', 'Status'].includes(m.name)) {
        trim.push(m)
        m.emissiveIntensity = 1.7
        m.color.setHex(0x10263d)
      } else if (['Porcelain', 'Pearl', 'Enamel'].includes(m.name)) {
        m.roughness = 0.239
        m.metalness = 0.181
        m.color.setHex(0xe5e9ee)
      } else if (m.name === 'Obsidian') {
        m.color.setHex(0x0d243b)
        m.roughness = 0.174
        m.metalness = 0.55
        m.envMapIntensity = 1.45
      }
      map.set(src, m)
    }
    obj.material = map.get(src)
  })
  studio.add(copy)
  const pose = hinges(copy)
  let last = ''
  return {
    copy,
    pose,
    paint(s) {
      const color = s.status === 'error' ? 0xff493e : s.provider === 'claude' ? 0xff7323 : 0x1cb9ff
      if (color !== last) {
        last = color
        for (const m of trim) m.emissive.setHex(color)
      }
    },
    dispose() {
      studio.remove(copy)
      for (const m of map.values()) m.dispose()
    },
  }
}

export async function animateBuilding(canvas, ref, quality, fallback) {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: quality === 'full',
    powerPreference: 'low-power',
  })
  if (!gl) throw Error('No acceleration')
  const renderer = new T.WebGLRenderer({
    canvas,
    context: gl,
    alpha: true,
    antialias: quality === 'full',
    powerPreference: 'low-power',
  })
  renderer.setClearColor(0x000000, 0)
  renderer.autoClear = false
  const sc = new T.Scene(),
    cam = new T.PerspectiveCamera(36, 16 / 9, 0.05, 22)
  cam.position.set(-0.145, 1.466, 2.63)
  cam.lookAt(0.022, 1.092, 0)
  cam.updateMatrixWorld()
  const mirror = cam.matrixWorld
    .clone()
    .multiply(new T.Matrix4().makeScale(-1, 1, 1))
    .multiply(cam.matrixWorldInverse)
  sc.environment = reflection()
  sc.environmentIntensity = 0.97
  const warm = new T.PointLight(0xff892f, 0.825, 1.87, 2)
  warm.position.set(1.069, 1.727, -0.374)
  const panel = new T.PointLight(0x65deff, 0.31, 1.72, 2)
  panel.position.set(0.117, 1.19, -0.07)
  const moon = new T.DirectionalLight(0x7da7ff, 1.24)
  moon.position.set(-1, 1, -2)
  const keyLight = new T.DirectionalLight(0xffae72, 0.717)
  keyLight.position.set(1, 2, -1)
  const fill = new T.HemisphereLight(0xe4f3ff, 0xc99567, 0.74)
  sc.add(moon, keyLight, panel, warm, fill)
  const origin = (await new GLTFLoader().loadAsync('/scenes/penthouse.glb')).scene
  const pilot = origin.getObjectByName('Pilot')
  const template = new T.Group()
  template.add(pilot.clone())
  const crew = new Map()
  let timer,
    closed = false,
    last = 0,
    dirty = true,
    keySize = '',
    frames = 0,
    spent = 0,
    slow = 0
  const frameClass = canvas.parentElement
  function wake() {
    if (!timer && !closed && !document.hidden) timer = requestAnimationFrame(draw)
  }
  function update() {
    dirty = true
    wake()
  }
  function draw(now) {
    timer = 0
    if (closed || document.hidden) return
    const { slots, actors, reduced, g } = ref.current
    const elapsed = now - last
    if (!dirty && elapsed < (quality === 'full' ? 29 : 43)) {
      wake()
      return
    }
    if (!dirty && last && elapsed < 650 && quality === 'auto') {
      spent += elapsed
      frames++
      if (frames === 36) {
        if (spent / frames > 83) {
          if (++slow === 2) return fallback()
          keySize = ''
        }
        frames = 0
        spent = 0
      }
    }
    last = now
    dirty = false
    const width = g.width * g.cols,
      height = g.height * g.rows
    const key = width + '/' + height
    if (key !== keySize) {
      const cap = quality === 'full' ? 2240000 : slow ? 620000 : 1170000
      const scale = Math.min(devicePixelRatio, 1.68, Math.sqrt(cap / (width * height)))
      renderer.setSize(Math.round(width * scale), Math.round(height * scale), false)
      keySize = key
    }
    renderer.setScissorTest(false)
    renderer.clear()
    const sx = canvas.width / width,
      sy = canvas.height / height
    renderer.setScissorTest(true)
    for (const [id, obj] of crew) {
      if (!slots.some((r) => r.id === id)) {
        obj.dispose()
        crew.delete(id)
      }
      obj.copy.visible = false
    }
    let playing = false,
      complete = true
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i],
        entry = actors.get(s.id)
      if (!entry) {
        complete = false
        continue
      }
      if (!crew.has(s.id)) crew.set(s.id, robot(template, sc))
      const actor = entry.actor,
        q = actor.frame(now)
      const rig = crew.get(s.id)
      rig.copy.visible = true
      rig.paint(s)
      const flip = i % g.cols < Math.floor(g.cols / 2)
      rig.copy.matrixAutoUpdate = false
      if (flip) rig.copy.matrix.copy(mirror)
      else rig.copy.matrix.identity()
      rig.copy.matrixWorldNeedsUpdate = true
      warm.position.set(1.069, 1.727, -0.374)
      panel.position.set(0.117, 1.19, -0.07)
      moon.position.set(-1, 1, -2)
      keyLight.position.set(1, 2, -1)
      if (flip) {
        warm.position.applyMatrix4(mirror)
        panel.position.applyMatrix4(mirror)
        moon.position.transformDirection(mirror)
        keyLight.position.transformDirection(mirror)
      }
      const left = ((i % g.cols) * g.width + 6) * sx,
        bot = (height - (Math.floor(i / g.cols) + 1) * g.height + g.beam) * sy
      const w = (g.width - 12) * sx,
        h = (g.height - 4 - g.beam) * sy
      renderer.setViewport(left, bot, w, h)
      renderer.setScissor(left + (flip ? 0.142 : 0.43) * w, bot + 0.202 * h, 0.44 * w, 0.694 * h)
      const isClaude = s.provider === 'claude'
      panel.color.set(s.status === 'error' ? 0xff5246 : isClaude ? 0xffae56 : 0x64deff)
      panel.intensity = q.active ? 0.331 : 0.24
      moon.color.set(isClaude ? 0xffbd8c : 0x7da7ff)
      rig.pose(q)
      renderer.render(sc, cam)
      rig.copy.visible = false
      if (q.moving) playing = true
    }
    if (complete) frameClass?.classList.add('animated')
    if (!reduced && playing) wake()
  }
  canvas.addEventListener('webglcontextlost', fallback)
  document.addEventListener('visibilitychange', update)
  return {
    update,
    close() {
      if (closed) return
      closed = true
      cancelAnimationFrame(timer)
      canvas.removeEventListener('webglcontextlost', fallback)
      document.removeEventListener('visibilitychange', update)
      frameClass?.classList.remove('animated')
      crew.forEach((x) => x.dispose())
      origin.traverse((o) => {
        if (o.isMesh) {
          o.geometry.dispose()
          o.material.dispose()
        }
      })
      sc.environment.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
