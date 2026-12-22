// 창문 속 작은 방들. 원점은 창문 한가운데이고 방은 뒤쪽(-z)으로 이어진다.
import * as THREE from 'three';
import { Bag } from './bag.js';
import { NOISE, renderer } from './stage.js';

export const LIGHT = `vec3 shine(vec3 P,vec3 N,vec3 W,vec3 lp,vec3 lc,vec3 albedo,float rough,float metal,float wrap){ vec3 d=lp-P; float r2=dot(d,d); d*=inversesqrt(r2); float nl=max(0.,(dot(N,d)+wrap)/(1.+wrap)); if(nl<=0.) return vec3(0.);
 vec3 h=normalize(d+W); float a=rough*rough,a2=max(a*a,.002),nh=max(0.,dot(N,h)),q=nh*nh*(a2-1.)+1.; float s=a2/(q*q)*.08; vec3 f=mix(vec3(.04),albedo,metal); f+=(1.-f)*pow(1.-max(0.,dot(h,W)),5.)*(1.-rough*.7);
 return (albedo*(1.-metal)+min(s,24.)*f)*nl*lc/(r2+.06); }
`;
const vertexShader = `attribute vec4 prop; varying vec3 vP,vN,vC; varying vec4 vK; varying vec2 vT;
void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=mat3(modelMatrix)*normal; vC=color; vK=prop; vT=uv; gl_Position=projectionMatrix*viewMatrix*w; }`;
// 무늬: 1 나무, 2 벽지, 3 타일, 4 빛이 비치는 천, 5 책, 6 별, 7 물, 8 화면
const fragmentShader = `varying vec3 vP,vN,vC; varying vec4 vK; varying vec2 vT;
uniform vec3 lampP,lampC,fillP,fillC,bounce,boxA,boxB,origin; uniform float level,fill,time,hover,rest; uniform samplerCube shadow;
${NOISE}${LIGHT}
void main(){ vec3 N=normalize(vN),W=normalize(cameraPosition-vP),c=vC,L=vP-origin; float rough=vK.x,e=vK.y; int p=int(vK.z+.5);
 if(dot(N,W)<0.) N=-N;
 if(p==1){ float g=vn(vec2(L.x*2.+L.z*3.,(L.y+L.z)*34.)); c*=.72+.5*g; }
 else if(p==2){ c*=.86+.14*step(.5,fract((L.x+L.z)*5.))+.1*vn(L.xy*9.); }
 else if(p==3){ vec2 q=vec2(L.x+L.z,L.y)*6.; vec2 f=abs(fract(q)-.5); c*=(.85+.3*h3(floor(q)).x)*(1.-.45*smoothstep(.44,.48,max(f.x,f.y))); }
 else if(p==5){ float b=floor(vT.x*vK.w); vec3 k=h3(vec2(b,floor(L.y*3.)+3.)); float hgt=.72+.26*k.x; c=mix(vec3(.4,.07,.04),vec3(.05,.12,.2),k.y); c=mix(c,vec3(.55,.42,.2),step(.66,k.z)); c*=step(vT.y,hgt)*smoothstep(.5,.36,abs(fract(vT.x*vK.w)-.5)); }
 else if(p==6){ vec2 q=vT*vec2(26.,18.); vec3 k=h3(floor(q)); e=0.; c+=vec3(.7,.85,1.)*step(.8,k.x)*smoothstep(.22,.0,length(fract(q)-.3-.4*k.yz))*(1.2+sin(time*2.+k.y*40.))*2.*level; }
 float lit=1.; { vec3 d=vP-lampP; float l=length(d); vec3 s=normalize(cross(d,vec3(.3,1.,.2))),t=cross(s,d/l); float bias=l*.985-.03; lit=0.; for(int i=0;i<4;i++){ float a=float(i)*1.57+h3(gl_FragCoord.xy).x*1.5; lit+=step(bias,textureCube(shadow,d+(s*cos(a)+t*sin(a))*l*.014).r)*.25; } }
 vec3 M=p==4?-N:N;
 vec3 o=shine(vP,M,W,lampP,lampC*level,c,p==4?1.:rough,p==4?0.:vK.w>1.5?0.:vK.w,p==4?.35:.0)*lit+shine(vP,p==4?M:N,W,fillP,fillC*fill,c,rough,0.,.3);
 vec3 a=min(vP-boxA,boxB-vP); a=smoothstep(vec3(-.05),vec3(.8),a); float lo=min(a.x,min(a.y,a.z)); float ao=a.x*a.y*a.z/max(.02,lo); ao=.25+.75*ao;
 o+=c*(bounce*level*(.7+.3*N.y)*ao+vec3(.010,.013,.022)*ao+fillC*fill*.02*ao);
 o+=c*(e>0.?e*level:-e*rest*(1.-level*.9));
 gl_FragColor=vec4(o*(1.+hover*.35),1.); }`;
const distanceMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { lampP: { value: new THREE.Vector3() } }, vertexShader: `attribute vec4 prop; varying float e; varying vec3 w; void main(){ e=prop.y; w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`, fragmentShader: `varying float e; varying vec3 w; uniform vec3 lampP; void main(){ if(e>.95) discard; gl_FragColor=vec4(distance(w,lampP)); }` });

