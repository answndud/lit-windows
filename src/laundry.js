// 달빛 빨래방: 세탁기가 돌고, 누군가 졸고 있다. 불을 끄면 큰 세탁기 안에서 달이 돌아가며 방을 비춘다.
import * as THREE from 'three';
import { ball, blend, limb, mesh } from './cat3d.js';
import { noise, surface } from './surfaces.js';
import { NOISE, V, breathe, clock, random } from './stage.js';
import { add, box, fuse, lathe, layBricks, moreRain, outer, rod, roomMaterials, std, tube } from './window.js';

const M = roomMaterials(), scene = new THREE.Scene(), rnd = random(41), W = 5.6, H = 2.2, HW = 3, LOW = -1.45, TOP = 1.35, BACK = -3.2, FACE = -2.5, TAU = Math.PI * 2;
const glowing = (color, power) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power) });

/* ---------- 재질 ---------- */
const tiles = (n, tone, tint, seed) => surface(384, 3, (u, v) => { const x = u * n % 1, y = v * n % 1, e = Math.min(x, 1 - x, y, 1 - y); return Math.min(1, Math.max(0, (e - .02) / .035)) * .8 + noise(u, v, 20, seed) * .07; }, (u, v, h) => {
  const id = noise(Math.floor(u * n) / n, Math.floor(v * n) / n, n, seed), t = tone * (.9 + id * .14), dirt = noise(u, v, 5, seed + 3); return h < .4 ? [.42, .43, .42, .9] : [tint[0] * t, tint[1] * t, tint[2] * t, .16 + dirt * .16];
});
const white = std({ ...tiles(8, .8, [1, 1.01, .99], 3) }), floorMat = std({ ...tiles(6, .5, [.92, 1, 1], 9), roughness: .75 }), teal = std({ color: '#6fa9a8', roughness: .55 }), ceiling = std({ color: '#c9d0cf', roughness: .95 });
await breathe();
const enamel = std({ color: '#dfe3e1', roughness: .28 }), chrome = std({ color: '#d5dade', metalness: 1, roughness: .16 }), rubber = std({ color: '#24282c', roughness: .7 }), strip = std({ color: '#1d6c78', roughness: .3 }), dark = std({ color: '#12171b', roughness: .3 });
const cloth = color => std({ ...weave, color, roughness: 1 }), weave = surface(192, 1.2, (u, v) => (Math.sin(u * 192 * 1.05) * Math.sin(v * 192 * 1.05) * .5 + .5) * .5 + noise(u, v, 16, 4) * .4, (u, v, h) => [.8 + h * .2, .8 + h * .2, .8 + h * .2, 1]);

/* ---------- 방 ---------- */
const plane = (w, h, m, x, y, z, rx, ry, repeat) => { const g = new THREE.PlaneGeometry(w, h); if (repeat) for (let i = 0; i < 4; i++) g.attributes.uv.setXY(i, g.attributes.uv.getX(i) * repeat[0], g.attributes.uv.getY(i) * repeat[1]); const a = add(g, m, x, y, z, scene); a.rotation.set(rx, ry, 0); a.castShadow = false; return a; };
const DEEP = -BACK - .22, MID = (BACK - .22) / 2, MY = (LOW + TOP) / 2;
plane(HW * 2, TOP - LOW, white, 0, MY, BACK, 0, 0, [4, 1.9]); for (const s of [-1, 1]) { plane(DEEP, TOP - LOW, teal, s * HW, MY, MID, 0, -s * Math.PI / 2); plane(DEEP, .9, white, s * (HW - .008), LOW + .45, MID, 0, -s * Math.PI / 2, [2, .6]); box(.03, .045, DEEP, chrome, s * (HW - .015), LOW + .92, MID, .004, scene); }
plane(HW * 2, DEEP, floorMat, 0, LOW, MID, -Math.PI / 2, 0, [2.6, 1.3]); plane(HW * 2, DEEP, ceiling, 0, TOP, MID, Math.PI / 2, 0); for (let x = -2.4; x < 3; x += 1.2) box(.018, .012, DEEP, enamel, x, TOP - .005, MID, .002, scene); for (const z of [-.9, -2.1]) box(HW * 2, .012, .018, enamel, 0, TOP - .005, z, .002, scene);
// 형광등
const tubeMat = new THREE.MeshBasicMaterial({ color: '#fff' }), LIGHTS = [-1.9, -.4, 1.1, 2.3], lamps = [];
for (const x of LIGHTS) { box(.96, .05, .16, enamel, x, TOP - .03, -1.5, .012, scene).castShadow = false; for (const s of [-1, 1]) { const t = add(new THREE.CapsuleGeometry(.014, .86, 4, 10), tubeMat, x, TOP - .068, -1.5 + s * .04, scene); t.rotation.z = Math.PI / 2; t.castShadow = false; lamps.push(t); } }

