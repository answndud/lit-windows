// 달빛 빨래방: 세탁기가 돌고, 누군가 졸고 있다. 불을 끄면 큰 세탁기 안에서 달이 돌아가며 방을 비춘다.
import * as THREE from 'three';
import { ball, blend, limb, mesh } from './cat3d.js';
import { noise, surface } from './surfaces.js';
import { NOISE, V, breathe, clock, random, small } from './stage.js';
import { add, box, fuse, lathe, layBricks, moreRain, outer, rod, roomMaterials, std, tube } from './window.js';

const M = roomMaterials(),
  scene = new THREE.Scene(),
  rnd = random(41),
  W = 5.6,
  H = 2.2,
  HW = 3,
  LOW = -1.45,
  TOP = 1.35,
  BACK = -3.2,
  FACE = -2.5,
  TAU = Math.PI * 2;
const glowing = (color, power) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power) });

/* ---------- 재질 ---------- */
const tiles = (n, tone, tint, seed) =>
  surface(
    384,
    3,
    (u, v) => {
      const x = (u * n) % 1,
        y = (v * n) % 1,
        e = Math.min(x, 1 - x, y, 1 - y);
      return Math.min(1, Math.max(0, (e - 0.02) / 0.035)) * 0.8 + noise(u, v, 20, seed) * 0.07;
    },
    (u, v, h) => {
      const id = noise(Math.floor(u * n) / n, Math.floor(v * n) / n, n, seed),
        t = tone * (0.9 + id * 0.14),
        dirt = noise(u, v, 5, seed + 3);
      return h < 0.4 ? [0.42, 0.43, 0.42, 0.9] : [tint[0] * t, tint[1] * t, tint[2] * t, 0.16 + dirt * 0.16];
    },
  );
const white = std({ ...tiles(8, 0.8, [1, 1.01, 0.99], 3) }),
  floorMat = std({ ...tiles(6, 0.5, [0.92, 1, 1], 9), roughness: 0.75 }),
  teal = std({ color: '#6fa9a8', roughness: 0.55 }),
  ceiling = std({ color: '#c9d0cf', roughness: 0.95 });
await breathe();
const enamel = std({ color: '#dfe3e1', roughness: 0.28 }),
  chrome = std({ color: '#d5dade', metalness: 1, roughness: 0.16 }),
  rubber = std({ color: '#24282c', roughness: 0.7 }),
  strip = std({ color: '#1d6c78', roughness: 0.3 }),
  dark = std({ color: '#12171b', roughness: 0.3 });
const cloth = color => std({ ...weave, color, roughness: 1 }),
  weave = surface(
    192,
    1.2,
    (u, v) => (Math.sin(u * 192 * 1.05) * Math.sin(v * 192 * 1.05) * 0.5 + 0.5) * 0.5 + noise(u, v, 16, 4) * 0.4,
    (u, v, h) => [0.8 + h * 0.2, 0.8 + h * 0.2, 0.8 + h * 0.2, 1],
  );

/* ---------- 방 ---------- */
const plane = (w, h, m, x, y, z, rx, ry, repeat) => {
  const g = new THREE.PlaneGeometry(w, h);
  if (repeat)
    for (let i = 0; i < 4; i++) g.attributes.uv.setXY(i, g.attributes.uv.getX(i) * repeat[0], g.attributes.uv.getY(i) * repeat[1]);
  const a = add(g, m, x, y, z, scene);
  a.rotation.set(rx, ry, 0);
  a.castShadow = false;
  return a;
};
const DEEP = -BACK - 0.22,
  MID = (BACK - 0.22) / 2,
  MY = (LOW + TOP) / 2;
plane(HW * 2, TOP - LOW, white, 0, MY, BACK, 0, 0, [4, 1.9]);
for (const s of [-1, 1]) {
  plane(DEEP, TOP - LOW, teal, s * HW, MY, MID, 0, (-s * Math.PI) / 2);
  plane(DEEP, 0.9, white, s * (HW - 0.008), LOW + 0.45, MID, 0, (-s * Math.PI) / 2, [2, 0.6]);
  box(0.03, 0.045, DEEP, chrome, s * (HW - 0.015), LOW + 0.92, MID, 0.004, scene);
}
plane(HW * 2, DEEP, floorMat, 0, LOW, MID, -Math.PI / 2, 0, [2.6, 1.3]);
plane(HW * 2, DEEP, ceiling, 0, TOP, MID, Math.PI / 2, 0);
for (let x = -2.4; x < 3; x += 1.2) box(0.018, 0.012, DEEP, enamel, x, TOP - 0.005, MID, 0.002, scene);
for (const z of [-0.9, -2.1]) box(HW * 2, 0.012, 0.018, enamel, 0, TOP - 0.005, z, 0.002, scene);
// 형광등
const tubeMat = new THREE.MeshBasicMaterial({ color: '#fff' }),
  LIGHTS = [-1.9, -0.4, 1.1, 2.3],
  lamps = [];
for (const x of LIGHTS) {
  box(0.96, 0.05, 0.16, enamel, x, TOP - 0.03, -1.5, 0.012, scene).castShadow = false;
  for (const s of [-1, 1]) {
    const t = add(new THREE.CapsuleGeometry(0.014, 0.86, 4, 10), tubeMat, x, TOP - 0.068, -1.5 + s * 0.04, scene);
    t.rotation.z = Math.PI / 2;
    t.castShadow = false;
    lamps.push(t);
  }
}

/* ---------- 세탁기 ---------- */
const drums = []; // x, y, 반지름, 도는지, 달인지
function washer(x, y, w, h, r, on, moon) {
  const cy = moon ? -0.5 : y - 0.06,
    z = FACE,
    top = y + h / 2;
  box(w - 0.03, h - 0.02, 0.68, enamel, x, y, z - 0.35, 0.028, scene);
  add(new THREE.TorusGeometry(r + 0.028, 0.03, 14, 56), chrome, x, cy, z + 0.008, scene);
  add(new THREE.TorusGeometry(r + 0.064, 0.011, 10, 56), enamel, x, cy, z - 0.002, scene);
  const lip = add(new THREE.TorusGeometry(r - 0.004, 0.013, 10, 56), rubber, x, cy, z + 0.018, scene);
  lip.castShadow = false;
  box(0.045, 0.1, 0.045, chrome, x - r - 0.035, cy, z + 0.02, 0.012, scene);
  box(0.034, 0.15, 0.05, chrome, x + r + 0.032, cy, z + 0.034, 0.014, scene); // 경첩과 손잡이
  const py = moon ? top - 0.2 : top - 0.105;
  box(w - 0.1, moon ? 0.2 : 0.115, 0.018, strip, x, py, z + 0.001, 0.006, scene);
  const k = moon ? 1.5 : 1;
  add(new THREE.CylinderGeometry(0.03 * k, 0.034 * k, 0.03, 28), chrome, x + w * 0.3, py, z + 0.02, scene).rotation.x = Math.PI / 2;
  box(0.005, 0.024 * k, 0.006, dark, x + w * 0.3, py + 0.013 * k, z + 0.036, 0.001, scene);
  box(0.13 * k, 0.05 * k, 0.008, dark, x - 0.02, py, z + 0.012, 0.004, scene);
  for (let i = 0; i < 3; i++)
    add(new THREE.CylinderGeometry(0.009, 0.009, 0.01, 14), enamel, x + 0.09 * k + i * 0.028 * k, py, z + 0.013, scene).rotation.x =
      Math.PI / 2;
  if (!moon) {
    box(0.17, 0.012, 0.006, rubber, x - w * 0.26, top - 0.195, z, 0.002, scene);
    box(w * 0.9, 0.012, 0.012, rubber, x, y - h / 2 + 0.055, z, 0.002, scene);
  }
  drums.push({ x, y: cy, r, on, moon, w, h, cy: y, light: [x - w * 0.34, py], speed: on ? 1 : 0, spin: rnd() * 40, time: 0 });
}
const BIG = -0.28,
  COLUMNS = [0, 1, 2, 4, 5, 6].map(i => -2.5 + i * 0.74);