const FLOOR = -1.45, TOP = 1.38;
const shell = (b, { wall, back = wall, floor = '#6b4226', wp = 2, bp = wp, fp = 1, hw = 1.65, deep = 3, top = TOP, low = FLOOR, ceiling = wall }) => {
  const z = -.32 - deep / 2, h = top - low, y = (top + low) / 2; b.hw = hw; b.deep = deep; b.top = top; b.low = low;
  b.plane(0, y, -.32 - deep, hw * 2, h, back, { p: bp, r: .9 }); b.plane(-hw, y, z, deep, h, wall, { ry: Math.PI / 2, p: wp, r: .9 }); b.plane(hw, y, z, deep, h, wall, { ry: -Math.PI / 2, p: wp, r: .9 });
  b.plane(0, low, z, hw * 2, deep, floor, { rx: -Math.PI / 2, p: fp, r: .45 }); b.plane(0, top, z, hw * 2, deep, ceiling, { rx: Math.PI / 2, r: .95 });
  for (const s of [-1, 1]) b.plane(s * (hw + .95) / 2, y, -.325, hw - .95, h, wall, { ry: Math.PI, r: .9 });
};
const lampShade = (b, x, y, z, color, r = .17, glow = 9, cord = 1) => { b.lathe([[.02, .1], [r * .5, .07], [r, -.05], [r * .96, -.055], [r * .4, .05]], x, y, z, color, { r: .35 }); b.ball(x, y - .035, z, .045, .045, .045, '#ffd9a0', { e: glow }); b.cyl(x, y + .1 + cord / 2, z, .006, .006, cord, '#1b1714'); };
const plant = (b, rnd, x, y, z, size, hue = .3, glow = 0, n = 16) => { b.cyl(x, y + size * .16, z, size * .24, size * .17, size * .32, '#a5573a', { r: .8 }); for (let i = 0; i < n; i++) { const a = rnd() * 6.283, up = .35 + rnd() * .7, l = size * (.35 + rnd() * .45), c = new THREE.Color().setHSL(hue + rnd() * .08, .5, .16 + rnd() * .2); b.ball(x + Math.cos(a) * l * .55, y + size * .34 + l * up, z + Math.sin(a) * l * .55, l * .13, l * .5, l * .2, c, { rz: -Math.cos(a) * (1.4 - up), rx: Math.sin(a) * (1.4 - up), ry: a, r: .4, e: glow }); } };
const sofa = (b, x, z, w, color) => { b.box(x, FLOOR + .22, z, w, .3, .75, color, { r: .95 }); b.box(x, FLOOR + .52, z - .32, w, .55, .2, color, { r: .95 }); for (const s of [-1, 1]) b.box(x + s * w / 2, FLOOR + .34, z, .18, .5, .8, color, { r: .95 }); };
const frame = (b, x, y, z, w, h, color, o) => { b.box(x, y, z, w + .06, h + .06, .03, '#2c1d14', { r: .4 }); b.plane(x, y, z + .018, w, h, color, o); };
const curtain = (b, x, w, color, z = -.42, pattern = 0) => { const g = new THREE.PlaneGeometry(w, 2.1, Math.ceil(w * 60), 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 42 + Math.sin(p.getX(i) * 9) * 2) * .035); g.computeVertexNormals(); b.at(g, x, -.12, z, color, { r: .95, p: pattern }); };