/* ---------- 세탁기 ---------- */
const drums = []; // x, y, 반지름, 도는지, 달인지
function washer(x, y, w, h, r, on, moon) {
  const cy = moon ? -.5 : y - .06, z = FACE, top = y + h / 2; box(w - .03, h - .02, .68, enamel, x, y, z - .35, .028, scene);
  add(new THREE.TorusGeometry(r + .028, .03, 14, 56), chrome, x, cy, z + .008, scene); add(new THREE.TorusGeometry(r + .064, .011, 10, 56), enamel, x, cy, z - .002, scene); const lip = add(new THREE.TorusGeometry(r - .004, .013, 10, 56), rubber, x, cy, z + .018, scene); lip.castShadow = false;
  box(.045, .1, .045, chrome, x - r - .035, cy, z + .02, .012, scene); box(.034, .15, .05, chrome, x + r + .032, cy, z + .034, .014, scene); // 경첩과 손잡이
  const py = moon ? top - .2 : top - .105; box(w - .1, moon ? .2 : .115, .018, strip, x, py, z + .001, .006, scene); const k = moon ? 1.5 : 1;
  add(new THREE.CylinderGeometry(.03 * k, .034 * k, .03, 28), chrome, x + w * .3, py, z + .02, scene).rotation.x = Math.PI / 2; box(.005, .024 * k, .006, dark, x + w * .3, py + .013 * k, z + .036, .001, scene); box(.13 * k, .05 * k, .008, dark, x - .02, py, z + .012, .004, scene); for (let i = 0; i < 3; i++) add(new THREE.CylinderGeometry(.009, .009, .01, 14), enamel, x + .09 * k + i * .028 * k, py, z + .013, scene).rotation.x = Math.PI / 2;
  if (!moon) { box(.17, .012, .006, rubber, x - w * .26, top - .195, z, .002, scene); box(w * .9, .012, .012, rubber, x, y - h / 2 + .055, z, .002, scene); }
  drums.push({ x, y: cy, r, on, moon, w, h, cy: y, light: [x - w * .34, py], speed: on ? 1 : 0, spin: rnd() * 40, time: 0 });
}
const BIG = -.28, COLUMNS = [0, 1, 2, 4, 5, 6].map(i => -2.5 + i * .74);
for (let r = 0; r < 2; r++) COLUMNS.forEach((x, i) => washer(x, LOW + .48 + r * .92, .74, .92, .21, (i * 5 + r * 3) % 4 !== 1));
washer(BIG, LOW + .94, .74, 1.84, .325, true, true); const moonAt = drums.at(-1), MOON = V(BIG, moonAt.y, FACE);
const rest_ = 6 * .74 - 2.5 + .37; box(HW - rest_, 1.84, .5, teal, (HW + rest_) / 2, LOW + .92, BACK + .26, .01, scene);
// 켜진 세탁기의 작은 불과 남은 시간
const leds = new THREE.InstancedMesh(new THREE.CircleGeometry(.011, 14), new THREE.MeshBasicMaterial(), drums.length); drums.forEach((d, i) => leds.setMatrixAt(i, new THREE.Matrix4().makeTranslation(d.light[0], d.light[1], FACE + .013))); scene.add(leds);
const minutes = drums.map((d, i) => { const c = document.createElement('canvas'); c.width = 64; c.height = 28; const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; const m = d.moon ? add(new THREE.PlaneGeometry(.17, .066), new THREE.MeshBasicMaterial({ map, color: new THREE.Color(1.9, 2.1, 2.4) }), d.x - .02, d.light[1], FACE + .0175, scene) : null; if (m) { m.castShadow = false; } else map.dispose(); return m && { c, map }; }).find(Boolean);
{ const g = minutes.c.getContext('2d'); g.fillStyle = '#04080a'; g.fillRect(0, 0, 64, 28); g.strokeStyle = g.fillStyle = '#dcecff'; g.beginPath(); g.arc(32, 14, 9, 0, TAU); g.fill(); g.fillStyle = '#04080a'; g.beginPath(); g.arc(36.5, 11.5, 8, 0, TAU); g.fill(); minutes.map.needsUpdate = true; } // 큰 세탁기의 화면에는 초승달

