// 비 오는 밤의 골목: 벽돌 빌라, 옥탑, 1층 빨래방, 전봇대, 이웃 건물, 젖은 바닥. 앞벽이 z = 0이고 부엌 창문이 원점이다.
import * as THREE from 'three';
import { catHead, catSkin } from './cat3d.js';
import { createMover } from './catrig.js';
import { Bag } from './bag.js';
import { STEMS } from './ivy.js';
import { LIGHT, createRoom, resident } from './rooms.js';
import { NOISE, SCATTER, V, VERT, breathe, camera, clock, onSize, pass, random, renderer, rtImage, small, view, weather } from './stage.js';
import { fbm, noise, surface } from './surfaces.js';

const GROUND = -7.5, LEFT = -5.7, RIGHT = 8.1, ROOF = 4.75, rnd = random(5);
export const LAMP = V(-5.35, 1.2, 2.5);
export const WINDOWS = [
  { id: 'kitchen', label: '부엌', x: 0, y: 0, w: 1.9, h: 1.3, enter: true },
  { id: 'plants', label: '식물이 가득한 방', x: -3.6, y: 3, w: 1.9, h: 1.3, enter: true },
  { id: 'desk', label: '책 읽는 방', x: 0, y: 3, w: 1.9, h: 1.3 },
  { id: 'space', label: '우주를 꿈꾸는 방', x: 6.15, y: 3, w: 1.9, h: 1.3 },
  { id: 'tv', label: '텔레비전 보는 방', x: -3.6, y: 0, w: 1.9, h: 1.3 },
  { id: 'piano', label: '피아노 치는 방', x: 6.15, y: 0, w: 1.9, h: 1.3, balcony: true },
  { id: 'birthday', label: '생일 파티 하는 방', x: -3.6, y: -3, w: 1.9, h: 1.3, grille: true },
  { id: 'dancer', label: '커튼 뒤에서 춤추는 방', x: 0, y: -3, w: 1.9, h: 1.3, grille: true },
  { id: 'aquarium', label: '물고기가 사는 방', x: 6.15, y: -3, w: 1.9, h: 1.3 },
  { id: 'attic', label: '기타 치는 옥탑방', x: 5.35, y: ROOF + 1.35, z: -1.1, w: 1.5, h: 1.1 },
  { id: 'stairs', label: '계단', x: 3.05, y: 0, w: 1, h: 4, holes: [[0, 1.5, .95, 1.15], [0, -1.5, .95, 1.15]] },
  { id: 'laundry', label: '빨래방', x: -2.1, y: -5.95, w: 5.6, h: 2.2, enter: true },
];
const holes = w => (w.holes || [[0, 0, w.w, w.h]]).map(([a, b, c, d]) => ({ x: w.x + a, y: w.y + b, z: w.z || 0, w: c, h: d }));

/* ---------- 재질: 도시 전체가 셰이더 하나를 함께 쓴다 ---------- */
// 무늬: 1 벽돌, 2 콘크리트, 3 셔터, 4 먼 창문, 5 자판기, 6 타일, 7 우윳빛 유리, 8 흔들리는 잎
const GLOWS = 18, glowP = Array.from({ length: GLOWS }, () => V(0, 0, 0)), glowC = Array.from({ length: GLOWS }, () => new THREE.Color(0, 0, 0));
// wave: 옥상에서 번져 나간 불빛의 반지름, waveOn: 그 불빛이 남아 있는 정도, clear: 하늘이 갠 정도
const shared = { ...weather, wave: { value: 0 }, waveOn: { value: 0 }, waveP: { value: V(5.2, ROOF + 2.9, -.75) }, clear: { value: 0 }, moon: { value: V(-.15, .47, -1).normalize() }, meteor: { value: -9 }, time: clock, glowP: { value: glowP }, glowC: { value: glowC }, lampP: { value: LAMP }, lampC: { value: new THREE.Color('#ffb066') }, lampOn: { value: 1 }, flash: { value: 0 }, lampVP: { value: new THREE.Matrix4() }, tShadow: { value: null }, tRelief: { value: null }, tBrick: { value: null }, tBrickN: { value: null } };
const AREA = { x: -9, y: GROUND, w: 21, h: 16 }; // 벽 요철을 담는 범위
// clear: 옥상에 오르면 언덕의 집들과 전깃줄(p 10)을 시야 아래로 낮춰 하늘을 튼다
const cityVertex = `attribute vec4 prop; uniform float time,wind,clear; varying vec3 vP,vN,vC; varying vec4 vK; varying vec2 vT;
void main(){ vec3 q=position; if(prop.z>9.5) q.y-=clear*5.; else if(prop.z>8.5){ float ph=time*2.1+q.x*2.3,k=prop.w*prop.w; q.z+=k*((.04+.22*wind)*sin(ph)+.05*wind*sin(ph*2.7+q.x*9.)+.3*wind); q.x+=k*wind*(.34+.07*sin(ph*1.4)); q.y+=k*wind*.13; } else if(prop.z>7.5){ float ph=q.x*7.+q.y*13.; q.xz+=prop.w*(vec2(sin(time*1.3+ph),cos(time*1.7+ph))*(.012+.03*wind)+wind*vec2(.05+.035*sin(time*5.+ph),.02*sin(time*6.3+ph)))+prop.w*sin(fract(time*.4+ph)*40.)*exp(-fract(time*.4+ph)*14.)*.02; }
 vec4 w=modelMatrix*vec4(q,1.); if(w.z<-20.) w.y-=clear*(9.+max(0.,-w.z-22.)*.47*(.62+.38*cos(w.x*.032+.5))); vP=w.xyz;
 vN=mat3(modelMatrix)*normal; vC=color; vK=prop; vT=uv; gl_Position=projectionMatrix*viewMatrix*w; }`;
const cityFragment = `varying vec3 vP,vN,vC; varying vec4 vK; varying vec2 vT;
uniform sampler2D tShadow,tRelief,tBrick,tBrickN; uniform mat4 lampVP; uniform vec3 lampP,lampC,glowP[${GLOWS}],glowC[${GLOWS}]; uniform float lampOn,flash,time,wave,waveOn,clear; uniform vec3 waveP,moon;
${NOISE}${LIGHT}
void main(){ vec3 N=normalize(vN),W=normalize(cameraPosition-vP),c=vC; if(dot(N,W)<0.) N=-N; float rough=vK.x,e=vK.y,metal=0.; int p=int(vK.z+.5); if(p<8) metal=min(vK.w,1.);
 vec2 wall=vec2(abs(N.x)>.7?vP.z:vP.x,vP.y); float big=vn(vP.xy*.42+vP.z),streak=vn(vec2((vP.x+vP.z)*1.9,vP.y*.13));
 if(p==1){ vec2 uv=wall/vec2(1.824,1.944); float row=floor(wall.y/.081+.5); vec3 id=h3(vec2(floor(wall.x/.228-mod(row,2.)*.5+.5),row)); c*=texture2D(tBrick,uv).rgb*(.72+.5*big)*(id.x<.13?vec3(.5,.52,.58):vec3(.8,.78,.76)+.42*id.yzz); vec3 n=texture2D(tBrickN,uv).xyz*2.-1.; N=normalize(N+(abs(N.x)>.7?vec3(0.,n.y,n.x):vec3(n.xy,0.))*.9); rough=.8; }
 if(p==2){ c*=.62+.5*vn(vP.xy*3.+vP.z*2.)*.7+.25*vn(vP.xy*19.); c*=mix(.55,1.,smoothstep(.25,.6,streak)); }
 if(p==3){ float s=vP.y*11.; N=normalize(N+vec3(0.,cos(s*6.283)*.7,0.)); c*=.6+.4*smoothstep(.0,.25,fract(s))*(.8+.4*big); }
 if(p==6){ vec2 q=wall*vec2(9.,9.); c*=(.7+.45*h3(floor(q)).x)*(1.-.4*smoothstep(.4,.47,max(abs(fract(q.x)-.5),abs(fract(q.y)-.5)))); }
 float wetness=smoothstep(.62,.3,streak)*step(.3,rough)*(p>7?0.:1.); c*=1.-wetness*.4; rough=mix(rough,.3,wetness*.7);
 vec2 ruv=(vP.xy-vec2(${AREA.x.toFixed(1)},${AREA.y.toFixed(1)}))/vec2(${AREA.w.toFixed(1)},${AREA.h.toFixed(1)}); float ao=1.;
 if(vP.z<1.5&&vP.z>-1.6&&ruv.x>0.&&ruv.x<1.&&ruv.y<1.){ float a=textureLod(tRelief,ruv+vec2(0.,.004),2.5).r-8.-vP.z,b=textureLod(tRelief,ruv+vec2(0.,.015),4.2).r-8.-vP.z; ao=1.-.55*smoothstep(.0,.16,a)-.35*smoothstep(.03,.35,b); }
 vec4 s=lampVP*vec4(vP+N*.03,1.); vec3 sc=s.xyz/s.w*.5+.5; float lit=0.; if(s.w>0.){ for(int i=0;i<4;i++){ vec2 o=(vec2(i&1,i>>1)-.5)*.0011; lit+=step(sc.z-.00012,texture2D(tShadow,sc.xy+o).r)*.25; } lit*=smoothstep(.5,.36,length(sc.xy-.5)); }
 vec3 o=shine(vP,N,W,lampP,lampC*lampOn*27.,c,rough,metal,0.)*lit;
 vec3 R=reflect(-W,N);
 for(int i=0;i<${GLOWS};i++){ vec3 d=glowP[i]-vP; float r2=dot(d,d); if(r2>30.) continue; d*=inversesqrt(r2); float k=max(0.,dot(N,d)*.8+.2),sp=max(0.,dot(R,d)); sp*=sp; sp*=sp; sp*=sp; o+=glowC[i]*(c*(1.-metal)*k+(.05+metal*c)*sp*(1.3-rough)*1.6)/(r2+.12)*(1.-r2/30.); }
 vec3 sky=vec3(.028,.042,.078)*(.75+.5*N.y)+vec3(.05,.032,.018)*max(0.,.4-N.y)*smoothstep(3.,-7.,vP.y); sky+=flash*vec3(.55,.68,1.)*max(0.,dot(N,normalize(vec3(.5,.6,.55))))*.75;
 o+=sky*ao*(c*(1.-metal)*2.2+(.04+metal*c)*(1.-rough)*2.*(1.+2.*pow(1.-max(0.,dot(N,W)),4.)));
 if(clear>.001){ vec3 high=normalize(moon+vec3(0.,.55,0.)); float edge=clamp(1.-dot(N,W),0.,1.); vec3 light=clear*vec3(.42,.55,.85)*(c*(1.-metal)*(.75*max(0.,dot(N,high))+.12)+(.05+.5*c)*edge*edge*edge*smoothstep(-.3,.6,dot(N,high))*1.3+pow(clamp(dot(R,moon),1e-4,1.),60.)*(1.-rough)*.9); if(light.x>=0.&&light.x<9.) o+=light; }
 o*=mix(.6,1.,ao);
 float far=distance(vP,waveP),lamps=0.; if(waveOn>.001){ float crest=exp(-pow((far-wave)*.55,2.)); o+=c*vec3(1.,.62,.3)*crest*waveOn*1.1; if(p==4){ vec3 k=h3(floor(vP.xy*1.1)+floor(vP.z)+5.); lamps=waveOn*smoothstep(wave,wave-1.5,far+k.x*3.); float unlit=step(e,.2); c=mix(c,mix(vec3(1.,.46,.14),vec3(1.,.74,.42),k.y),unlit*lamps*step(k.z,.88)); e+=lamps*(unlit*(.6+.9*k.y)+.25)+crest*waveOn*.8; } }
 if(p==4){ vec2 q=vT; vec3 k=h3(floor(vP.xy*1.7)+floor(vP.z)); float m=max(smoothstep(.03,.015,abs(q.x-.5)),max(step(.95,max(abs(q.x-.5),abs(q.y-.5))*2.),step(.94,abs(q.y-.5)*2.))); float cur=smoothstep(.02,.0,abs(q.x-.5)-.5+.32*k.x)*(.75+.25*sin(q.x*70.)); o=c*e*(.35+1.1*exp(-4.*length(q-vec2(.3+.4*k.y,.8)))+.25*q.y)*mix(1.,.55,1.-cur)*(1.-m)*(.75+.5*vn(q*vec2(6.,4.)+k.xy*30.)); }
 else if(p==5){ vec2 q=vT*vec2(6.,5.),f=fract(q)-.5; vec3 k=h3(floor(q)+3.); vec3 can=mix(mix(vec3(.9,.12,.08),vec3(.1,.35,.9),step(.35,k.x)),mix(vec3(.95,.7,.1),vec3(.15,.7,.35),step(.5,k.y)),step(.6,k.z)); float b=step(abs(f.x),.26)*step(abs(f.y+.05),.34); o=mix(vec3(.75,.9,1.),can*(1.1-.9*abs(f.x)*2.),b)*(1.-.85*step(.42,abs(f.y)))*e; }
 else if(p==7) o=c*e*(.45+.55*smoothstep(.9,.0,length(vT-vec2(.5,.75))))*(.9+.2*vn(vT*40.)); else o+=c*e;
 if(!(dot(o,o)<1e6)) o=vec3(0.); gl_FragColor=vec4(o,1.); }`; // 계산이 깨진 점 하나가 물에 비친 그림 전체를 꺼뜨리지 않게 막는다
const cityMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexColors: true, uniforms: shared, vertexShader: cityVertex, fragmentShader: cityFragment });

/* ---------- 벽돌 무늬: 다가갔을 때 보이는 진짜 벽돌과 같은 자리에 놓인다 ---------- */
function brickTextures() {
  const L = .215 / .228, H = .068 / .081, c = new THREE.Color();
  const cell = (u, v) => { const r = Math.floor(v * 24 + .5), s = u * 8 - (r & 1 ? .5 : 0), k = Math.floor(s + .5), dx = Math.abs(s - k) / (L / 2), dy = Math.abs(v * 24 - r) / (H / 2); return [((k % 8) + 8) % 8, r % 24, dx, dy]; };
  const s = surface(512, 2.2, (u, v) => { const [k, r, dx, dy] = cell(u, v), edge = Math.min(1, Math.max(0, (1 - dx) * 14)) * Math.min(1, Math.max(0, (1 - dy) * 5)), tilt = noise(k / 8, r / 24, 24, 3); return edge * (.62 + tilt * .22) + fbm(u, v, 24, 3, 1) * .3; }, (u, v, h) => {
    const [k, r, dx, dy] = cell(u, v), a = noise(k / 8, r / 24, 24, 7), b = noise(k / 8, r / 24, 24, 8), t = .72 + fbm(u, v, 20, 4, 9) * .5; if (dx > 1 || dy > 1) return [.27 * t, .25 * t, .23 * t, .9];
    c.setHSL(.028 + a * .022, b < .08 ? .16 : .3 + a * .14, b < .08 ? .2 : .29 + b * .1).convertLinearToSRGB(); c.convertSRGBToLinear(); return [c.r * 0 + Math.min(1, c.clone().convertLinearToSRGB().r * t), Math.min(1, c.clone().convertLinearToSRGB().g * t), Math.min(1, c.clone().convertLinearToSRGB().b * t), .8];
  });
  shared.tBrick.value = s.map; shared.tBrickN.value = s.normalMap; s.roughnessMap.dispose();
}

/* ---------- 빌라 ---------- */
const BRICK = { p: 1 }, STONE = { p: 2, r: .75 }, IRON = { r: .4, m: .3 }, FRAME = '#1d2b29', DARK = '#15171b', CEMENT = '#7d7a74';
function wallWithHoles(b, x0, y0, x1, y1, list, z = 0, depth = .32) {
  const s = new THREE.Shape([[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(p => new THREE.Vector2(...p)));
  for (const h of list) { const a = h.w / 2, c = h.h / 2; s.holes.push(new THREE.Path([[h.x - a, h.y - c], [h.x - a, h.y + c], [h.x + a, h.y + c], [h.x + a, h.y - c]].map(p => new THREE.Vector2(...p)))); }
  b.at(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }), 0, 0, z - depth, '#ffffff', BRICK);
}
function windowFrame(b, h, { panes = 2, sill = true, lintel = true, color = FRAME } = {}) {
  const { x, y, z, w, h: t } = h, f = z - .12, o = { r: .35, m: .2 };
  for (const s of [-1, 1]) { b.box(x + s * (w / 2 - .03), y, f, .06, t, .09, color, o); b.box(x, y + s * (t / 2 - .03), f, w, .06, .09, color, o); }
  for (let i = 1; i < panes; i++) b.box(x - w / 2 + w * i / panes, y, f, .045, t, .06, color, o);
  if (sill) b.box(x, y - t / 2 - .04, z + .03, w + .22, .075, .34, '#a8a296', { ...STONE, rx: .05 });
  if (lintel) for (let i = 0, n = Math.round((w + .1) / .081); i <= n; i++) b.box(x + (i - n / 2) * .081, y + t / 2 + .125, z + .006, .068, .215, .05, new THREE.Color().setHSL(.03, .32, .26 + rnd() * .12), { r: .8 });
}
const aircon = (b, x, y, z = .3) => { b.box(x, y, z, .82, .58, .3, '#c9c6bc', { r: .45 }); b.at(new THREE.RingGeometry(.03, .235, 24), x - .12, y, z + .153, '#23262a', { r: .5 }); for (let i = 1; i < 5; i++) b.at(new THREE.TorusGeometry(i * .055, .005, 4, 24), x - .12, y, z + .165, '#b8b5ab'); for (let i = 0; i < 6; i++) b.box(x + .28, y - .2 + i * .07, z + .152, .16, .012, .01, '#6a6862'); for (const s of [-1, 1]) { b.box(x + s * .3, y - .31, z - .05, .035, .035, .5, DARK, IRON); b.limb([x + s * .3, y - .32, z + .15], [x + s * .3, y - .62, .02], .013, .013, DARK, IRON); } b.tube([[x + .41, y - .1, z - .05], [x + .55, y - .12, z - .1], [x + .56, y - .6, .05], [x + .52, y - 1.2, .04]], .022, '#c9c0a8', { r: .6 }, 12); };
const leafShape = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .1, -.62, .35, -.12, 0, 1.15, 0, .62, .35, -.12, 0, .45, .16], 3)); g.setIndex([0, 4, 1, 1, 4, 2, 2, 4, 3, 3, 4, 0]); g.computeVertexNormals(); return g; };
const LEAF = leafShape(), green = () => new THREE.Color().setHSL(.24 + rnd() * .13 - (rnd() < .1 ? .13 : 0), .24 + rnd() * .25, .13 + rnd() * .17);
const leaf = (b, x, y, z, s, up = 0) => b.at(LEAF, x, y, z, green(), { rx: -.4 - rnd() * .5, ry: (rnd() - .5) * 1.4, rz: up ? (rnd() - .5) * 2 : Math.PI + (rnd() - .5) * 1.8, sx: s, r: .35, p: 8, m: 1 });
const potted = (b, x, z, size, bloom) => { const y = GROUND + .12; b.cyl(x, y + size * .22, z, size * .32, size * .24, size * .44, bloom ? '#a0452e' : '#4a4f55', { p: 2, r: .8 }); for (let i = 0; i < 26; i++) { const a = rnd() * 6.283, r = rnd() * size * .42; leaf(b, x + Math.cos(a) * r, y + size * (.45 + rnd() * .55) - r * .3, z + Math.sin(a) * r, size * .2, 1); } if (bloom) for (let i = 0; i < 16; i++) { const a = rnd() * 6.283, r = rnd() * size * .35; b.ball(x + Math.cos(a) * r, y + size * (.75 + rnd() * .35), z + Math.sin(a) * r + .05, .035, .035, .035, bloom, { r: .5 }); } };

