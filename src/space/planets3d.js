import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
const { sin, cos, min, max, sqrt, round } = Math
const pgVert = `
varying vec3 n;
void main(){
  n=normal;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const pre = `
uniform vec3 L;
uniform float tilt;
uniform float roll;
uniform float clock;
uniform sampler2D band;
uniform vec3 axis;
float ringOptical(float d){
  float k=(d-1.18)/1.135;
  if(k<0.||k>1.)return 0.;
  vec4 rings=texture2D(band,vec2(k,.5));
  float gap=1.-.88*smoothstep(.674,.68,k)*(1.-smoothstep(.714,.733,k));
  return rings.a*gap*smoothstep(.002,.065,k)*(1.-smoothstep(.974,1.,k));
}`
const pgFrag =
  pre +
  `
varying vec3 n;
uniform float phase;
uniform float power;
uniform vec3 tone;
uniform sampler2D surface;
uniform sampler2D lights;
uniform sampler2D clouds;
uniform float type;
const float TAU=6.283185307;
void main(){
  vec3 p=normalize(n);
  float a=cos(roll),b=sin(roll),c=cos(tilt),d=sin(tilt);
  float h=-b*p.x+a*p.y;
  vec3 P=vec3(a*p.x+b*p.y,c*h+d*p.z,c*p.z-d*h);
  vec2 uv=vec2(.5+atan(P.x,P.z)/TAU+phase,.5-asin(clamp(P.y,-1.,1.))/3.14159265);
  float key=dot(L,p);
  float morning=smoothstep(-.081,.064,key);
  float light=pow(max(0.,key+.035),.535)*power*morning;
  float edge=pow(max(0.,1.-p.z),2.78);
  float high=pow(max(0.,1.-p.z),8.);
  vec3 col=texture2D(surface,uv).rgb;
  if(type<.5){
    vec2 loc=uv+vec2(.5,0.);
    vec2 cl=loc+vec2(clock*.000401,0.);
    float cloud=clamp(texture2D(clouds,cl).r*1.145,0.,1.);
    float occult=texture2D(clouds,cl+vec2(.0026,-.0019)*L.xy).r;
    float surf=1.-cloud;
    vec3 water=vec3(.147,.345,.585);
    float wet=clamp((col.b-col.r)*6.7-.026,0.,1.);
    float spec=pow(max(0.,dot(p,normalize(vec3(0.,0.,1.)+L))),111.)*wet;
    float folds=.5+.5*sin(uv.x*1640.+2.*cos(uv.y*1210.));
    float lamp=max(0.,texture2D(lights,loc).r-.067);
    float bloom=max(0.,texture2D(lights,loc,2.).r-.061);
    vec3 night=vec3(1.,.61,.245)*min(1.43,(lamp*2.65+bloom*1.15))*(1.-.68*cloud);
    vec3 land=col*(1.-.32*occult)+vec3(.92,.827,.706)*spec*(.81+.132*folds);
    vec3 day=mix(land,vec3(.954,.962,1.04),cloud)*light;
    vec3 aurora=vec3(.019,.082,.198)*(morning*.773+.24)*(.42+edge*.65);
    vec3 dusk=vec3(.826,.302,.084)*exp(-abs(key)*26.)*(.17+.56*edge);
    col=day+col*.024+aurora+dusk+night*(1.-morning);
  }else{
    if(type>0.5&&type<1.5){
      float gap=dot(axis,L);
      float ray=-dot(p,axis)/(abs(gap)<.001?.001:gap);
      if(ray>0.)light*=1.-.73*ringOptical(length(p+ray*L));
    }
    col*=vec3(.025,.042,.083)+light*vec3(1.0,.965,.891);
  }
  float rim=(.22+.8*max(-.16,key))*edge;
  col+=tone*rim+vec3(.54,.73,1.)*high*morning*.64+vec3(.002,.009,.027);
  gl_FragColor=vec4(col,1.);
}`
const ringVertex = `
varying vec3 v;
uniform float tilt;
uniform float roll;
void main(){
  float a=cos(roll),b=sin(roll),d=sin(tilt);
  v=vec3(position.x*a-position.y*b*d,position.x*b+position.y*a*d,-position.y*cos(tilt));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
}`
const ringFrag =
  pre +
  `