const drumGeo = new THREE.InstancedBufferGeometry(); { const g = new THREE.CircleGeometry(1, 48); drumGeo.index = g.index; drumGeo.attributes.position = g.attributes.position; drumGeo.instanceCount = drums.length; drumGeo.setAttribute('place', new THREE.InstancedBufferAttribute(Float32Array.from(drums.flatMap(d => [d.x, d.y, d.r, d.moon ? 1 : 0])), 4)); }
const turning = new THREE.InstancedBufferAttribute(new Float32Array(drums.length * 3), 3).setUsage(THREE.DynamicDrawUsage); drumGeo.setAttribute('turning', turning); // 돈 각도, 빠르기, 씨앗
const drumMat = new THREE.ShaderMaterial({ uniforms: { time: clock, lit: { value: 1 }, moonlight: { value: 0 } }, vertexShader: `attribute vec4 place; attribute vec3 turning; varying vec3 w; varying vec2 p; flat varying vec3 k; flat varying float moon; void main(){ p=position.xy; k=turning; moon=place.w; w=vec3(place.xy+p*place.z,${(FACE + .012).toFixed(3)}); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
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
 else { float tt=0.,id=0.; bool hit=false; vec3 q3; for(int i=0;i<22;i++){ q3=o+d*tt; float e=cloth(q3,id); if(e<.012){ hit=true; break; } tt+=e*.8; if(tt>t) break; }
  if(hit){ float j; vec2 e=vec2(.03,0.); float f=cloth(q3,j); vec3 n=normalize(vec3(cloth(q3+e.xyy,j)-f,cloth(q3+e.yxy,j)-f,cloth(q3+e.yyx,j)-f)+1e-5); float pick=fract(k.z*5.3+id*.383); vec3 dye=pick<.2?vec3(.50,.10,.07):pick<.38?vec3(.62,.58,.50):pick<.55?vec3(.08,.17,.34):pick<.7?vec3(.58,.33,.06):pick<.85?vec3(.16,.30,.26):vec3(.28,.17,.36); if(fract(pick*9.)>.6) dye=mix(dye,vec3(.62,.6,.55),smoothstep(.35,.45,abs(fract((q3.x+q3.y)*5.)-.5))); float df=.30+.9*max(0.,dot(n,normalize(vec3(.1,.65,.75)))); c=dye*df*exp(q3.z*.55)*light*1.15; h=q3; } }
 float wet=smoothstep(.02,-.02,p.y-water)*k.y; c=mix(c,c*vec3(.62,.86,.95)+vec3(.02,.05,.06)*light,wet*.65); float suds=vn(vec2(p.x*9.+k.x*.4,p.y*13.))*.6+vn(p*27.+k.x)*.4; float foam=smoothstep(.16,.0,abs(p.y-water-.03))*smoothstep(.30,.62,suds)*k.y; c=mix(c,vec3(.80,.86,.90)*(.10+.80*lit+(moon>.5?.55*moonlight:0.)),foam*.85);
 // 볼록한 유리문
 vec3 n=normalize(vec3(p*.75,1.)),r=reflect(d,n); float fr=.04+.6*pow(1.-max(0.,-dot(d,n)),4.); vec2 s=r.xy/max(r.z,.15); float bar=smoothstep(.10,.03,abs(s.y-.95))*(.4+.6*smoothstep(.1,.2,abs(fract(s.x*.8+.3)-.5))); c+=lit*bar*vec3(.9,1.,1.05)*.55; c+=fr*vec3(.10,.13,.17)*(.2+lit); c*=1.-.65*smoothstep(.80,1.,R2);
 gl_FragColor=vec4(max(c,0.),1.); }` });
const drumMesh = new THREE.Mesh(drumGeo, drumMat); drumMesh.frustumCulled = false; scene.add(drumMesh);
await breathe();

/* ---------- 벽: 초승달 네온, 시계, 선반 ---------- */
const neon = glowing('#cfe0ff', 1), crescent = new THREE.Group(); { const R = .17, pts = []; for (let i = 0; i <= 22; i++) { const a = .75 + i / 22 * 4.78; pts.push(V(Math.cos(a) * R, Math.sin(a) * R, 0)); } for (let i = 1; i < 14; i++) { const a = -.95 - i / 14 * 4.4 + .15, b = pts[22].clone().lerp(pts[0], i / 14); pts.push(V(b.x - Math.sin(i / 14 * Math.PI) * .185, b.y, 0)); void a; } add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 120, .0085, 8), neon, 0, 0, 0, crescent).castShadow = false; crescent.position.set(BIG, .86, BACK + .06); crescent.rotation.z = .35; scene.add(crescent); for (const y of [.12, -.12]) rod(V(BIG - .08, .86 + y, BACK), V(BIG - .08, .86 + y, BACK + .055), .005, M.iron, scene); }
const CLOCK = V(1.72, .86, BACK + .03), hands = []; add(new THREE.CylinderGeometry(.17, .17, .04, 44), enamel, CLOCK.x, CLOCK.y, CLOCK.z, scene).rotation.x = Math.PI / 2; add(new THREE.TorusGeometry(.17, .013, 10, 48), strip, CLOCK.x, CLOCK.y, CLOCK.z + .02, scene); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, m = box(.007, i % 3 ? .018 : .032, .004, dark, CLOCK.x + Math.sin(a) * .138, CLOCK.y + Math.cos(a) * .138, CLOCK.z + .022, .001, scene); m.rotation.z = -a; } // 진짜 시각을 가리킨다
for (const [l, w] of [[.08, .011], [.122, .007]]) { const g = new THREE.BoxGeometry(w, l, .004); g.translate(0, l * .42, 0); const m = add(g, dark, CLOCK.x, CLOCK.y, CLOCK.z + .027 + hands.length * .005, scene); hands.push(m); }
box(1.5, .028, .2, M.wood, -1.85, .68, BACK + .11, .005, scene); for (const x of [-2.45, -1.25]) rod(V(x, .66, BACK + .01), V(x, .66, BACK + .19), .008, M.iron, scene);
[['#c9543c', .2], ['#e3d9c4', .24], ['#2d6f8a', .19], ['#e0a93e', .22], ['#e3d9c4', .17], ['#5b8a62', .23], ['#c9543c', .16]].forEach(([c, h], i) => { const x = -2.48 + i * .2, m = std({ color: c, roughness: .35 }); lathe([[.001, 0], [.05, 0], [.053, .012], [.053, h * .62], [.036, h * .82], [.019, h * .86], [.019, h], [.001, h]], m, x, .695, BACK + .11, scene); box(.062, h * .3, .003, enamel, x, .695 + h * .36, BACK + .164, .001, scene); });