export const resident = { cat: true }; // 부엌 창가에 고양이가 있는지
// lamp, fill: [x, y, z, 색, 세기]. live가 돌려주는 함수는 매 장면마다 불린다.
const ROOMS = {
  kitchen: { bounce: ['#ffae6b', .34], glow: '#ff9d4a', lamp: [-.02, .5, -1.09, '#ffbd78', 6.4], fill: [-.02, -.35, -1.2, '#4b86ff', .25], build(b, live) {
    const D = -1.95; b.root.makeTranslation(0, -.12, 0); b.hw = 2.1; b.deep = 1.65; b.top = 1.5; b.low = -1.6;
    b.plane(0, 1.05, D, 4.4, 1.5, '#d9a47e', { r: .9 }); b.plane(0, -.3, D + .01, 4.4, 1.2, '#4b9a74', { p: 3, r: .2 }); for (const s of [-1, 1]) b.plane(s * 2.1, 0, -1.1, 1.75, 3.4, '#d9a47e', { ry: -s * Math.PI / 2, r: .9 });
    b.plane(0, 1.6, -1.1, 4.4, 1.75, '#d9a47e', { rx: Math.PI / 2 }); b.plane(0, -1.6, -1.1, 4.4, 1.75, '#7a4526', { rx: -Math.PI / 2, p: 1 });
    b.box(0, -.47, D + .34, 4.3, .055, .66, '#a35f34', { p: 1, r: .4 }); b.box(0, -1, D + .3, 4.2, 1, .58, '#7a4526', { p: 1 }); b.box(-.05, .36, D + .13, 1.75, .034, .24, '#a35f34', { p: 1 }); b.box(0, -.59, -.35, 2.1, .03, .34, '#a35f34', { p: 1 });
    [['#d95a3a', -.46, .17], ['#e8a83a', -.33, .13], ['#8fae4a', -.2, .19], ['#a5573a', .5, .15], ['#d8b070', .63, .12]].forEach(([c, x, h]) => b.cyl(x, .378 + h / 2, D + .13, .05, .05, h, c, { r: .25 }));
    b.ball(.22, .45, D + .13, .11, .08, .11, '#3f7f94', { r: .25 }); b.at(new THREE.TorusGeometry(.08, .009, 6, 16, Math.PI), .22, .5, D + .13, '#22242a'); b.lathe([[.03, 0], [.09, .1], [.085, .1], [.03, .02]], -.7, .378, D + .13, '#e9dfca', { r: .3 });
    b.box(-.02, -.385, D + .44, .67, .11, .45, '#93a9ae', { r: .3 }); b.lathe([[.001, .16], [.16, .16], [.21, .175], [.23, .34], [.24, .365], [.215, .35], [.2, .3], [.001, .3]], -.02, -.44, D + .44, '#c47a2e', { r: .3, m: .55 }); for (const s of [-1, 1]) b.at(new THREE.TorusGeometry(.055, .012, 6, 14), -.02 + s * .235, -.14, D + .44, '#c47a2e', { r: .3, m: .5 }); b.box(1, -.3, D + .42, .1, .045, .02, '#ffd070', { ry: -.3, e: 1.2 }); b.at(new THREE.CylinderGeometry(.055, .055, .02, 16), .93, -.35, D + .44, '#2a1410', { rx: Math.PI / 2 });
    for (let i = 0; i < 12; i++) b.at(new THREE.ConeGeometry(.012, .055, 5), -.02 + Math.cos(i * .5236) * .1, -.3, D + .44 + Math.sin(i * .5236) * .1, '#3a78ff', { e: 3 });
    b.box(1.02, -.34, D + .36, .34, .2, .1, '#b8301f', { ry: -.3, r: .3 }); b.box(1.72, -.3, D + .4, .8, 2.2, .7, '#b9c8c0', { r: .3 }); b.lathe([[.05, 0], [.11, .1], [.1, .1], [.04, .02]], -.56, -.44, D + .42, '#2f5a70', { r: .3 });
    b.at(new THREE.TorusGeometry(.125, .014, 6, 24), .93, .82, D + .04, '#9c2a20'); b.plane(.93, .82, D + .035, .2, .2, '#e9dfca'); for (const [x, r] of [[-.62, .07], [-.44, .1], [1.12, .12]]) b.cyl(x, -.1, D + .075, r, r, .03, '#26282e', { rx: Math.PI / 2, r: .4 });
    b.lathe([[.02, .07], [.06, .04], [.13, .012], [.2, -.07], [.12, 0]], -.02, .7, -1.09, '#0f4a42', { r: .3 }); b.ball(-.02, .65, -1.09, .04, .04, .04, '#ffd9a0', { e: 14 }); b.cyl(-.02, 1.1, -1.09, .006, .006, .8, '#1b1714');
    curtain(b, -.8, .5, '#a5573a', -.27);
    live(b => { b.lathe([[.001, 0], [.115, .005], [.138, .06], [.128, .15], [.092, .26], [.066, .35], [.05, .4], [.001, .41]], .56, -.455, -.345, '#17110f'); b.ball(.55, -.05, -.4, .075, .065, .072, '#17110f'); for (const s of [-1, 1]) b.at(new THREE.ConeGeometry(.03, .07, 5), .55 + s * .042, .02, -.4, '#17110f'); b.limb([.62, -.4, -.24], [.8, -.42, -.27], .022, .02, '#17110f'); }, m => { m.visible = resident.cat; });
  } },
  desk: { lift: 0.42, bounce: ['#ffb27a', .13], glow: '#ff9a48', lamp: [-.42, -.02, -.95, '#ffb062', 2.6], fill: [.5, -.15, -.85, '#6fa8ff', .22], build(b, live, rnd) {
    shell(b, { wall: '#5b6a63', back: '#7a6a55', floor: '#5a3820' });
    for (let y = 0; y < 5; y++) { const yy = FLOOR + .25 + y * .5; b.box(.1, yy, -3.05, 3, .035, .3, '#6b4226', { p: 1 }); if (y < 5) b.plane(.1, yy + .22, -2.98, 2.94, .4, '#ffffff', { p: 5, m: 48, r: .8 }); }
    b.box(0, -.62, -.9, 1.7, .05, .75, '#8a5530', { p: 1, r: .4 }); for (const s of [-1, 1]) b.box(s * .8, -1.05, -.9, .06, .8, .7, '#5a3820');
    b.limb([-.72, -.59, -.8], [-.62, -.2, -.85], .012, .012, '#c8472c'); b.limb([-.62, -.2, -.85], [-.44, .02, -.93], .012, .012, '#c8472c'); b.at(new THREE.ConeGeometry(.12, .15, 14, 1, true), -.42, .03, -.95, '#c8472c', { r: .3 }); b.ball(-.42, -.01, -.95, .04, .04, .04, '#ffd9a0', { e: 9 });
    b.box(.5, -.4, -.82, .44, .3, .02, '#1c1e22', { rx: .2 }); for (let i = 0; i < 6; i++) b.box(-.75 + rnd() * .04, -.575 + i * .035, -1.1, .24, .032, .18, ['#a03a2a', '#2f5a70', '#d8b070', '#5f7a44'][i % 4], { ry: rnd() * .3 });
    b.box(-.12, -.585, -.78, .3, .012, .22, '#f0e4cc'); b.cyl(.2, -.54, -.72, .04, .035, .09, '#e9dfca', { r: .3 }); b.box(.02, -.75, -1.65, .5, .06, .45, '#3a2a22'); b.box(.02, -.35, -1.86, .5, .7, .05, '#3a2a22');
    live(q => { q.person({ hip: [0, -.68, -1.6], chest: [0, -.2, -1.48], head: [-.02, .1, -1.36], elbows: [[-.3, -.48, -1.2], [.3, -.48, -1.2]], hands: [[-.16, -.54, -.92], [.12, -.54, -.92]], shirt: '#c9a24a', bun: true }); }, (m, t) => { const nod = Math.max(0, Math.sin(t * .35)) ** 6; m.rotation.x = nod * .1; m.position.y = -nod * .03 + Math.sin(t * 1.3) * .004; });
  } },
  // greenhouse.js와 같은 자리에 같은 물건을 둔다. 다가가다 바뀌는 순간이 티 나지 않게
  plants: { bounce: ['#cfe0c0', .16], glow: '#ff9fb0', lamp: [0, .79, -1.45, '#ffd3cc', 5.4], fill: [.24, -.25, -.6, '#30ffc0', 0], glowFill: .9, build(b, live, rnd) {
    const BACK = -3.1, T = -.585; shell(b, { wall: '#2f5a48', back: '#2f5a48', floor: '#6b5640', wp: 0, hw: 1.75, deep: 2.78 }); b.plane(0, -.97, BACK + .01, 3.5, .95, '#2f6a5c', { p: 3, r: .2 });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, -.38, .3, .06, .38, .3, .06, 0, .4, -.05, -.34, .62, -.05, .34, .62, -.05, 0, 1, -.28], 3)); g.setIndex([0, 3, 1, 0, 2, 3, 1, 3, 4, 3, 2, 5, 4, 3, 6, 3, 5, 6]); g.computeVertexNormals();
    const green = (hue, light = .27) => new THREE.Color().setHSL(hue + (rnd() - .5) * .035, .46, light * (.62 + rnd() * .5)), turn = new THREE.Object3D(); turn.rotation.order = 'YXZ';
    const leaf = (x, y, z, a, up, size, wide, hue, glow, light) => { turn.position.set(x, y, z); turn.rotation.set(Math.PI / 2 * (1 - up), a, 0); turn.scale.set(size * wide, size, size); turn.updateMatrix(); b.put(g, turn.matrix, green(hue, light), { r: .4, e: -glow * (.4 + rnd() * .9) }); };
    const pot = (x, y, z, r, h, c) => { b.cyl(x, y + h / 2, z, r * 1.05, r * .72, h, c, { r: .6 }); return [x, y + h * .9, z]; };
    const bush = ([x, y, z], n, size, wide, hue, up = .7) => { for (let i = 0; i < n; i++) leaf(x, y, z, i * 2.4 + rnd() * .5, up * (1 - i / n * .65) + rnd() * .12, size * (.7 + rnd() * .4), wide, hue, .7); };
    const stalky = ([x, y, z], n, reach, size, hue, light) => { for (let i = 0; i < n; i++) { const a = i * 2.4 + rnd() * .6, h = reach * (.55 + rnd() * .55), r = reach * (.25 + rnd() * .4), t = [x + Math.sin(a) * r, y + h, Math.max(BACK + .15, z + Math.cos(a) * r)]; b.tube([[x, y, z], [x + Math.sin(a) * r * .35, y + h * .7, z + Math.cos(a) * r * .35], t], .01, '#40582c', {}, 5, 3); leaf(...t, a, .1 - rnd() * .5, size * (.75 + rnd() * .4), 1, hue, .6, light); } };
    b.box(0, -.6, -.4, 2.2, .03, .4, '#7d5638', { p: 1, r: .4 }); for (const [y, w, x] of [[-.12, 3, 0], [.44, 1.5, .55]]) b.box(x, y, BACK + .16, w, .035, .28, '#7d5638', { p: 1 });
    for (const [x, y, w, h] of [[-1.12, .5, .34, .46], [-.68, .56, .28, .38]]) { frame(b, x, y, BACK + .02, w, h, '#8d846c'); bush([x, y - h * .4, BACK + .06], 9, h * .5, .3, .24, .95); }
    stalky(pot(-1.12, FLOOR, -1.85, .24, .42, '#b4603e'), 15, 1.15, .52, .32, .24); stalky(pot(-1.5, FLOOR + .5, -2.6, .2, .3, '#8f4a33'), 9, .8, .4, .3); stalky(pot(.62, FLOOR + .35, -2.45, .2, .3, '#39606a'), 16, .75, .3, .27); stalky(pot(-.32, FLOOR + .4, -2.35, .18, .3, '#c79a45'), 22, .5, .24, .29);
    pot(1.2, FLOOR, -2.05, .23, .4, '#dfd3bd'); b.limb([1.2, -1.1, -2.05], [1.22, .3, -2.08], .024, .018, '#5d4632'); for (let i = 0; i < 34; i++) { const t = i / 34; leaf(1.2, -.55 + t * .95, -2.05, i * 2.4, .45 - (1 - t) * .5, .3 + rnd() * .12, .6, .3, .5, .23); }
    [-1.45, -1.02, -.6, -.2, .2, .55, .95, 1.35].forEach((x, i) => bush(pot(x, -.1, BACK + .17, .08, .14, ['#b4603e', '#dfd3bd', '#8f4a33', '#39606a', '#c79a45'][i % 5]), 12, i % 7 === 1 ? .36 : .19, i % 7 === 1 ? .2 : .8, .29, i % 7 === 1 ? .97 : .7));
    [-.02, .38, .8, 1.15].forEach((x, i) => bush(pot(x, .46, BACK + .17, .07, .12, '#73665a'), 11, i === 1 ? .3 : .16, i === 1 ? .2 : .8, .28, i === 1 ? .97 : .65));
    for (const [x, z, l, hue] of [[-.62, -.95, .62, .28], [.74, -.8, .5, .31], [.12, -1.95, .55, .25]]) { b.ball(x, .71, z, .1, .06, .1, '#a5573a'); b.cyl(x, 1.1, z, .004, .004, .65, '#d8c8a8'); bush([x, .75, z], 10, .13, .8, hue, .6); for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283 + rnd(), h = l * (.4 + rnd() * .65); for (let k = 0; k < h * 17; k++) leaf(x + Math.sin(a) * .15 + (rnd() - .5) * .04, .7 - k / 17, z + Math.cos(a) * .15, rnd() * 6.283, -.7, .062 * (.8 + rnd() * .5), .85, hue, 1); } }
    b.box(0, .885, -1.45, 1.36, .045, .13, '#a86440'); b.box(0, .852, -1.45, 1.24, .034, .034, '#ffd0cc', { e: 9 });
    bush(pot(-.78, T, -.42, .062, .105, '#8f4a33'), 16, .14, .95, .27); bush(pot(-.45, T, -.42, .072, .12, '#c8bca6'), 13, .17, .6, .31, .55); b.ball(-.455, T + .43, -.385, .03, .045, .03, '#e0d0e8'); b.limb([-.45, T + .1, -.42], [-.455, T + .4, -.385], .005, .005, '#40582c'); bush(pot(-.6, T, -.72, .08, .136, '#39606a'), 18, .2, .8, .24);
    pot(-.13, T, -.39, .042, .07, '#39606a'); b.ball(-.13, T + .11, -.39, .031, .06, .031, '#4d7747'); bush(pot(.62, T, -.72, .07, .12, '#b4603e'), 14, .36, .18, .3, .97); bush(pot(.89, T, -.45, .066, .11, '#c79a45'), 26, .23, .4, .28, .5);
    b.lathe([[.001, 0], [.07, .006], [.058, .115], [.028, .135], [.001, .134]], .66, T, -.39, '#c9774a', { r: .3 }); b.limb([.6, T + .03, -.39], [.5, T + .15, -.39], .009, .009, '#c9774a'); b.at(new THREE.TorusGeometry(.05, .006, 5, 14), .745, T + .1, -.39, '#c9774a');
    b.cyl(.235, T + .017, -.55, .2, .21, .035, '#7d5638'); b.ball(.235, T + .035, -.55, .165, .06, .165, '#3f6428'); for (const [x, z, h, r] of [[-.05, .03, .15, .036], [.02, -.02, .21, .05], [.075, .04, .1, .027], [-.09, -.03, .09, .024]]) { b.cyl(.235 + x, T + .07 + h / 2, -.55 + z, h * .05, h * .06, h, '#e8e4d4', { e: -.6 }); b.ball(.235 + x, T + .07 + h, -.55 + z, r, r * .6, r, '#d9efe6', { e: -2.4 }); }
    for (const [x, z, h, r] of [[-1.35, -1.35, .3, .1], [-1.22, -1.22, .2, .065], [1.42, -1.5, .34, .11], [1.3, -1.35, .22, .07]]) { b.cyl(x, -.9 + h / 2, z, .014, .017, h, '#e8e4d4', { e: -.6 }); b.ball(x, -.9 + h, z, r, r * .55, r, '#d9efe6', { e: -2.4 }); } for (const x of [-1.2, 1.28]) b.box(x, FLOOR + .28, -1.35, .55, .6, .4, '#7d5638', { p: 1 });
  } },
  space: { lift: 0.12, bounce: ['#5a7cff', .12], glow: '#5f86ff', lamp: [.1, .2, -1.7, '#ffcf7a', 2.6], fill: [-.8, .8, -1, '#4a6cff', 1.5], build(b, live) {
    shell(b, { wall: '#1a2456', back: '#101a48', floor: '#2a2440', wp: 6, bp: 6, ceiling: '#0a1030' });
    b.ball(.1, .2, -1.7, .17, .17, .17, '#ffc060', { e: 7 }); b.cyl(.1, .9, -1.7, .005, .005, 1.1, '#888');
    [[.42, .055, '#c9b8a0', 1.1], [.62, .085, '#4a90ff', .74], [.86, .07, '#ff6a3c', .5], [1.15, .14, '#e8b070', .3]].forEach(([d, r, c, v], i) => { b.at(new THREE.TorusGeometry(d, .0035, 4, 48), .1, .2, -1.7, '#a08a60', { rx: Math.PI / 2 }); live(q => { q.ball(d, 0, 0, r, r, r, c, { r: .5, e: .12 }); if (i === 3) q.at(new THREE.RingGeometry(.19, .28, 32), d, 0, 0, '#ffd9a0', { rx: 1.2, e: .1 }); }, (m, t) => { m.position.set(.1, .2, -1.7); m.rotation.y = t * v + i * 1.9; }); });
    b.limb([-.72, -.75, -.7], [-.35, -.2, -.6], .055, .075, '#d8d0c0', { r: .3 }); for (const x of [-.75, -.55, -.4]) b.limb([-.56, -.55, -.66], [x, FLOOR, -.66 + (x + .56) * .8], .014, .014, '#8a5530');
    b.box(.75, -1.05, -2.6, 1.6, .45, 1, '#3a4a9a', { r: .95 }); b.ball(.35, -.76, -2.7, .25, .1, .2, '#e8e0f0'); live(q => q.person({ hip: [.45, -.95, -1.1], chest: [.45, -.6, -1.1], head: [.45, -.28, -1.12], turn: 2.6, elbows: [[.25, -.72, -1], [.68, -.72, -1.05]], hands: [[.3, -.85, -.9], [.6, -.85, -.95]], shirt: '#e8dcc0', pants: '#334' }), (m, t) => { m.rotation.y = 0; m.position.y = Math.sin(t * 1.1) * .006; });
  } },
  tv: { lift: 0.42, bounce: ['#ff9d5c', .035], glow: '#6f9cff', lamp: [1.05, .35, -2.5, '#ff9a4c', 3], fill: [-.7, -.25, -1.4, '#7fb0ff', 3.2], flicker: true, build(b, live) {
    shell(b, { wall: '#8a5a4a', back: '#a06a4c', floor: '#4a2e1c' });
    b.box(-1.5, -1.1, -1.4, .4, .6, 1.5, '#4a2e1c', { p: 1 }); b.box(-1.0, -.3, -1.5, .06, .75, 1.25, '#101114', { r: .2 }); b.plane(-.965, -.3, -1.5, 1.18, .68, '#8fb8ff', { ry: Math.PI / 2, e: 1.6 });
    sofa(b, .45, -1.35, 1.6, '#4f7060'); b.box(.1, FLOOR + .56, -1.45, .4, .35, .16, '#d99a3a', { rz: .3, rx: -.2 }); b.cyl(1.05, -.5, -2.5, .012, .012, 1.8, '#c8a060'); b.cyl(1.05, .4, -2.5, .13, .2, .26, '#ffc88a', { e: 1.7 });
    frame(b, .1, .55, -3.29, .7, .5, '#5a8a8a'); frame(b, .75, .7, -3.29, .3, .4, '#d8a060'); b.cyl(-.2, -1.2, -1.2, .35, .35, .05, '#8a5530', { p: 1 }); b.cyl(-.2, -1.33, -1.2, .04, .05, .24, '#5a3820'); b.lathe([[.04, 0], [.13, .08], [.12, .08]], -.2, -1.17, -1.2, '#e9dfca');
    live(q => { q.person({ hip: [.45, -.98, -1.25], chest: [.47, -.5, -1.37], head: [.42, -.2, -1.33], turn: -.9, elbows: [[.17, -.72, -1.2], [.71, -.72, -1.15]], hands: [[.25, -.8, -.97], [.5, -.78, -.95]], knees: [[.15, -.95, -.8], [.37, -.95, -.72]], feet: [[.1, -1.38, -.75], [.35, -1.38, -.7]], shirt: '#b8412c', pants: '#3a4a5a', long: true }); q.ball(.9, -.95, -1.15, .22, .13, .13, '#d8a05a'); q.ball(.74, -.84, -1.05, .09, .08, .08, '#d8a05a'); }, (m, t) => { m.position.y = Math.sin(t * 1.2) * .004; });
  } },
  piano: { lift: 0.34, bounce: ['#ffc07a', .22], glow: '#ffa552', lamp: [.2, .62, -1.55, '#ffc27c', 4.6], fill: [-.8, 0, -1.3, '#ff9a60', .2], build(b, live, rnd) {
    shell(b, { wall: '#b87a5a', back: '#c98a5c', floor: '#6b4226' }); lampShade(b, .2, .68, -1.55, '#e8dcc0', .2, 10);
    b.box(-1.05, -.85, -1.75, .55, 1.2, 1.4, '#2a1510', { r: .18 }); b.box(-.72, -.72, -1.75, .3, .06, 1.35, '#2a1510', { r: .18 }); b.box(-.68, -.68, -1.75, .2, .03, 1.25, '#f0e8d8', { r: .3 }); b.box(-.98, -.1, -1.75, .04, .28, .4, '#f0e8d8');
    b.box(-.25, -.95, -1.75, .34, .07, .6, '#5a2018', { r: .5 }); for (const z of [-2, -1.5]) b.box(-.25, -1.2, z, .28, .45, .05, '#2a1510'); frame(b, .4, .35, -3.29, .9, .65, '#3f7f94'); frame(b, 1.15, .1, -3.29, .35, .5, '#e8c070'); plant(b, rnd, 1.25, FLOOR, -2.6, 1.05, .28, 0, 20); b.cyl(.55, FLOOR + .01, -1.7, .7, .7, .015, '#a03a2a', { r: .95 });
    live(q => q.person({ hip: [-.25, -.85, -1.75], chest: [-.28, -.38, -1.75], head: [-.33, -.02, -1.75], turn: -1.57, elbows: [[-.42, -.55, -1.5], [-.42, -.55, -2]], hands: [[-.66, -.62, -1.55], [-.66, -.62, -1.92]], knees: [[-.6, -.88, -1.65], [-.6, -.88, -1.87]], feet: [[-.6, -1.4, -1.65], [-.6, -1.4, -1.87]], shirt: '#5f7a8a', pants: '#2c2a30' }), (m, t) => { m.rotation.z = Math.sin(t * 1.5) * .028; m.position.x = Math.sin(t * 1.5) * .02 - .02; });
  } },
  birthday: { lift: 0.12, bounce: ['#ffbe86', .24], glow: '#ff9d50', lamp: [0, .72, -1.7, '#ffc58a', 4.6], fill: [0, -.42, -1.45, '#ff8a30', .7], candle: true, build(b, live) {
    shell(b, { wall: '#c8a878', back: '#b8605a', floor: '#6b4226' }); lampShade(b, 0, .78, -1.7, '#d8b040', .22, 10);
    b.cyl(0, -.72, -1.5, .75, .75, .05, '#9a6238', { p: 1, r: .4 }); b.cyl(0, -1.1, -1.5, .06, .1, .7, '#5a3820'); b.cyl(0, -.66, -1.45, .2, .2, .1, '#f4ece0'); b.cyl(0, -.58, -1.45, .13, .13, .08, '#f0b0b0'); for (let i = 0; i < 6; i++) { const a = i * 1.047, x = Math.cos(a) * .085, z = -1.45 + Math.sin(a) * .085; b.cyl(x, -.51, z, .007, .007, .08, '#7fb8e8'); b.ball(x, -.45, z, .011, .024, .011, '#ffb050', { e: 12 }); b.ball(x, -.45, z, .012, .025, .012, '#ffb050', { e: -14 }); }
    for (let i = 0; i < 13; i++) { const x = -1.45 + i * .24, y = .92 - Math.sin(i / 12 * Math.PI) * .28; b.at(new THREE.ConeGeometry(.08, .16, 3), x, y, -3.2, ['#e8c040', '#3f8fa0', '#e8e0d0', '#d0503a'][i % 4], { rx: Math.PI }); }
    for (const [x, y, c] of [[-1.2, .5, '#d0503a'], [-1.05, .8, '#e8c040'], [-1.35, .85, '#4f90b0']]) { b.ball(x, y, -2.4, .14, .17, .14, c, { r: .25 }); b.cyl(x, y - .6, -2.4, .003, .003, .9, '#eee'); }
    [['#4a7a9a', -.72, -1.7, 1.2, 0, true], ['#d8a040', .72, -1.75, -1.2, 1.5, false], ['#7a9a5a', .1, -2.35, 0, 3, false]].forEach(([c, x, z, turn, ph, long]) => { const s = Math.sin(turn), k = Math.cos(turn); live(q => q.person({ hip: [x, -.92, z], chest: [x, -.42, z], head: [x, -.06, z], turn, elbows: [[x - k * .24 + s * .1, -.6, z + s * .24 + k * .1], [x + k * .24 + s * .1, -.6, z - s * .24 + k * .1]], hands: [[x - k * .06 + s * .24, -.46, z + s * .06 + k * .24], [x + k * .06 + s * .24, -.46, z - s * .06 + k * .24]], shirt: c, long }), (m, t) => { m.position.y = Math.abs(Math.sin(t * 2.2 + ph)) * .02; m.rotation.z = Math.sin(t * 1.1 + ph) * .012; }); });
  } },
  dancer: { bounce: ['#ffb070', .1], glow: '#ffa04a', lamp: [.1, .1, -3.1, '#ffb468', 15], fill: [0, .6, -2, '#ff8a50', .2], moving: true, build(b, live) {
    shell(b, { wall: '#c89a6a', back: '#c89a6a', floor: '#6b4226' }); b.ball(.1, .1, -3.1, .06, .06, .06, '#ffd9a0', { e: 3 }); curtain(b, 0, 2.3, '#f0d4ac', -.45, 4);
    b.cyl(-1.15, -1, -1.2, .02, .02, .9, '#222'); plant(b, () => .5 + Math.sin(b.count) * .5, .95, FLOOR + .35, -1.1, .8, .3, 0, 12);
    const p = [-.12, -.02, -.95]; live(q => q.person({ hip: [0, -.55, 0], chest: [.02, -.1, 0], head: [.03, .3, 0], turn: .3, knees: [[-.13, -1, .05], [.16, -.98, .05]], feet: [[-.2, -1.42, 0], [.22, -1.42, 0]], elbows: [[-.36, .16, .05], [.4, .08, .05]], hands: [[-.3, .46, .08], [.34, .38, .08]], shirt: '#333', pants: '#333', bun: true }), (m, t) => { m.position.set(p[0] + Math.sin(t * 1.6) * .24, Math.abs(Math.sin(t * 3.2)) * .05, p[2]); m.rotation.set(0, Math.sin(t * .8) * 1.3, Math.sin(t * 3.2) * .09); });
  } },
  aquarium: { lift: 0.1, bounce: ['#4fc8d8', .12], glow: '#45c8e0', lamp: [.05, .3, -1.35, '#7fe8ff', 3.4], fill: [.05, -.35, -1.0, '#38b8e0', 1.1], build(b, live, rnd) {
    shell(b, { wall: '#40566a', back: '#34485c', floor: '#33302e' }); b.box(.05, -1.05, -1.35, 1.8, .8, .55, '#33231a', { p: 1 }); b.box(.05, .27, -1.35, 1.74, .08, .5, '#17191c');
    b.plane(.05, -.2, -1.58, 1.66, .85, '#1f8fb8', { e: .9 }); b.box(.05, -.6, -1.35, 1.66, .06, .46, '#d8c090'); for (const x of [-.8, .9]) b.box(x, -.2, -1.35, .02, .86, .5, '#7fd8e8', { e: .2 }); b.box(.05, .22, -1.12, 1.7, .012, .01, '#bff4ff', { e: 2 });
    for (let i = 0; i < 9; i++) { const x = -.68 + rnd() * 1.45; b.tube([[x, -.58, -1.4], [x + .04, -.4, -1.38], [x - .03, -.2 + rnd() * .1, -1.4]], .02, ['#3fae5a', '#8fc84a', '#d0508a'][i % 3], { e: .22 }, 8, 4); } b.ball(.45, -.55, -1.38, .16, .11, .1, '#5a5a62'); b.ball(-.5, -.56, -1.36, .1, .07, .08, '#6a6a72');
    for (let i = 0; i < 9; i++) { const c = ['#ff7a2a', '#ffd23a', '#ff4a4a', '#f4f4ff'][i % 4], y = -.42 + rnd() * .5, z = -1.45 + rnd() * .25, v = .16 + rnd() * .2, s = .7 + rnd() * .6; live(q => { q.ball(0, 0, 0, .075 * s, .042 * s, .02 * s, c, { r: .3, e: .55 }); q.at(new THREE.ConeGeometry(.04 * s, .06 * s, 4), -.09 * s, 0, 0, c, { rz: -Math.PI / 2, sz: .3, e: .55 }); }, (m, t) => { const a = t * v + i * 2.1, x = Math.sin(a) * .66; m.position.set(.05 + x, y + Math.sin(t * .9 + i) * .04, z); m.rotation.y = Math.cos(a) > 0 ? Math.sin(t * 9 + i) * .16 : Math.PI + Math.sin(t * 9 + i) * .16; }); }
    frame(b, -1, .7, -3.29, .5, .4, '#7a90a0'); live(q => q.person({ hip: [-1.02, -.95, -1.2], chest: [-1, -.5, -1.2], head: [-.96, -.14, -1.2], turn: 1.4, elbows: [[-.86, -.66, -1.42], [-.86, -.66, -1]], hands: [[-.74, -.42, -1.32], [-.74, -.42, -1.1]], shirt: '#c8b090' }), (m, t) => { m.position.y = Math.sin(t) * .005; });
  } },
  attic: { lift: 0.3, bounce: ['#ff9a5c', .2], glow: '#ff9040', lamp: [.1, .5, -1.1, '#ffae66', 3], fill: [-.7, -.5, -.9, '#ff5a7a', .5], build(b, live, rnd) {
    shell(b, { wall: '#8a4a3a', back: '#a05a40', floor: '#5a3820', deep: 1.9, hw: 1.2, top: 1, low: -1.2 }); lampShade(b, .1, .55, -1.1, '#d0503a', .2, 9, .4); frame(b, .55, .3, -2.19, .5, .65, '#e8c070'); frame(b, -.45, .35, -2.19, .4, .5, '#3f7f94');
    b.box(0, -.85, -1.75, 1.9, .4, .75, '#c8b090', { r: .95 }); b.box(0, -.62, -1.7, 1.9, .1, .7, '#b8603a', { r: .95 }); plant(b, rnd, .75, -.95, -.75, .8, .27); b.cyl(-.75, -.9, -.8, .13, .16, .5, '#d0506a', { e: .5 }); b.ball(-.75, -.6, -.8, .09, .14, .09, '#ff6a8a', { e: 1.6 });
    live(q => { q.person({ hip: [0, -.5, -1.4], chest: [0, -.08, -1.45], head: [.02, .26, -1.4], elbows: [[-.3, -.2, -1.25], [.27, -.25, -1.2]], hands: [[-.34, 0, -1.08], [.08, -.22, -1.08]], knees: [[-.25, -.45, -1], [.25, -.45, -1]], feet: [[.12, -.75, -1.05], [-.12, -.75, -1.05]], shirt: '#e8dcc0', pants: '#3a4a6a' }); q.ball(.12, -.24, -1.1, .17, .13, .05, '#c87a30', { r: .25 }); q.limb([.02, -.18, -1.08], [-.48, .06, -1.05], .02, .016, '#5a3018'); }, (m, t) => { m.rotation.z = Math.sin(t * 1.9) * .02; });
  } },
  stairs: { bounce: ['#ffd8a0', .3], glow: '#ffc880', lamp: [0, 2.6, -.9, '#ffe0b0', 5], fill: [0, -1.4, -.9, '#ffd8a0', 0], build(b) {
    b.hw = .85; b.deep = 1.9; b.top = 4.4; b.low = -4.4; const z = -1.25; b.plane(0, 0, -2.2, 1.7, 8.8, '#d8d0b8', { r: .8 }); for (const s of [-1, 1]) b.plane(s * .85, 0, z, 1.9, 8.8, '#d8d0b8', { ry: -s * Math.PI / 2 });
    for (let f = -2; f < 2; f++) for (let i = 0; i < 9; i++) { const k = f & 1 ? -1 : 1; b.box(k * (-.72 + i * .18), f * 1.5 + i * .165, k > 0 ? -1.7 : -1, .19, .06, .7, '#8a8478'); }
    for (let f = -2; f < 2; f++) { const k = f & 1 ? -1 : 1; b.limb([k * -.75, f * 1.5 + .85, -1.35], [k * .75, f * 1.5 + 2.25, -1.35], .022, .022, '#a03a2a'); } b.ball(0, 2.7, -.9, .09, .04, .09, '#fff0d0', { e: 9 }); b.ball(0, -.2, -1, .09, .04, .09, '#fff0d0', { e: 9 });
  } },
  laundry: { bounce: ['#d8f0ff', .4], glow: '#bfe6ff', lamp: [-1.2, 1, -1.5, '#e4f4ff', 5.5], fill: [1.5, .9, -1.4, '#d8f0ff', 4.5], build(b, live) {
    const hw = 3, low = -1.45, top = 1.35, z = -1.75; b.hw = hw; b.deep = 2.9; b.top = top; b.low = low; b.plane(0, -.05, -3.2, 6, 2.8, '#e8ecec', { p: 3, r: .3 }); for (const s of [-1, 1]) b.plane(s * hw, -.05, z, 2.9, 2.8, '#9fd0d0', { ry: -s * Math.PI / 2 }); b.plane(0, low, z, 6, 2.9, '#b8c0c0', { rx: -Math.PI / 2, p: 3, r: .2 }); b.plane(0, top, z, 6, 2.9, '#e8ecec', { rx: Math.PI / 2 });
    for (const x of [-1.9, -.4, 1.1, 2.3]) b.box(x, 1.31, -1.5, .9, .04, .14, '#f0faff', { e: 7 });
    for (const s of [-1, 1]) b.plane(s * (hw - .01), low + .45, z, 2.9, .9, '#e8ecec', { ry: -s * Math.PI / 2, p: 3, r: .3 }); b.box(2.65, low + .92, -2.95, .7, 1.84, .5, '#9fd0d0');
    for (let r = 0; r < 2; r++) for (let i = 0; i < 7; i++) { if (i === 3) continue; const x = -2.5 + i * .74, y = low + .48 + r * .92, on = (i * 5 + r * 3) % 4 !== 1; b.box(x, y, -2.85, .71, .9, .68, r ? '#f0f2f0' : '#e4eaea', { r: .3 }); b.at(new THREE.TorusGeometry(.232, .03, 8, 28), x, y - .06, -2.5, '#a8b0b4', { r: .25, m: .7 }); b.cyl(x, y - .06, -2.52, .21, .21, .04, '#16242c', { rx: Math.PI / 2, r: .1 }); b.box(x, y + .355, -2.505, .64, .115, .02, '#1d6c78', { r: .3 }); b.box(x - .25, y + .355, -2.49, .05, .035, .02, on ? '#50ff90' : '#ffb040', { e: 3 });
      if (on) live(q => { const c = ['#a8321f', '#c8bea8', '#28568c', '#b87a1c', '#5c4378']; for (let k = 0; k < 5; k++) q.ball(Math.cos(k * 1.25) * .1, Math.sin(k * 1.25) * .1 - .03, 0, .09, .07, .03, c[(k + i) % 5], { r: .9, e: .06, rz: k }); }, (m, t) => { m.position.set(x, y - .06, -2.49); m.rotation.z = t * (2.6 + i * .13 % .6); }); }
    { const x = -.28; b.box(x, low + .94, -2.85, .71, 1.82, .68, '#f0f2f0', { r: .3 }); b.at(new THREE.TorusGeometry(.353, .032, 10, 40), x, -.5, -2.5, '#a8b0b4', { r: .25, m: .7 }); b.cyl(x, -.5, -2.52, .33, .33, .04, '#16242c', { rx: Math.PI / 2, r: .1 }); b.box(x, .21, -2.505, .64, .2, .02, '#1d6c78', { r: .3 }); b.box(x - .02, .21, -2.49, .16, .06, .01, '#a8c4ff', { e: 1.6 }); b.at(new THREE.TorusGeometry(.17, .012, 6, 28, 4.6), x, .86, -3.14, '#a8c4ff', { e: 3, rz: 1.1 }); // 달이 도는 큰 세탁기
      live(q => { q.ball(0, 0, 0, .205, .205, .02, '#f0e6cc', { r: 1, e: .75 }); for (const [a, c, r] of [[-.06, .05, .06], [.05, .08, .035], [.07, -.05, .05], [-.03, -.09, .03]]) q.ball(a, c, .014, r, r, .01, '#b8ae98', { r: 1, e: .7 }); }, (m, t) => { m.position.set(x, -.49 + Math.sin(t * .9) * .012, -2.49); m.rotation.z = t * .25; }); }
    b.box(-1.85, .68, -3.09, 1.5, .03, .2, '#8a4a2c', { p: 1 }); ['#c9543c', '#e3d9c4', '#2d6f8a', '#e0a93e', '#e3d9c4', '#5b8a62', '#c9543c'].forEach((c, i) => b.cyl(-2.48 + i * .2, .78, -3.09, .035, .05, .17, c, { r: .35 })); b.cyl(1.72, .86, -3.16, .17, .17, .05, '#f0f2f0', { rx: Math.PI / 2 }); b.at(new THREE.TorusGeometry(.17, .014, 6, 28), 1.72, .86, -3.13, '#1d6c78'); b.box(1.76, .88, -3.12, .1, .012, .01, '#222'); b.box(1.72, .9, -3.12, .012, .09, .01, '#222');
    b.box(1.12, low + .43, -1.42, 1.9, .04, .38, '#8a4a2c', { p: 1 }); for (const x of [.34, 1.9]) b.box(x, low + .21, -1.42, .05, .4, .34, '#22252a'); b.box(-1.6, low + .72, -1.1, 1.5, .045, .6, '#d8d6ce'); for (const x of [-2.26, -.94]) for (const q of [-1.33, -.87]) b.cyl(x, low + .36, q, .016, .016, .7, '#888'); ['#7fa3bd', '#e4d3bd', '#c98f7a', '#e9e4da', '#6d8f86'].forEach((c, i) => b.box(-1.92, low + .77 + i * .058, -1.08, .38, .054, .28, c, { r: .95 })); ['#e4d3bd', '#e9e4da', '#7fa3bd'].forEach((c, i) => b.box(-1.58, low + .77 + i * .058, -1.16, .26, .054, .24, c, { r: .95, ry: .1 })); b.lathe([[.16, 0], [.24, .22], [.22, .22], [.15, .02]], -1.14, low + .74, -1.08, '#b98a55'); for (let k = 0; k < 5; k++) b.ball(-1.14 + Math.cos(k * 1.3) * .1, low + .96, -1.08 + Math.sin(k * 1.3) * .1, .1, .06, .09, ['#7fa3bd', '#e9e4da', '#c98f7a', '#e4d3bd', '#6d8f86'][k], { r: .95 });
    b.limb([2, low + .1, -1.4], [2.08, low + .66, -1.4], .02, .05, '#1f4a86'); b.limb([2.08, low + .66, -1.4], [2.11, low + .92, -1.4], .012, .012, '#8a4a2c'); b.cyl(2.62, low + .15, -.85, .17, .13, .3, '#d8d2c4'); for (let k = 0; k < 12; k++) b.at(new THREE.ConeGeometry(.03, .75, 4), 2.62 + Math.cos(k * 2.4) * .12, low + .64, -.85 + Math.sin(k * 2.4) * .12, '#2f6a45', { rz: -Math.cos(k * 2.4) * .16, rx: Math.sin(k * 2.4) * .16, r: .45 });
    live(q => { const y = low + .45, z = -1.42; q.person({ hip: [.66, y + .1, z], chest: [.66, y + .36, z - .02], head: [.66, y + .68, z - .06], turn: Math.PI, elbows: [[.9, y + .2, z - .06], [.42, y + .2, z - .06]], hands: [[.75, y + .13, z - .3], [.57, y + .13, z - .3]], knees: [[.76, y + .05, z - .42], [.56, y + .05, z - .42]], feet: [[.76, low + .05, z - .4], [.56, low + .05, z - .4]], shirt: '#c98a1e', pants: '#2e3d5c' }); q.at(new THREE.TorusGeometry(.135, .012, 6, 20, Math.PI), .66, y + .66, z - .05, '#b8382c'); for (const s of [-1, 1]) q.ball(.66 + s * .13, y + .64, z - .05, .025, .04, .04, '#b8382c'); }, (m, t) => { m.position.y = Math.sin(t * 1.35) * .004; });
  } },
};