function facade(b) {
  const open = WINDOWS.filter(w => w.id !== 'attic').flatMap(holes); open.push({ x: 3.05, y: -6.25, w: 1.25, h: 2.3 }, { x: 6.2, y: -6.05, w: 2.7, h: 2.4 });
  const baths = [[-1.72, 3.2], [-1.78, -2.85], [4.28, .2], [4.28, 3.2], [4.28, -2.8]].map(([x, y]) => ({ x, y, z: 0, w: .52, h: .62 })); open.push(...baths);
  wallWithHoles(b, LEFT, GROUND, RIGHT, ROOF, open);
  for (const [x, r] of [[LEFT, -1], [RIGHT, 1]]) b.plane(x, (ROOF + GROUND) / 2, -4.2, 8.4, ROOF - GROUND, '#ffffff', { ...BRICK, ry: r * Math.PI / 2 }); // 옆벽
  for (const h of WINDOWS.flatMap(holes)) { const shop = h.w > 5, big = !shop && h.w > 1; const own = !h.x && !h.y; if (own) { for (const s of [-1, 1]) { b.box(s * .31, 0, -.115, .036, 1.2, .06, FRAME, { r: .35, m: .2 }); b.box(s * .62, .3, -.115, .58, .026, .05, FRAME, { r: .35, m: .2 }); } }
    windowFrame(b, h, { panes: own ? 1 : shop ? 3 : 2, sill: !shop, lintel: !shop && !h.z, color: shop ? '#c9cfd0' : FRAME }); }
  for (const h of baths) { windowFrame(b, h, { panes: 1, lintel: false }); const lit = [1, 0, 1, 0, 1][baths.indexOf(h)]; b.plane(h.x, h.y, -.14, h.w - .1, h.h - .1, lit ? '#ffd9a0' : '#1a2430', { p: 7, e: lit ? .55 : .15 }); }
  // 층 띠, 옥상 난간, 기초
  for (const y of [-4.5]) b.box((LEFT + RIGHT) / 2, y, .04, RIGHT - LEFT + .1, .2, .16, '#8d8778', STONE);
  b.box((LEFT + RIGHT) / 2, ROOF + .1, .02, RIGHT - LEFT + .2, .2, .42, '#8d8778', STONE); b.box((LEFT + RIGHT) / 2, ROOF, -4, RIGHT - LEFT, .1, 8, '#2f5a48', { p: 2 });
  for (let x = LEFT + .1; x <= RIGHT; x += .62) b.cyl(x, ROOF + .55, 0, .014, .014, .8, DARK, IRON); for (const y of [.62, .95]) b.box((LEFT + RIGHT) / 2, ROOF + y, 0, RIGHT - LEFT, .035, .035, DARK, IRON);
  b.box((LEFT + RIGHT) / 2, GROUND + .2, .03, RIGHT - LEFT, .4, .1, '#5a5852', STONE);
  // 배관과 전선 (1.33의 배관은 부엌 창에서 보이는 것과 같은 자리)
  b.cyl(1.33, -1.4, .075, .047, .047, 12.2, '#4a4540', { r: .45, m: .4 }); for (let y = -6; y < 4.6; y += 1.65) b.cyl(1.33, y - 1.1 % 1.65, .075, .057, .057, .11, '#5a4a3c', IRON);
  for (const [x, c] of [[4.72, '#b8962a'], [-5.45, '#5a5852']]) { b.cyl(x, -1.4, .07, .035, .035, 12.2, c, { r: .45 }); } for (const y of [-1.75, 1.25, -4.1]) { b.box(5.9, y, .06, 2.4, .05, .05, '#b8962a', { r: .45 }); b.box(4.88, y, .07, .12, .16, .1, '#8a8a88', { r: .4 }); }
  b.tube([[-7, 1.12, .03], [-3, 1.02, .03], [-1.4, .98, .035], [-.2, 1, .03], [1.2, .95, .13], [3, 1.05, .03], [8, 1, .03]], .012, DARK, IRON, 40); b.tube([[-5.6, -1.9, .04], [-2, -2, .04], [1.2, -1.95, .13], [2.3, -2.02, .04], [2.35, -4.4, .04]], .012, DARK, IRON, 30);
  for (let i = 0; i < 5; i++) b.box(2.15 + (i % 3) * .2 - .1, -5.15 - Math.floor(i / 3) * .3, .06, .16, .22, .1, '#a8a8a0', { r: .5 }); // 계량기
  aircon(b, -2.05, 1.95 - .1, .28); aircon(b, 1.95, -1.05, .28); aircon(b, 1.95, 2.35, .28); aircon(b, -5, -1.7, .28); aircon(b, 7.55, -1.65, .28);
  for (const w of WINDOWS) {
    if (w.grille) { for (let i = 0; i <= 12; i++) b.cyl(w.x - 1 + i / 6, w.y, .17, .009, .009, 1.42, '#6a6e70', IRON); for (const s of [-1, 0, 1]) b.box(w.x, w.y + s * .7, .17, 2.04, .025, .025, '#6a6e70', IRON); for (const s of [-1, 1]) for (const t of [-1, 1]) b.box(w.x + s * 1.02, w.y + t * .7, .08, .025, .025, .2, '#6a6e70', IRON); }
    if (w.balcony) { const y = w.y - .88; b.box(w.x, y, .42, 2.7, .14, .86, '#8d8778', STONE); for (let i = 0; i <= 18; i++) b.cyl(w.x - 1.3 + i * 2.6 / 18, y + .42, .82, .01, .01, .7, DARK, IRON); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) b.cyl(w.x + s * 1.3, y + .42, .1 + i * .18, .01, .01, .7, DARK, IRON); b.box(w.x, y + .78, .82, 2.66, .04, .05, DARK, IRON);
      for (let i = 0; i < 4; i++) { const x = w.x - 1 + i * .42, c = ['#a0452e', '#d8c8a0', '#6a4f8a', '#a0452e'][i]; b.box(x, y + .2, .72, .3, .2, .2, c, { r: .8 }); for (let k = 0; k < 14; k++) leaf(b, x + (rnd() - .5) * .3, y + .32 + rnd() * .2, .72 + (rnd() - .3) * .24, .09, 1); for (let k = 0; k < 6; k++) b.ball(x + (rnd() - .5) * .3, y + .42 + rnd() * .15, .78 + rnd() * .1, .03, .03, .03, ['#e84a5a', '#f0d040', '#e8e0f0'][i % 3], { r: .5 }); } }
  }
  // 담쟁이: 부엌 창 둘레는 실제 줄기를 따라, 왼쪽 벽은 풍성하게
  for (const s of STEMS) { const c = new THREE.CatmullRomCurve3(s.map(([x, y]) => V(x, y, .02))), n = Math.ceil(c.getLength() * 44); b.at(new THREE.TubeGeometry(c, 20, .007, 4), 0, 0, 0, '#3b2a20', { r: .7 }); for (let i = 0; i < n; i++) { const p = c.getPoint(rnd()), x = p.x + (rnd() - .5) * .2, y = p.y + (rnd() - .5) * .15; if (Math.abs(x) < .93 && y < .9 && y > -.7) continue; leaf(b, x, y, .04 + rnd() * .06, .045 + rnd() * .055); } }
  // 부엌 창턱의 제라늄
  b.lathe([[.001, 0], [.055, 0], [.072, .095], [.083, .1], [.083, .13], [.001, .11]], .83, -.638, .095, '#a5573a'); for (let i = 0; i < 34; i++) { const a = rnd() * 6.283, r = rnd() * .1; leaf(b, .83 + Math.cos(a) * r, -.5 + rnd() * .12, .1 + Math.sin(a) * r, .035, 1); } for (const [x, y] of [[-.045, .3], [.035, .335], [.075, .27], [-.005, .275]]) for (let i = 0; i < 6; i++) b.ball(.83 + x + (rnd() - .5) * .05, -.638 + y + (rnd() - .5) * .04, .12 + rnd() * .03, .016, .014, .016, '#e8283a', { r: .4 });
  const clear = (x, y) => !open.some(h => Math.abs(x - h.x) < h.w / 2 + .1 && Math.abs(y - h.y) < h.h / 2 + .14);
  for (let i = 0; i < 2600; i++) { const t = rnd(), y = GROUND + 1 + t * 12.2, spread = (.5 + 2.4 * Math.sin(Math.min(1, t * 1.25) * Math.PI) ** .8) * rnd() ** 1.7, x = LEFT + .1 + spread; if (clear(x, y) && y < ROOF) leaf(b, x, y, .03 + rnd() * .11, .055 + rnd() * .075); }
  // 1층: 현관, 셔터, 차양
  b.box(3.05, -6.25, -.2, 1.25, 2.3, .04, '#2a3230', { r: .3 }); b.plane(3.05, -6.1, -.17, .92, 1.8, '#ffdca8', { p: 7, e: .8 }); b.box(3.05, -6.3, -.15, .05, 2.2, .05, '#8a9090', IRON); b.box(3.05, -4.95, .5, 1.9, .1, 1.1, '#6a6258', STONE); b.box(3.05, -5.03, .5, .3, .04, .3, '#ffe0b0', { e: 5 }); for (const i of [0, 1]) b.box(3.05, GROUND + .1 + i * .12, .55 - i * .25, 1.9, .14, .9 - i * .4, '#77736a', STONE);
  b.plane(6.2, -6.05, -.12, 2.7, 2.4, '#5f7a80', { p: 3, r: .5, m: .3 }); b.box(6.2, -4.8, .05, 2.8, .32, .3, '#4a5a60', { r: .5 }); b.box(6.2, GROUND + .08, .1, 2.8, .12, .4, CEMENT, STONE);
  b.box(-2.1, -4.72, .28, 5.9, .06, .62, '#2f6a6a', { r: .4 }); b.box(-2.1, GROUND + .2, .08, 5.8, .4, .16, '#5f8f8a', { p: 6, r: .3 });
}
function rooftop(b) {
  const a = WINDOWS.find(w => w.id === 'attic'), z = a.z;
  wallWithHoles(b, 3.7, ROOF, 7.6, ROOF + 2.55, [{ x: a.x, y: a.y, w: a.w, h: a.h }, { x: 6.85, y: ROOF + 1.1, w: .85, h: 2 }], z, .2); for (const [x, r] of [[3.7, -1], [7.6, 1]]) b.plane(x, ROOF + 1.27, z - 1.7, 3.4, 2.55, '#ffffff', { ...BRICK, ry: r * Math.PI / 2 }); b.box(5.65, ROOF + 2.62, z - 1.6, 4.3, .16, 4.2, '#5a5a56', STONE);
  b.box(6.85, ROOF + 1.1, z - .12, .85, 2, .05, '#3f6a5a', { r: .4 }); b.plane(6.85, ROOF + 1.55, z - .08, .45, .7, '#ffc88a', { p: 7, e: .7 });
  b.cyl(-3.6, ROOF + 1.75, -2.2, .85, .9, 1.7, '#2f6f9a', { r: .35 }); b.cyl(-3.6, ROOF + 2.68, -2.2, .3, .84, .2, '#2f6f9a', { r: .35 }); for (const y of [1.2, 1.7, 2.2]) b.cyl(-3.6, ROOF + y, -2.2, .91, .91, .05, '#2a6088', { r: .35 }); for (const [x, q] of [[-4.2, -2.8], [-3, -2.8], [-4.2, -1.6], [-3, -1.6]]) b.box(x, ROOF + .45, q, .08, .95, .08, '#4a4540', IRON); b.box(-3.6, ROOF + .9, -2.2, 1.7, .07, 1.7, '#4a4540', IRON);
  for (const x of [-1.7, 2.7]) { b.cyl(x, ROOF + 1.2, -1.4, .03, .03, 2.3, '#8a8f92', IRON); b.box(x, ROOF + 2.3, -1.4, .04, .04, .9, '#8a8f92', IRON); }
  for (const q of [-1.75, -1.05]) b.tube([[-1.7, ROOF + 2.3, q], [.5, ROOF + 2.18, q], [2.7, ROOF + 2.3, q]], .006, '#c8c8c0', IRON, 12, 4);
  [[-1.25, .55, 1.05, '#b9c4cc'], [-.55, .5, .8, '#a83a30'], [.05, .42, .62, '#d8c890'], [.75, .75, 1.2, '#7f9ab0'], [1.55, .5, .75, '#c8a0a8'], [2.15, .4, .6, '#6a8a6a']].forEach(([x, w, h, c]) => { const g = new THREE.PlaneGeometry(w, h, 10, 5), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 16) * .03 * (.4 + (.5 - p.getY(i) / h))); g.computeVertexNormals(); const n = b.count; b.at(g, x, ROOF + 2.2 - h / 2, -1.05, c, { r: .95, p: 9 }); for (let i = 0; i < p.count; i++) b.prop[(n + i) * 4 + 3] = .5 - p.getY(i) / h; }); // 줄에 걸린 위쪽은 붙어 있고 아래로 갈수록 날린다
  b.cyl(3.45, ROOF + 1.7, -2, .025, .025, 3.4, '#8a8f92', IRON); for (let i = 0; i < 5; i++) b.box(3.45, ROOF + 3.3 - i * .16, -2, .9 - i * .1, .02, .02, '#8a8f92', IRON); b.at(new THREE.SphereGeometry(.36, 16, 6, 0, 6.3, 0, .9), 7.35, ROOF + 3.15, z - .3, '#c8ccd0', { rx: 1.1, r: .5 }); b.cyl(7.35, ROOF + 2.95, z - .35, .02, .02, .5, '#8a8f92', IRON);
  const bulbs = []; for (const [p, q, n] of [[[2.7, ROOF + 2.3, -1.2], [4, ROOF + 2.6, -.95], 7], [[4, ROOF + 2.6, -.95], [7.8, ROOF + 1.9, -.1], 13], [[2.7, ROOF + 2.2, -1.2], [-1.7, ROOF + 2.45, -.6], 0]]) { const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - .32, (p[2] + q[2]) / 2], c = new THREE.QuadraticBezierCurve3(V(...p), V(...m), V(...q)); if (n) b.at(new THREE.TubeGeometry(c, 20, .007, 4), 0, 0, 0, DARK); for (let i = 0; i <= n && n; i++) { const t = c.getPoint(i / n); bulbs.push(t); b.ball(t.x, t.y - .06, t.z, .04, .05, .04, ['#ffb860', '#ffd088', '#ff9a58'][i % 3], { e: 5 }); } }
}
/* ---------- 골목의 물건과 이웃 ---------- */
function alley(b) {
  const px = -7.1, pz = 2.3, top = 9.2; b.cyl(px, (GROUND + top) / 2, pz, .13, .19, top - GROUND, '#8a857c', STONE);
  for (let i = 0; i < 9; i++) b.cyl(px + (i & 1 ? .22 : -.22), GROUND + 2.4 + i * .75, pz, .012, .012, .22, DARK, { rz: Math.PI / 2 }); for (let i = 0; i < 6; i++) b.cyl(px, GROUND + .5 + i * .3, pz, .2, .2, .15, i & 1 ? '#c8a020' : '#1a1a1a', { r: .6 });
  for (const [y, w] of [[8.4, 2.4], [7.5, 1.8]]) { b.box(px, y, pz, w, .1, .1, '#6a665e', IRON); for (let i = 0; i < 4; i++) b.cyl(px - w / 2 + .1 + i * (w - .2) / 3, y + .13, pz, .035, .05, .17, '#d8d4c8', { r: .3 }); }
  b.cyl(px + .52, 6.35, pz, .27, .27, .85, '#9aa0a0', { r: .5 }); b.cyl(px - .5, 6.35, pz, .27, .27, .85, '#9aa0a0', { r: .5 }); b.box(px, 6.1, pz, 1.2, .08, .12, '#6a665e', IRON); b.box(px + .28, -3.9, pz, .34, .5, .22, '#8a8f8a', { r: .5 }); b.box(px + .02, -5.3, pz + .2, .42, .6, .015, '#e8e0c8', { r: .8 }); b.box(px + .05, -5.7, pz + .205, .36, .5, .012, '#d87a6a', { r: .8, rz: .06 });
  b.tube([[px, 1.3, pz], [px + .8, 1.75, pz + .1], [LAMP.x - .1, 1.6, LAMP.z]], .035, '#6a706c', IRON, 12); b.lathe([[.03, .16], [.1, .13], [.25, -.02], [.24, -.03], [.08, .08]], LAMP.x, 1.42, LAMP.z, '#3a4a46', { r: .4 }); b.ball(LAMP.x, 1.36, LAMP.z, .1, .08, .1, '#ffc078', { e: 0 });
  const wire = (p, q, sag, r = .014) => b.tube([p, [p[0] * .75 + q[0] * .25, p[1] * .75 + q[1] * .25 - sag * .75, p[2] * .75 + q[2] * .25], [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - sag, (p[2] + q[2]) / 2], [p[0] * .25 + q[0] * .75, p[1] * .25 + q[1] * .75 - sag * .75, p[2] * .25 + q[2] * .75], q], r, '#0c0d10', { r: .5, p: 10 }, 26, 4);
  for (let i = 0; i < 4; i++) { wire([px - 1.1 + i * .73, 8.5, pz], [18 + i * .3, 9.6 + i * .15, -1 + i * .6], 1.1 + i * .12); wire([px - 1.1 + i * .73, 8.5, pz], [-24, 8.8 + i * .2, 5], .8); } for (let i = 0; i < 5; i++) wire([px, 6.7 - i * .22, pz], [16, 5.2 - i * .3 + rnd(), 3.4 - i * .4], 1 + rnd() * .5, .011 + rnd() * .01);
  wire([px, 5.3, pz], [LEFT, 4.3, .05], .35); wire([px, 5.1, pz], [-1.7, ROOF + .6, 0], .6); wire([px, 5.4, pz], [2.7, ROOF + 1.7, -1.4], .7); wire([px, 5, pz], [-12, 3.4, -1], .5); b.at(new THREE.TorusGeometry(.26, .02, 5, 20), px + .14, 4.8, pz + .16, '#0c0d10'); b.at(new THREE.TorusGeometry(.21, .02, 5, 20), px + .17, 4.75, pz + .18, '#0c0d10');
  // 보도와 화분, 자판기, 자전거, 우산꽂이
  b.box(2, GROUND + .05, .95, 38, .13, 1.9, '#6a6862', STONE); b.box(2, GROUND + .06, 1.95, 38, .15, .16, '#8a8880', STONE);
  b.box(5.1, GROUND + 1.05, .62, .95, 1.85, .7, '#d8dcdc', { r: .3 }); b.plane(5.1, GROUND + 1.36, .975, .8, 1, '#ffffff', { p: 5, e: 2.1 }); b.box(5.1, GROUND + .45, .98, .6, .2, .02, '#20262a', { r: .3 }); b.box(6.1, GROUND + 1.05, .62, .95, 1.85, .7, '#a83028', { r: .3 }); b.plane(6.1, GROUND + 1.36, .975, .8, 1, '#ffffff', { p: 5, e: 1.7 }); b.box(6.1, GROUND + .45, .98, .6, .2, .02, '#20262a', { r: .3 });
  [[1.25, 1.1, .8, '#e84a5a'], [1.8, 1.25, .55, 0], [1.55, 1.55, .45, '#f0d040'], [4.2, 1, .75, 0], [7.35, 1, .9, 0], [7.9, 1.3, .6, '#e8a0c0'], [-5.4, .8, .8, 0]].forEach(p => potted(b, ...p));
  { const x = -5.2, z = 1.4, y = GROUND + .45, c = '#3f8fa0'; for (const s of [0, 1.05]) { b.at(new THREE.TorusGeometry(.32, .018, 5, 28), x + s, y, z, '#15171b'); for (let i = 0; i < 8; i++) b.limb([x + s, y, z], [x + s + Math.cos(i * .785) * .31, y + Math.sin(i * .785) * .31, z], .003, .003, '#a8a8a8', IRON); } for (const [p, q] of [[[0, 0], [.35, .42]], [[.35, .42], [.9, .46]], [[.35, .42], [.45, -.02]], [[.45, -.02], [.9, .46]], [[0, 0], [.45, -.02]], [[1.05, 0], [.9, .6]], [[.35, .42], [.32, .56]]]) b.limb([x + p[0], y + p[1], z], [x + q[0], y + q[1], z], .018, .018, c, { r: .3 }); b.box(x + .3, y + .58, z, .26, .05, .13, '#2a1a14'); b.limb([x + .9, y + .6, z - .2], [x + .9, y + .6, z + .2], .014, .014, '#888', IRON); b.box(x + 1.12, y + .5, z, .28, .22, .3, '#8a6a40', { r: .9 }); }
  for (const [x, z, c, s] of [[7.7, 2, '#d85a20', 1], [-6.4, 2.4, '#d85a20', 1]]) { b.at(new THREE.ConeGeometry(.16, .6, 12), x, GROUND + .42, z, c, { r: .5 }); b.cyl(x, GROUND + .45, z, .075, .098, .13, '#e8e4dc'); b.box(x, GROUND + .14, z, .38, .04, .38, '#2a2a2a'); }
  // 이웃 건물
  const pane = (x, y, z, w, h, k, ry = 0) => { const lit = rnd() < k, warm = rnd(); b.box(x, y, z, ry ? .1 : w + .14, h + .14, ry ? w + .14 : .1, '#2a2c2e', { r: .6 }); b.plane(x + (ry ? Math.sign(ry) * .06 : 0), y, z + (ry ? 0 : .06), w, h, lit ? (warm < .62 ? '#ffb468' : warm < .85 ? '#ffe2b0' : '#8fc0ff') : '#141c28', { p: 4, e: lit ? .45 + rnd() * .5 : .12, ry }); };
  b.box(-15.2, -2.2, -4.5, 11.2, 10.6, 9, '#8a7f74', { p: 6, r: .5 }); for (const y of [-5.6, -2.7, .3]) for (const x of [-18.6, -15.6, -12.2]) { pane(x, y, .02, 1.7, 1.2, .55); b.box(x, y - .72, .12, 2, .07, .3, CEMENT, STONE); } for (const y of [-2.7, .3]) for (const z of [-1.8, -4.8]) pane(-9.58, y, z, 1.2, 1, .7, Math.PI / 2); aircon(b, -13.9, -1.4, .3); aircon(b, -10.5, 1.4, .3); b.box(-15.2, 3.2, -4.5, 11.5, .25, 9.2, CEMENT, STONE); b.box(-13, 4.3, -5, 3, 2.2, 3, '#7a6a5c', STONE); pane(-13, 4.4, -3.45, 1.1, .8, 1);
  b.box(15.8, -.2, -5.5, 12.4, 14.6, 10, '#6f7478', STONE); for (const y of [-5.4, -2.4, .6, 3.6]) for (const x of [11.4, 14.4, 17.6]) { pane(x, y, -.46, 1.9, 1.25, .5); b.box(x, y - .78, -.2, 2.3, .1, .65, CEMENT, STONE); for (let i = 0; i <= 8; i++) b.cyl(x - 1.1 + i * .275, y - .45, .1, .01, .01, .6, DARK, IRON); b.box(x, y - .15, .1, 2.24, .035, .035, DARK, IRON); } for (const y of [-2.4, .6, 3.6]) for (const z of [-2.4, -6]) pane(9.58, y, z, 1.2, 1, .6, -Math.PI / 2); b.box(15.8, 7.2, -5.5, 12.7, .25, 10.3, CEMENT, STONE);
  b.box(8.8, -3, -11, 3, 9, 3, '#4a4a50', STONE); pane(8.8, -1, -9.45, 1, 1.1, 1); pane(8.8, -4, -9.45, 1, 1.1, 1); b.box(-7.6, -4, -14, 5, 7, 3, '#5a5048', STONE); pane(-7.2, -2, -12.45, 1.2, 1.1, 1); pane(-7.8, -4.8, -12.45, 1.2, 1.1, 1);
  // 멀리 언덕을 덮은 집들
  const houses = []; for (let i = 0; i < 250; i++) { const d = rnd(), z = -22 - d * 62, x = (rnd() - .5) * (70 + d * 95), hill = -8 + d * 29 * (.62 + .38 * Math.cos(x * .032 + .5)) + Math.sin(x * .19) * 1.3, w = 2.6 + rnd() * 3.4, h = 3 + rnd() * 4 + (rnd() < .06 ? 7 : 0); houses.push([x, hill, z, w, h]); b.box(x, hill + h / 2 - 4, z, w, h + 8, 3, new THREE.Color().setHSL(.04 + rnd() * .1, .1 + rnd() * .1, .1 + rnd() * .1), { r: .9 }); if (rnd() < .4) b.at(new THREE.ConeGeometry(w * .75, 1.3, 4), x, hill + h + .6, z, '#2a2a30', { ry: Math.PI / 4 }); const n = 1 + Math.floor(rnd() * 4); for (let k = 0; k < n; k++) { const t = rnd(); b.plane(x + (rnd() - .5) * (w - 1), hill + h * (.25 + rnd() * .65), z + 1.55, .7 + rnd() * .5, .8, t < .66 ? '#ffae5c' : t < .88 ? '#ffe6c0' : '#8ab8ff', { p: 4, e: 1.3 + rnd() * 1.8 }); } }
  { const r = random(91); for (let i = 0; i < 620; i++) { const [x, y, z, w, h] = houses[Math.floor(r() * houses.length)]; b.plane(x + (r() - .5) * (w - 1), y + h * (.12 + r() * .74), z + 1.53, .7 + r() * .4, .8, '#0c1018', { p: 4, e: .1 }); } } // 불이 번질 때 켜지는 창문
  for (let i = 0; i < 26; i++) { const d = rnd(), z = -20 - d * 55, x = (rnd() - .5) * (60 + d * 80); b.ball(x, -3 + d * 17, z, .16, .16, .16, rnd() < .7 ? '#ffa850' : '#d8e8ff', { e: 9 }); }
}