/* ---------- 접는 탁자, 수건, 바구니 ---------- */
const TX = -1.6, TZ = -1.1, TY = LOW + .74; box(1.5, .045, .6, std({ color: '#d8d6ce', roughness: .4 }), TX, TY - .022, TZ, .012, scene); for (const x of [-.66, .66]) for (const z of [-.23, .23]) rod(V(TX + x, LOW, TZ + z), V(TX + x, TY - .04, TZ + z), .016, chrome, scene); for (const x of [-.66, .66]) rod(V(TX + x, LOW + .14, TZ - .23), V(TX + x, LOW + .14, TZ + .23), .011, chrome, scene);
const TOWELS = ['#7fa3bd', '#e4d3bd', '#c98f7a', '#e9e4da', '#6d8f86'].map(cloth); const folded = (x, y, z, w, d, m, turn) => { for (let k = 0; k < 2; k++) { const t = box(w, .03, d, m, x, y + .016 + k * .028, z, .014, scene); t.rotation.y = turn + (rnd() - .5) * .03; } const e = add(new THREE.CylinderGeometry(.029, .029, w * .98, 14), m, x, y + .03, z + d / 2 - .008, scene); e.rotation.set(0, turn, Math.PI / 2); };
for (let i = 0; i < 5; i++) folded(TX - .32, TY + i * .058, TZ + .02, .38 - i * .008, .28, TOWELS[i], (rnd() - .5) * .09); for (let i = 0; i < 3; i++) folded(TX + .02 + .0, TY + i * .058, TZ - .06, .26, .24, TOWELS[(i * 2 + 1) % 5], .1 + (rnd() - .5) * .1);
{ const straw = std({ color: '#b98a55', roughness: .85 }), x = TX + .46, z = TZ + .02; for (let i = 0; i < 8; i++) { const r = .165 + i * .009, m = add(new THREE.TorusGeometry(r, .0145, 8, 44), i === 7 ? std({ color: '#8d6238', roughness: .8 }) : straw, x, TY + .018 + i * .027, z, scene); m.rotation.x = Math.PI / 2; } add(new THREE.CylinderGeometry(.21, .16, .19, 32, 1, true), straw, x, TY + .1, z, scene); for (let i = 0; i < 7; i++) { const a = i * 2.4, r = i ? .1 : 0, g = mesh(blend([ball(0, 0, 0, .1, .062, .085), ball(.05, .02, .03, .06, .04, .07)], .04), [-.14, -.09, -.13], [.15, .1, .14], .013); const m = add(g, TOWELS[(i * 3) % 5], x + Math.cos(a) * r, TY + .215 + (i % 3) * .018, z + Math.sin(a) * r, scene); m.rotation.set(rnd() * .6, a, rnd() * .5); } }
await breathe();

/* ---------- 긴 의자와 졸고 있는 사람 (세탁기 쪽을 보고 앉아 있다) ---------- */
const BX = 1.12, BZ = -1.42, SEAT = LOW + .45; for (const z of [-.13, 0, .13]) box(1.9, .034, .115, M.wood, BX, SEAT - .017, BZ + z, .01, scene); for (const x of [-.78, .78]) { box(.05, .4, .34, M.iron, BX + x, LOW + .21, BZ, .01, scene); }
const PX = .66, body = new THREE.Group(), headTurn = new THREE.Group(); body.position.set(PX, SEAT, BZ); scene.add(body); {
  const knit = cloth('#c98a1e'), denim = cloth('#2e3d5c'), hair = std({ ...weave, color: '#1d1512', roughness: .62 }), skin = std({ color: '#c58a68', roughness: .6 }), both = f => [f(1), f(-1)];
  const fold = (f, k) => (x, y, z) => f(x, y, z) + (Math.sin(y * 34 + Math.sin(x * 14) * 1.3) * .0014 + Math.sin((x * 1.5 + y) * 19 + z * 9) * .0008) * k;
  add(mesh(fold(blend([limb(0, .11, .01, 0, .3, 0, .152, .142, 1), limb(0, .3, 0, 0, .44, -.03, .142, .1), ...both(s => limb(s * .05, .455, -.03, s * .165, .43, -.03, .064, .068)), ...both(s => limb(s * .18, .42, -.03, s * .245, .2, -.06, .064, .053)), ...both(s => limb(s * .245, .2, -.06, s * .09, .13, -.3, .053, .042)), ball(0, .055, .012, .17, .05, .15), limb(-.06, .5, .035, .06, .5, .035, .045, .045), ball(0, .455, .075, .1, .07, .04)], .055), 1), [-.36, -.04, -.4], [.36, .6, .22], .0135), knit, 0, 0, 0, body);
  add(mesh(fold(blend([ball(0, .05, -.01, .165, .07, .14), ...both(s => limb(s * .085, .055, -.02, s * .1, .05, -.42, .08, .062)), ...both(s => limb(s * .1, .05, -.42, s * .1, -.36, -.4, .06, .048))], .04), .8), [-.24, -.44, -.52], [.24, .16, .17], .015), denim, 0, 0, 0, body); for (const s of [-1, 1]) box(.085, .06, .22, enamel, s * .1, -.42, -.44, .025, body); for (const s of [-1, 1]) add(new THREE.SphereGeometry(.04, 16, 12), skin, s * .07, .125, -.325, body);
  add(new THREE.CylinderGeometry(.043, .05, .12, 20), skin, 0, .52, -.03, body); headTurn.position.set(0, .545, -.03); body.add(headTurn);
  add(mesh(blend([ball(0, .105, -.012, .087, .108, .098)], .02), [-.12, -.03, -.13], [.12, .24, .11], .014), skin, 0, 0, 0, headTurn); add(mesh((f => (x, y, z) => f(x, y, z) + Math.sin(Math.atan2(x, z) * 34 + y * 20) * .0016)(blend([ball(0, .13, .012, .108, .112, .11), limb(-.05, .06, .045, .05, .06, .045, .062, .062), ball(0, .235, .035, .042, .036, .042)], .03)), [-.14, -.03, -.12], [.14, .3, .16], .0115), hair, 0, 0, 0, headTurn);
  const band = add(new THREE.TorusGeometry(.12, .0085, 8, 32, Math.PI), std({ color: '#b8382c', roughness: .35 }), 0, .125, .004, headTurn); band.scale.y = 1.06; for (const s of [-1, 1]) { const c = add(new THREE.CylinderGeometry(.038, .038, .032, 24), band.material, s * .118, .112, .0, headTurn); c.rotation.z = Math.PI / 2; } // 헤드폰
}
// 의자 옆의 젖은 우산과 화분
{ const x = 2.02, z = BZ + .02, m = std({ color: '#1f4a86', roughness: .5 }); const u = new THREE.Group(); u.position.set(x, LOW, z); u.rotation.z = -.13; scene.add(u); add(new THREE.ConeGeometry(.055, .62, 12), m, 0, .38, 0, u).rotation.x = Math.PI; rod(V(0, .02, 0), V(0, .86, 0), .007, chrome, u); tube([V(0, .84, 0), V(0, .92, 0), V(.035, .95, 0), V(.07, .92, 0), V(.07, .88, 0)], .011, M.wood, u, 20, 8); const p = add(new THREE.CircleGeometry(.17, 32), std({ color: '#66757a', roughness: .03, transparent: true, opacity: .55 }), x + .03, LOW + .004, z + .05, scene); p.rotation.x = -Math.PI / 2; p.scale.x = 1.4; p.castShadow = false; }
{ const x = 2.62, z = -.85, leaf = std({ color: '#2f6a45', roughness: .45 }); lathe([[.001, 0], [.12, 0], [.14, .02], [.17, .27], [.175, .3], [.155, .3], [.001, .27]], std({ color: '#d8d2c4', roughness: .3 }), x, LOW, z, scene); for (let i = 0; i < 15; i++) { const a = i * 2.4, l = .5 + rnd() * .42, g = new THREE.ConeGeometry(.034, l, 5, 5), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const y = p.getY(k) / l + .5; p.setZ(k, p.getZ(k) * .28 + y * y * .12); } g.computeVertexNormals(); g.translate(0, l / 2, 0); const m = add(g, leaf, x + Math.cos(a) * .06, LOW + .27, z + Math.sin(a) * .06, scene); m.rotation.y = -a + 1.57; } }
box(.09, .13, .012, enamel, HW - .01, -.25, -.75, .004, scene).rotation.y = Math.PI / 2;