const cube = new THREE.CubeCamera(.03, 12, null);
export function createRoom(id, { x, y, z = 0 }, rnd) {
  const R = ROOMS[id], bag = new Bag(), group = new THREE.Group(), parts = [], lift = R.lift || 0, at = ([a, b, c]) => new THREE.Vector3(x + a, y + lift + b, z + c), tint = ([c, k]) => new THREE.Color(c).multiplyScalar(k); group.position.set(x, y + lift, z);
  const uniforms = { lampP: { value: at(R.lamp) }, lampC: { value: tint(R.lamp.slice(3)) }, fillP: { value: at(R.fill) }, fillC: { value: tint(R.fill.slice(3)) }, bounce: { value: tint(R.bounce) }, boxA: { value: null }, boxB: { value: null }, origin: { value: group.position }, level: { value: 1 }, fill: { value: 1 }, time: { value: 0 }, hover: { value: 0 }, rest: { value: 1 }, shadow: { value: null } };
  const material = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexColors: true, uniforms, vertexShader, fragmentShader });
  R.build(bag, (make, move) => { const q = new Bag(); q.root.copy(bag.root); make(q); const m = q.mesh(material); parts.push([m, move]); group.add(m); }, rnd);
  uniforms.boxA.value = at([-bag.hw, bag.low, -.32 - bag.deep]); uniforms.boxB.value = at([bag.hw, bag.top, 0]);
  group.add(bag.mesh(material));
  const rt = new THREE.WebGLCubeRenderTarget(R.moving ? 128 : 256, { type: THREE.HalfFloatType }), scene = new THREE.Scene(); uniforms.shadow.value = rt.texture;
  const shade = () => { // 등에서 본 거리를 담아 그림자로 쓴다
    const parent = group.parent; scene.add(group); scene.overrideMaterial = distanceMat; distanceMat.uniforms.lampP.value.copy(uniforms.lampP.value); cube.renderTarget = rt; cube.position.copy(uniforms.lampP.value);
    for (const c of cube.children) c.layers.set(0); const auto = renderer.autoClear, clear = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(); renderer.autoClear = true; renderer.setClearColor('#fff', 1);
    cube.update(renderer, scene); renderer.autoClear = auto; renderer.setClearColor(clear, alpha); parent?.add(group);
  };
  let tick = 0;
  return {
    id, group, uniforms, glow: new THREE.Color(R.glow), candle: R.candle, glowFill: R.glowFill, shade,
    update(time, level, hover, rest) {
      uniforms.rest.value = rest;
      uniforms.level.value = level; uniforms.time.value = time; uniforms.hover.value = hover; for (const [m, move] of parts) move(m, time);
      let f = 1; if (R.flicker) f = level * (.55 + .3 * Math.sin(Math.floor(time * 2.3) * 12.9) + .15 * Math.sin(time * 17)); else if (R.candle) f = rest * (1 - level * .8) * (1.5 + .2 * Math.sin(time * 11) + .14 * Math.sin(time * 17.3)); else if (R.glowFill) f = (1 - level) * rest; else f = level; uniforms.fill.value = f;
      if (R.glowFill) uniforms.fillC.value.set('#30ffc0').multiplyScalar(R.glowFill);
      if (R.moving && level > .05 && !(tick++ % 2)) shade();
    },
  };
}
