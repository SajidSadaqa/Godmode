import * as T from 'three'
import { profile, stellarData } from './galactic'

const blend = {
  transparent: true,
  depthWrite: false,
  depthTest: false,
  blending: T.CustomBlending,
  blendEquation: T.AddEquation,
  blendSrc: T.OneFactor,
  blendDst: T.OneMinusSrcColorFactor,
  blendSrcAlpha: T.OneFactor,
  blendDstAlpha: T.OneMinusSrcAlphaFactor,
  side: T.DoubleSide,
  forceSinglePass: true,
}
const shared = `
uniform vec2 viewport;
uniform vec2 center;
uniform float time;
uniform float size;
uniform float roll;
uniform float inclination;
uniform float angle;
uniform float spin;
uniform vec3 tint;
vec4 projectDisk(vec3 g){
  float cs=cos(roll),sn=sin(roll),h=sqrt(max(0.,1.-inclination*inclination));
  float depth=g.y*h+g.z*inclination;
  float y=g.y*inclination-g.z*h;
  vec2 p=vec2(cs*g.x-sn*y,sn*g.x+cs*y);
  float w=1.+depth*.179;
  vec2 ndc=(center+size*p/w)/viewport*2.-1.;
  return vec4(ndc.x*w,-ndc.y*w,0.,w);
}`
const gasVertex =
  shared +
  `
varying vec2 uvPlane;
varying float fade;
void main(){
  vec2 p=position.xy;
  float r=length(p),a=atan(p.y,p.x+0.00001);
  // Pattern speed and stellar angular velocities are intentionally distinct.
  float spiral=angle+spin*(.073*sin(time*.34+2.7*r)+.196*sin(1.9*r+time*.15))*(1.-r);
  float bend=spiral+a;
  float hill=r*r*.078*sin(bend+1.1*spin)+.019*r*sin(3.*bend+time*.41+5.3*r);
  vec2 p2=mat2(cos(spiral),sin(spiral),-sin(spiral),cos(spiral))*p;
  gl_Position=projectDisk(vec3(p2,hill));
  uvPlane=vec2(uv.x,1.-uv.y);
  fade=1.-smoothstep(.85,1.,r);
}`
const gasFrag =
  shared +
  `
uniform sampler2D world;
varying vec2 uvPlane;
varying float fade;
void main(){
  vec2 p=uvPlane-.5;
  float r=length(p);
  vec3 c=texture2D(world,uvPlane).rgb*fade;
  vec3 dust=texture2D(world,.5+mat2(.88,.118,-.118,.88)*p).rgb;
  c=pow(c,vec3(1.21))*vec3(.96,1.,1.043)+dust*.082*fade;
  c+=tint*exp(-r*r*870.)*.31;
  c+=vec3(1.,.938,.823)*exp(-r*r*6400.)*(.85+.064*sin(time*1.15));
  c=clamp(c,0.,1.);
  gl_FragColor=vec4(c,max(c.r,max(c.g,c.b)));
}`
const pointsVertex =
  shared +
  `
attribute vec4 orbit;
attribute vec4 star;
varying vec3 flux;
uniform float drag;
uniform float dpr;
void main(){
  float r=orbit.x, a=orbit.y+orbit.w*time+drag;
  float z=orbit.z+.033*r*r*sin(2.2*a+time*.16);
  vec4 clip=projectDisk(vec3(r*cos(a),r*sin(a),z));
  gl_Position=clip;
  float scale=clamp(size/570.,.64,1.65);
  float halo=star.x>1.615?1.77:1.;
  float diameter=max(1.5,(2.56*star.x+.67)*dpr*halo*scale/clip.w);
  gl_PointSize=diameter;
  vec3 col=mix(tint,vec3(1.,.89,.75),smoothstep(.63,.94,star.z));
  if(star.z>.953)col=vec3(1.,.28,.41);
  flux=.73*col*star.y*(.71+.13*sin(time*(.625+star.z)+star.w))*(.82+smoothstep(0.,1.5,star.x)*.39);
}`
const pointsFragment = `
varying vec3 flux;
void main(){
  vec2 v=gl_PointCoord*2.-1.;
  float r=dot(v,v);
  float spread=exp(-r*19.)*1.53+.196*exp(-r*4.73);
  vec3 c=flux*spread;
  gl_FragColor=vec4(c,max(c.r,max(c.g,c.b)));
}`
export async function galaxies(sc, cam, initial) {
  cam.position.z = 2
  const full = initial.quality === 'full'
  const disks = await Promise.all(
    [false, true].map(async (warm) => {
      const map = await new T.TextureLoader().loadAsync('/scenes/' + (warm ? 'auric' : 'azur') + '.webp')
      map.anisotropy = 2
      const uniforms = {
        time: { value: 0 },
        viewport: { value: new T.Vector2() },
        center: { value: new T.Vector2() },
        world: { value: map },
        inclination: { value: 0.5 },
        size: { value: 1 },
        angle: { value: 0 },
        roll: { value: 0 },
        spin: { value: warm ? -1 : 1 },
        drag: { value: 0 },
        tint: { value: warm ? new T.Vector3(1, 0.56, 0.288) : new T.Vector3(0.32, 0.697, 1) },
        dpr: { value: 1 },
      }
      const n = full ? 113 : 79
      const gas = new T.Mesh(
        new T.PlaneGeometry(2, 2, n, n),
        new T.ShaderMaterial({ ...blend, uniforms, vertexShader: gasVertex, fragmentShader: gasFrag })
      )
      gas.frustumCulled = false
      sc.add(gas)
      const count = full ? 47500 : 20000
      const attr = new T.InterleavedBuffer(stellarData(warm, count), 8)
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.InterleavedBufferAttribute(attr, 3, 0))
      geo.setAttribute('orbit', new T.InterleavedBufferAttribute(attr, 4, 0))
      geo.setAttribute('star', new T.InterleavedBufferAttribute(attr, 4, 4))
      const field = new T.Points(
        geo,
        new T.ShaderMaterial({
          ...blend,
          uniforms,
          vertexShader: pointsVertex,
          fragmentShader: pointsFragment,
        })
      )
      field.frustumCulled = false
      field.renderOrder = 1
      sc.add(field)
      return { warm, uniforms, field, count }
    })
  )
  return {
    refresh() {},
    draw(s, t, m) {
      const cap = full ? 2400000 : 1250000
      for (const { warm, uniforms: u, field, count } of disks) {
        const d = profile(s, t, m, warm)
        u.viewport.value.set(s.w, s.h)
        u.center.value.set(d.x, d.y)
        u.time.value = t
        u.size.value = d.r
        u.inclination.value = d.inc
        u.roll.value = d.roll
        u.angle.value = d.orbit
        u.drag.value = m.angle * 0.89
        u.dpr.value = Math.min(1.4, devicePixelRatio, Math.sqrt(cap / (s.w * s.h)))
      }
    },
  }
}