/* ---------- 조명 ---------- */
const point = (color, x, y, z, reach) => { const l = new THREE.PointLight(color, 0, reach, 1.5); l.position.set(x, y, z); scene.add(l); return l; };
const bulb = point('#eef7ff', .1, TOP - .16, -1.45, 9); bulb.castShadow = true; bulb.shadow.mapSize.set(1024, 1024); bulb.shadow.bias = -.002; bulb.shadow.normalBias = .02; bulb.shadow.radius = 7; bulb.shadow.camera.near = .06;
const sides = [-2.05, 2.2].map(x => point('#e6f3ff', x, TOP - .2, -1.4, 6)), moonLight = point('#a9c4ff', MOON.x, MOON.y + .05, FACE + .42, 6), neonLight = point('#a9c4ff', BIG, .84, BACK + .35, 2.6), dusk = point('#ffc58f', -1.6, .9, .2, 4);

/* ---------- 비눗방울 ---------- */
const COUNT = 84, foamGeo = new THREE.InstancedBufferGeometry(); { const p = new THREE.PlaneGeometry(2, 2); foamGeo.index = p.index; foamGeo.attributes.position = p.attributes.position; foamGeo.instanceCount = COUNT; }
const from = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 4).fill(-99), 4), kind = new THREE.InstancedBufferAttribute(Float32Array.from({ length: COUNT * 4 }, rnd), 4); foamGeo.setAttribute('from', from); foamGeo.setAttribute('kind', kind);
const bubbleMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { time: clock, lit: drumMat.uniforms.lit, moonlight: drumMat.uniforms.moonlight }, vertexShader: `attribute vec4 from,kind; uniform float time; varying vec2 q; varying float age,seed; void main(){ q=position.xy; seed=kind.w; float life=5.+kind.x*5.,t=time-from.w; age=t/life; if(age<0.||age>1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
 float go=1.-exp(-t*1.1); vec3 p=from.xyz+vec3((kind.x-.5)*1.5*go+.10*sin(t*1.1+kind.y*9.),(kind.y-.2)*.55*go+t*(.05+.07*kind.z),(kind.z*.9)*go+.07*cos(t*.9+kind.x*9.)); p.z=min(p.z,-.30); p.y=min(p.y,1.22); float r=(.016+.046*kind.y*kind.y)*smoothstep(0.,.5,t)*(1.+.35*smoothstep(.985,1.,age)); vec4 v=viewMatrix*vec4(p,1.); v.xy+=position.xy*r*vec2(1.+.05*sin(t*5.+kind.x*7.),1.-.05*sin(t*5.+kind.x*7.)); gl_Position=projectionMatrix*v; }`,
  fragmentShader: `varying vec2 q; varying float age,seed; uniform float lit,moonlight,time; void main(){ float r2=dot(q,q); if(r2>1.) discard; float z=sqrt(1.-r2),rim=pow(1.-z,2.2); float film=q.y*2.2+seed*6.+.6*sin(q.x*3.+time*.8); vec3 hue=.5+.5*cos(6.2832*(film*.35+vec3(0.,.33,.67))); vec3 l=mix(vec3(.62,.76,1.)*moonlight*1.5,vec3(.95,1.,1.05),lit)+.03; float glint=smoothstep(.16,.05,length(q-vec2(-.42,.48)))+.5*smoothstep(.10,.03,length(q-vec2(.45,-.48))); float a=smoothstep(1.,.97,age); gl_FragColor=vec4(l*(hue*rim*.62+rim*.18+glint*.9)*a,rim*.16*a); }` });