for (let r = 0; r < 2; r++) COLUMNS.forEach((x, i) => washer(x, LOW + 0.48 + r * 0.92, 0.74, 0.92, 0.21, (i * 5 + r * 3) % 4 !== 1));
washer(BIG, LOW + 0.94, 0.74, 1.84, 0.325, true, true);
const moonAt = drums.at(-1),
  MOON = V(BIG, moonAt.y, FACE);
const rest_ = 6 * 0.74 - 2.5 + 0.37;
box(HW - rest_, 1.84, 0.5, teal, (HW + rest_) / 2, LOW + 0.92, BACK + 0.26, 0.01, scene);
// 켜진 세탁기의 작은 불과 남은 시간
const leds = new THREE.InstancedMesh(new THREE.CircleGeometry(0.011, 14), new THREE.MeshBasicMaterial(), drums.length);
drums.forEach((d, i) => leds.setMatrixAt(i, new THREE.Matrix4().makeTranslation(d.light[0], d.light[1], FACE + 0.013)));
scene.add(leds);
const minutes = drums
  .map((d, i) => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 28;
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    const m = d.moon
      ? add(
          new THREE.PlaneGeometry(0.17, 0.066),
          new THREE.MeshBasicMaterial({ map, color: new THREE.Color(1.9, 2.1, 2.4) }),
          d.x - 0.02,
          d.light[1],
          FACE + 0.0175,
          scene,
        )
      : null;
    if (m) {
      m.castShadow = false;
    } else map.dispose();
    return m && { c, map };
  })
  .find(Boolean);
{
  const g = minutes.c.getContext('2d');
  g.fillStyle = '#04080a';
  g.fillRect(0, 0, 64, 28);
  g.strokeStyle = g.fillStyle = '#dcecff';
  g.beginPath();
  g.arc(32, 14, 9, 0, TAU);
  g.fill();
  g.fillStyle = '#04080a';
  g.beginPath();
  g.arc(36.5, 11.5, 8, 0, TAU);
  g.fill();
  minutes.map.needsUpdate = true;
} // 큰 세탁기의 화면에는 초승달