varying vec3 v;
void main(){
  vec3 p=v;float r=length(p),q=(r-1.18)/1.135;
  float f=ringOptical(r);
  if(f<.012)discard;
  vec3 ice=texture2D(band,vec2(q,.5)).rgb;
  float forward=dot(p,L);
  float impact=length(p-forward*L);
  float shadow=forward<0.?.083+.917*smoothstep(.92,1.064,impact):1.;
  float grain=.912+.066*sin(q*461.)+.083*cos(q*251.);
  vec3 col=ice*grain*shadow*(.76+.386*abs(dot(axis,L)));
  col+=vec3(.015,.027,.036);
  gl_FragColor=vec4(col,clamp(f*1.184,.0,.988));
}`
const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
function uniforms(textures) {
  return {
    tilt: { value: 0 },
    roll: { value: 0 },
    phase: { value: 0 },
    power: { value: 1 },
    clock: { value: 0 },
    type: { value: 0 },
    axis: { value: vec() },
    L: { value: vec() },
    tone: { value: vec() },
    surface: { value: textures.ocean },
    lights: { value: textures.night },
    clouds: { value: textures.clouds },
    band: { value: textures.rings },
  }
}
export async function planetWebGL(canvas, gl, assets, s) {
  const hi = s.quality === 'full'
  const renderer = new T.WebGLRenderer({
    canvas,
    context: gl,
    alpha: true,
    antialias: hi,
    powerPreference: 'low-power',
  })
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 30)
  cam.position.z = 10
  const textures = {}
  for (const [name, img] of Object.entries(assets)) {
    if (name === 'deep') continue
    const tex = (textures[name] = new T.Texture(img))
    tex.wrapS = T.RepeatWrapping
    tex.flipY = false
    tex.anisotropy = hi ? 4 : 2
    tex.needsUpdate = true
  }
  renderer.setClearColor(0x000000, 0)
  const surfaces = []
  const close = s.level === 3
  const orb = new T.SphereGeometry(1, close ? 160 : 64, close ? 100 : 42)
  const rings = new T.RingGeometry(1.18, 2.315, close ? 256 : 144)
  const sun = new T.DirectionalLight(0xffe7c3, 3.21)
  const rim = new T.DirectionalLight(0x72aafe, 1)
  rim.position.set(2, -1, -2)
  scene.add(sun, rim, new T.HemisphereLight(0x7fb1e9, 0x395076, 0.86))
  const relay = close ? (await new GLTFLoader().loadAsync('/scenes/relay.glb')).scene : null
  if (relay) scene.add(relay)
  const add = () => {
    const u = uniforms(textures)
    const ball = new T.Mesh(
      orb,
      new T.ShaderMaterial({ uniforms: u, vertexShader: pgVert, fragmentShader: pgFrag })
    )
    const band = new T.Mesh(
      rings,
      new T.ShaderMaterial({
        uniforms: u,
        vertexShader: ringVertex,
        fragmentShader: ringFrag,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        forceSinglePass: true,
      })
    )
    scene.add(ball, band)
    surfaces.push({ ball, band, u })
  }
  let cap = hi ? 2320000 : 1350000,
    key = ''
  return {
    low() {
      cap = 791000
      key = ''
    },
    draw(s, plan, t) {
      const { w, h } = s
      const id = w + '/' + h
      if (key !== id) {
        key = id
        const scale = min(devicePixelRatio, 1.49, sqrt(cap / (w * h)))
        renderer.setSize(round(w * scale), round(h * scale), false)
        cam.left = (-w / h) * 0.5
        cam.right = (w / h) * 0.5
        cam.top = 0.5
        cam.bottom = -0.5
        cam.updateProjectionMatrix()
      }
      while (surfaces.length < plan.bodies.length) add()
      for (let i = 0; i < surfaces.length; i++) {
        const { ball, band, u } = surfaces[i],
          p = plan.bodies[i]
        ball.visible = !!p
        band.visible = !!p?.ring
        if (!p) continue
        ball.scale.setScalar(p.r / h)
        ball.position.set((p.x - w * 0.5) / h, 0.5 - p.y / h, p.z / h)
        band.position.copy(ball.position)
        band.scale.copy(ball.scale)
        u.type.value = p.idx
        u.power.value = p.power
        u.clock.value = t
        u.tilt.value = p.tip
        u.roll.value = p.roll
        u.phase.value = p.lon
        u.axis.value.fromArray(p.axis)
        u.L.value.fromArray(p.light)
        u.tone.value.fromArray(p.tone)
        u.surface.value = textures[p.name]
        if (relay) {
          sun.position.fromArray(p.light)
          const a = t * 0.127 + 0.28 * sin(0.216 * t) + 0.24,
            j = (p.r / h) * (p.ring ? 1.24 : 1.42)
          const bx = j * cos(a),
            by = -j * 0.303 * sin(a)
          relay.scale.setScalar((p.r / h) * 0.124)
          relay.position.set(
            ball.position.x + bx * 0.956 + by * 0.295,
            ball.position.y + by * 0.956 - bx * 0.295,
            ball.position.z + j * 0.926 * sin(a)
          )
          relay.rotation.set(0.41 + 0.079 * sin(t * 0.442), -0.368 + t * 0.168, 0.47)
        }
      }
      renderer.render(scene, cam)
    },
    dispose() {
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose()
        if (o.material) o.material.dispose()
      })
      Object.values(textures).forEach((tx) => tx.dispose())
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