const bubbles = new THREE.Mesh(foamGeo, bubbleMat); bubbles.frustumCulled = false; bubbles.renderOrder = 3; scene.add(bubbles); let next = 0;
const blow = (at, n, spread = .1) => { for (let i = 0; i < n; i++) { const k = next++ % COUNT; from.setXYZW(k, at.x + (Math.random() - .5) * spread * 2, at.y + (Math.random() - .5) * spread * 2, at.z, clock.value + Math.random() * .9); kind.setXYZW(k, Math.random(), Math.random(), Math.random(), Math.random()); } from.needsUpdate = kind.needsUpdate = true; };

fuse(body, [headTurn]); fuse(headTurn); fuse(scene, [body, drumMesh, leds, bubbles, ...hands, crescent]);

/* ---------- 가게 앞면 ---------- */
const street = new THREE.Scene(), out = (g, m, x, y, z) => add(g, m, x, y, z, street), slab = (w, h, d, m, x, y, z, r = .01) => box(w, h, d, m, x, y, z, r, street); street.environment = outer.environment; street.environmentIntensity = .55; const FZ = -.12;
const alloy = std({ color: '#aab2b4', roughness: .35, metalness: .55 }), awning = std({ color: '#1f5a5c', roughness: .4 }), base = std({ ...tiles(8, .5, [.55, .95, .92], 6) });
for (const s of [-1, 1]) { slab(.06, H, .09, alloy, s * (W / 2 - .03), 0, FZ); slab(W, .06, .09, alloy, 0, s * (H / 2 - .03), FZ); } for (const x of [-W / 6, W / 6]) slab(.045, H, .06, alloy, x, 0, FZ);
{ const s = new THREE.Shape(); s.moveTo(-9, -1.55); s.lineTo(9, -1.55); s.lineTo(9, 7); s.lineTo(-9, 7); const h = new THREE.Path(); h.moveTo(-W / 2, -H / 2); h.lineTo(-W / 2, H / 2); h.lineTo(W / 2, H / 2); h.lineTo(W / 2, -H / 2); s.holes.push(h); out(new THREE.ExtrudeGeometry(s, { depth: .2, bevelEnabled: false }), outer.mortar, 0, 0, -.218); }
slab(5.9, .06, .62, awning, 0, 1.23, .28); slab(5.8, .4, .16, awning, 0, -1.35, .08, .012); { const g = new THREE.PlaneGeometry(5.8, .4), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) * 4.35, u.getY(i) * .3); out(g, base, 0, -1.35, .162); }
const signMat = new THREE.MeshBasicMaterial({ color: '#fff' }); { const c = document.createElement('canvas'); c.width = 1536; c.height = 168; const g = c.getContext('2d'); g.fillStyle = '#0d5563'; g.fillRect(0, 0, 1536, 168); const f = g.createLinearGradient(0, 0, 0, 168); f.addColorStop(0, '#0004'); f.addColorStop(.35, '#0000'); f.addColorStop(1, '#0005'); g.fillStyle = f; g.fillRect(0, 0, 1536, 168); g.fillStyle = '#f4fffa'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 111px "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif'; g.fillText('달빛 빨래방', 768, 89); signMat.map = new THREE.CanvasTexture(c); signMat.map.colorSpace = THREE.SRGBColorSpace; signMat.map.anisotropy = 8; const m = out(new THREE.PlaneGeometry(5.7, .62), signMat, 0, 1.53, .32); m.castShadow = false; slab(5.76, .68, .26, awning, 0, 1.53, .185, .015); }
{ const g = new THREE.PlaneGeometry(18, 2), w = out(g, outer.stone, 0, -1.435, 1); w.rotation.x = -Math.PI / 2; slab(18, .13, .16, outer.stone, 0, -1.49, 1.95, .02); }
{ const g = new THREE.PlaneGeometry(18, 9), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) * 9, u.getY(i) * 4.5); const w = out(g, std({ ...surface(256, 2.4, (x, y) => noise(x, y, 70, 5) * .7 + noise(x, y, 9, 2) * .5, (x, y, h) => { const wet = noise(x, y, 4, 8), t = .035 + h * .035; return [t, t * 1.05, t * 1.2, .36 + h * .4 + wet * .3]; }) }), 0, -1.62, 6.4); w.rotation.x = -Math.PI / 2; } // 젖은 찻길
// 자전거: 전경에서 가게 왼쪽에 기대어 있던 것
{ const tire = std({ color: '#15171a', roughness: .8 }), paint = std({ color: '#24598a', roughness: .35, metalness: .3 }), y = -1.435 + .33, z = .55, A = -3.95, B = -2.9; for (const x of [A, B]) { out(new THREE.TorusGeometry(.32, .017, 8, 44), tire, x, y, z); out(new THREE.TorusGeometry(.3, .007, 6, 44), chrome, x, y, z); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI; rod(V(x + Math.cos(a) * .3, y + Math.sin(a) * .3, z), V(x - Math.cos(a) * .3, y - Math.sin(a) * .3, z), .0016, chrome, street); } }
  const S = V(A + .38, y + .5, z), P = V(A + .45, y - .02, z), F = V(B - .16, y + .52, z); for (const [a, b] of [[V(A, y, z), P], [V(A, y, z), S], [S, P], [P, F], [S, F], [F, V(B, y, z)]]) rod(a, b, .015, paint, street); rod(F, V(F.x - .03, F.y + .16, z), .012, chrome, street); tube([V(F.x - .16, F.y + .2, z - .2), V(F.x - .02, F.y + .17, z - .1), V(F.x - .02, F.y + .17, z + .1), V(F.x - .16, F.y + .2, z + .2)], .011, chrome, street, 20, 8); slab(.26, .05, .13, tire, S.x - .02, S.y + .08, z, .024); slab(.38, .24, .3, std({ color: '#5a4632', roughness: .85 }), B + .08, y + .56, z, .02); }