/* ---------- 간판 ---------- */
function sign(text, w, h, x, y, z, { bg, ink, power = 1.5, vertical, ry = 0 }) {
  const c = document.createElement('canvas'), k = 256 / Math.max(w, h) * 2; c.width = w * k; c.height = h * k; const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); const f = g.createLinearGradient(0, 0, 0, c.height); f.addColorStop(0, '#0004'); f.addColorStop(.35, '#0000'); f.addColorStop(1, '#0005'); g.fillStyle = f; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; const letters = [...text], s = vertical ? c.width * .72 : c.height * .66; g.font = `800 ${s}px "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif`; if (vertical) letters.forEach((l, i) => g.fillText(l, c.width / 2, c.height * (i + .5) / letters.length)); else g.fillText(text, c.width / 2, c.height * .53, c.width * .92);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, color: new THREE.Color(power, power, power), side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.y = ry; m.userData.power = power; return m;
}

/* ---------- 창밖으로 나온 고양이: 자리마다 거쳐 가는 발판이 있다 ---------- */
export const PERCHES = [[], [[1.72, -.76, .3]], [[4.28, -.11, .12], [7, -.06, .82]], [[6.62, 2.35, .1]], [[4.28, 2.89, .12], [1.78, 2.64, .3]], [[2.6, ROOF + .97, 0], [5.2, ROOF + 2.7, -.75]]];
function createStray() {
  const FUR = '#0e0b0c', PALE = '#cfc4b4', o = { r: .5 }, root = new THREE.Group(), mover = createMover(1.45, 1.2), { body, tail, inverse } = catSkin(.015), b = new Bag(), I = new THREE.Matrix4(); root.scale.setScalar(1.45); root.visible = false;
  // 가까이에서 보는 고양이와 같은 뼈대를 쓴다. 작게 보이므로 털 없이, 움직일 때만 살을 다시 놓는다
  b.put(body, I, FUR, o).put(tail, I, FUR, o); const at = Float32Array.from(b.position), up = Float32Array.from(b.normal), join = (k, T) => { const a = body.attributes[k].array, c = tail.attributes[k].array, r = new T(a.length + c.length); r.set(a); r.set(c, a.length); return r; }, bone = join('skinIndex', Uint16Array), weight = join('skinWeight', Float32Array), pale = new THREE.Color(PALE);
  for (let i = 0; i < at.length; i += 3) if (at[i + 1] < .03 || at[i + 2] > .39 || (at[i + 2] < -.14 && at[i + 1] > .15 && at[i + 1] < .235)) pale.toArray(b.color, i);
  const skin = b.mesh(cityMat), P = skin.geometry.attributes.position, N = skin.geometry.attributes.normal, mats = inverse.map(() => new THREE.Matrix4()); skin.frustumCulled = false; root.add(skin);
  const head = new THREE.Group(), face = new Bag(), eyes = new Bag(); head.rotation.order = 'YXZ'; face.put(catHead(.011), I, FUR, o); face.ball(0, -.018, -.05, .024, .016, .02, PALE, o); for (const s of [-1, 1]) eyes.ball(s * .0245, .007, -.052, .013, .014, .01, '#ffd23a', { e: 3.2 }); const lids = eyes.mesh(cityMat); head.add(face.mesh(cityMat), lids); root.add(head);
  const manner = { look: 0, nod: 0, bend: 0 }; const LEDGE = V(WINDOWS.find(w => w.id === 'kitchen').x + .28, WINDOWS.find(w => w.id === 'kitchen').y - .655, .1); let called = -9, spot = 0, out = false;
  function wear(rig) {
    root.position.copy(mover.pos); root.rotation.y = mover.yaw; head.position.copy(rig.head.position); head.rotation.set(rig.head.pitch, rig.head.yaw, 0); rig.mats.forEach((m, i) => mats[i].multiplyMatrices(m, inverse[i]));
    for (let i = 0, k = 0; i < at.length; i += 3, k += 4) { const x = at[i], y = at[i + 1], z = at[i + 2], a = up[i], c = up[i + 1], d = up[i + 2]; let X = 0, Y = 0, Z = 0, U = 0, W = 0, T = 0; for (let j = 0; j < 4; j++) { const w = weight[k + j]; if (w < .01) continue; const e = mats[bone[k + j]].elements; X += w * (e[0] * x + e[4] * y + e[8] * z + e[12]); Y += w * (e[1] * x + e[5] * y + e[9] * z + e[13]); Z += w * (e[2] * x + e[6] * y + e[10] * z + e[14]); U += w * (e[0] * a + e[4] * c + e[8] * d); W += w * (e[1] * a + e[5] * c + e[9] * d); T += w * (e[2] * a + e[6] * c + e[10] * d); } P.array[i] = X; P.array[i + 1] = Y; P.array[i + 2] = Z; N.array[i] = U; N.array[i + 1] = W; N.array[i + 2] = T; }
    P.needsUpdate = N.needsUpdate = true;
  }
  const facing = i => i === 5 ? Math.atan2(-shared.moon.value.x, -shared.moon.value.z) : Math.PI + [0, .35, -.3, .25, .4][i]; // 옥상에서는 달을 보고 앉는다
  const api = {
    root, get busy() { return root.visible && !['sit', 'settle'].includes(mover.phase) && spot > 0; }, onLand: null,
    place(i) { spot = i; out = false; root.visible = i > 0; if (i > 0) { mover.stand(V(...PERCHES[i].at(-1)), facing(i)); wear(mover.bones); } },
    // 창밖 턱에 나와 앉았다가(peep), 방에서 물러나면 실외기로 건너뛴다(emerge)
    peep() { api.place(1); mover.stand(LEDGE, Math.PI - .5); wear(mover.bones); out = true; },
    emerge() { if (out) { out = false; api.go(1); } },
    go(i) { spot = i; mover.face = facing(i); mover.leap(PERCHES[i].map(p => ({ to: V(...p) }))); },
    // 왔던 발판을 거꾸로 밟고 내려와 창턱을 딛고 부엌 안으로 들어간다
    home() { const way = PERCHES.slice(1).flat().slice(0, -1).reverse().map(p => ({ to: V(...p) })); spot = 1; mover.face = Math.PI; mover.leap([...way, { to: LEDGE }, { to: V(LEDGE.x - .1, LEDGE.y, -.6), span: [.5, .16] }]); },
    call(time) { called = time; },
    update(dt, time) {
      if (!root.visible) return; const awake = Math.min(1, Math.max(0, 1.6 - Math.abs(time - called - 1.2))), back = ((Math.PI - mover.yaw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; manner.look = Math.max(-2.2, Math.min(2.2, back)) * awake + (1 - awake) * Math.sin(time * .4) * .25; manner.nod = spot === 5 && !awake ? .32 : 0; manner.bend = manner.look * .2; mover.excited = awake * .8; lids.visible = time % 3.7 > .14;
      if (dt) wear(mover.update(dt, manner));
    },
  };
  mover.onLand = last => api.onLand?.(last);
  return api;
}

/* ---------- 조립 ---------- */
export async function createCity() {
  const scene = new THREE.Scene(), rooms = new Map(); brickTextures(); await breathe();
  const wallBag = new Bag(), streetBag = new Bag(); facade(wallBag); await breathe(); rooftop(wallBag); await breathe(); alley(streetBag); await breathe();
  const wall = wallBag.mesh(cityMat), street = streetBag.mesh(cityMat); scene.add(wall, street);
  const signs = [sign('달빛 빨래방', 5.7, .62, -2.1, -4.42, .32, { bg: '#0d5563', ink: '#f4fffa', power: 1.9 }), sign('세탁', .55, 1.25, LEFT + .32, -3.35 - .2, .7, { bg: '#d8402c', ink: '#fff4e0', vertical: true, power: 1.3, ry: 1.05 })]; scene.add(...signs);
  // 실외기 날개
  const fans = [[-2.05, 1.85], [1.95, -1.05], [7.55, -1.65]].map(([x, y]) => { const b = new Bag(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; b.box(Math.cos(a) * .11, Math.sin(a) * .11, 0, .2, .09, .004, '#7a7c7c', { rz: a, r: .5 }); } const m = b.mesh(cityMat); m.position.set(x - .12, y, .436); scene.add(m); return m; });
  // 가로등 전구는 따로 켜고 끈다
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(.1, 16, 12), new THREE.MeshBasicMaterial({ color: '#fff' })); bulb.position.set(LAMP.x, 1.36, LAMP.z); bulb.scale.y = .8; scene.add(bulb);

  const stray = createStray(); scene.add(stray.root);

  /* 방 */
  for (const w of WINDOWS) { rooms.set(w.id, createRoom(w.id, w, rnd)); scene.add(rooms.get(w.id).group); await breathe(); }
  /* 물에 비칠 때는 방 대신 빛나는 판을 쓴다 */
  const mirrorCards = []; for (const w of WINDOWS) for (const h of holes(w)) { const m = new THREE.Mesh(new THREE.PlaneGeometry(h.w, h.h), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); m.position.set(h.x, h.y, h.z - .2); m.layers.set(1); scene.add(m); mirrorCards.push([m, w.id]); }

  /* 창유리: 골목 불빛이 비치고 아래쪽에 김이 서리고 물방울이 맺힌다 */
  const panes = WINDOWS.flatMap(w => holes(w).map(h => ({ ...h, id: w.id }))), paneGeo = new THREE.InstancedBufferGeometry(); { const p = new THREE.PlaneGeometry(1, 1); paneGeo.index = p.index; paneGeo.attributes.position = p.attributes.position; }
  const box = new Float32Array(panes.length * 4), deep = new Float32Array(panes.length * 2); panes.forEach((h, i) => { box.set([h.x, h.y, h.w, h.h], i * 4); deep.set([h.z - .1, i], i * 2); }); const paneLight = Array.from({ length: panes.length }, () => new THREE.Color());
  paneGeo.setAttribute('box', new THREE.InstancedBufferAttribute(box, 4)); paneGeo.setAttribute('deep', new THREE.InstancedBufferAttribute(deep, 2)); paneGeo.instanceCount = panes.length;
  const glass = new THREE.Mesh(paneGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { time: clock, tint: { value: paneLight }, lampOn: shared.lampOn, flash: shared.flash }, vertexShader: `attribute vec4 box; attribute vec2 deep; varying vec3 w; varying vec2 q; flat varying int id; void main(){ q=position.xy; id=int(deep.y+.5); w=vec3(box.xy+position.xy*box.zw,deep.x); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: `varying vec3 w; varying vec2 q; flat varying int id; uniform vec3 tint[${panes.length}]; uniform float time,lampOn,flash; ${NOISE}
void main(){ vec3 d=normalize(w-cameraPosition),r=reflect(d,vec3(0,0,1)); float f=.03+.45*pow(1.-abs(d.z),4.); float fog=smoothstep(.1,-.5,q.y)*.28*vn(w.xy*3.)+.1*smoothstep(.35,.5,abs(q.x)); vec2 g=w.xy*vec2(17.,15.); vec3 k=h3(floor(g)); vec2 o=fract(g)-.25-.5*k.xy; float s=.1+.17*fract(k.z*17.); float seen=1.-smoothstep(.008,.018,fwidth(w.x)); float drop=seen*step(.55,k.z)*smoothstep(s,s*.5,length(o)); float hi=seen*step(.55,k.z)*smoothstep(s*.5,.0,length(o-vec2(-.3,.35)*s));
 float col=floor(w.x*9.); vec3 m=h3(vec2(col,4.)); float run=smoothstep(.10,.03,abs(fract(w.x*9.)-.5+.12*sin(w.y*9.+m.x*6.)))*smoothstep(.55,.0,fract(w.y*.5+time*(.06+.08*m.y)+m.z*7.))*step(.5,m.x);
 vec3 c=vec3(.05,.08,.15)*f*(2.+3.*r.y)+vec3(1.,.62,.32)*lampOn*f*2.*smoothstep(.25,.0,length(r.xy/r.z-vec2(-.5,.1)))+flash*f*vec3(1.2,1.5,2.); c+=tint[id]*(fog*.5+run*.10-drop*.08+hi*.7)+vec3(1.,.7,.4)*lampOn*hi*.12; gl_FragColor=vec4(max(c,0.),clamp(fog*.75+drop*.4,0.,1.)); }` })); glass.frustumCulled = false; glass.renderOrder = 5; scene.add(glass);

  /* 가로등 그림자와 벽 요철: 처음 한 번만 그린다 */
  const lampCam = new THREE.PerspectiveCamera(112, 1, .5, 40); lampCam.position.copy(LAMP); lampCam.lookAt(1.2, -3.2, -.6); lampCam.updateMatrixWorld(); lampCam.updateProjectionMatrix(); shared.lampVP.value.multiplyMatrices(lampCam.projectionMatrix, lampCam.matrixWorldInverse);
  const rtShadow = new THREE.WebGLRenderTarget(2048, 2048, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); rtShadow.depthTexture = new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType);
  const rtRelief = new THREE.WebGLRenderTarget(1024, 780, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const heightMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying float z; void main(){ vec4 w=modelMatrix*vec4(position,1.); z=w.z; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: 'varying float z; void main(){ gl_FragColor=vec4(z+8.); }' });
  function bake() {
    const hidden = scene.children.filter(o => o !== wall && o !== street && o.visible); hidden.forEach(o => { o.visible = false; }); scene.overrideMaterial = heightMat; renderer.setRenderTarget(rtShadow); renderer.clear(); renderer.render(scene, lampCam);
    street.visible = false; const o = new THREE.OrthographicCamera(AREA.x, AREA.x + AREA.w, AREA.y + AREA.h, AREA.y, 0, 30); o.position.z = 8; o.updateMatrixWorld(); renderer.setRenderTarget(rtRelief); renderer.clear(); renderer.render(scene, o); street.visible = true; scene.overrideMaterial = null; hidden.forEach(m => { m.visible = true; }); renderer.setRenderTarget(null);
    shared.tShadow.value = rtShadow.depthTexture; shared.tRelief.value = rtRelief.texture;
  }

  /* ---------- 젖은 바닥: 뒤집힌 카메라로 본 골목을 물기에 따라 흐려 비춘다 ---------- */
  const rtMirror = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), mirrorCam = new THREE.PerspectiveCamera(), mirrorVP = new THREE.Matrix4(); mirrorCam.layers.enable(1);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 40), new THREE.ShaderMaterial({ uniforms: { ...shared, tMirror: { value: rtMirror.texture }, mirrorVP: { value: mirrorVP } }, vertexShader: 'varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 vP; uniform sampler2D tMirror,tShadow; uniform mat4 mirrorVP,lampVP; uniform vec3 lampP,lampC,glowP[${GLOWS}],glowC[${GLOWS}]; uniform float time,lampOn,flash,pour; ${NOISE}
vec2 rings(vec2 p,float cell){ vec2 g=p/cell,i=floor(g); vec2 n=vec2(0.); for(int a=-1;a<2;a++) for(int b=-1;b<2;b++){ vec2 c=i+vec2(a,b); vec3 k=h3(c); float t=time*(.8+k.z*.5)+k.x*9.,age=fract(t); vec3 m=h3(c+floor(t)*.37); vec2 d=g-c-m.xy; float l=length(d),w=l-age*1.05; n+=d/(l+1e-3)*sin(w*34.)*exp(-w*w*90.)*(1.-age)*(1.-age); } return n; }
void main(){ vec3 d=normalize(vP-cameraPosition); float far_=length(vP-cameraPosition); float low=vn(vP.xz*vec2(.32,.55)+2.)*.65+vn(vP.xz*1.3)*.35; float pud=smoothstep(.44,.56,low+.05*smoothstep(3.6,2.1,vP.z)*1.5); float grit=vn(vP.xz*26.),grit2=vn(vP.xz*vec2(70.,60.));
 vec3 alb=vec3(.045,.046,.05)*(.6+.8*grit2)*(.7+.6*vn(vP.xz*.8)); float line=smoothstep(.07,.05,abs(vP.z-6.4))*step(.35,vn(vP.xz*vec2(9.,30.)))*step(.4,fract(vP.x*.22)); alb=mix(alb,vec3(.5,.42,.2),line*.8*(1.-pud));
 vec2 rip=(rings(vP.xz,.42)*.9+rings(vP.xz+3.7,.23)*.5)*min(pour,1.3); vec2 wob=(vec2(vn(vP.xz*3.+time*.5),vn(vP.xz*3.+9.-time*.4))-.5);
 vec4 q=mirrorVP*vec4(vP,1.); vec2 uv=q.xy/q.w; float k=13./far_; vec2 n=mix((vec2(grit,grit2)-.5)*vec2(.035,.10),wob*.008+rip*vec2(.012,.02),pud)*k; float rough=mix(1.,.06,pud); vec3 m=vec3(0.); float j=h3(gl_FragCoord.xy).x;
 for(int i=0;i<6;i++){ float s=(float(i)+j)/6.-.5; m+=textureLod(tMirror,clamp(uv+n+vec2(s*.012*rough*fract(s*7.),s*.24*rough*k),vec2(.002),vec2(.998)),rough*2.2+.2).rgb; } m/=6.;
 float f=.05+.95*pow(1.-abs(d.y),3.2); vec3 o=m*f*mix(.62,.98,pud);
 vec4 s=lampVP*vec4(vP,1.); vec3 sc=s.xyz/s.w*.5+.5; float lit=0.; for(int i=0;i<4;i++) lit+=step(sc.z-.0002,texture2D(tShadow,sc.xy+(vec2(i&1,i>>1)-.5)*.0016).r)*.25; if(s.w<0.||max(abs(sc.x-.5),abs(sc.y-.5))>.5) lit=1.;
 vec3 l=lampP-vP; float r2=dot(l,l); o+=alb*lampC*lampOn*30.*(l.y/sqrt(r2))/r2*lit*(1.-pud*.6); for(int i=0;i<${GLOWS};i++){ vec3 e=glowP[i]-vP; float t=dot(e,e); o+=alb*glowC[i]*max(0.,e.y)/sqrt(t)/(t+.3)*2.2; }
 o+=alb*vec3(.03,.045,.08)*(1.+flash*14.); o+=vec3(.5,.7,1.)*pud*max(0.,rip.y)*.02; gl_FragColor=vec4(o,1.); }` })); ground.rotation.x = -Math.PI / 2; ground.position.set(0, GROUND, 13); ground.layers.set(2); scene.add(ground); camera.layers.enable(2);

  /* ---------- 비 ---------- */
  const RAIN = small ? 1170 : 2210, rainGeo = new THREE.InstancedBufferGeometry(); { const p = new THREE.PlaneGeometry(1, 1); rainGeo.index = p.index; rainGeo.attributes.position = p.attributes.position; rainGeo.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: RAIN * 4 }, rnd), 4)); rainGeo.instanceCount = RAIN; }
  const rain = new THREE.Mesh(rainGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.AdditiveBlending, uniforms: shared, vertexShader: `attribute vec4 seed; uniform float time,lampOn,flash,pour,wind,clear; uniform vec3 lampP,moon; varying vec2 q; varying vec3 l; void main(){ float z=.3+seed.z*seed.z*15.,far_=cameraPosition.z-z; if(far_<1.){ gl_Position=vec4(9.); return; } float f=fract(seed.y-time*(.62+seed.w*.2)); float s=.045+wind*.4,L=(.42+seed.w*.4)*(.7+.3*pour); float low=max(${GROUND.toFixed(1)},cameraPosition.y-8.),y=low+mod(f*18.5+${GROUND.toFixed(1)}-low,18.5); vec3 c=vec3((seed.x-.5)*(18.+far_*.9)+(y-1.75)*s+1.4,y,z); q=position.xy; vec3 p=c+vec3(position.x*(.0009*far_+.002)*(.5+.5*pour)+position.y*L*s,position.y*L,0.); vec3 d=c-lampP; l=vec3(1.,.72,.42)*lampOn*(5.*exp(-length(d)*1.1)+1.2/(1.+dot(d,d)*.6))+vec3(.75,.92,1.)*.9*exp(-length((c-vec3(-2.,-5.8,1.5))*vec3(.4,.6,.7)))+vec3(1.,.65,.35)*.16*exp(-z*.5)+vec3(.05,.07,.12)*(1.+flash*12.)+clear*vec3(.6,.7,.9)*(.62+2.2*pow(max(0.,dot(normalize(c-cameraPosition),moon)),14.)); l*=.25+.75*pour; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, fragmentShader: `varying vec2 q; varying vec3 l; void main(){ gl_FragColor=vec4(l*max(0.,1.-abs(q.x)*2.)*smoothstep(.5,.0,abs(q.y))*.5,0.); }` })); rain.frustumCulled = false; rain.renderOrder = 6; scene.add(rain);

  /* ---------- 별: 하나하나를 하늘의 아무 자리에 놓는다 ---------- */
  // 밝은 별은 드물고 어두운 별은 많다. 군데군데 모여 있거나 비어 있고, 은하수 쪽에는 잔별이 짙다. 밝을수록 가까이 있어 시점이 움직이면 서로 어긋난다
  const starGeo = new THREE.BufferGeometry(); { const r = random(4177), at = [], tone = [], seed = [], d = V(0, 0, 0), bell = () => (r() + r() + r() + r() - 2) * .87, knots = Array.from({ length: 11 }, () => [(r() - .5) * 3.4, r() * 1.7, .03 + r() * .16]);
    const star = (x, y, flux) => { d.set(x, y, -1).normalize(); at.push(d.x, d.y, d.z); const t = r(), warm = t < .16 ? [1, .72, .48] : t < .4 ? [1, .92, .80] : t < .72 ? [.90, .94, 1] : [.66, .79, 1]; tone.push(...warm); seed.push(Math.min(1, flux), r()); }, flux = low => low * (1 - r() * .9985) ** -.72;
    for (let i = 0; i < 620;) { const x = Math.tan((r() - .5) * 2.5), y = Math.tan(-.1 + r() * 1.22); if (Math.sin(x * 2.1 + 1) * Math.cos(y * 2.7 + x) + (r() - .5) * 2.2 < -.35) continue; star(x, y, flux(.026)); i++; }
    for (const [x, y, w] of knots) for (let i = 0, n = 5 + r() * 16; i < n; i++) star(x + bell() * w, y + bell() * w, flux(.024));
    for (let i = 0; i < 900; i++) { const l = (r() - .5) * 3, a = bell() * .30; star(.30 + l * .72 - a * .69, .50 + l * .69 + a * .72, flux(.011)); }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); starGeo.setAttribute('tone', new THREE.Float32BufferAttribute(tone, 3)); starGeo.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 2)); }
  const stars = new THREE.Points(starGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { ...shared, tall: { value: 800 } }, vertexShader: `attribute vec3 tone; attribute vec2 seed; uniform float time,clear,tall; uniform vec3 moon; varying vec3 c; varying float core;
void main(){ float f=seed.x,near=sqrt(f); vec3 p=cameraPosition+position*120.-(cameraPosition-vec3(3.4,9.2,5.4))*near*1.5; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); float unit=tall/800.,want=(1.3+2.5*near)*unit,r=max(want,.85),halo=1.+5.5*smoothstep(.10,.6,f); gl_PointSize=r*2.6*halo; core=1.3*halo; float low=smoothstep(-.12,.30,position.y),flick=(.12+.38*(1.-low))*(.55*sin(time*(1.7+seed.y*4.)+seed.y*90.)+.45*sin(time*(3.1+seed.y*2.)+seed.y*31.)); float m=dot(position,moon);
 c=tone*mix(vec3(1.,.72,.55),vec3(1.),low)*(.27+6.2*pow(f,.72))*(want*want)/(r*r)*(1.+flick)*smoothstep(-.13,.10,position.y)*(1.-.9*smoothstep(.955,.993,m))*step(m,.9936)*clear*clear; }`,
    fragmentShader: 'varying vec3 c; varying float core; void main(){ vec2 q=(gl_PointCoord*2.-1.)*core*1.55; float r2=dot(q,q),edge=smoothstep(1.,.35,length(gl_PointCoord*2.-1.)); gl_FragColor=vec4(c*(exp(-r2*1.15)+step(2.2,core)*.055/(.35+r2*.42))*edge,0.); }' })); stars.frustumCulled = false; stars.visible = false; stars.layers.set(3); scene.add(stars); camera.layers.enable(3);

  /* ---------- 하늘, 안개, 빛기둥 ---------- */
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const air = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...shared, t: { value: rt.texture }, tDepth: { value: rt.depthTexture }, inv: { value: view.inv }, eye: { value: camera.position }, shop: { value: 1 } }, vertexShader: VERT, fragmentShader: `varying vec2 vUv; uniform sampler2D t,tDepth; uniform mat4 inv; uniform vec3 eye,lampP,lampC; uniform vec3 moon; uniform float time,lampOn,flash,shop,clear,meteor; ${NOISE}${SCATTER}
// 구름층: 머리 위에 펼쳐진 넓은 판을 비스듬히 올려다본 것처럼, 지평선으로 갈수록 촘촘하게 겹친다
float deck(vec2 q){ q+=vec2(vn(q*.7+3.),vn(q*.7+8.))*.9; return vn(q)*.5+vn(q*2.3+4.)*.27+vn(q*5.1+1.)*.15+vn(q*11.)*.08; }
vec4 night(vec3 d,vec2 s){ float up=clamp((d.y+.12)/.95,0.,1.),m=max(dot(d,moon),0.),px=clamp(length(fwidth(s))*.62,.0006,.0017);
 vec3 c=mix(vec3(.034,.040,.088),vec3(.0016,.0035,.015),pow(up,.55))+vec3(.085,.045,.040)*exp(-max(0.,d.y+.13)*10.);
 // 은하수: 굽이치는 빛의 띠와 그 앞을 가리는 어두운 먼지
 vec2 along=vec2(.72,.69),mw=s-vec2(.30,.50),warp=vec2(vn(s*2.3+5.),vn(s*2.3+17.))-.5; float len=dot(mw,along),across=dot(mw,vec2(-along.y,along.x))+warp.x*.16+warp.y*.10; float puff=vn(vec2(len*2.6,across*4.)+3.)*.5+vn(vec2(len*6.,across*9.)+warp*2.)*.28+vn(s*19.+warp*5.)*.14+vn(s*43.)*.08;
 float glow=exp(-across*across*13.)*smoothstep(.22,.85,puff),core=exp(-across*across*60.)*smoothstep(.3,.8,puff),dust=exp(-pow((across-.03+.05*sin(len*6.))*9.,2.))*smoothstep(.38,.72,vn(vec2(len*5.,across*13.)+9.+warp*3.)*.65+vn(s*17.+2.)*.35);
 c+=(vec3(.030,.036,.066)*glow+vec3(.085,.060,.062)*core)*(1.-.88*dust)*smoothstep(-.02,.28,d.y);
 // 달: 바다의 얼룩과 분화구, 둘레로 번지는 빛
 vec3 rx=normalize(cross(vec3(0.,1.,0.),moon)),ry=cross(moon,rx); vec2 p=vec2(dot(d,rx),dot(d,ry))/.112; float r2=dot(p,p),disc=dot(d,moon)>0.?smoothstep(1.,.98,r2):0.; if(disc>0.){ vec2 w=p+.35*(vec2(vn(p*2.6+2.),vn(p*2.6+7.))-.5); float sea=smoothstep(.40,.62,vn(w*1.55+vec2(11.3,4.1))*.62+vn(w*3.7+5.)*.26+vn(w*9.)*.12),pit=vn(p*11.)*.5+vn(p*25.)*.3+vn(p*52.)*.2; vec2 t=p-vec2(.16,-.64); float ray=exp(-dot(t,t)*60.)+.35*exp(-dot(t,t)*5.)*smoothstep(.55,.95,abs(sin(atan(t.y,t.x)*5.5+vn(p*4.)*2.))); c=mix(c,vec3(1.34,1.22,1.00)*(1.-.62*sea)*(.70+.52*pit)*(1.-.34*r2*r2)+ray*.22,disc); }
 c+=(1.-disc)*(vec3(.80,.80,.86)*.36*pow(m,560.)+vec3(.40,.50,.78)*(.13*pow(m,90.)+.030*pow(m,14.)));
 float age=time-meteor; if((age<0.||age>1.2)) age=mod(time,13.)-5.; if(age>0.&&age<1.1){ vec3 k=h3(vec2(floor((time-age)*.5+.5),7.)); vec2 a=vec2(-.75+1.3*k.x,.62+.35*k.y),v=normalize(vec2(k.z>.5?.8:-.8,-.42)),q=s-a-v*age*.85; float t=dot(q,-v),w=abs(dot(q,vec2(-v.y,v.x))); c+=vec3(.85,.93,1.)*1.9*sin(age/1.1*3.1416)*smoothstep(.34,.0,t)*step(0.,t)*exp(-w*w/(px*px*1.4)); }
 // 가까운 구름이 별과 달 앞을 지나간다
 float veil=0.; if(d.y>.005&&d.y<.62){ vec2 q=d.xz/(d.y+.085)*vec2(.62,.85)+vec2(time*.016,0.); float a=deck(q),b=deck(q+normalize(moon.xz/(moon.y+.085)-d.xz/(d.y+.085)+1e-4)*.16); veil=smoothstep(.50,.74,a)*smoothstep(.62,.20,d.y)*smoothstep(.005,.07,d.y); float rim=clamp((a-b)*3.2+.32,0.,1.); vec3 lit=mix(vec3(.030,.034,.066),vec3(.17,.19,.27),rim*(.25+.75*pow(m,3.)))+vec3(.75,.74,.76)*pow(m,42.)*(.25+.6*rim)+vec3(.05,.026,.026)*exp(-d.y*9.); veil*=.80; c=mix(c,lit,veil); }
 return vec4(c,veil); }
