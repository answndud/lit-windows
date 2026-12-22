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
const distanceMat = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  uniforms: { lampP: { value: new THREE.Vector3() } },
  vertexShader: `attribute vec4 prop; varying float e; varying vec3 w; void main(){ e=prop.y; w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
  fragmentShader: `varying float e; varying vec3 w; uniform vec3 lampP; void main(){ if(e>.95) discard; gl_FragColor=vec4(distance(w,lampP)); }`,
});

const FLOOR = -1.45,
  TOP = 1.38;
const shell = (
  b,
  { wall, back = wall, floor = '#6b4226', wp = 2, bp = wp, fp = 1, hw = 1.65, deep = 3, top = TOP, low = FLOOR, ceiling = wall },
) => {
  const z = -0.32 - deep / 2,
    h = top - low,
    y = (top + low) / 2;
  b.hw = hw;
  b.deep = deep;
  b.top = top;
  b.low = low;
  b.plane(0, y, -0.32 - deep, hw * 2, h, back, { p: bp, r: 0.9 });
  b.plane(-hw, y, z, deep, h, wall, { ry: Math.PI / 2, p: wp, r: 0.9 });
  b.plane(hw, y, z, deep, h, wall, { ry: -Math.PI / 2, p: wp, r: 0.9 });
  b.plane(0, low, z, hw * 2, deep, floor, { rx: -Math.PI / 2, p: fp, r: 0.45 });
  b.plane(0, top, z, hw * 2, deep, ceiling, { rx: Math.PI / 2, r: 0.95 });
  for (const s of [-1, 1]) b.plane((s * (hw + 0.95)) / 2, y, -0.325, hw - 0.95, h, wall, { ry: Math.PI, r: 0.9 });
};
const lampShade = (b, x, y, z, color, r = 0.17, glow = 9, cord = 1) => {
  b.lathe(
    [
      [0.02, 0.1],
      [r * 0.5, 0.07],
      [r, -0.05],
      [r * 0.96, -0.055],
      [r * 0.4, 0.05],
    ],
    x,
    y,
    z,
    color,
    { r: 0.35 },
  );
  b.ball(x, y - 0.035, z, 0.045, 0.045, 0.045, '#ffd9a0', { e: glow });
  b.cyl(x, y + 0.1 + cord / 2, z, 0.006, 0.006, cord, '#1b1714');
};
const plant = (b, rnd, x, y, z, size, hue = 0.3, glow = 0, n = 16) => {
  b.cyl(x, y + size * 0.16, z, size * 0.24, size * 0.17, size * 0.32, '#a5573a', { r: 0.8 });
  for (let i = 0; i < n; i++) {
    const a = rnd() * 6.283,
      up = 0.35 + rnd() * 0.7,
      l = size * (0.35 + rnd() * 0.45),
      c = new THREE.Color().setHSL(hue + rnd() * 0.08, 0.5, 0.16 + rnd() * 0.2);
    b.ball(x + Math.cos(a) * l * 0.55, y + size * 0.34 + l * up, z + Math.sin(a) * l * 0.55, l * 0.13, l * 0.5, l * 0.2, c, {
      rz: -Math.cos(a) * (1.4 - up),
      rx: Math.sin(a) * (1.4 - up),
      ry: a,
      r: 0.4,
      e: glow,
    });
  }
};
const sofa = (b, x, z, w, color) => {
  b.box(x, FLOOR + 0.22, z, w, 0.3, 0.75, color, { r: 0.95 });
  b.box(x, FLOOR + 0.52, z - 0.32, w, 0.55, 0.2, color, { r: 0.95 });
  for (const s of [-1, 1]) b.box(x + (s * w) / 2, FLOOR + 0.34, z, 0.18, 0.5, 0.8, color, { r: 0.95 });
};
const frame = (b, x, y, z, w, h, color, o) => {
  b.box(x, y, z, w + 0.06, h + 0.06, 0.03, '#2c1d14', { r: 0.4 });
  b.plane(x, y, z + 0.018, w, h, color, o);
};
const curtain = (b, x, w, color, z = -0.42, pattern = 0) => {
  const g = new THREE.PlaneGeometry(w, 2.1, Math.ceil(w * 60), 1),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 42 + Math.sin(p.getX(i) * 9) * 2) * 0.035);
  g.computeVertexNormals();
  b.at(g, x, -0.12, z, color, { r: 0.95, p: pattern });
};

export const resident = { cat: true }; // 부엌 창가에 고양이가 있는지
// lamp, fill: [x, y, z, 색, 세기]. live가 돌려주는 함수는 매 장면마다 불린다.
const ROOMS = {
  kitchen: {
    bounce: ['#ffae6b', 0.34],
    glow: '#ff9d4a',
    lamp: [-0.02, 0.5, -1.09, '#ffbd78', 6.4],
    fill: [-0.02, -0.35, -1.2, '#4b86ff', 0.25],
    build(b, live) {
      const D = -1.95;
      b.root.makeTranslation(0, -0.12, 0);
      b.hw = 2.1;
      b.deep = 1.65;
      b.top = 1.5;
      b.low = -1.6;
      b.plane(0, 1.05, D, 4.4, 1.5, '#d9a47e', { r: 0.9 });
      b.plane(0, -0.3, D + 0.01, 4.4, 1.2, '#4b9a74', { p: 3, r: 0.2 });
      for (const s of [-1, 1]) b.plane(s * 2.1, 0, -1.1, 1.75, 3.4, '#d9a47e', { ry: (-s * Math.PI) / 2, r: 0.9 });
      b.plane(0, 1.6, -1.1, 4.4, 1.75, '#d9a47e', { rx: Math.PI / 2 });
      b.plane(0, -1.6, -1.1, 4.4, 1.75, '#7a4526', { rx: -Math.PI / 2, p: 1 });
      b.box(0, -0.47, D + 0.34, 4.3, 0.055, 0.66, '#a35f34', { p: 1, r: 0.4 });
      b.box(0, -1, D + 0.3, 4.2, 1, 0.58, '#7a4526', { p: 1 });
      b.box(-0.05, 0.36, D + 0.13, 1.75, 0.034, 0.24, '#a35f34', { p: 1 });
      b.box(0, -0.59, -0.35, 2.1, 0.03, 0.34, '#a35f34', { p: 1 });
      [
        ['#d95a3a', -0.46, 0.17],
        ['#e8a83a', -0.33, 0.13],
        ['#8fae4a', -0.2, 0.19],
        ['#a5573a', 0.5, 0.15],
        ['#d8b070', 0.63, 0.12],
      ].forEach(([c, x, h]) => b.cyl(x, 0.378 + h / 2, D + 0.13, 0.05, 0.05, h, c, { r: 0.25 }));
      b.ball(0.22, 0.45, D + 0.13, 0.11, 0.08, 0.11, '#3f7f94', { r: 0.25 });
      b.at(new THREE.TorusGeometry(0.08, 0.009, 6, 16, Math.PI), 0.22, 0.5, D + 0.13, '#22242a');
      b.lathe(
        [
          [0.03, 0],
          [0.09, 0.1],
          [0.085, 0.1],
          [0.03, 0.02],
        ],
        -0.7,
        0.378,
        D + 0.13,
        '#e9dfca',
        { r: 0.3 },
      );
      b.box(-0.02, -0.385, D + 0.44, 0.67, 0.11, 0.45, '#93a9ae', { r: 0.3 });
      b.lathe(
        [
          [0.001, 0.16],
          [0.16, 0.16],
          [0.21, 0.175],
          [0.23, 0.34],
          [0.24, 0.365],
          [0.215, 0.35],
          [0.2, 0.3],
          [0.001, 0.3],
        ],
        -0.02,
        -0.44,
        D + 0.44,
        '#c47a2e',
        { r: 0.3, m: 0.55 },
      );
      for (const s of [-1, 1])
        b.at(new THREE.TorusGeometry(0.055, 0.012, 6, 14), -0.02 + s * 0.235, -0.14, D + 0.44, '#c47a2e', { r: 0.3, m: 0.5 });
      b.box(1, -0.3, D + 0.42, 0.1, 0.045, 0.02, '#ffd070', { ry: -0.3, e: 1.2 });
      b.at(new THREE.CylinderGeometry(0.055, 0.055, 0.02, 16), 0.93, -0.35, D + 0.44, '#2a1410', { rx: Math.PI / 2 });
      for (let i = 0; i < 12; i++)
        b.at(
          new THREE.ConeGeometry(0.012, 0.055, 5),
          -0.02 + Math.cos(i * 0.5236) * 0.1,
          -0.3,
          D + 0.44 + Math.sin(i * 0.5236) * 0.1,
          '#3a78ff',
          { e: 3 },
        );
      b.box(1.02, -0.34, D + 0.36, 0.34, 0.2, 0.1, '#b8301f', { ry: -0.3, r: 0.3 });
      b.box(1.72, -0.3, D + 0.4, 0.8, 2.2, 0.7, '#b9c8c0', { r: 0.3 });
      b.lathe(
        [
          [0.05, 0],
          [0.11, 0.1],
          [0.1, 0.1],
          [0.04, 0.02],
        ],
        -0.56,
        -0.44,
        D + 0.42,
        '#2f5a70',
        { r: 0.3 },
      );
      b.at(new THREE.TorusGeometry(0.125, 0.014, 6, 24), 0.93, 0.82, D + 0.04, '#9c2a20');
      b.plane(0.93, 0.82, D + 0.035, 0.2, 0.2, '#e9dfca');
      for (const [x, r] of [
        [-0.62, 0.07],
        [-0.44, 0.1],
        [1.12, 0.12],
      ])
        b.cyl(x, -0.1, D + 0.075, r, r, 0.03, '#26282e', { rx: Math.PI / 2, r: 0.4 });
      b.lathe(
        [
          [0.02, 0.07],
          [0.06, 0.04],
          [0.13, 0.012],
          [0.2, -0.07],
          [0.12, 0],
        ],
        -0.02,
        0.7,
        -1.09,
        '#0f4a42',
        { r: 0.3 },
      );
      b.ball(-0.02, 0.65, -1.09, 0.04, 0.04, 0.04, '#ffd9a0', { e: 14 });
      b.cyl(-0.02, 1.1, -1.09, 0.006, 0.006, 0.8, '#1b1714');
      curtain(b, -0.8, 0.5, '#a5573a', -0.27);
      live(
        b => {
          b.lathe(
            [
              [0.001, 0],
              [0.115, 0.005],
              [0.138, 0.06],
              [0.128, 0.15],
              [0.092, 0.26],
              [0.066, 0.35],
              [0.05, 0.4],
              [0.001, 0.41],
            ],
            0.56,
            -0.455,
            -0.345,
            '#17110f',
          );
          b.ball(0.55, -0.05, -0.4, 0.075, 0.065, 0.072, '#17110f');
          for (const s of [-1, 1]) b.at(new THREE.ConeGeometry(0.03, 0.07, 5), 0.55 + s * 0.042, 0.02, -0.4, '#17110f');
          b.limb([0.62, -0.4, -0.24], [0.8, -0.42, -0.27], 0.022, 0.02, '#17110f');
        },
        m => {
          m.visible = resident.cat;
        },
      );
    },
  },
  desk: {
    lift: 0.42,
    bounce: ['#ffb27a', 0.13],
    glow: '#ff9a48',
    lamp: [-0.42, -0.02, -0.95, '#ffb062', 2.6],
    fill: [0.5, -0.15, -0.85, '#6fa8ff', 0.22],
    build(b, live, rnd) {
      shell(b, { wall: '#5b6a63', back: '#7a6a55', floor: '#5a3820' });
      for (let y = 0; y < 5; y++) {
        const yy = FLOOR + 0.25 + y * 0.5;
        b.box(0.1, yy, -3.05, 3, 0.035, 0.3, '#6b4226', { p: 1 });
        if (y < 5) b.plane(0.1, yy + 0.22, -2.98, 2.94, 0.4, '#ffffff', { p: 5, m: 48, r: 0.8 });
      }
      b.box(0, -0.62, -0.9, 1.7, 0.05, 0.75, '#8a5530', { p: 1, r: 0.4 });
      for (const s of [-1, 1]) b.box(s * 0.8, -1.05, -0.9, 0.06, 0.8, 0.7, '#5a3820');
      b.limb([-0.72, -0.59, -0.8], [-0.62, -0.2, -0.85], 0.012, 0.012, '#c8472c');
      b.limb([-0.62, -0.2, -0.85], [-0.44, 0.02, -0.93], 0.012, 0.012, '#c8472c');
      b.at(new THREE.ConeGeometry(0.12, 0.15, 14, 1, true), -0.42, 0.03, -0.95, '#c8472c', { r: 0.3 });
      b.ball(-0.42, -0.01, -0.95, 0.04, 0.04, 0.04, '#ffd9a0', { e: 9 });
      b.box(0.5, -0.4, -0.82, 0.44, 0.3, 0.02, '#1c1e22', { rx: 0.2 });
      for (let i = 0; i < 6; i++)
        b.box(-0.75 + rnd() * 0.04, -0.575 + i * 0.035, -1.1, 0.24, 0.032, 0.18, ['#a03a2a', '#2f5a70', '#d8b070', '#5f7a44'][i % 4], {
          ry: rnd() * 0.3,
        });
      b.box(-0.12, -0.585, -0.78, 0.3, 0.012, 0.22, '#f0e4cc');
      b.cyl(0.2, -0.54, -0.72, 0.04, 0.035, 0.09, '#e9dfca', { r: 0.3 });
      b.box(0.02, -0.75, -1.65, 0.5, 0.06, 0.45, '#3a2a22');
      b.box(0.02, -0.35, -1.86, 0.5, 0.7, 0.05, '#3a2a22');
      live(
        q => {
          q.person({
            hip: [0, -0.68, -1.6],
            chest: [0, -0.2, -1.48],
            head: [-0.02, 0.1, -1.36],
            elbows: [
              [-0.3, -0.48, -1.2],
              [0.3, -0.48, -1.2],
            ],
            hands: [
              [-0.16, -0.54, -0.92],
              [0.12, -0.54, -0.92],
            ],
            shirt: '#c9a24a',
            bun: true,
          });
        },
        (m, t) => {
          const nod = Math.max(0, Math.sin(t * 0.35)) ** 6;
          m.rotation.x = nod * 0.1;
          m.position.y = -nod * 0.03 + Math.sin(t * 1.3) * 0.004;
        },
      );
    },
  },
  // greenhouse.js와 같은 자리에 같은 물건을 둔다. 다가가다 바뀌는 순간이 티 나지 않게
  plants: {
    bounce: ['#cfe0c0', 0.16],
    glow: '#ff9fb0',
    lamp: [0, 0.79, -1.45, '#ffd3cc', 5.4],
    fill: [0.24, -0.25, -0.6, '#30ffc0', 0],
    glowFill: 0.9,
    build(b, live, rnd) {
      const BACK = -3.1,
        T = -0.585;
      shell(b, { wall: '#2f5a48', back: '#2f5a48', floor: '#6b5640', wp: 0, hw: 1.75, deep: 2.78 });
      b.plane(0, -0.97, BACK + 0.01, 3.5, 0.95, '#2f6a5c', { p: 3, r: 0.2 });
      const g = new THREE.BufferGeometry();
      g.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(
          [0, 0, 0, -0.38, 0.3, 0.06, 0.38, 0.3, 0.06, 0, 0.4, -0.05, -0.34, 0.62, -0.05, 0.34, 0.62, -0.05, 0, 1, -0.28],
          3,
        ),
      );
      g.setIndex([0, 3, 1, 0, 2, 3, 1, 3, 4, 3, 2, 5, 4, 3, 6, 3, 5, 6]);
      g.computeVertexNormals();
      const green = (hue, light = 0.27) => new THREE.Color().setHSL(hue + (rnd() - 0.5) * 0.035, 0.46, light * (0.62 + rnd() * 0.5)),
        turn = new THREE.Object3D();
      turn.rotation.order = 'YXZ';
      const leaf = (x, y, z, a, up, size, wide, hue, glow, light) => {
        turn.position.set(x, y, z);
        turn.rotation.set((Math.PI / 2) * (1 - up), a, 0);
        turn.scale.set(size * wide, size, size);
        turn.updateMatrix();
        b.put(g, turn.matrix, green(hue, light), { r: 0.4, e: -glow * (0.4 + rnd() * 0.9) });
      };
      const pot = (x, y, z, r, h, c) => {
        b.cyl(x, y + h / 2, z, r * 1.05, r * 0.72, h, c, { r: 0.6 });
        return [x, y + h * 0.9, z];
      };
      const bush = ([x, y, z], n, size, wide, hue, up = 0.7) => {
        for (let i = 0; i < n; i++)
          leaf(x, y, z, i * 2.4 + rnd() * 0.5, up * (1 - (i / n) * 0.65) + rnd() * 0.12, size * (0.7 + rnd() * 0.4), wide, hue, 0.7);
      };
      const stalky = ([x, y, z], n, reach, size, hue, light) => {
        for (let i = 0; i < n; i++) {
          const a = i * 2.4 + rnd() * 0.6,
            h = reach * (0.55 + rnd() * 0.55),
            r = reach * (0.25 + rnd() * 0.4),
            t = [x + Math.sin(a) * r, y + h, Math.max(BACK + 0.15, z + Math.cos(a) * r)];
          b.tube([[x, y, z], [x + Math.sin(a) * r * 0.35, y + h * 0.7, z + Math.cos(a) * r * 0.35], t], 0.01, '#40582c', {}, 5, 3);
          leaf(...t, a, 0.1 - rnd() * 0.5, size * (0.75 + rnd() * 0.4), 1, hue, 0.6, light);
        }
      };
      b.box(0, -0.6, -0.4, 2.2, 0.03, 0.4, '#7d5638', { p: 1, r: 0.4 });
      for (const [y, w, x] of [
        [-0.12, 3, 0],
        [0.44, 1.5, 0.55],
      ])
        b.box(x, y, BACK + 0.16, w, 0.035, 0.28, '#7d5638', { p: 1 });
      for (const [x, y, w, h] of [
        [-1.12, 0.5, 0.34, 0.46],
        [-0.68, 0.56, 0.28, 0.38],
      ]) {
        frame(b, x, y, BACK + 0.02, w, h, '#8d846c');
        bush([x, y - h * 0.4, BACK + 0.06], 9, h * 0.5, 0.3, 0.24, 0.95);
      }
      stalky(pot(-1.12, FLOOR, -1.85, 0.24, 0.42, '#b4603e'), 15, 1.15, 0.52, 0.32, 0.24);
      stalky(pot(-1.5, FLOOR + 0.5, -2.6, 0.2, 0.3, '#8f4a33'), 9, 0.8, 0.4, 0.3);
      stalky(pot(0.62, FLOOR + 0.35, -2.45, 0.2, 0.3, '#39606a'), 16, 0.75, 0.3, 0.27);
      stalky(pot(-0.32, FLOOR + 0.4, -2.35, 0.18, 0.3, '#c79a45'), 22, 0.5, 0.24, 0.29);
      pot(1.2, FLOOR, -2.05, 0.23, 0.4, '#dfd3bd');
      b.limb([1.2, -1.1, -2.05], [1.22, 0.3, -2.08], 0.024, 0.018, '#5d4632');
      for (let i = 0; i < 34; i++) {
        const t = i / 34;
        leaf(1.2, -0.55 + t * 0.95, -2.05, i * 2.4, 0.45 - (1 - t) * 0.5, 0.3 + rnd() * 0.12, 0.6, 0.3, 0.5, 0.23);
      }
      [-1.45, -1.02, -0.6, -0.2, 0.2, 0.55, 0.95, 1.35].forEach((x, i) =>
        bush(
          pot(x, -0.1, BACK + 0.17, 0.08, 0.14, ['#b4603e', '#dfd3bd', '#8f4a33', '#39606a', '#c79a45'][i % 5]),
          12,
          i % 7 === 1 ? 0.36 : 0.19,
          i % 7 === 1 ? 0.2 : 0.8,
          0.29,
          i % 7 === 1 ? 0.97 : 0.7,
        ),
      );
      [-0.02, 0.38, 0.8, 1.15].forEach((x, i) =>
        bush(pot(x, 0.46, BACK + 0.17, 0.07, 0.12, '#73665a'), 11, i === 1 ? 0.3 : 0.16, i === 1 ? 0.2 : 0.8, 0.28, i === 1 ? 0.97 : 0.65),
      );
      for (const [x, z, l, hue] of [
        [-0.62, -0.95, 0.62, 0.28],
        [0.74, -0.8, 0.5, 0.31],
        [0.12, -1.95, 0.55, 0.25],
      ]) {
        b.ball(x, 0.71, z, 0.1, 0.06, 0.1, '#a5573a');
        b.cyl(x, 1.1, z, 0.004, 0.004, 0.65, '#d8c8a8');
        bush([x, 0.75, z], 10, 0.13, 0.8, hue, 0.6);
        for (let i = 0; i < 11; i++) {
          const a = (i / 11) * 6.283 + rnd(),
            h = l * (0.4 + rnd() * 0.65);
          for (let k = 0; k < h * 17; k++)
            leaf(
              x + Math.sin(a) * 0.15 + (rnd() - 0.5) * 0.04,
              0.7 - k / 17,
              z + Math.cos(a) * 0.15,
              rnd() * 6.283,
              -0.7,
              0.062 * (0.8 + rnd() * 0.5),
              0.85,
              hue,
              1,
            );
        }
      }
      b.box(0, 0.885, -1.45, 1.36, 0.045, 0.13, '#a86440');
      b.box(0, 0.852, -1.45, 1.24, 0.034, 0.034, '#ffd0cc', { e: 9 });
      bush(pot(-0.78, T, -0.42, 0.062, 0.105, '#8f4a33'), 16, 0.14, 0.95, 0.27);
      bush(pot(-0.45, T, -0.42, 0.072, 0.12, '#c8bca6'), 13, 0.17, 0.6, 0.31, 0.55);
      b.ball(-0.455, T + 0.43, -0.385, 0.03, 0.045, 0.03, '#e0d0e8');
      b.limb([-0.45, T + 0.1, -0.42], [-0.455, T + 0.4, -0.385], 0.005, 0.005, '#40582c');
      bush(pot(-0.6, T, -0.72, 0.08, 0.136, '#39606a'), 18, 0.2, 0.8, 0.24);
      pot(-0.13, T, -0.39, 0.042, 0.07, '#39606a');
      b.ball(-0.13, T + 0.11, -0.39, 0.031, 0.06, 0.031, '#4d7747');
      bush(pot(0.62, T, -0.72, 0.07, 0.12, '#b4603e'), 14, 0.36, 0.18, 0.3, 0.97);
      bush(pot(0.89, T, -0.45, 0.066, 0.11, '#c79a45'), 26, 0.23, 0.4, 0.28, 0.5);
      b.lathe(
        [
          [0.001, 0],
          [0.07, 0.006],
          [0.058, 0.115],
          [0.028, 0.135],
          [0.001, 0.134],
        ],
        0.66,
        T,
        -0.39,
        '#c9774a',
        { r: 0.3 },
      );
      b.limb([0.6, T + 0.03, -0.39], [0.5, T + 0.15, -0.39], 0.009, 0.009, '#c9774a');
      b.at(new THREE.TorusGeometry(0.05, 0.006, 5, 14), 0.745, T + 0.1, -0.39, '#c9774a');
      b.cyl(0.235, T + 0.017, -0.55, 0.2, 0.21, 0.035, '#7d5638');
      b.ball(0.235, T + 0.035, -0.55, 0.165, 0.06, 0.165, '#3f6428');
      for (const [x, z, h, r] of [
        [-0.05, 0.03, 0.15, 0.036],
        [0.02, -0.02, 0.21, 0.05],
        [0.075, 0.04, 0.1, 0.027],
        [-0.09, -0.03, 0.09, 0.024],
      ]) {
        b.cyl(0.235 + x, T + 0.07 + h / 2, -0.55 + z, h * 0.05, h * 0.06, h, '#e8e4d4', { e: -0.6 });
        b.ball(0.235 + x, T + 0.07 + h, -0.55 + z, r, r * 0.6, r, '#d9efe6', { e: -2.4 });
      }
      for (const [x, z, h, r] of [
        [-1.35, -1.35, 0.3, 0.1],
        [-1.22, -1.22, 0.2, 0.065],
        [1.42, -1.5, 0.34, 0.11],
        [1.3, -1.35, 0.22, 0.07],
      ]) {
        b.cyl(x, -0.9 + h / 2, z, 0.014, 0.017, h, '#e8e4d4', { e: -0.6 });
        b.ball(x, -0.9 + h, z, r, r * 0.55, r, '#d9efe6', { e: -2.4 });
      }
      for (const x of [-1.2, 1.28]) b.box(x, FLOOR + 0.28, -1.35, 0.55, 0.6, 0.4, '#7d5638', { p: 1 });
    },
  },
  space: {
    lift: 0.12,
    bounce: ['#5a7cff', 0.12],
    glow: '#5f86ff',
    lamp: [0.1, 0.2, -1.7, '#ffcf7a', 2.6],
    fill: [-0.8, 0.8, -1, '#4a6cff', 1.5],
    build(b, live) {
      shell(b, { wall: '#1f2c80', back: '#1c2a86', floor: '#4a4468', wp: 6, bp: 6, ceiling: '#111a50' });
      b.ball(0.1, 0.2, -1.7, 0.17, 0.17, 0.17, '#ffc060', { e: 7 });
      b.cyl(0.1, 0.9, -1.7, 0.005, 0.005, 1.1, '#888');
      [
        [0.42, 0.055, '#6e6257', 1.1],
        [0.62, 0.085, '#7fa8d8', 0.74],
        [0.86, 0.07, '#a04a2a', 0.5],
        [1.15, 0.14, '#d8b480', 0.3],
      ].forEach(([d, r, c, v], i) => {
        b.at(new THREE.TorusGeometry(d, 0.0035, 4, 48), 0.1, 0.2, -1.7, '#a08a60', { rx: Math.PI / 2 });
        live(
          q => {
            q.ball(d, 0, 0, r, r, r, c, { r: 0.5, e: 0.12 });
            if (i === 3) q.at(new THREE.RingGeometry(0.19, 0.28, 32), d, 0, 0, '#ffd9a0', { rx: 1.2, e: 0.1 });
          },
          (m, t) => {
            m.position.set(0.1, 0.2, -1.7);
            m.rotation.y = t * v + i * 1.9;
          },
        );
      });
      b.limb([-0.72, -0.75, -0.7], [-0.35, -0.14, -0.62], 0.056, 0.078, '#d8d0c0', { r: 0.3 });
      for (const x of [-0.75, -0.55, -0.4]) b.limb([-0.56, -0.55, -0.66], [x, FLOOR, -0.66 + (x + 0.56) * 0.8], 0.014, 0.014, '#8a5530');
      b.box(0.75, -1.05, -2.6, 1.6, 0.45, 1, '#3a4a9a', { r: 0.95 });
      b.box(0.42, -0.74, -2.68, 0.5, 0.16, 0.32, '#e8e0f0');
      // 창가 선반과 장난감
      b.box(0, -0.72, -0.36, 1.9, 0.03, 0.26, '#8a6a58', { p: 1 });
      ['#b5483c', '#d9a441', '#3f7f86'].forEach((c, i) => b.box(-0.2 - i * 0.012, -0.686 + i * 0.036, -0.4, 0.19, 0.034, 0.14, c));
      b.box(0.09, -0.68, -0.36, 0.062, 0.062, 0.062, '#c9574a');
      b.box(0.17, -0.672, -0.36, 0.062, 0.062, 0.062, '#4f8fd0');
      b.ball(0.61, -0.57, -0.37, 0.04, 0.04, 0.04, '#d9dce0', { r: 0.5 });
      b.box(0.61, -0.645, -0.37, 0.065, 0.1, 0.05, '#d9dce0');
      b.cyl(0.79, -0.6, -0.38, 0.03, 0.042, 0.19, '#dcd8cc');
      b.cyl(0.79, -0.475, -0.38, 0.002, 0.03, 0.065, '#c23b2c');
      live(
        q =>
          q.person({
            hip: [0.45, -0.88, -1.1],
            chest: [0.45, -0.62, -1.1],
            head: [0.45, -0.37, -1.12],
            turn: 2.75,
            elbows: [
              [0.27, -0.72, -1.08],
              [0.63, -0.72, -1.08],
            ],
            hands: [
              [0.3, -0.84, -1.2],
              [0.64, -0.86, -1.18],
            ],
            shirt: '#e8dcc0',
            pants: '#334',
          }),
        (m, t) => {
          m.rotation.y = 0;
          m.position.y = Math.sin(t * 1.1) * 0.006;
        },
      );
    },
  },
  tv: {
    lift: 0.42,
    bounce: ['#ff9d5c', 0.035],
    glow: '#6f9cff',
    lamp: [1.05, 0.35, -2.5, '#ff9a4c', 3],
    fill: [-0.7, -0.25, -1.4, '#7fb0ff', 3.2],
    flicker: true,
    build(b, live) {
      shell(b, { wall: '#8a5a4a', back: '#a06a4c', floor: '#4a2e1c' });
      b.box(-1.5, -1.1, -1.4, 0.4, 0.6, 1.5, '#4a2e1c', { p: 1 });
      b.box(-1.0, -0.3, -1.5, 0.06, 0.75, 1.25, '#101114', { r: 0.2 });
      b.plane(-0.965, -0.3, -1.5, 1.18, 0.68, '#8fb8ff', { ry: Math.PI / 2, e: 1.6 });
      sofa(b, 0.45, -1.35, 1.6, '#4f7060');
      b.box(0.1, FLOOR + 0.56, -1.45, 0.4, 0.35, 0.16, '#d99a3a', { rz: 0.3, rx: -0.2 });
      b.cyl(1.05, -0.5, -2.5, 0.012, 0.012, 1.8, '#c8a060');
      b.cyl(1.05, 0.4, -2.5, 0.13, 0.2, 0.26, '#ffc88a', { e: 1.7 });
      frame(b, 0.1, 0.55, -3.29, 0.7, 0.5, '#5a8a8a');
      frame(b, 0.75, 0.7, -3.29, 0.3, 0.4, '#d8a060');
      b.cyl(-0.2, -1.2, -1.2, 0.35, 0.35, 0.05, '#8a5530', { p: 1 });
      b.cyl(-0.2, -1.33, -1.2, 0.04, 0.05, 0.24, '#5a3820');
      b.lathe(
        [
          [0.04, 0],
          [0.13, 0.08],
          [0.12, 0.08],
        ],
        -0.2,
        -1.17,
        -1.2,
        '#e9dfca',
      );
      live(
        q => {
          q.person({
            hip: [0.45, -0.98, -1.25],
            chest: [0.47, -0.5, -1.37],
            head: [0.42, -0.2, -1.33],
            turn: -0.9,
            elbows: [
              [0.17, -0.72, -1.2],
              [0.71, -0.72, -1.15],
            ],
            hands: [
              [0.25, -0.8, -0.97],
              [0.5, -0.78, -0.95],
            ],
            knees: [
              [0.15, -0.95, -0.8],
              [0.37, -0.95, -0.72],
            ],
            feet: [
              [0.1, -1.38, -0.75],
              [0.35, -1.38, -0.7],
            ],
            shirt: '#b8412c',
            pants: '#3a4a5a',
            long: true,
          });
          q.ball(0.9, -0.95, -1.15, 0.22, 0.13, 0.13, '#d8a05a');
          q.ball(0.74, -0.84, -1.05, 0.09, 0.08, 0.08, '#d8a05a');
        },
        (m, t) => {
          m.position.y = Math.sin(t * 1.2) * 0.004;
        },
      );
    },
  },
  piano: {
    lift: 0.34,
    bounce: ['#ffc07a', 0.22],
    glow: '#ffa552',
    lamp: [0.2, 0.62, -1.55, '#ffc27c', 4.6],
    fill: [-0.8, 0, -1.3, '#ff9a60', 0.2],
    build(b, live, rnd) {
      shell(b, { wall: '#b87a5a', back: '#c98a5c', floor: '#6b4226' });
      lampShade(b, 0.2, 0.68, -1.55, '#e8dcc0', 0.2, 10);
      b.box(-1.05, -0.85, -1.75, 0.55, 1.2, 1.4, '#2a1510', { r: 0.18 });
      b.box(-0.72, -0.72, -1.75, 0.3, 0.06, 1.35, '#2a1510', { r: 0.18 });
      b.box(-0.68, -0.68, -1.75, 0.2, 0.03, 1.25, '#f0e8d8', { r: 0.3 });
      b.box(-0.98, -0.1, -1.75, 0.04, 0.28, 0.4, '#f0e8d8');
      b.box(-0.25, -0.95, -1.75, 0.34, 0.07, 0.6, '#5a2018', { r: 0.5 });
      for (const z of [-2, -1.5]) b.box(-0.25, -1.2, z, 0.28, 0.45, 0.05, '#2a1510');
      frame(b, 0.4, 0.35, -3.29, 0.9, 0.65, '#3f7f94');
      frame(b, 1.15, 0.1, -3.29, 0.35, 0.5, '#e8c070');
      plant(b, rnd, 1.25, FLOOR, -2.6, 1.05, 0.28, 0, 20);
      b.cyl(0.55, FLOOR + 0.01, -1.7, 0.7, 0.7, 0.015, '#a03a2a', { r: 0.95 });
      live(
        q =>
          q.person({
            hip: [-0.25, -0.85, -1.75],
            chest: [-0.28, -0.38, -1.75],
            head: [-0.33, -0.02, -1.75],
            turn: -1.57,
            elbows: [
              [-0.42, -0.55, -1.5],
              [-0.42, -0.55, -2],
            ],
            hands: [
              [-0.66, -0.62, -1.55],
              [-0.66, -0.62, -1.92],
            ],
            knees: [
              [-0.6, -0.88, -1.65],
              [-0.6, -0.88, -1.87],
            ],
            feet: [
              [-0.6, -1.4, -1.65],
              [-0.6, -1.4, -1.87],
            ],
            shirt: '#5f7a8a',
            pants: '#2c2a30',
          }),
        (m, t) => {
          m.rotation.z = Math.sin(t * 1.5) * 0.028;
          m.position.x = Math.sin(t * 1.5) * 0.02 - 0.02;
        },
      );
    },
  },
  birthday: {
    lift: 0.12,
    bounce: ['#ffbe86', 0.24],
    glow: '#ff9d50',
    lamp: [0, 0.72, -1.7, '#ffc58a', 4.6],
    fill: [0, -0.42, -1.45, '#ff8a30', 0.7],
    candle: true,
    build(b, live) {
      shell(b, { wall: '#c8a878', back: '#b8605a', floor: '#6b4226' });
      lampShade(b, 0, 0.78, -1.7, '#d8b040', 0.22, 10);
      b.cyl(0, -0.72, -1.5, 0.75, 0.75, 0.05, '#9a6238', { p: 1, r: 0.4 });
      b.cyl(0, -1.1, -1.5, 0.06, 0.1, 0.7, '#5a3820');
      b.cyl(0, -0.66, -1.45, 0.2, 0.2, 0.1, '#f4ece0');
      b.cyl(0, -0.58, -1.45, 0.13, 0.13, 0.08, '#f0b0b0');
      for (let i = 0; i < 6; i++) {
        const a = i * 1.047,
          x = Math.cos(a) * 0.085,
          z = -1.45 + Math.sin(a) * 0.085;
        b.cyl(x, -0.51, z, 0.007, 0.007, 0.08, '#7fb8e8');
        b.ball(x, -0.45, z, 0.011, 0.024, 0.011, '#ffb050', { e: 12 });
        b.ball(x, -0.45, z, 0.012, 0.025, 0.012, '#ffb050', { e: -14 });
      }
      for (let i = 0; i < 13; i++) {
        const x = -1.45 + i * 0.24,
          y = 0.92 - Math.sin((i / 12) * Math.PI) * 0.28;
        b.at(new THREE.ConeGeometry(0.08, 0.16, 3), x, y, -3.2, ['#e8c040', '#3f8fa0', '#e8e0d0', '#d0503a'][i % 4], { rx: Math.PI });
      }
      for (const [x, y, c] of [
        [-1.2, 0.5, '#d0503a'],
        [-1.05, 0.8, '#e8c040'],
        [-1.35, 0.85, '#4f90b0'],
      ]) {
        b.ball(x, y, -2.4, 0.14, 0.17, 0.14, c, { r: 0.25 });
        b.cyl(x, y - 0.6, -2.4, 0.003, 0.003, 0.9, '#eee');
      }
      [
        ['#4a7a9a', -0.72, -1.7, 1.2, 0, true],
        ['#d8a040', 0.72, -1.75, -1.2, 1.5, false],
        ['#7a9a5a', 0.1, -2.35, 0, 3, false],
      ].forEach(([c, x, z, turn, ph, long]) => {
        const s = Math.sin(turn),
          k = Math.cos(turn);
        live(
          q =>
            q.person({
              hip: [x, -0.92, z],
              chest: [x, -0.42, z],
              head: [x, -0.06, z],
              turn,
              elbows: [
                [x - k * 0.24 + s * 0.1, -0.6, z + s * 0.24 + k * 0.1],
                [x + k * 0.24 + s * 0.1, -0.6, z - s * 0.24 + k * 0.1],
              ],
              hands: [
                [x - k * 0.06 + s * 0.24, -0.46, z + s * 0.06 + k * 0.24],
                [x + k * 0.06 + s * 0.24, -0.46, z - s * 0.06 + k * 0.24],
              ],
              shirt: c,
              long,
            }),
          (m, t) => {
            m.position.y = Math.abs(Math.sin(t * 2.2 + ph)) * 0.02;
            m.rotation.z = Math.sin(t * 1.1 + ph) * 0.012;
          },
        );
      });
    },
  },
  dancer: {
    bounce: ['#ffb070', 0.1],
    glow: '#ffa04a',
    lamp: [0.1, 0.1, -3.1, '#ffb468', 15],
    fill: [0, 0.6, -2, '#ff8a50', 0.2],
    moving: true,
    build(b, live) {
      shell(b, { wall: '#c89a6a', back: '#c89a6a', floor: '#6b4226' });
      b.ball(0.1, 0.1, -3.1, 0.06, 0.06, 0.06, '#ffd9a0', { e: 3 });
      curtain(b, 0, 2.3, '#f0d4ac', -0.45, 4);
      b.cyl(-1.15, -1, -1.2, 0.02, 0.02, 0.9, '#222');
      plant(b, () => 0.5 + Math.sin(b.count) * 0.5, 0.95, FLOOR + 0.35, -1.1, 0.8, 0.3, 0, 12);
      const p = [-0.12, -0.02, -0.95];
      live(
        q =>
          q.person({
            hip: [0, -0.55, 0],
            chest: [0.02, -0.1, 0],
            head: [0.03, 0.3, 0],
            turn: 0.3,
            knees: [
              [-0.13, -1, 0.05],
              [0.16, -0.98, 0.05],
            ],
            feet: [
              [-0.2, -1.42, 0],
              [0.22, -1.42, 0],
            ],
            elbows: [
              [-0.36, 0.16, 0.05],
              [0.4, 0.08, 0.05],
            ],
            hands: [
              [-0.3, 0.46, 0.08],
              [0.34, 0.38, 0.08],
            ],
            shirt: '#333',
            pants: '#333',
            bun: true,
          }),
        (m, t) => {
          m.position.set(p[0] + Math.sin(t * 1.6) * 0.24, Math.abs(Math.sin(t * 3.2)) * 0.05, p[2]);
          m.rotation.set(0, Math.sin(t * 0.8) * 1.3, Math.sin(t * 3.2) * 0.09);
        },
      );
    },
  },
  aquarium: {
    lift: 0.1,
    bounce: ['#4fc8d8', 0.12],
    glow: '#45c8e0',
    lamp: [0.05, 0.3, -1.35, '#7fe8ff', 3.4],
    fill: [0.05, -0.35, -1.0, '#38b8e0', 1.1],
    build(b, live, rnd) {
      shell(b, { wall: '#3a5468', back: '#33495c', floor: '#33302e' });
      b.box(0.05, -1.065, -1.41, 1.86, 0.8, 0.76, '#33231a', { p: 1 });
      b.box(0.05, 0.27, -1.35, 1.74, 0.08, 0.5, '#17191c');
      b.plane(0.05, -0.2, -1.58, 1.66, 0.85, '#1a8496', { e: 0.9 });
      b.box(0.05, -0.6, -1.35, 1.66, 0.06, 0.46, '#d8c090');
      for (const x of [-0.8, 0.9]) b.box(x, -0.2, -1.35, 0.02, 0.86, 0.5, '#7fd8e8', { e: 0.2 });
      b.box(0.05, 0.22, -1.12, 1.7, 0.012, 0.01, '#bff4ff', { e: 2 });
      for (let i = 0; i < 40; i++) {
        const [cx, z, h, c] = [
            [-0.68, -1.5, 0.5, '#4f9a4a'],
            [0.76, -1.5, 0.48, '#57a850'],
            [-0.2, -1.52, 0.36, '#5f9a48'],
            [0.44, -1.52, 0.38, '#3f9a52'],
            [-0.66, -1.24, 0.2, '#b04a8a'],
            [0.78, -1.24, 0.21, '#a84a94'],
          ][i % 6],
          x = Math.max(-0.75, Math.min(0.85, cx + (rnd() - 0.5) * 0.2)),
          y = h * (0.6 + rnd() * 0.5);
        b.cyl(x, -0.55 + y / 2, z, 0.002, 0.012, y, c, { e: 0.16 });
      }
      b.ball(0.52, -0.47, -1.42, 0.17, 0.13, 0.1, '#4a5a56');
      b.ball(0.68, -0.52, -1.36, 0.11, 0.08, 0.08, '#55605c');
      b.ball(-0.55, -0.5, -1.42, 0.12, 0.09, 0.09, '#4a5a56');
      b.limb([-0.62, -0.46, -1.45], [-0.12, -0.05, -1.45], 0.024, 0.016, '#5b3d28');
      b.limb([-0.38, -0.27, -1.45], [-0.44, -0.04, -1.4], 0.016, 0.012, '#5b3d28');
      b.box(0.1, -0.47, -1.3, 0.17, 0.11, 0.11, '#7a5a36');
      // 창가 선반과 먹이통
      b.box(0, -0.7, -0.36, 1.9, 0.03, 0.26, '#4a3a34', { p: 1 });
      b.cyl(0.68, -0.625, -0.38, 0.045, 0.045, 0.12, '#d8752a');
      b.cyl(0.68, -0.555, -0.38, 0.047, 0.047, 0.018, '#f0ece0');
      for (let i = 0; i < 9; i++) {
        const c = ['#ff7a2a', '#ffd23a', '#ff4a4a', '#f4f4ff'][i % 4],
          y = -0.42 + rnd() * 0.5,
          z = -1.45 + rnd() * 0.25,
          v = 0.16 + rnd() * 0.2,
          s = 0.7 + rnd() * 0.6;
        live(
          q => {
            q.ball(0, 0, 0, 0.075 * s, 0.042 * s, 0.02 * s, c, { r: 0.3, e: 0.55 });
            q.at(new THREE.ConeGeometry(0.04 * s, 0.06 * s, 4), -0.09 * s, 0, 0, c, { rz: -Math.PI / 2, sz: 0.3, e: 0.55 });
          },
          (m, t) => {
            const a = t * v + i * 2.1,
              x = Math.sin(a) * 0.66;
            m.position.set(0.05 + x, y + Math.sin(t * 0.9 + i) * 0.04, z);
            m.rotation.y = Math.cos(a) > 0 ? Math.sin(t * 9 + i) * 0.16 : Math.PI + Math.sin(t * 9 + i) * 0.16;
          },
        );
      }
      frame(b, -1.02, 0.68, -3.29, 0.54, 0.4, '#a8a694');
      for (const [x, y] of [
        [-0.15, 0.1],
        [0.08, 0.1],
        [-0.15, 0],
        [0.08, 0],
      ])
        b.ball(-1 + x, 0.7 + y, -3.25, 0.07, 0.028, 0.005, '#2c4a5e');
      live(
        q =>
          q.person({
            hip: [-1.08, -0.72, -1.32],
            chest: [-1.08, -0.36, -1.32],
            head: [-1.05, -0.08, -1.32],
            turn: 1.42,
            elbows: [
              [-0.98, -0.52, -1.52],
              [-0.97, -0.52, -1.14],
            ],
            hands: [
              [-0.84, -0.66, -1.48],
              [-0.8, -0.66, -1.16],
            ],
            shirt: '#c8b090',
          }),
        (m, t) => {
          m.position.y = Math.sin(t) * 0.005;
        },
      );
    },
  },
  attic: {
    lift: 0.3,
    bounce: ['#ff9a5c', 0.2],
    glow: '#ff9040',
    lamp: [0.1, 0.5, -1.1, '#ffae66', 3],
    fill: [-0.7, -0.5, -0.9, '#ff5a7a', 0.5],
    build(b, live, rnd) {
      shell(b, { wall: '#8a4a3a', back: '#a05a40', floor: '#5a3820', deep: 1.9, hw: 1.2, top: 1, low: -1.2 });
      lampShade(b, 0.1, 0.55, -1.1, '#d0503a', 0.2, 9, 0.4);
      frame(b, 0.55, 0.3, -2.19, 0.5, 0.65, '#e8c070');
      frame(b, -0.45, 0.35, -2.19, 0.4, 0.5, '#3f7f94');
      b.box(0, -0.85, -1.75, 1.9, 0.4, 0.75, '#c8b090', { r: 0.95 });
      b.box(0, -0.62, -1.7, 1.9, 0.1, 0.7, '#b8603a', { r: 0.95 });
      plant(b, rnd, 0.75, -0.95, -0.75, 0.8, 0.27);
      b.cyl(-0.75, -0.9, -0.8, 0.13, 0.16, 0.5, '#d0506a', { e: 0.5 });
      b.ball(-0.75, -0.6, -0.8, 0.09, 0.14, 0.09, '#ff6a8a', { e: 1.6 });
      live(
        q => {
          q.person({
            hip: [0, -0.5, -1.4],
            chest: [0, -0.08, -1.45],
            head: [0.02, 0.26, -1.4],
            elbows: [
              [-0.3, -0.2, -1.25],
              [0.27, -0.25, -1.2],
            ],
            hands: [
              [-0.34, 0, -1.08],
              [0.08, -0.22, -1.08],
            ],
            knees: [
              [-0.25, -0.45, -1],
              [0.25, -0.45, -1],
            ],
            feet: [
              [0.12, -0.75, -1.05],
              [-0.12, -0.75, -1.05],
            ],
            shirt: '#e8dcc0',
            pants: '#3a4a6a',
          });
          q.ball(0.12, -0.24, -1.1, 0.17, 0.13, 0.05, '#c87a30', { r: 0.25 });
          q.limb([0.02, -0.18, -1.08], [-0.48, 0.06, -1.05], 0.02, 0.016, '#5a3018');
        },
        (m, t) => {
          m.rotation.z = Math.sin(t * 1.9) * 0.02;
        },
      );
    },
  },
  stairs: {
    bounce: ['#ffd8a0', 0.3],
    glow: '#ffc880',
    lamp: [0, 2.6, -0.9, '#ffe0b0', 5],
    fill: [0, -1.4, -0.9, '#ffd8a0', 0],
    build(b) {
      b.hw = 0.85;
      b.deep = 1.9;
      b.top = 4.4;
      b.low = -4.4;
      const z = -1.25;
      b.plane(0, 0, -2.2, 1.7, 8.8, '#d8d0b8', { r: 0.8 });
      for (const s of [-1, 1]) b.plane(s * 0.85, 0, z, 1.9, 8.8, '#d8d0b8', { ry: (-s * Math.PI) / 2 });
      for (let f = -2; f < 2; f++)
        for (let i = 0; i < 9; i++) {
          const k = f & 1 ? -1 : 1;
          b.box(k * (-0.72 + i * 0.18), f * 1.5 + i * 0.165, k > 0 ? -1.7 : -1, 0.19, 0.06, 0.7, '#8a8478');
        }
      for (let f = -2; f < 2; f++) {
        const k = f & 1 ? -1 : 1;
        b.limb([k * -0.75, f * 1.5 + 0.85, -1.35], [k * 0.75, f * 1.5 + 2.25, -1.35], 0.022, 0.022, '#a03a2a');
      }
      b.ball(0, 2.7, -0.9, 0.09, 0.04, 0.09, '#fff0d0', { e: 9 });
      b.ball(0, -0.2, -1, 0.09, 0.04, 0.09, '#fff0d0', { e: 9 });
    },
  },
  laundry: {
    bounce: ['#d8f0ff', 0.4],
    glow: '#bfe6ff',
    lamp: [-1.2, 1, -1.5, '#e4f4ff', 5.5],
    fill: [1.5, 0.9, -1.4, '#d8f0ff', 4.5],
    build(b, live) {
      const hw = 3,
        low = -1.45,
        top = 1.35,
        z = -1.75;
      b.hw = hw;
      b.deep = 2.9;
      b.top = top;
      b.low = low;
      b.plane(0, -0.05, -3.2, 6, 2.8, '#e8ecec', { p: 3, r: 0.3 });
      for (const s of [-1, 1]) b.plane(s * hw, -0.05, z, 2.9, 2.8, '#9fd0d0', { ry: (-s * Math.PI) / 2 });
      b.plane(0, low, z, 6, 2.9, '#b8c0c0', { rx: -Math.PI / 2, p: 3, r: 0.2 });
      b.plane(0, top, z, 6, 2.9, '#e8ecec', { rx: Math.PI / 2 });
      for (const x of [-1.9, -0.4, 1.1, 2.3]) b.box(x, 1.31, -1.5, 0.9, 0.04, 0.14, '#f0faff', { e: 7 });
      for (const s of [-1, 1]) b.plane(s * (hw - 0.01), low + 0.45, z, 2.9, 0.9, '#e8ecec', { ry: (-s * Math.PI) / 2, p: 3, r: 0.3 });
      b.box(2.65, low + 0.92, -2.95, 0.7, 1.84, 0.5, '#9fd0d0');
      for (let r = 0; r < 2; r++)
        for (let i = 0; i < 7; i++) {
          if (i === 3) continue;
          const x = -2.5 + i * 0.74,
            y = low + 0.48 + r * 0.92,
            on = (i * 5 + r * 3) % 4 !== 1;
          b.box(x, y, -2.85, 0.71, 0.9, 0.68, r ? '#f0f2f0' : '#e4eaea', { r: 0.3 });
          b.at(new THREE.TorusGeometry(0.232, 0.03, 8, 28), x, y - 0.06, -2.5, '#a8b0b4', { r: 0.25, m: 0.7 });
          b.cyl(x, y - 0.06, -2.52, 0.21, 0.21, 0.04, '#16242c', { rx: Math.PI / 2, r: 0.1 });
          b.box(x, y + 0.355, -2.505, 0.64, 0.115, 0.02, '#1d6c78', { r: 0.3 });
          b.box(x - 0.25, y + 0.355, -2.49, 0.05, 0.035, 0.02, on ? '#50ff90' : '#ffb040', { e: 3 });
          if (on)
            live(
              q => {
                const c = ['#a8321f', '#c8bea8', '#28568c', '#b87a1c', '#5c4378'];
                for (let k = 0; k < 5; k++)
                  q.ball(Math.cos(k * 1.25) * 0.1, Math.sin(k * 1.25) * 0.1 - 0.03, 0, 0.09, 0.07, 0.03, c[(k + i) % 5], {
                    r: 0.9,
                    e: 0.06,
                    rz: k,
                  });
              },
              (m, t) => {
                m.position.set(x, y - 0.06, -2.49);
                m.rotation.z = t * (2.6 + ((i * 0.13) % 0.6));
              },
            );
        }
      {
        const x = -0.28;
        b.box(x, low + 0.94, -2.85, 0.71, 1.82, 0.68, '#f0f2f0', { r: 0.3 });
        b.at(new THREE.TorusGeometry(0.353, 0.032, 10, 40), x, -0.5, -2.5, '#a8b0b4', { r: 0.25, m: 0.7 });
        b.cyl(x, -0.5, -2.52, 0.33, 0.33, 0.04, '#16242c', { rx: Math.PI / 2, r: 0.1 });
        b.box(x, 0.21, -2.505, 0.64, 0.2, 0.02, '#1d6c78', { r: 0.3 });
        b.box(x - 0.02, 0.21, -2.49, 0.16, 0.06, 0.01, '#a8c4ff', { e: 1.6 });
        b.at(new THREE.TorusGeometry(0.17, 0.012, 6, 28, 4.6), x, 0.86, -3.14, '#a8c4ff', { e: 3, rz: 1.1 }); // 달이 도는 큰 세탁기
        live(
          q => {
            q.ball(0, 0, 0, 0.205, 0.205, 0.02, '#f0e6cc', { r: 1, e: 0.75 });
            for (const [a, c, r] of [
              [-0.06, 0.05, 0.06],
              [0.05, 0.08, 0.035],
              [0.07, -0.05, 0.05],
              [-0.03, -0.09, 0.03],
            ])
              q.ball(a, c, 0.014, r, r, 0.01, '#b8ae98', { r: 1, e: 0.7 });
          },
          (m, t) => {
            m.position.set(x, -0.49 + Math.sin(t * 0.9) * 0.012, -2.49);
            m.rotation.z = t * 0.25;
          },
        );
      }
      b.box(-1.85, 0.68, -3.09, 1.5, 0.03, 0.2, '#8a4a2c', { p: 1 });
      ['#c9543c', '#e3d9c4', '#2d6f8a', '#e0a93e', '#e3d9c4', '#5b8a62', '#c9543c'].forEach((c, i) =>
        b.cyl(-2.48 + i * 0.2, 0.78, -3.09, 0.035, 0.05, 0.17, c, { r: 0.35 }),
      );
      b.cyl(1.72, 0.86, -3.16, 0.17, 0.17, 0.05, '#f0f2f0', { rx: Math.PI / 2 });
      b.at(new THREE.TorusGeometry(0.17, 0.014, 6, 28), 1.72, 0.86, -3.13, '#1d6c78');
      b.box(1.76, 0.88, -3.12, 0.1, 0.012, 0.01, '#222');
      b.box(1.72, 0.9, -3.12, 0.012, 0.09, 0.01, '#222');
      b.box(1.12, low + 0.43, -1.42, 1.9, 0.04, 0.38, '#8a4a2c', { p: 1 });
      for (const x of [0.34, 1.9]) b.box(x, low + 0.21, -1.42, 0.05, 0.4, 0.34, '#22252a');
      b.box(-1.6, low + 0.72, -1.1, 1.5, 0.045, 0.6, '#d8d6ce');
      for (const x of [-2.26, -0.94]) for (const q of [-1.33, -0.87]) b.cyl(x, low + 0.36, q, 0.016, 0.016, 0.7, '#888');
      ['#7fa3bd', '#e4d3bd', '#c98f7a', '#e9e4da', '#6d8f86'].forEach((c, i) =>
        b.box(-1.92, low + 0.77 + i * 0.058, -1.08, 0.38, 0.054, 0.28, c, { r: 0.95 }),
      );
      ['#e4d3bd', '#e9e4da', '#7fa3bd'].forEach((c, i) =>
        b.box(-1.58, low + 0.77 + i * 0.058, -1.16, 0.26, 0.054, 0.24, c, { r: 0.95, ry: 0.1 }),
      );
      b.lathe(
        [
          [0.16, 0],
          [0.24, 0.22],
          [0.22, 0.22],
          [0.15, 0.02],
        ],
        -1.14,
        low + 0.74,
        -1.08,
        '#b98a55',
      );
      for (let k = 0; k < 5; k++)
        b.ball(
          -1.14 + Math.cos(k * 1.3) * 0.1,
          low + 0.96,
          -1.08 + Math.sin(k * 1.3) * 0.1,
          0.1,
          0.06,
          0.09,
          ['#7fa3bd', '#e9e4da', '#c98f7a', '#e4d3bd', '#6d8f86'][k],
          { r: 0.95 },
        );
      b.limb([2, low + 0.1, -1.4], [2.08, low + 0.66, -1.4], 0.02, 0.05, '#1f4a86');
      b.limb([2.08, low + 0.66, -1.4], [2.11, low + 0.92, -1.4], 0.012, 0.012, '#8a4a2c');
      b.cyl(2.62, low + 0.15, -0.85, 0.17, 0.13, 0.3, '#d8d2c4');
      for (let k = 0; k < 12; k++)
        b.at(
          new THREE.ConeGeometry(0.03, 0.75, 4),
          2.62 + Math.cos(k * 2.4) * 0.12,
          low + 0.64,
          -0.85 + Math.sin(k * 2.4) * 0.12,
          '#2f6a45',
          { rz: -Math.cos(k * 2.4) * 0.16, rx: Math.sin(k * 2.4) * 0.16, r: 0.45 },
        );
      live(
        q => {
          const y = low + 0.45,
            z = -1.42;
          q.person({
            hip: [0.66, y + 0.1, z],
            chest: [0.66, y + 0.36, z - 0.02],
            head: [0.66, y + 0.68, z - 0.06],
            turn: Math.PI,
            elbows: [
              [0.9, y + 0.2, z - 0.06],
              [0.42, y + 0.2, z - 0.06],
            ],
            hands: [
              [0.75, y + 0.13, z - 0.3],
              [0.57, y + 0.13, z - 0.3],
            ],
            knees: [
              [0.76, y + 0.05, z - 0.42],
              [0.56, y + 0.05, z - 0.42],
            ],
            feet: [
              [0.76, low + 0.05, z - 0.4],
              [0.56, low + 0.05, z - 0.4],
            ],
            shirt: '#c98a1e',
            pants: '#2e3d5c',
          });
          q.at(new THREE.TorusGeometry(0.135, 0.012, 6, 20, Math.PI), 0.66, y + 0.66, z - 0.05, '#b8382c');
          for (const s of [-1, 1]) q.ball(0.66 + s * 0.13, y + 0.64, z - 0.05, 0.025, 0.04, 0.04, '#b8382c');
        },
        (m, t) => {
          m.position.y = Math.sin(t * 1.35) * 0.004;
        },
      );
    },
  },
};

const cube = new THREE.CubeCamera(0.03, 12, null);
export function createRoom(id, { x, y, z = 0 }, rnd) {
  const R = ROOMS[id],
    bag = new Bag(),
    group = new THREE.Group(),
    parts = [],
    lift = R.lift || 0,
    at = ([a, b, c]) => new THREE.Vector3(x + a, y + lift + b, z + c),
    tint = ([c, k]) => new THREE.Color(c).multiplyScalar(k);
  group.position.set(x, y + lift, z);
  const uniforms = {
    lampP: { value: at(R.lamp) },
    lampC: { value: tint(R.lamp.slice(3)) },
    fillP: { value: at(R.fill) },
    fillC: { value: tint(R.fill.slice(3)) },
    bounce: { value: tint(R.bounce) },
    boxA: { value: null },
    boxB: { value: null },
    origin: { value: group.position },
    level: { value: 1 },
    fill: { value: 1 },
    time: { value: 0 },
    hover: { value: 0 },
    rest: { value: 1 },
    shadow: { value: null },
  };
  const material = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexColors: true, uniforms, vertexShader, fragmentShader });
  R.build(
    bag,
    (make, move) => {
      const q = new Bag();
      q.root.copy(bag.root);
      make(q);
      const m = q.mesh(material);
      parts.push([m, move]);
      group.add(m);
    },
    rnd,
  );
  uniforms.boxA.value = at([-bag.hw, bag.low, -0.32 - bag.deep]);
  uniforms.boxB.value = at([bag.hw, bag.top, 0]);
  group.add(bag.mesh(material));
  const rt = new THREE.WebGLCubeRenderTarget(R.moving ? 128 : 256, { type: THREE.HalfFloatType }),
    scene = new THREE.Scene();
  uniforms.shadow.value = rt.texture;
  const shade = () => {
    // 등에서 본 거리를 담아 그림자로 쓴다
    const parent = group.parent;
    scene.add(group);
    scene.overrideMaterial = distanceMat;
    distanceMat.uniforms.lampP.value.copy(uniforms.lampP.value);
    cube.renderTarget = rt;
    cube.position.copy(uniforms.lampP.value);
    for (const c of cube.children) c.layers.set(0);
    const auto = renderer.autoClear,
      clear = renderer.getClearColor(new THREE.Color()),
      alpha = renderer.getClearAlpha();
    renderer.autoClear = true;
    renderer.setClearColor('#fff', 1);
    cube.update(renderer, scene);
    renderer.autoClear = auto;
    renderer.setClearColor(clear, alpha);
    parent?.add(group);
  };
  let tick = 0;
  return {
    id,
    group,
    uniforms,
    glow: new THREE.Color(R.glow),
    candle: R.candle,
    glowFill: R.glowFill,
    shade,
    update(time, level, hover, rest) {
      uniforms.rest.value = rest;
      uniforms.level.value = level;
      uniforms.time.value = time;
      uniforms.hover.value = hover;
      for (const [m, move] of parts) move(m, time);
      let f = 1;
      if (R.flicker) f = level * (0.55 + 0.3 * Math.sin(Math.floor(time * 2.3) * 12.9) + 0.15 * Math.sin(time * 17));
      else if (R.candle) f = rest * (1 - level * 0.8) * (1.5 + 0.2 * Math.sin(time * 11) + 0.14 * Math.sin(time * 17.3));
      else if (R.glowFill) f = (1 - level) * rest;
      else f = level;
      uniforms.fill.value = f;
      if (R.glowFill) uniforms.fillC.value.set('#30ffc0').multiplyScalar(R.glowFill);
      if (R.moving && level > 0.05 && !(tick++ % 2)) shade();
    },
  };
}