fuse(street);
const lampLight = new THREE.SpotLight('#ffc58f', 130, 16, .8, .7, 1.8); lampLight.position.set(-3.6, 5.2, 2.6); lampLight.target.position.set(-.6, -.2, 0); const moonlit = new THREE.DirectionalLight('#6f94d8', .5); moonlit.position.set(3, 4, 3.5); const shopGlow = new THREE.SpotLight('#dff2ff', 0, 7, .85, .9, 1.2); shopGlow.position.set(0, .9, .1); shopGlow.target.position.set(0, -1.6, 1.9); const signGlow = [-1.8, 0, 1.8].map(x => { const l = new THREE.PointLight('#8fe8ee', 1.1, 2.2, 1.5); l.position.set(x, 1.62, .75); return l; }); street.add(lampLight, lampLight.target, moonlit, shopGlow, shopGlow.target, ...signGlow, moreRain());
let bricks;
const front = { w: W, h: H, scene: street, high: 3.3, wide: [2.95, 6], level: .3, sparse: .5, near: [-.12, -.42], ink: [1152, 452], pen: .8, foggy: .42, inner: V(.75, .9, 1), streetAt: V(-3.25, 7.15, 2.5),
  resize(w, h) { bricks = layBricks(street, bricks, w, h, [[-W / 2 - .012, W / 2 + .012, -H / 2 - .02, H / 2 + .02], [-2.88, 2.88, 1.19, 1.87], [-2.9, 2.9, -1.6, -1.15]], [], -1.45); },
  update(lit) { shopGlow.intensity = 26 * lit + 1.2; signMat.color.setScalar(1.9); } };

