import { galaxies } from './galactic3d'
import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { instrument } from './screens'
import { Actor, performing, stamp as eventStamp } from './motions.js'
import { hinges } from './rig'

const tau = 2 * Math.PI,
  V = (...v) => new T.Vector3(...v)
const place = (o, x, y, z) => {
  o.position.set(x, y, z)
  return o
}
const loader = new GLTFLoader()
async function model(name) {
  return (await loader.loadAsync('/scenes/' + name + '.glb')).scene
}
const light = (sc, x, y, z, c, power) => sc.add(place(new T.DirectionalLight(c, power), x, y, z))
function mesh(parent, geometry, material) {
  const ob = new T.Mesh(geometry, material)
  parent.add(ob)
  return ob
}
function spriteTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [x, v] of [
    [0, 1],
    [0.115, 0.93],
    [0.24, 0.51],
    [0.53, 0.125],
    [0.84, 0.02],
    [1, 0],
  ])
    g.addColorStop(x, 'rgba(255,255,255,' + v + ')')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(c)
}
function halo(parent, tex, size, color, opacity = 1) {
  const o = new T.Sprite(
    new T.SpriteMaterial({
      map: tex,
      color,
      depthWrite: false,
      opacity,
      transparent: true,
      blending: T.AdditiveBlending,
    })
  )
  o.scale.set(size, size, 1)
  parent.add(o)
  return o
}
function disposeTree(o) {
  const maps = new Set(),
    mats = new Set(),
    geo = new Set()
  o.traverse((c) => {
    if (c.geometry) geo.add(c.geometry)
    if (c.material)
      for (const m of [].concat(c.material)) {
        mats.add(m)
        for (const x of [
          m.map,
          m.emissiveMap,
          m.normalMap,
          m.roughnessMap,
          m.metalnessMap,
          m.uniforms?.world?.value,
        ])
          if (x) maps.add(x)
      }
  })
  geo.forEach((x) => x.dispose())
  mats.forEach((x) => x.dispose())
  maps.forEach((x) => x.dispose())
}
// Project normalized screen anchors onto the plane at each object's actual depth.
function unit(camera, z = 0) {
  return 2 * (camera.position.z - z) * Math.tan((camera.fov * Math.PI) / 360)
}
function project(camera, x, y, z = 0) {
  const h = unit(camera, z)
  return V((x - 0.5) * h * camera.aspect, (0.5 - y) * h, z)
}
async function city(sc, cam, s, tex) {
  const [district, atlas] = await Promise.all([
    model('terraces'),
    new T.TextureLoader().loadAsync('/scenes/terraces.webp'),
  ])
  atlas.colorSpace = T.SRGBColorSpace
  atlas.anisotropy = 2
  district.updateMatrixWorld()
  const wings = []
  cam.position.z = 9
  // The original shot is orthographic. Preserve the physical silhouette, front/back
  // occlusion and depth on each tower without recalculating its 20+ area lights.
  const pitch = 0.146
  for (let i = 0; i < 4; i++) {
    const o = district.getObjectByName('Wing' + i)
    const geo = o.geometry.applyMatrix4(o.matrixWorld)
    const uv = [],
      p = geo.attributes.position
    for (let j = 0; j < p.count; j++) {
      const x = p.getX(j),
        y = p.getY(j),
        z = p.getZ(j)
      uv.push(0.5 + x / 12.8, 0.5 + ((y - 3.64) * Math.cos(pitch) - z * Math.sin(pitch)) / 8)
    }
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.translate(-(i - 1.5) * 3.2, -7.291, 0)
    o.material.dispose()
    const tower = mesh(sc, geo, new T.MeshBasicMaterial({ map: atlas, alphaTest: 0.2 }))
    const beacon = halo(sc, tex, 1, 0xffb250, 0.67)
    const deck = halo(sc, tex, 1, 0x59b5ff, 0.42)
    wings.push({ tower, beacon, deck })
  }
  function refresh(s) {
    for (const [i, { tower, beacon, deck }] of wings.entries()) {
      const rec = s.arr[i],
        depth = [0.46, -0.5, 1.23, 0.21][i]
      tower.visible = beacon.visible = deck.visible = !!rec
      if (!rec) continue
      const peak = project(cam, ...rec.point, depth)
      const k = unit(cam, depth) * [0.105, 0.109, 0.096, 0.112][i]
      const width = k * [0.821, 0.592, 0.687, 0.546][i] * Math.min(1, cam.aspect * 1.18)
      tower.position.copy(peak)
      tower.scale.set(width, k, width)
      tower.material.color.setScalar(rec.picked ? 0.82 : 0.58)
      tower.rotation.order = 'YXZ'
      tower.userData.yaw = Math.atan2(-peak.x, cam.position.z - depth)
      tower.userData.pitch = pitch + Math.atan2(peak.y, cam.position.z - depth)
      beacon.position.copy(peak)
      beacon.scale.setScalar(0.71 * k)
      beacon.material.color.set(rec.picked ? 0xffb339 : 0x53bcff)
      deck.position.copy(peak)
      deck.position.y -= k * (i === 2 ? 2.55 : 2.11)
      deck.position.z += width * 1.12
      deck.scale.set(2.74 * width, 0.646 * k, 1)
    }
  }
  return {
    refresh,
    draw(s, t, mouse) {
      for (const [i, { tower, beacon, deck }] of wings.entries()) {
        tower.rotation.y = tower.userData.yaw + mouse.x * 0.076 + Math.sin(mouse.angle) * 0.083
        tower.rotation.x = tower.userData.pitch + mouse.y * 0.038
        const o = s.arr[i]
        beacon.material.opacity = (o?.active ? 0.73 : 0.21) + 0.17 * Math.sin(3 * t + i)
        deck.material.opacity = o?.active ? 0.35 + 0.104 * Math.sin(3.5 * t + i) : 0.131
      }
    },
  }
}
async function desk(sc, cam, s, tex, host) {
  const look = s.room?.profile
  const [room, capture, interior] = await Promise.all([
    model('penthouse'),
    new T.TextureLoader().loadAsync('/scenes/' + (look ? look + '-wide' : 'indirect') + '.webp'),
    look ? model(look) : null,
  ])
  sc.add(room)
  const find = (n) => room.getObjectByName(n)
  let robot = new Actor(s.selected?.id)
  const pose = hinges(room)
  const front = V(0.022, 1.092, 0)
  cam.position.set(-0.145, 1.466, 2.63)
  // Use the calibrated virtual cinema camera to project a denoised lighting pass onto
  // the actual room meshes. Sampling after perspective division keeps surfaces aligned.
  const lens = new T.PerspectiveCamera(
    (2 * Math.atan(Math.tan(Math.PI / 10) * 1.24) * 180) / Math.PI,
    16 / 9,
    0.05,
    92
  )
  lens.position.copy(cam.position)
  lens.lookAt(front)
  lens.updateMatrixWorld()
  const proj = new T.Matrix4().multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse)
  let fixed = find('Room')
  if (interior) {
    const previous = fixed
    previous.removeFromParent()
    disposeTree(previous)
    sc.add(interior)
    fixed = interior.getObjectByName('Envelope')
  }
  capture.colorSpace = T.SRGBColorSpace
  fixed.material.dispose()
  fixed.material = new T.ShaderMaterial({
    uniforms: { proj: { value: proj }, world: { value: capture } },
    vertexShader: `
      uniform mat4 proj;varying vec4 uvProjected;
      void main(){vec4 wp=modelMatrix*vec4(position,1.);uvProjected=proj*wp;gl_Position=projectionMatrix*viewMatrix*wp;}`,
    fragmentShader: `
      uniform sampler2D world;varying vec4 uvProjected;
      void main(){
        vec2 xy=uvProjected.xy/uvProjected.w*.5+.5;
        vec4 c=texture2D(world,xy);
        if(c.a<.12)discard;
        gl_FragColor=vec4(c.rgb,1.);
        #include <colorspace_fragment>
      }`,
  })
  const displays = []
  for (const [i, name] of ['Display', 'Console'].entries()) {
    const target = find(name)
    const can = document.createElement('canvas')
    instrument(can, s.selected, !!i, s.room?.flip)
    const lcd = new T.CanvasTexture(can)
    lcd.colorSpace = T.SRGBColorSpace
    lcd.anisotropy = 2
    const panel = mesh(
      target,
      new T.PlaneGeometry(i ? 0.349 : 0.832, i ? 0.433 : 0.468),
      new T.MeshBasicMaterial({ map: lcd })
    )
    // Local -Y in the Blender frame is +Z in glTF.
    panel.position.z = 0.00422
    displays.push({ can, lcd })
  }
  const env = document.createElement('canvas')
  env.width = 512
  env.height = 256
  const p = env.getContext('2d')
  p.fillStyle = '#060b16'
  p.fillRect(0, 0, 512, 256)
  const on = (x, y, w, h, col) => {
    p.fillStyle = col
    p.fillRect(x, y, w, h)
  }
  on(24, 71, 78, 54, '#b7fbff')
  on(110, 73, 27, 45, '#7accff')
  on(142, 78, 5, 61, '#ffffff')
  on(312, 59, 52, 86, '#ffbd72')
  on(226, 60, 13, 90, '#93b0da')
  on(140, 44, 212, 4, '#ffd299')
  const envTexture = new T.CanvasTexture(env)
  envTexture.colorSpace = T.SRGBColorSpace
  envTexture.mapping = T.EquirectangularReflectionMapping
  sc.environment = envTexture
  sc.environmentIntensity = 0.97
  const trim = []
  room.traverse((o) => {
    if (!o.isMesh) return
    const m = o.material
    if (m.name === 'Lit interior') {
      if (m.emissiveMap) {
        const b = new T.MeshBasicMaterial({ map: m.emissiveMap })
        o.material = b
        m.dispose()
      }
      return
    }
    if (['Signal', 'Status'].includes(m.name)) trim.push(m)
    if (m.name === 'Porcelain' || m.name === 'Enamel') {
      m.color.setHex(0xe4ded4)
      m.roughness = 0.235
      m.metalness = 0.175
    }
    if (m.name === 'Obsidian') {
      m.roughness = 0.17
      m.metalness = 0.49
      m.envMapIntensity = 1.72
      m.color.setHex(0x19364a)
    }
  })
  function pool(x, y, z, colour, power, distance, radius = 0.1) {
    const l = place(new T.PointLight(colour, power, distance, 2), x, y, z)
    sc.add(l)
    const g = halo(sc, tex, radius, colour, 0.37)
    place(g, x, y, z + 0.1)
    return l
  }
  pool(-1.091, 0.926, 0.114, 0xff902a, 0.282, 2.1, 0.84)
  pool(1.068, 1.726, -0.37, 0xff923c, 0.815, 1.65, 0.857)
  const blue = pool(0.12, 1.186, -0.09, 0x62dfff, 0.365, 1.487, 0)
  light(sc, -1, 1, -2, 0x599af7, 1.132)
  light(sc, 1, 2, -1, 0xffac63, 0.684)
  sc.add(new T.HemisphereLight(0xdce5ff, 0xb58468, 0.887))
  let key = '',
    burst = -10,
    stamp = 0
  function show(r, s) {
    const fresh = [r?.id, r?.status, r?.identity?.model, eventStamp(r?.latest)].join('/')
    if (key !== fresh) {
      if (key && key.split('/')[0] === r?.id && r?.status === 'active') burst = stamp
      key = fresh
      displays.forEach(({ can, lcd }, i) => {
        instrument(can, r, !!i, s.room?.flip)
        lcd.needsUpdate = true
      })
      for (const m of trim)
        m.emissive.set(r?.status === 'error' ? 0xff5151 : r?.provider === 'claude' ? 0xffad56 : 0x20d8ff)
    }
  }
  function refresh(s) {
    robot = s.selected?.actor || new Actor(null)
    cam.fov = 36
    cam.updateProjectionMatrix()
  }
  return {
    refresh,
    draw(s, t, mouse) {
      stamp = t
      const wide = cam.aspect > 1.08
      const activity = s.selected?.status === 'active' && !s.reduced && !s.offline
      const punch = activity ? Math.max(0, 1 - (t - burst) / 2) : 0
      const d = wide ? Math.max(0.943, Math.min(1.104, 1.652 / cam.aspect)) : 1.105
      const approach = s.reduced ? 0 : Math.exp(-4.17 * t) * Math.cos(t * 4.47)
      cam.position.set(
        -0.145 + (s.room?.flip ? -1 : 1) * mouse.x * 0.036 + 0.04 * approach,
        1.466 + mouse.y * 0.026 + 0.034 * approach,
        2.63 * d + 0.118 * approach
      )
      cam.lookAt(cam.aspect < 1.08 ? V(0.285, 1.084, 0) : front)
      cam.updateMatrixWorld()
      const mount = find('Console')
        .localToWorld(V(0, 0.217, 0.008))
        .project(cam)
      if (host) {
        host.style.setProperty(
          '--mount-x',
          ((1 + mount.x * (s.room?.flip ? -1 : 1)) * 50).toFixed(2) + '%'
        )
        host.style.setProperty('--mount-y', ((1 - mount.y) * s.h * 0.5).toFixed(2) + 'px')
      }
      const q = robot.frame(performance.now())
      show(performing(s.selected, q), s)
      pose(q)
      blue.color.set(
        s.selected?.status === 'error'
          ? 0xff5146
          : s.selected?.provider === 'claude'
            ? 0xffb15a
            : 0x62dfff
      )
      blue.intensity = 0.294 + 0.08 * punch + (q.contact ? 0.071 : 0)
    },
  }
}
export async function setup(canvas, gl, s) {
  const rd = new T.WebGLRenderer({
    canvas,
    context: gl,
    alpha: true,
    antialias: s.quality === 'full',
    powerPreference: 'low-power',
  })
  rd.setClearColor(0x000000, 0)
  const cam = new T.PerspectiveCamera(43, s.w / s.h, 0.05, 92)
  const scene = new T.Scene(),
    tex = spriteTexture()
  const build = s.level === 6 ? desk : s.level === 4 ? city : galaxies
  const content = await build(scene, cam, s, tex, canvas.parentElement)
  let cap = s.quality === 'full' ? 2400000 : 1250000,
    key = '',
    latest = s
  const refresh = (st) => {
    latest = st
    const id = st.w + '/' + st.h + '/' + cap
    if (key !== id) {
      key = id
      const scale = Math.min(devicePixelRatio, 1.4, Math.sqrt(cap / (st.w * st.h)))
      rd.setSize(Math.round(st.w * scale), Math.round(st.h * scale), false)
      cam.aspect = st.w / st.h
      cam.updateProjectionMatrix()
    }
    content.refresh(st)
  }
  return {
    refresh,
    low() {
      cap = 705000
      refresh(latest)
    },
    draw(st, t, m) {
      content.draw(st, t, m)
      const entry = st.reduced || st.level === 6 ? 0 : Math.exp(-t * 4.8) * Math.cos(t * 4.5)
      cam.zoom = 1 + (st.from < st.level ? -0.165 : 0.276) * entry
      cam.updateProjectionMatrix()
      rd.render(scene, cam)
    },
    dispose() {
      scene.environment?.dispose()
      disposeTree(scene)
      tex.dispose()
      rd.dispose()
      rd.forceContextLoss()
    },
  }
}