const drumGeo = new THREE.InstancedBufferGeometry();
{
  const g = new THREE.CircleGeometry(1, 48);
  drumGeo.index = g.index;
  drumGeo.attributes.position = g.attributes.position;
  drumGeo.instanceCount = drums.length;
  drumGeo.setAttribute(
    'place',
    new THREE.InstancedBufferAttribute(Float32Array.from(drums.flatMap(d => [d.x, d.y, d.r, d.moon ? 1 : 0])), 4),
  );
}
const turning = new THREE.InstancedBufferAttribute(new Float32Array(drums.length * 3), 3).setUsage(THREE.DynamicDrawUsage);
drumGeo.setAttribute('turning', turning); // 돈 각도, 빠르기, 씨앗
const drumMat = new THREE.ShaderMaterial({
  uniforms: { time: clock, lit: { value: 1 }, moonlight: { value: 0 } },
  vertexShader: `attribute vec4 place; attribute vec3 turning; varying vec3 w; varying vec2 p; flat varying vec3 k; flat varying float moon; void main(){ p=position.xy; k=turning; moon=place.w; w=vec3(place.xy+p*place.z,${(FACE + 0.012).toFixed(3)}); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
  fragmentShader: `varying vec3 w; varying vec2 p; flat varying vec3 k; flat varying float moon; uniform float time,lit,moonlight; ${NOISE}
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }
float n3(vec3 q){ return (vn(q.xy+q.z*1.7)+vn(q.yz+q.x*1.3+7.)+vn(q.zx+q.y*1.9+13.))/3.; }
// 빨래 한 뭉치의 자리: 통을 타고 올라가다 떨어진다. 멈추면 바닥에 쌓인다
vec3 heap(float i,float a,float on,float seed){ float u=fract(a*.16+i*.2+fract(seed*3.7+i*.31)*.12); vec3 h=h3(vec2(i,seed)); float g=-1.75+min(u,.6)/.6*2.35; vec2 top=vec2(cos(.6),sin(.6))*.55,low=vec2(cos(-1.75),sin(-1.75))*.55; float f=max(0.,u-.6)/.4; vec2 q=u<.6?vec2(cos(g),sin(g))*.55:mix(top,low,vec2(f,f*f)); vec2 r=vec2((i-2.)*.24,-.60+.17*mod(i,2.)+.06*h.x); return vec3(mix(r,q,on),-.42-.38*h.y); }
float cloth(vec3 q,out float id){ float d=9.; id=0.; for(int i=0;i<5;i++){ float n=float(i); vec3 c=heap(n,k.x,k.y,k.z); vec3 o=q-c; o.xy=rot(k.x*.7+n*2.)*o.xy; float e=length(o*vec3(1.,1.35,1.))-.30-.06*fract(k.z*7.+n*.37); e+=.045*sin(o.x*13.+4.*sin(o.y*7.+n))+.03*sin(o.y*21.+o.z*9.+n*3.); if(e<d) id=n; float s=clamp(.5+.5*(d-e)/.12,0.,1.); d=mix(d,e,s)-.12*s*(1.-s)*.6; } return d; }
void main(){ vec3 d=normalize(w-cameraPosition),o=vec3(p,0.); float R2=dot(p,p); if(R2>1.) discard; const float D=1.35;
 float a=dot(d.xy,d.xy),b=dot(p,d.xy),ts=(-b+sqrt(max(0.,b*b-a*(R2-1.))))/max(a,1e-4),tb=D/max(-d.z,.05),t=min(ts,tb); vec3 h=o+d*t; vec2 q=rot(k.x)*h.xy; float ang=atan(q.y,q.x);
 vec2 cell=ts<tb?vec2(ang*7.,h.z*8.):q*6.5; vec2 g=fract(cell)-.5; float hole=smoothstep(.27,.17,length(g)); float rib=ts<tb?smoothstep(.93,.99,cos(ang*3.)):smoothstep(.05,.0,abs(fract(ang/2.0944)-.5)-.0)*.5; float depth=exp(h.z*1.05);
 vec3 light=vec3(.93,1.,1.03)*(.05+.95*lit); vec3 c=vec3(.36,.38,.40)*(1.-.75*hole)*(1.+rib*.7)*depth*light*.85*(1.+.5*h.y); float water=-.46+.05*sin(h.x*4.+time*3.1+k.z)*k.y+.025*sin(h.x*9.-time*4.7)*k.y;
 if(moon>.5){ // 달: 물에 뜬 채 천천히 돈다
  vec3 mc=vec3(.03*sin(time*.7),.03+.035*sin(time*.9),-.62); vec3 oc=o-mc; float B=dot(oc,d),C=dot(oc,oc)-.62*.62,E=B*B-C; float halo=exp(-max(0.,sqrt(max(0.,C+.3844-B*B))-.62)*3.2); c+=vec3(.62,.76,1.)*halo*(.05+.55*moonlight);
  if(E>0.){ vec3 n=(oc+d*(-B-sqrt(E)))/.62; vec3 m=n; m.xz=rot(k.x*.35)*m.xz; m.xy=rot(.4)*m.xy; float sea=smoothstep(.46,.62,n3(m*1.7+3.)),pit=n3(m*7.),fine=n3(m*17.); float cr=0.; for(int i=0;i<7;i++){ vec3 s=normalize(h3(vec2(float(i),5.))-.5); float r=.10+.13*h3(vec2(float(i),9.)).x,l=length(m-s); cr+=smoothstep(r,r*.86,l)*-.16+smoothstep(.035,.0,abs(l-r))*.30; } float shade=.62+.38*max(0.,dot(n,normalize(vec3(.25,.45,.85)))); vec3 mt=vec3(1.,.96,.86)*(1.-.42*sea)*(.76+.32*pit+.14*fine+cr)*shade; float edge=smoothstep(0.,.10,E); c=mix(c,mt*(.52*lit+.06+1.75*moonlight),edge); }
  water=-.60+.03*sin(h.x*5.+time*2.); }
 else { float tt=0.,id=0.; bool hit=false; vec3 q3; for(int i=0;i<${small ? 14 : 22};i++){ q3=o+d*tt; float e=cloth(q3,id); if(e<.012){ hit=true; break; } tt+=e*.8; if(tt>t) break; }
  if(hit){ float j; vec2 e=vec2(.03,0.); float f=cloth(q3,j); vec3 n=normalize(vec3(cloth(q3+e.xyy,j)-f,cloth(q3+e.yxy,j)-f,cloth(q3+e.yyx,j)-f)+1e-5); float pick=fract(k.z*5.3+id*.383); vec3 dye=pick<.2?vec3(.50,.10,.07):pick<.38?vec3(.62,.58,.50):pick<.55?vec3(.08,.17,.34):pick<.7?vec3(.58,.33,.06):pick<.85?vec3(.16,.30,.26):vec3(.28,.17,.36); if(fract(pick*9.)>.6) dye=mix(dye,vec3(.62,.6,.55),smoothstep(.35,.45,abs(fract((q3.x+q3.y)*5.)-.5))); float df=.30+.9*max(0.,dot(n,normalize(vec3(.1,.65,.75)))); c=dye*df*exp(q3.z*.55)*light*1.15; h=q3; } }
 float wet=smoothstep(.02,-.02,p.y-water)*k.y; c=mix(c,c*vec3(.62,.86,.95)+vec3(.02,.05,.06)*light,wet*.65); float suds=vn(vec2(p.x*9.+k.x*.4,p.y*13.))*.6+vn(p*27.+k.x)*.4; float foam=smoothstep(.16,.0,abs(p.y-water-.03))*smoothstep(.30,.62,suds)*k.y; c=mix(c,vec3(.80,.86,.90)*(.10+.80*lit+(moon>.5?.55*moonlight:0.)),foam*.85);
 // 볼록한 유리문
 vec3 n=normalize(vec3(p*.75,1.)),r=reflect(d,n); float fr=.04+.6*pow(1.-max(0.,-dot(d,n)),4.); vec2 s=r.xy/max(r.z,.15); float bar=smoothstep(.10,.03,abs(s.y-.95))*(.4+.6*smoothstep(.1,.2,abs(fract(s.x*.8+.3)-.5))); c+=lit*bar*vec3(.9,1.,1.05)*.55; c+=fr*vec3(.10,.13,.17)*(.2+lit); c*=1.-.65*smoothstep(.80,1.,R2);
 gl_FragColor=vec4(max(c,0.),1.); }`,
});
const drumMesh = new THREE.Mesh(drumGeo, drumMat);
drumMesh.frustumCulled = false;
scene.add(drumMesh);
await breathe();

/* ---------- 벽: 초승달 네온, 시계, 선반 ---------- */
const neon = glowing('#cfe0ff', 1),
  crescent = new THREE.Group();
{
  const R = 0.17,
    pts = [];
  for (let i = 0; i <= 22; i++) {
    const a = 0.75 + (i / 22) * 4.78;
    pts.push(V(Math.cos(a) * R, Math.sin(a) * R, 0));
  }
  for (let i = 1; i < 14; i++) {
    const a = -0.95 - (i / 14) * 4.4 + 0.15,
      b = pts[22].clone().lerp(pts[0], i / 14);
    pts.push(V(b.x - Math.sin((i / 14) * Math.PI) * 0.185, b.y, 0));
    void a;
  }
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 120, 0.0085, 8), neon, 0, 0, 0, crescent).castShadow = false;
  crescent.position.set(BIG, 0.86, BACK + 0.06);
  crescent.rotation.z = 0.35;
  scene.add(crescent);
  for (const y of [0.12, -0.12]) rod(V(BIG - 0.08, 0.86 + y, BACK), V(BIG - 0.08, 0.86 + y, BACK + 0.055), 0.005, M.iron, scene);
}
const CLOCK = V(1.72, 0.86, BACK + 0.03),
  hands = [];
add(new THREE.CylinderGeometry(0.17, 0.17, 0.04, 44), enamel, CLOCK.x, CLOCK.y, CLOCK.z, scene).rotation.x = Math.PI / 2;
add(new THREE.TorusGeometry(0.17, 0.013, 10, 48), strip, CLOCK.x, CLOCK.y, CLOCK.z + 0.02, scene);
for (let i = 0; i < 12; i++) {
  const a = (i / 12) * TAU,
    m = box(
      0.007,
      i % 3 ? 0.018 : 0.032,
      0.004,
      dark,
      CLOCK.x + Math.sin(a) * 0.138,
      CLOCK.y + Math.cos(a) * 0.138,
      CLOCK.z + 0.022,
      0.001,
      scene,
    );
  m.rotation.z = -a;
} // 진짜 시각을 가리킨다
for (const [l, w] of [
  [0.08, 0.011],
  [0.122, 0.007],
]) {
  const g = new THREE.BoxGeometry(w, l, 0.004);
  g.translate(0, l * 0.42, 0);
  const m = add(g, dark, CLOCK.x, CLOCK.y, CLOCK.z + 0.027 + hands.length * 0.005, scene);
  hands.push(m);
}
box(1.5, 0.028, 0.2, M.wood, -1.85, 0.68, BACK + 0.11, 0.005, scene);
for (const x of [-2.45, -1.25]) rod(V(x, 0.66, BACK + 0.01), V(x, 0.66, BACK + 0.19), 0.008, M.iron, scene);
[
  ['#c9543c', 0.2],
  ['#e3d9c4', 0.24],
  ['#2d6f8a', 0.19],
  ['#e0a93e', 0.22],
  ['#e3d9c4', 0.17],
  ['#5b8a62', 0.23],
  ['#c9543c', 0.16],
].forEach(([c, h], i) => {
  const x = -2.48 + i * 0.2,
    m = std({ color: c, roughness: 0.35 });
  lathe(
    [
      [0.001, 0],
      [0.05, 0],
      [0.053, 0.012],
      [0.053, h * 0.62],
      [0.036, h * 0.82],
      [0.019, h * 0.86],
      [0.019, h],
      [0.001, h],
    ],
    m,
    x,
    0.695,
    BACK + 0.11,
    scene,
  );
  box(0.062, h * 0.3, 0.003, enamel, x, 0.695 + h * 0.36, BACK + 0.164, 0.001, scene);
});

/* ---------- 접는 탁자, 수건, 바구니 ---------- */
const TX = -1.6,
  TZ = -1.1,
  TY = LOW + 0.74;
box(1.5, 0.045, 0.6, std({ color: '#d8d6ce', roughness: 0.4 }), TX, TY - 0.022, TZ, 0.012, scene);
for (const x of [-0.66, 0.66])
  for (const z of [-0.23, 0.23]) rod(V(TX + x, LOW, TZ + z), V(TX + x, TY - 0.04, TZ + z), 0.016, chrome, scene);
for (const x of [-0.66, 0.66]) rod(V(TX + x, LOW + 0.14, TZ - 0.23), V(TX + x, LOW + 0.14, TZ + 0.23), 0.011, chrome, scene);
const TOWELS = ['#7fa3bd', '#e4d3bd', '#c98f7a', '#e9e4da', '#6d8f86'].map(cloth);
const folded = (x, y, z, w, d, m, turn) => {
  for (let k = 0; k < 2; k++) {
    const t = box(w, 0.03, d, m, x, y + 0.016 + k * 0.028, z, 0.014, scene);
    t.rotation.y = turn + (rnd() - 0.5) * 0.03;
  }
  const e = add(new THREE.CylinderGeometry(0.029, 0.029, w * 0.98, 14), m, x, y + 0.03, z + d / 2 - 0.008, scene);
  e.rotation.set(0, turn, Math.PI / 2);
};
for (let i = 0; i < 5; i++) folded(TX - 0.32, TY + i * 0.058, TZ + 0.02, 0.38 - i * 0.008, 0.28, TOWELS[i], (rnd() - 0.5) * 0.09);
for (let i = 0; i < 3; i++)
  folded(TX + 0.02 + 0.0, TY + i * 0.058, TZ - 0.06, 0.26, 0.24, TOWELS[(i * 2 + 1) % 5], 0.1 + (rnd() - 0.5) * 0.1);
{
  const straw = std({ color: '#b98a55', roughness: 0.85 }),
    x = TX + 0.46,
    z = TZ + 0.02;
  for (let i = 0; i < 8; i++) {
    const r = 0.165 + i * 0.009,
      m = add(
        new THREE.TorusGeometry(r, 0.0145, 8, 44),
        i === 7 ? std({ color: '#8d6238', roughness: 0.8 }) : straw,
        x,
        TY + 0.018 + i * 0.027,
        z,
        scene,
      );
    m.rotation.x = Math.PI / 2;
  }
  add(new THREE.CylinderGeometry(0.21, 0.16, 0.19, 32, 1, true), straw, x, TY + 0.1, z, scene);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4,
      r = i ? 0.1 : 0,
      g = mesh(
        blend([ball(0, 0, 0, 0.1, 0.062, 0.085), ball(0.05, 0.02, 0.03, 0.06, 0.04, 0.07)], 0.04),
        [-0.14, -0.09, -0.13],
        [0.15, 0.1, 0.14],
        0.013,
      );
    const m = add(g, TOWELS[(i * 3) % 5], x + Math.cos(a) * r, TY + 0.215 + (i % 3) * 0.018, z + Math.sin(a) * r, scene);
    m.rotation.set(rnd() * 0.6, a, rnd() * 0.5);
  }
}
await breathe();

/* ---------- 긴 의자와 졸고 있는 사람 (세탁기 쪽을 보고 앉아 있다) ---------- */
const BX = 1.12,
  BZ = -1.42,
  SEAT = LOW + 0.45;
for (const z of [-0.13, 0, 0.13]) box(1.9, 0.034, 0.115, M.wood, BX, SEAT - 0.017, BZ + z, 0.01, scene);
for (const x of [-0.78, 0.78]) {
  box(0.05, 0.4, 0.34, M.iron, BX + x, LOW + 0.21, BZ, 0.01, scene);
}
const PX = 0.66,
  body = new THREE.Group(),
  headTurn = new THREE.Group();
body.position.set(PX, SEAT, BZ);
scene.add(body);
{
  const knit = cloth('#c98a1e'),
    denim = cloth('#2e3d5c'),
    hair = std({ ...weave, color: '#1d1512', roughness: 0.62 }),
    skin = std({ color: '#c58a68', roughness: 0.6 }),
    both = f => [f(1), f(-1)];
  const fold = (f, k) => (x, y, z) =>
    f(x, y, z) + (Math.sin(y * 34 + Math.sin(x * 14) * 1.3) * 0.0014 + Math.sin((x * 1.5 + y) * 19 + z * 9) * 0.0008) * k;
  add(
    mesh(
      fold(
        blend(
          [
            limb(0, 0.11, 0.01, 0, 0.3, 0, 0.152, 0.142, 1),
            limb(0, 0.3, 0, 0, 0.44, -0.03, 0.142, 0.1),
            ...both(s => limb(s * 0.05, 0.455, -0.03, s * 0.165, 0.43, -0.03, 0.064, 0.068)),
            ...both(s => limb(s * 0.18, 0.42, -0.03, s * 0.245, 0.2, -0.06, 0.064, 0.053)),
            ...both(s => limb(s * 0.245, 0.2, -0.06, s * 0.09, 0.13, -0.3, 0.053, 0.042)),
            ball(0, 0.055, 0.012, 0.17, 0.05, 0.15),
            limb(-0.06, 0.5, 0.035, 0.06, 0.5, 0.035, 0.045, 0.045),
            ball(0, 0.455, 0.075, 0.1, 0.07, 0.04),
          ],
          0.055,
        ),
        1,
      ),
      [-0.36, -0.04, -0.4],
      [0.36, 0.6, 0.22],
      0.0135,
    ),
    knit,
    0,
    0,
    0,
    body,
  );
  add(
    mesh(
      fold(
        blend(
          [
            ball(0, 0.05, -0.01, 0.165, 0.07, 0.14),
            ...both(s => limb(s * 0.085, 0.055, -0.02, s * 0.1, 0.05, -0.42, 0.08, 0.062)),
            ...both(s => limb(s * 0.1, 0.05, -0.42, s * 0.1, -0.36, -0.4, 0.06, 0.048)),
          ],
          0.04,
        ),
        0.8,
      ),
      [-0.24, -0.44, -0.52],
      [0.24, 0.16, 0.17],
      0.015,
    ),
    denim,
    0,
    0,
    0,
    body,
  );
  for (const s of [-1, 1]) box(0.085, 0.06, 0.22, enamel, s * 0.1, -0.42, -0.44, 0.025, body);
  for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.04, 16, 12), skin, s * 0.07, 0.125, -0.325, body);
  add(new THREE.CylinderGeometry(0.043, 0.05, 0.12, 20), skin, 0, 0.52, -0.03, body);
  headTurn.position.set(0, 0.545, -0.03);
  body.add(headTurn);
  add(
    mesh(blend([ball(0, 0.105, -0.012, 0.087, 0.108, 0.098)], 0.02), [-0.12, -0.03, -0.13], [0.12, 0.24, 0.11], 0.014),
    skin,
    0,
    0,
    0,
    headTurn,
  );
  add(
    mesh(
      (
        f => (x, y, z) =>
          f(x, y, z) + Math.sin(Math.atan2(x, z) * 34 + y * 20) * 0.0016
      )(
        blend(
          [
            ball(0, 0.13, 0.012, 0.108, 0.112, 0.11),
            limb(-0.05, 0.06, 0.045, 0.05, 0.06, 0.045, 0.062, 0.062),
            ball(0, 0.235, 0.035, 0.042, 0.036, 0.042),
          ],
          0.03,
        ),
      ),
      [-0.14, -0.03, -0.12],
      [0.14, 0.3, 0.16],
      0.0115,
    ),
    hair,
    0,
    0,
    0,
    headTurn,
  );
  const band = add(
    new THREE.TorusGeometry(0.12, 0.0085, 8, 32, Math.PI),
    std({ color: '#b8382c', roughness: 0.35 }),
    0,
    0.125,
    0.004,
    headTurn,
  );
  band.scale.y = 1.06;
  for (const s of [-1, 1]) {
    const c = add(new THREE.CylinderGeometry(0.038, 0.038, 0.032, 24), band.material, s * 0.118, 0.112, 0.0, headTurn);
    c.rotation.z = Math.PI / 2;
  } // 헤드폰
}
// 의자 옆의 젖은 우산과 화분
{
  const x = 2.02,
    z = BZ + 0.02,
    m = std({ color: '#1f4a86', roughness: 0.5 });
  const u = new THREE.Group();
  u.position.set(x, LOW, z);
  u.rotation.z = -0.13;
  scene.add(u);
  add(new THREE.ConeGeometry(0.055, 0.62, 12), m, 0, 0.38, 0, u).rotation.x = Math.PI;
  rod(V(0, 0.02, 0), V(0, 0.86, 0), 0.007, chrome, u);
  tube([V(0, 0.84, 0), V(0, 0.92, 0), V(0.035, 0.95, 0), V(0.07, 0.92, 0), V(0.07, 0.88, 0)], 0.011, M.wood, u, 20, 8);
  const p = add(
    new THREE.CircleGeometry(0.17, 32),
    std({ color: '#66757a', roughness: 0.03, transparent: true, opacity: 0.55 }),
    x + 0.03,
    LOW + 0.004,
    z + 0.05,
    scene,
  );
  p.rotation.x = -Math.PI / 2;
  p.scale.x = 1.4;
  p.castShadow = false;
}
{
  const x = 2.62,
    z = -0.85,
    leaf = std({ color: '#2f6a45', roughness: 0.45 });
  lathe(
    [
      [0.001, 0],
      [0.12, 0],
      [0.14, 0.02],
      [0.17, 0.27],
      [0.175, 0.3],
      [0.155, 0.3],
      [0.001, 0.27],
    ],
    std({ color: '#d8d2c4', roughness: 0.3 }),
    x,
    LOW,
    z,
    scene,
  );
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4,
      l = 0.5 + rnd() * 0.42,
      g = new THREE.ConeGeometry(0.034, l, 5, 5),
      p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const y = p.getY(k) / l + 0.5;
      p.setZ(k, p.getZ(k) * 0.28 + y * y * 0.12);
    }
    g.computeVertexNormals();
    g.translate(0, l / 2, 0);
    const m = add(g, leaf, x + Math.cos(a) * 0.06, LOW + 0.27, z + Math.sin(a) * 0.06, scene);
    m.rotation.y = -a + 1.57;
  }
}
box(0.09, 0.13, 0.012, enamel, HW - 0.01, -0.25, -0.75, 0.004, scene).rotation.y = Math.PI / 2;

/* ---------- 조명 ---------- */
const point = (color, x, y, z, reach) => {
  const l = new THREE.PointLight(color, 0, reach, 1.5);
  l.position.set(x, y, z);
  scene.add(l);
  return l;
};
const bulb = point('#eef7ff', 0.1, TOP - 0.16, -1.45, 9);
bulb.castShadow = true;
bulb.shadow.mapSize.setScalar(small ? 512 : 1024);
bulb.shadow.bias = -0.002;
bulb.shadow.normalBias = 0.02;
bulb.shadow.radius = 7;
bulb.shadow.camera.near = 0.06;
const sides = [-2.05, 2.2].map(x => point('#e6f3ff', x, TOP - 0.2, -1.4, 6)),
  moonLight = point('#a9c4ff', MOON.x, MOON.y + 0.05, FACE + 0.42, 6),
  neonLight = point('#a9c4ff', BIG, 0.84, BACK + 0.35, 2.6),
  dusk = point('#ffc58f', -1.6, 0.9, 0.2, 4);

/* ---------- 비눗방울 ---------- */
const COUNT = 84,
  foamGeo = new THREE.InstancedBufferGeometry();
{
  const p = new THREE.PlaneGeometry(2, 2);
  foamGeo.index = p.index;
  foamGeo.attributes.position = p.attributes.position;
  foamGeo.instanceCount = COUNT;
}
const from = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 4).fill(-99), 4),
  kind = new THREE.InstancedBufferAttribute(Float32Array.from({ length: COUNT * 4 }, rnd), 4);
foamGeo.setAttribute('from', from);
foamGeo.setAttribute('kind', kind);
const bubbleMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  uniforms: { time: clock, lit: drumMat.uniforms.lit, moonlight: drumMat.uniforms.moonlight },
  vertexShader: `attribute vec4 from,kind; uniform float time; varying vec2 q; varying float age,seed; void main(){ q=position.xy; seed=kind.w; float life=5.+kind.x*5.,t=time-from.w; age=t/life; if(age<0.||age>1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
 float go=1.-exp(-t*1.1); vec3 p=from.xyz+vec3((kind.x-.5)*1.5*go+.10*sin(t*1.1+kind.y*9.),(kind.y-.2)*.55*go+t*(.05+.07*kind.z),(kind.z*.9)*go+.07*cos(t*.9+kind.x*9.)); p.z=min(p.z,-.30); p.y=min(p.y,1.22); float r=(.016+.046*kind.y*kind.y)*smoothstep(0.,.5,t)*(1.+.35*smoothstep(.985,1.,age)); vec4 v=viewMatrix*vec4(p,1.); v.xy+=position.xy*r*vec2(1.+.05*sin(t*5.+kind.x*7.),1.-.05*sin(t*5.+kind.x*7.)); gl_Position=projectionMatrix*v; }`,
  fragmentShader: `varying vec2 q; varying float age,seed; uniform float lit,moonlight,time; void main(){ float r2=dot(q,q); if(r2>1.) discard; float z=sqrt(1.-r2),rim=pow(1.-z,2.2); float film=q.y*2.2+seed*6.+.6*sin(q.x*3.+time*.8); vec3 hue=.5+.5*cos(6.2832*(film*.35+vec3(0.,.33,.67))); vec3 l=mix(vec3(.62,.76,1.)*moonlight*1.5,vec3(.95,1.,1.05),lit)+.03; float glint=smoothstep(.16,.05,length(q-vec2(-.42,.48)))+.5*smoothstep(.10,.03,length(q-vec2(.45,-.48))); float a=smoothstep(1.,.97,age); gl_FragColor=vec4(l*(hue*rim*.62+rim*.18+glint*.9)*a,rim*.16*a); }`,
});
const bubbles = new THREE.Mesh(foamGeo, bubbleMat);
bubbles.frustumCulled = false;
bubbles.renderOrder = 3;
scene.add(bubbles);
let next = 0;
const blow = (at, n, spread = 0.1) => {
  for (let i = 0; i < n; i++) {
    const k = next++ % COUNT;
    from.setXYZW(
      k,
      at.x + (Math.random() - 0.5) * spread * 2,
      at.y + (Math.random() - 0.5) * spread * 2,
      at.z,
      clock.value + Math.random() * 0.9,
    );
    kind.setXYZW(k, Math.random(), Math.random(), Math.random(), Math.random());
  }
  from.needsUpdate = kind.needsUpdate = true;
};

fuse(body, [headTurn]);
fuse(headTurn);
fuse(scene, [body, drumMesh, leds, bubbles, ...hands, crescent]);

/* ---------- 가게 앞면 ---------- */
const street = new THREE.Scene(),
  out = (g, m, x, y, z) => add(g, m, x, y, z, street),
  slab = (w, h, d, m, x, y, z, r = 0.01) => box(w, h, d, m, x, y, z, r, street);
street.environment = outer.environment;
street.environmentIntensity = 0.55;
const FZ = -0.12;
const alloy = std({ color: '#aab2b4', roughness: 0.35, metalness: 0.55 }),
  awning = std({ color: '#1f5a5c', roughness: 0.4 }),
  base = std({ ...tiles(8, 0.5, [0.55, 0.95, 0.92], 6) });
for (const s of [-1, 1]) {
  slab(0.06, H, 0.09, alloy, s * (W / 2 - 0.03), 0, FZ);
  slab(W, 0.06, 0.09, alloy, 0, s * (H / 2 - 0.03), FZ);
}
for (const x of [-W / 6, W / 6]) slab(0.045, H, 0.06, alloy, x, 0, FZ);
{
  const s = new THREE.Shape();
  s.moveTo(-9, -1.55);
  s.lineTo(9, -1.55);
  s.lineTo(9, 7);
  s.lineTo(-9, 7);
  const h = new THREE.Path();
  h.moveTo(-W / 2, -H / 2);
  h.lineTo(-W / 2, H / 2);
  h.lineTo(W / 2, H / 2);
  h.lineTo(W / 2, -H / 2);
  s.holes.push(h);
  out(new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: false }), outer.mortar, 0, 0, -0.218);
}
slab(5.9, 0.06, 0.62, awning, 0, 1.23, 0.28);
slab(5.8, 0.4, 0.16, awning, 0, -1.35, 0.08, 0.012);
{
  const g = new THREE.PlaneGeometry(5.8, 0.4),
    u = g.attributes.uv;
  for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) * 4.35, u.getY(i) * 0.3);
  out(g, base, 0, -1.35, 0.162);
}
const signMat = new THREE.MeshBasicMaterial({ color: '#fff' });
{
  const c = document.createElement('canvas');
  c.width = 1536;
  c.height = 168;
  const g = c.getContext('2d');
  g.fillStyle = '#0d5563';
  g.fillRect(0, 0, 1536, 168);
  const f = g.createLinearGradient(0, 0, 0, 168);
  f.addColorStop(0, '#0004');
  f.addColorStop(0.35, '#0000');
  f.addColorStop(1, '#0005');
  g.fillStyle = f;
  g.fillRect(0, 0, 1536, 168);
  g.fillStyle = '#f4fffa';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '800 111px "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';
  g.fillText('달빛 빨래방', 768, 89);
  signMat.map = new THREE.CanvasTexture(c);
  signMat.map.colorSpace = THREE.SRGBColorSpace;
  signMat.map.anisotropy = 8;
  const m = out(new THREE.PlaneGeometry(5.7, 0.62), signMat, 0, 1.53, 0.32);
  m.castShadow = false;
  slab(5.76, 0.68, 0.26, awning, 0, 1.53, 0.185, 0.015);
}
{
  const g = new THREE.PlaneGeometry(18, 2),
    w = out(g, outer.stone, 0, -1.435, 1);
  w.rotation.x = -Math.PI / 2;
  slab(18, 0.13, 0.16, outer.stone, 0, -1.49, 1.95, 0.02);
}
{
  const g = new THREE.PlaneGeometry(18, 9),
    u = g.attributes.uv;
  for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) * 9, u.getY(i) * 4.5);
  const w = out(
    g,
    std({
      ...surface(
        256,
        2.4,
        (x, y) => noise(x, y, 70, 5) * 0.7 + noise(x, y, 9, 2) * 0.5,
        (x, y, h) => {
          const wet = noise(x, y, 4, 8),
            t = 0.035 + h * 0.035;
          return [t, t * 1.05, t * 1.2, 0.36 + h * 0.4 + wet * 0.3];
        },
      ),
    }),
    0,
    -1.62,
    6.4,
  );
  w.rotation.x = -Math.PI / 2;
} // 젖은 찻길
// 자전거: 전경에서 가게 왼쪽에 기대어 있던 것
{
  const tire = std({ color: '#15171a', roughness: 0.8 }),
    paint = std({ color: '#24598a', roughness: 0.35, metalness: 0.3 }),
    y = -1.435 + 0.33,
    z = 0.55,
    A = -3.95,
    B = -2.9;
  for (const x of [A, B]) {
    out(new THREE.TorusGeometry(0.32, 0.017, 8, 44), tire, x, y, z);
    out(new THREE.TorusGeometry(0.3, 0.007, 6, 44), chrome, x, y, z);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI;
      rod(V(x + Math.cos(a) * 0.3, y + Math.sin(a) * 0.3, z), V(x - Math.cos(a) * 0.3, y - Math.sin(a) * 0.3, z), 0.0016, chrome, street);
    }
  }
  const S = V(A + 0.38, y + 0.5, z),
    P = V(A + 0.45, y - 0.02, z),
    F = V(B - 0.16, y + 0.52, z);
  for (const [a, b] of [
    [V(A, y, z), P],
    [V(A, y, z), S],
    [S, P],
    [P, F],
    [S, F],
    [F, V(B, y, z)],
  ])
    rod(a, b, 0.015, paint, street);
  rod(F, V(F.x - 0.03, F.y + 0.16, z), 0.012, chrome, street);
  tube(
    [
      V(F.x - 0.16, F.y + 0.2, z - 0.2),
      V(F.x - 0.02, F.y + 0.17, z - 0.1),
      V(F.x - 0.02, F.y + 0.17, z + 0.1),
      V(F.x - 0.16, F.y + 0.2, z + 0.2),
    ],
    0.011,
    chrome,
    street,
    20,
    8,
  );
  slab(0.26, 0.05, 0.13, tire, S.x - 0.02, S.y + 0.08, z, 0.024);
  slab(0.38, 0.24, 0.3, std({ color: '#5a4632', roughness: 0.85 }), B + 0.08, y + 0.56, z, 0.02);
}
fuse(street);
const lampLight = new THREE.SpotLight('#ffc58f', 130, 16, 0.8, 0.7, 1.8);
lampLight.position.set(-3.6, 5.2, 2.6);
lampLight.target.position.set(-0.6, -0.2, 0);
const moonlit = new THREE.DirectionalLight('#6f94d8', 0.5);
moonlit.position.set(3, 4, 3.5);
const shopGlow = new THREE.SpotLight('#dff2ff', 0, 7, 0.85, 0.9, 1.2);
shopGlow.position.set(0, 0.9, 0.1);
shopGlow.target.position.set(0, -1.6, 1.9);
const signGlow = [-1.8, 0, 1.8].map(x => {
  const l = new THREE.PointLight('#8fe8ee', 1.1, 2.2, 1.5);
  l.position.set(x, 1.62, 0.75);
  return l;
});
street.add(lampLight, lampLight.target, moonlit, shopGlow, shopGlow.target, ...signGlow, moreRain());
let bricks;
const front = {
  w: W,
  h: H,
  scene: street,
  high: 3.3,
  wide: [2.95, 6],
  level: 0.3,
  sparse: 0.5,
  near: [-0.12, -0.42],
  ink: [1152, 452],
  pen: 0.8,
  foggy: 0.42,
  inner: V(0.75, 0.9, 1),
  streetAt: V(-3.25, 7.15, 2.5),
  resize(w, h) {
    bricks = layBricks(
      street,
      bricks,
      w,
      h,
      [
        [-W / 2 - 0.012, W / 2 + 0.012, -H / 2 - 0.02, H / 2 + 0.02],
        [-2.88, 2.88, 1.19, 1.87],
        [-2.9, 2.9, -1.6, -1.15],
      ],
      [],
      -1.45,
    );
  },
  update(lit) {
    shopGlow.intensity = 26 * lit + 1.2;
    signMat.color.setScalar(1.9);
  },
};

/* ---------- 움직임 ---------- */
const state = { lamp: true, wake: -99, knock: -99 },
  tint = V(0.7, 0.88, 1),
  haze = V(0, 0, 0),
  cool = V(0.62, 0.74, 1),
  day = V(0.72, 0.88, 1),
  hit = V(0, 0, 0),
  air = new THREE.Plane(V(0, 0, 1), 0.75),
  color = new THREE.Color();
let level = 1,
  hushed = null,
  moon = 0,
  drip = 0,
  last = 0,
  minute = -1,
  churn = 0;
const ease01 = x => {
  x = Math.min(1, Math.max(0, x));
  return x * x * (3 - 2 * x);
};
export function createRoom(sound) {
  const NOTES = [392, 494, 587, 659, 784, 988],
    chime = (n, delay = 0, gain = 0.02) => {
      sound.tone(NOTES[n % 6], { gain, attack: 0.02, decay: 2, delay });
      sound.tone(NOTES[n % 6] * 2.005, { gain: gain * 0.3, attack: 0.01, decay: 1, delay });
    };
  const toggle = i => {
    const d = drums[i];
    d.on = !d.on;
    sound.tick(d.on);
    sound.tone(d.on ? 880 : 660, { gain: 0.02, attack: 0.004, decay: 0.12 });
    sound.tone(d.on ? 1175 : 440, { gain: 0.02, attack: 0.004, decay: 0.2, delay: 0.13 });
    if (d.on) {
      sound.puff(260, { gain: 0.07, decay: 0.5, q: 0.7, delay: 0.3 });
      blow(V(d.x, d.y + 0.1, FACE + 0.15), 3);
    }
  };
  const minor = drums.map((d, i) => i).filter(i => !drums[i].moon);
  let turn = 0;
  return {
    scene,
    state,
    bulb,
    front,
    probeAt: V(0, -0.1, -1.35),
    hidden: [bubbles, drumMesh, leds],
    bulbAt: haze,
    tint,
    steaming: true,
    fog: 150,
    drums,
    get lamp() {
      return level;
    },
    get haze() {
      return level * 0.9 + moon * 0.8;
    },
    get moon() {
      return moon;
    },
    zones: [
      ['lamp', 0, TOP - 0.06, -1.5, 2.9, 0.1, 0.2],
      ['sleeper', PX, SEAT + 0.36, BZ, 0.24, 0.38, 0.2],
      ['moon', BIG, moonAt.cy, FACE - 0.3, 0.36, 0.9, 0.32],
      ...minor.map(i => [`w${i}`, drums[i].x, drums[i].cy, FACE - 0.3, 0.36, 0.45, 0.32]),
    ],
    labels: { lamp: '전등 켜고 끄기', washer: '세탁기 돌리기', moon: '큰 세탁기 두드리기', sleeper: '졸고 있는 사람 깨우기' },
    acts: {
      lamp() {
        state.lamp = !state.lamp;
        sound.tick(state.lamp);
        if (!state.lamp) {
          [0, 2, 3, 5].forEach((n, i) => chime(n, 0.5 + i * 0.3, 0.016));
          blow(V(MOON.x, MOON.y + 0.2, FACE + 0.2), 9, 0.2);
        }
      },
      washer() {
        toggle(minor[(turn++ * 5) % minor.length]);
      },
      moon() {
        state.knock = clock.value;
        sound.puff(190, { gain: 0.13, decay: 0.1, q: 2 });
        sound.puff(190, { gain: 0.1, decay: 0.1, q: 2, delay: 0.16 });
        [5, 3, 4, 2].forEach((n, i) => chime(n, 0.3 + i * 0.16, 0.016));
        blow(V(MOON.x, MOON.y, FACE + 0.18), 20, 0.22);
      },
      sleeper() {
        state.wake = clock.value;
        sound.puff(900, { gain: 0.03, decay: 0.16, q: 0.8 });
        sound.tone(300, { type: 'triangle', gain: 0.014, attack: 0.04, decay: 0.16, to: 380, delay: 0.12 });
      },
      ...Object.fromEntries(minor.map(i => [`w${i}`, () => toggle(i)])),
    },
    // 빈 곳을 누르면 그 자리에서 비눗방울이 난다
    anywhere(ray) {
      if (!ray.intersectPlane(air, hit)) return;
      blow(hit, 5, 0.07);
      chime(Math.floor((hit.y + 1.2) * 2.6) + 6, 0, 0.012);
      sound.puff(1900, { gain: 0.012, decay: 0.06, q: 1 });
    },
    leave() {},
    // 통 안에서 물과 빨래가 철썩이는 소리
    simmer() {
      churn++;
      const busy = drums.filter(d => d.speed > 0.5).length / drums.length;
      if (busy < 0.05) return;
      const beat = Math.sin(churn * 0.52);
      if (beat > 0.2) sound.puff(210 + Math.random() * 120, { gain: 0.016 * busy * beat + 0.003, decay: 0.22, q: 0.6 });
      if (Math.random() < 0.3 * busy) sound.puff(620 + Math.random() * 500, { gain: 0.006, decay: 0.12, q: 0.8 });
    },
    update(time, ease, dt) {
      if (hushed !== !state.lamp) sound.dark = hushed = !state.lamp;
      level += ((state.lamp ? 1 : 0) - level) * ease(state.lamp ? 10 : 14);
      moon += ((state.lamp ? 0 : 1) - moon) * ease(state.lamp ? 5 : 1.1);
      const waking = state.lamp && level < 0.93 ? (Math.sin(time * 61) > -0.2 ? 1 : 0.25) : 1,
        on = level * waking,
        breath = 0.92 + 0.08 * Math.sin(time * 0.8),
        knock = Math.exp(-Math.max(0, time - state.knock) * 0.9) * (time >= state.knock ? 1 : 0);
      bulb.intensity = 8 * on;
      sides.forEach(l => {
        l.intensity = 5.6 * on;
      });
      tubeMat.color.setRGB(7.2, 8, 8.4).multiplyScalar(on).addScalar(0.02);
      moonLight.intensity = (moon * 6.2 + knock * (1.2 + moon * 3)) * breath;
      neon.color.setRGB(2.6, 3.2, 4.6).multiplyScalar(0.55 + moon * 0.45);
      neonLight.intensity = 0.5 + moon * 0.6;
      dusk.intensity = 0.3 + on * 3.2;
      dusk.color.setRGB(1, 0.8 + on * 0.16, 0.56 + on * 0.42);
      drumMat.uniforms.lit.value = on;
      drumMat.uniforms.moonlight.value = Math.min(1.5, moon * breath + knock * 0.5);
      tint.lerpVectors(day, cool, moon);
      haze.set(MOON.x * moon, 0.75 + (MOON.y - 0.75) * moon, -1.5 + (FACE + 0.5 + 1.5) * moon);
      drums.forEach((d, i) => {
        d.speed += ((d.on ? 1 : 0) - d.speed) * ease(d.on ? 1.4 : 0.9);
        d.spin += dt * d.speed * (d.moon ? 0.55 + knock * 3 : 3.1 + (i % 4) * 0.28);
        turning.setXYZ(i, d.spin, d.speed, i * 0.137 + 0.11);
        const blink = d.on ? 1 : 0.35 + 0.35 * Math.sin(time * 2 + i);
        leds.setColorAt(
          i,
          d.moon ? color.setRGB(1.6, 2.1, 3.2) : d.on ? color.setRGB(0.5, 3.2, 1.2) : color.setRGB(3.2 * blink, 1.4 * blink, 0.2),
        );
      });
      turning.needsUpdate = true;
      leds.instanceColor.needsUpdate = true;
      // 고개를 떨구며 졸다가 퍼뜩 든다. 깨우면 두리번거린다
      const c = time % 9,
        doze = ease01(c / 5.2) - ease01((c - 5.6) / 0.28),
        s = time - state.wake,
        up = s >= 0 && s < 6 ? ease01(s / 0.2) * (1 - ease01((s - 4.4) / 1.6)) : 0;
      headTurn.rotation.x =
        -0.12 -
        doze * 0.42 * (1 - up) +
        up * 0.16 -
        Math.sin(Math.min(1, Math.max(0, s / 0.35)) * Math.PI) * 0.12 * (s < 0.35 && s > 0 ? 1 : 0);
      headTurn.rotation.y = up * (Math.sin(Math.min(s, 5) * 1.5) * 0.95);
      headTurn.rotation.z = doze * 0.14 * (1 - up);
      const breathing = 1 + Math.sin(time * 1.35) * 0.008;
      body.scale.set(breathing, 1 + Math.sin(time * 1.35) * 0.006, breathing);
      if ((last += dt) > (moon > 0.1 || up ? 0.066 : 0.25)) {
        last = 0;
        bulb.shadow.needsUpdate = on > 0.02;
      }
      if ((drip += dt) > (moon > 0.5 ? 0.55 : 2.6)) {
        drip = 0;
        blow(V(MOON.x + (Math.random() - 0.5) * 0.4, MOON.y + 0.25, FACE + 0.15), 1);
      }
      const now = new Date(),
        m = now.getHours() * 60 + now.getMinutes();
      if (m !== minute) {
        minute = m;
        hands[0].rotation.z = (-m / 720) * TAU;
        hands[1].rotation.z = (-m / 60) * TAU;
      }
    },
  };
}