/* ---------- 움직임 ---------- */
const state = { lamp: true, wake: -99, knock: -99 }, tint = V(.7, .88, 1), haze = V(0, 0, 0), cool = V(.62, .74, 1), day = V(.72, .88, 1), hit = V(0, 0, 0), air = new THREE.Plane(V(0, 0, 1), .75), color = new THREE.Color(); let level = 1, hushed = null, moon = 0, drip = 0, last = 0, minute = -1, churn = 0;
const ease01 = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
export function createRoom(sound) {
  const NOTES = [392, 494, 587, 659, 784, 988], chime = (n, delay = 0, gain = .02) => { sound.tone(NOTES[n % 6], { gain, attack: .02, decay: 2, delay }); sound.tone(NOTES[n % 6] * 2.005, { gain: gain * .3, attack: .01, decay: 1, delay }); };
  const toggle = i => { const d = drums[i]; d.on = !d.on; sound.tick(d.on); sound.tone(d.on ? 880 : 660, { gain: .02, attack: .004, decay: .12 }); sound.tone(d.on ? 1175 : 440, { gain: .02, attack: .004, decay: .2, delay: .13 }); if (d.on) { sound.puff(260, { gain: .07, decay: .5, q: .7, delay: .3 }); blow(V(d.x, d.y + .1, FACE + .15), 3); } };
  const small = drums.map((d, i) => i).filter(i => !drums[i].moon); let turn = 0;
  return {
    scene, state, bulb, front, probeAt: V(0, -.1, -1.35), hidden: [bubbles, drumMesh, leds], bulbAt: haze, tint, steaming: true, fog: 150, drums,
    get lamp() { return level; }, get haze() { return level * .9 + moon * .8; }, get moon() { return moon; },
    zones: [['lamp', 0, TOP - .06, -1.5, 2.9, .1, .2], ['sleeper', PX, SEAT + .36, BZ, .24, .38, .2], ['moon', BIG, moonAt.cy, FACE - .3, .36, .9, .32], ...small.map(i => [`w${i}`, drums[i].x, drums[i].cy, FACE - .3, .36, .45, .32])],
    labels: { lamp: '전등 켜고 끄기', washer: '세탁기 돌리기', moon: '큰 세탁기 두드리기', sleeper: '졸고 있는 사람 깨우기' },
    acts: {
      lamp() { state.lamp = !state.lamp; sound.tick(state.lamp); if (!state.lamp) { [0, 2, 3, 5].forEach((n, i) => chime(n, .5 + i * .3, .016)); blow(V(MOON.x, MOON.y + .2, FACE + .2), 9, .2); } },
      washer() { toggle(small[turn++ * 5 % small.length]); },
      moon() { state.knock = clock.value; sound.puff(190, { gain: .13, decay: .1, q: 2 }); sound.puff(190, { gain: .1, decay: .1, q: 2, delay: .16 }); [5, 3, 4, 2].forEach((n, i) => chime(n, .3 + i * .16, .016)); blow(V(MOON.x, MOON.y, FACE + .18), 20, .22); },
      sleeper() { state.wake = clock.value; sound.puff(900, { gain: .03, decay: .16, q: .8 }); sound.tone(300, { type: 'triangle', gain: .014, attack: .04, decay: .16, to: 380, delay: .12 }); },
      ...Object.fromEntries(small.map(i => [`w${i}`, () => toggle(i)])),
    },
    // 빈 곳을 누르면 그 자리에서 비눗방울이 난다
    anywhere(ray) { if (!ray.intersectPlane(air, hit)) return; blow(hit, 5, .07); chime(Math.floor((hit.y + 1.2) * 2.6) + 6, 0, .012); sound.puff(1900, { gain: .012, decay: .06, q: 1 }); },
    leave() {},
    // 통 안에서 물과 빨래가 철썩이는 소리
    simmer() { churn++; const busy = drums.filter(d => d.speed > .5).length / drums.length; if (busy < .05) return; const beat = Math.sin(churn * .52); if (beat > .2) sound.puff(210 + Math.random() * 120, { gain: .016 * busy * beat + .003, decay: .22, q: .6 }); if (Math.random() < .3 * busy) sound.puff(620 + Math.random() * 500, { gain: .006, decay: .12, q: .8 }); },
    update(time, ease, dt) {
      if (hushed !== !state.lamp) sound.dark = hushed = !state.lamp;
      level += ((state.lamp ? 1 : 0) - level) * ease(state.lamp ? 10 : 14); moon += ((state.lamp ? 0 : 1) - moon) * ease(state.lamp ? 5 : 1.1); const waking = state.lamp && level < .93 ? (Math.sin(time * 61) > -.2 ? 1 : .25) : 1, on = level * waking, breath = .92 + .08 * Math.sin(time * .8), knock = Math.exp(-Math.max(0, time - state.knock) * .9) * (time >= state.knock ? 1 : 0);
      bulb.intensity = 8 * on; sides.forEach(l => { l.intensity = 5.6 * on; }); tubeMat.color.setRGB(7.2, 8, 8.4).multiplyScalar(on).addScalar(.02); moonLight.intensity = (moon * 6.2 + knock * (1.2 + moon * 3)) * breath; neon.color.setRGB(2.6, 3.2, 4.6).multiplyScalar(.55 + moon * .45); neonLight.intensity = .5 + moon * .6; dusk.intensity = .3 + on * 3.2; dusk.color.setRGB(1, .8 + on * .16, .56 + on * .42);
      drumMat.uniforms.lit.value = on; drumMat.uniforms.moonlight.value = Math.min(1.5, moon * breath + knock * .5); tint.lerpVectors(day, cool, moon); haze.set(MOON.x * moon, .75 + (MOON.y - .75) * moon, -1.5 + (FACE + .5 + 1.5) * moon);
      drums.forEach((d, i) => { d.speed += ((d.on ? 1 : 0) - d.speed) * ease(d.on ? 1.4 : .9); d.spin += dt * d.speed * (d.moon ? .55 + knock * 3 : 3.1 + (i % 4) * .28); turning.setXYZ(i, d.spin, d.speed, i * .137 + .11); const blink = d.on ? 1 : .35 + .35 * Math.sin(time * 2 + i); leds.setColorAt(i, d.moon ? color.setRGB(1.6, 2.1, 3.2) : d.on ? color.setRGB(.5, 3.2, 1.2) : color.setRGB(3.2 * blink, 1.4 * blink, .2)); }); turning.needsUpdate = true; leds.instanceColor.needsUpdate = true;
      // 고개를 떨구며 졸다가 퍼뜩 든다. 깨우면 두리번거린다
      const c = time % 9, doze = ease01(c / 5.2) - ease01((c - 5.6) / .28), s = time - state.wake, up = s >= 0 && s < 6 ? ease01(s / .2) * (1 - ease01((s - 4.4) / 1.6)) : 0; headTurn.rotation.x = -.12 - doze * .42 * (1 - up) + up * .16 - Math.sin(Math.min(1, Math.max(0, s / .35)) * Math.PI) * .12 * (s < .35 && s > 0 ? 1 : 0); headTurn.rotation.y = up * (Math.sin(Math.min(s, 5) * 1.5) * .95); headTurn.rotation.z = doze * .14 * (1 - up); const breathing = 1 + Math.sin(time * 1.35) * .008; body.scale.set(breathing, 1 + Math.sin(time * 1.35) * .006, breathing); if ((last += dt) > (moon > .1 || up ? .066 : .25)) { last = 0; bulb.shadow.needsUpdate = on > .02; }
      if ((drip += dt) > (moon > .5 ? .55 : 2.6)) { drip = 0; blow(V(MOON.x + (Math.random() - .5) * .4, MOON.y + .25, FACE + .15), 1); }
      const now = new Date(), m = now.getHours() * 60 + now.getMinutes(); if (m !== minute) { minute = m; hands[0].rotation.z = -m / 720 * TAU; hands[1].rotation.z = -m / 60 * TAU; }
    },
  };
}