void main(){ vec4 b=texture2D(t,vUv); vec3 c=min(b.rgb,vec3(30.)); float z=texture2D(tDepth,vUv).x; vec4 f=inv*vec4(vUv*2.-1.,1.,1.),g=inv*vec4(vec3(vUv,z)*2.-1.,1.); vec3 d=normalize(f.xyz/f.w-eye); float len=z>.99999?150.:distance(g.xyz/g.w,eye);
 vec2 s=d.xy/max(.2,-d.z); float cloud=vn(s*vec2(5.,9.)+time*.012)*.5+vn(s*vec2(11.,20.)-time*.02)*.3+vn(s*vec2(26.,44.))*.2; vec3 sky=mix(vec3(.088,.054,.046),vec3(.011,.019,.042),smoothstep(-.05,.42,d.y))*(.55+.95*cloud); sky+=flash*vec3(.5,.62,1.)*(.25+cloud*cloud*1.6);
 vec3 mist=sky; if(clear>.001){ mist=mix(sky,vec3(.026,.034,.072)+vec3(.05,.03,.025)*exp(-max(0.,d.y+.13)*9.)+vec3(.045,.055,.085)*pow(max(dot(d,moon),0.),12.),clear); if(z>.99999||b.a<.999) { vec4 n=night(d,s); sky=mix(sky,n.rgb,clear); if(z>.99999) c*=1.-n.a*clear; } }
 float a=clamp(b.a,0.,1.),haze=z>.99999?0.:1.-exp(-max(0.,len-eye.z-2.)*.017); haze*=1.-.4*clear; c=c*(1.-haze)+(mist*1.05+vec3(.01,.01,.014))*haze*a+sky*(1.-a);
 c+=lampC*lampOn*scatter(eye,d,len,lampP)*.055+vec3(.7,.95,1.)*shop*scatter(eye,d,len,vec3(-2.,-5.6,1.2))*.013+vec3(1.,.8,.6)*scatter(eye,d,len,vec3(5.6,-6.2,1.6))*.007;
 gl_FragColor=vec4(c,1.); }` });
  onSize((W, H) => { rt.setSize(W, H); rtMirror.setSize(Math.max(4, W >> 2), Math.max(4, H >> 2)); });

  const lights = Object.fromEntries(WINDOWS.map(w => [w.id, { on: true, level: 0, hover: 0, hot: false }])), order = [...rooms.values()];
  const tmp = new THREE.Vector3(), target = V(0, 0, 0); let turn = 0, frame = 0, lampLevel = 0, flash = -9;
  const state = { lamp: true, lights, signs: true, rest: 1, approach: 0 }; // approach: 부엌 창에 다가간 정도. rest: 불을 꺼도 남는 빛 (촛불, 빛나는 식물)
  return {
    state, scene, stray, shared,
    // 부엌 고양이가 자리를 비우거나 돌아올 때 그림자까지 다시 담는다
    seat(home) { resident.cat = home; const r = rooms.get('kitchen'); r.update(clock.value, lights.kitchen.level, 0, state.rest); r.shade(); },
    async prepare() { bake(); for (const r of order) { r.shade(); await breathe(); } const back = renderer.getRenderTarget(); renderer.setRenderTarget(rt); const job = renderer.compileAsync(scene, camera); renderer.setRenderTarget(back); await job; },
    strike(time) { flash = time; },
    render(dt, time, lookAt) {
      const ease = k => 1 - Math.exp(-dt * k); stars.visible = shared.clear.value > .02; stars.material.uniforms.tall.value = rt.height; const wet = weather.pour.value > .03; rain.visible = wet; rainGeo.instanceCount = Math.round(RAIN * Math.min(1, weather.pour.value / 1.3)); stray.update(dt, time);
      lampLevel += ((state.lamp ? 1 : 0) - lampLevel) * ease(9); const hum = 1 - .5 * Math.max(0, Math.sin(time * 41) * Math.sin(time * 1.3) - .93) * 10; shared.lampOn.value = lampLevel * hum * (1 - state.approach * .55); bulb.material.color.set('#ffc88a').multiplyScalar(.05 + 15 * lampLevel * hum);
      const t = time - flash; shared.flash.value = t >= 0 && t < 2 ? Math.exp(-t * 7) + .7 * Math.exp(-Math.abs(t - .32) * 9) * (t > .12 ? 1 : 0) : 0;
      let g = 0; for (const w of WINDOWS) {
        const l = lights[w.id], r = rooms.get(w.id); l.level += ((l.on ? 1 : 0) - l.level) * ease(l.on ? 13 : 20); l.hover += ((l.hot ? 1 : 0) - l.hover) * ease(10); r.update(time, l.level, l.hover, state.rest);
        const rest = state.rest * (r.candle ? .16 : r.glowFill ? .12 : 0), k = (l.level + rest * (1 - l.level)) * (1 + l.hover * .3) * (1 - state.approach * .6);
        for (const h of holes(w)) { const wide = h.w > 5 ? 3 : 1; for (let i = 0; i < wide; i++) { glowP[g].set(h.x + (i - (wide - 1) / 2) * 1.9, h.y, h.z + .42); glowC[g].copy(r.glow).multiplyScalar(k * (wide > 1 ? .75 : .2 + h.w * .11)); g++; } }
      }
      glowP[g].set(5.6, GROUND + 1.3, 1.5); glowC[g++].setRGB(.75, .9, 1).multiplyScalar(1.1); glowP[g].set(3.05, -5.25, .5); glowC[g++].setRGB(1, .72, .4).multiplyScalar(.9); glowP[g].set(5.6, ROOF + 2.1, -.5); glowC[g++].setRGB(1, .6, .28).multiplyScalar(.8);
      panes.forEach((h, i) => { const l = lights[h.id]; paneLight[i].copy(rooms.get(h.id).glow).multiplyScalar(l.level * .7 + .015); }); mirrorCards.forEach(([m, id]) => { const l = lights[id]; m.material.color.copy(rooms.get(id).glow).multiplyScalar(l.level * (id === 'laundry' ? 1.5 : 1.15) + .02); }); air.uniforms.shop.value = lights.laundry.level;
      for (const s of signs) s.material.color.setScalar(s.userData.power * (state.signs ? 1 : .04)); fans.forEach((m, i) => { m.rotation.z = time * (7 + i * 1.7); });
      /* 거울: 두 장면에 한 번이면 충분하다 */
      if (!(frame++ % 2)) {
        mirrorCam.position.set(camera.position.x, 2 * GROUND - camera.position.y, camera.position.z); tmp.set(lookAt.x, 2 * GROUND - lookAt.y, lookAt.z); mirrorCam.up.set(0, -1, 0); mirrorCam.lookAt(tmp); mirrorCam.projectionMatrix.copy(camera.projectionMatrix); mirrorCam.projectionMatrixInverse.copy(camera.projectionMatrixInverse); mirrorCam.updateMatrixWorld();
        mirrorVP.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(mirrorCam.projectionMatrix).multiply(mirrorCam.matrixWorldInverse);
        for (const r of order) r.group.visible = false; glass.visible = rain.visible = false; renderer.setRenderTarget(rtMirror); renderer.clear(); renderer.render(scene, mirrorCam); for (const r of order) r.group.visible = true; glass.visible = true; rain.visible = wet;
      }
      renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera); pass(air, rtImage);
    },
  };
}
