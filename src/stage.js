// 화면 전체가 함께 쓰는 것: 렌더러, 카메라, 빛 번짐과 마무리 보정, 해상도 조절, 장면 사이의 겹침.
import * as THREE from 'three';

export const canvas = document.getElementById('view');
export const small = Math.min(innerWidth, innerHeight) < 700;
export const clock = { value: 40 };
export const weather = { pour: { value: 1 }, wind: { value: 0 } }; // 비의 양(1이 보통)과 바람(0~1)
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.autoClear = false;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NoToneMapping;
renderer.setClearColor('#000', 0);
export const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 160);
export const random = seed => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
// 무거운 준비를 잘게 나눠 화면이 멈추지 않게 한다.
export const breathe = () => new Promise(done => setTimeout(done, 0));

export const VERT = `varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.);}`;
export const NOISE = `vec3 h3(vec2 p){ vec3 q=vec3(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)),dot(p,vec2(419.2,371.9))); return fract(sin(q)*43758.5453);}
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h3(i).x,h3(i+vec2(1,0)).x,f.x),mix(h3(i+vec2(0,1)).x,h3(i+vec2(1,1)).x,f.x),f.y);}
`;
// 안개 속에서 빛이 번지는 양 (점광원을 시선 방향으로 적분)
export const SCATTER = `float scatter(vec3 o,vec3 d,float len,vec3 l){ vec3 q=o-l; float b=dot(d,q),s=1./sqrt(max(1e-4,dot(q,q)-b*b)); return s*(atan((len+b)*s)-atan(b*s)); }
`;
const target = options => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...options });
const mips = { minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true };
export const rtImage = target(mips),
  rtGhost = target(mips),
  rtBloom = target({});

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)),
  quadScene = new THREE.Scene().add(quad),
  flat = new THREE.Camera();
quad.frustumCulled = false;
export function pass(material, to) {
  quad.material = material;
  renderer.setRenderTarget(to);
  renderer.render(quadScene, flat);
}

// 가운데 시계의 글자 그림과 진하기
export const clockFace = { map: { value: null }, on: { value: 0 } };
const texel = { value: new THREE.Vector2() },
  image = { value: rtImage.texture };
const finalMat = new THREE.ShaderMaterial({
  depthTest: false,
  depthWrite: false,
  uniforms: {
    t: image,
    texel,
    tBloom: { value: rtBloom.texture },
    tGhost: { value: rtGhost.texture },
    ghost: { value: 0 },
    cross_: { value: 0 },
    hole: { value: new THREE.Vector2() },
    pane: { value: V(0.92, 0.62, 0.9) },
    ghostVP: { value: new THREE.Matrix4() },
    inv: { value: new THREE.Matrix4() },
    eye: { value: V(0, 0, 0) },
    time: clock,
    aspect: { value: 1 },
    dim: { value: 1 },
    tClock: clockFace.map,
    clockOn: clockFace.on,
  },
  vertexShader: VERT,
  fragmentShader: `varying vec2 vUv; uniform sampler2D t,tBloom,tGhost,tClock; uniform float time,aspect,ghost,dim,cross_,clockOn; uniform vec2 hole; uniform vec3 pane; uniform vec2 texel; uniform mat4 ghostVP,inv; uniform vec3 eye;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){ vec2 d=vUv-.5; vec3 c=textureLod(t,vUv,0.).rgb; vec3 E=textureLod(t,vUv+vec2(texel.x,0.),0.).rgb,W=textureLod(t,vUv-vec2(texel.x,0.),0.).rgb,N=textureLod(t,vUv+vec2(0.,texel.y),0.).rgb,S=textureLod(t,vUv-vec2(0.,texel.y),0.).rgb;
 vec3 L=vec3(.3,.59,.11); vec4 l=sqrt(vec4(dot(E,L),dot(W,L),dot(N,L),dot(S,L))); float m=sqrt(dot(c,L)),hi=max(m,max(max(l.x,l.y),max(l.z,l.w))),low=min(m,min(min(l.x,l.y),min(l.z,l.w)));
 float edge=smoothstep(.1,.28,(hi-low)/(hi+.08)); vec2 sl=vec2(l.x-l.y,l.z-l.w); vec2 dr=vec2(-sl.y,sl.x)/(max(abs(sl.x),abs(sl.y))+1e-4)*texel; vec3 along=(textureLod(t,vUv+dr*.5,0.).rgb+textureLod(t,vUv-dr*.5,0.).rgb+textureLod(t,vUv+dr*1.5,0.).rgb+textureLod(t,vUv-dr*1.5,0.).rgb)*.25;
 vec3 lo=(E+W+N+S)*.25; vec3 sharp=max(vec3(0.),c+clamp((c-lo)*.5,-.12*lo-.004,.12*lo+.004)); c=mix(sharp,along,edge*.8); vec3 b=texture2D(tBloom,vUv).rgb; c=mix(c,b,.13);
 if(ghost>.5){ vec4 f=inv*vec4(vUv*2.-1.,1.,1.); vec3 dir=f.xyz/f.w-eye,h=eye-dir*eye.z/dir.z; vec2 o=h.xy-hole; if(abs(o.x)<pane.x&&abs(o.y)<pane.y) h=eye-dir*(eye.z+pane.z)/dir.z; vec4 q=ghostVP*vec4(h,1.); vec2 g=q.xy/q.w*.5+.5; const float soft=.03; vec2 e=smoothstep(vec2(0.),vec2(soft),g)*smoothstep(vec2(0.),vec2(soft),1.-g);
  float r=min(1.,length(o/(pane.xy*vec2(1.6,1.8)+vec2(1.5,1.1)))),fine=smoothstep(r*.45,r*.45+.55,cross_),tone=smoothstep(0.,1.,cross_); vec2 k=vec2(fine,tone); k=(1.-k)*e.x*e.y;
  vec3 A=textureLod(tGhost,g,0.).rgb,lowA=textureLod(tGhost,g,5.).rgb+.004,lowB=textureLod(t,vUv,5.).rgb+.004; c=exp(mix(log(lowB),log(lowA),k.y))*mix(min(c/lowB,vec3(12.)),min(A/lowA,vec3(12.)),k.x); }
 // 시계: 넓은 밝기만 회색으로 옮기고 벽돌결, 빗줄기, 창틀 같은 잔무늬는 그대로 남긴다
 if(clockOn>.001){ vec2 q=d*vec2(aspect,1.)/min(.86*aspect,.62)*vec2(1.,3.2)+.5; if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){ float ink=texture2D(tClock,q).r,shade=textureLod(tClock,q,5.).r; vec3 low=textureLod(t,vUv,4.).rgb+.003,fine=clamp(c/low,.35,2.2); float l=dot(low,L); vec3 grey=vec3(.30,.31,.33)*(.62+.38*smoothstep(0.,.35,l))*mix(vec3(1.),fine,.35); c*=1.-.62*shade*clockOn*smoothstep(.02,.3,l); c=mix(c,grey,ink*.8*clockOn); } }
 c*=1.48*dim;
 d.x*=mix(1.,aspect,.4); c*=1.-smoothstep(.25,1.05,length(d))*.72; c=aces(c); c=mix(c,c*vec3(.94,.99,1.08),1.-smoothstep(0.,.4,dot(c,vec3(.33)))); c=pow(c,vec3(1./2.2));
 float g=fract(sin(dot(gl_FragCoord.xy+fract(time)*91.,vec2(12.9898,78.233)))*43758.5453); c+=(g-.5)*.028; gl_FragColor=vec4(c,1.);}`,
});
const bloomMat = new THREE.ShaderMaterial({
  depthTest: false,
  depthWrite: false,
  uniforms: { t: image, texel },
  vertexShader: VERT,
  fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform vec2 texel;
vec3 soft(float l){ vec2 o=texel*exp2(l)*.75; return (textureLod(t,vUv+o,l).rgb+textureLod(t,vUv-o,l).rgb+textureLod(t,vUv+vec2(o.x,-o.y),l).rgb+textureLod(t,vUv+vec2(-o.x,o.y),l).rgb+textureLod(t,vUv+vec2(o.x*1.6,0),l).rgb+textureLod(t,vUv-vec2(o.x*1.6,0),l).rgb+textureLod(t,vUv+vec2(0,o.y*1.6),l).rgb+textureLod(t,vUv-vec2(0,o.y*1.6),l).rgb)*.125; }
void main(){ gl_FragColor=vec4(soft(2.)*.3+soft(3.5)*.3+soft(5.)*.25+soft(6.5)*.15,1.); }`,
});
const copyMat = new THREE.ShaderMaterial({
  depthTest: false,
  depthWrite: false,
  uniforms: { t: image },
  vertexShader: VERT,
  fragmentShader: `varying vec2 vUv; uniform sampler2D t; void main(){ gl_FragColor=textureLod(t,vUv,0.); }`,
});

export const view = { vp: new THREE.Matrix4(), inv: new THREE.Matrix4() };
export function aimCamera() {
  camera.updateMatrixWorld();
  view.vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  view.inv.copy(view.vp).invert();
}
export function present() {
  pass(bloomMat, rtBloom);
  finalMat.uniforms.inv.value.copy(view.inv);
  finalMat.uniforms.eye.value.copy(camera.position);
  pass(finalMat, null);
}
// 방으로 넘어가는 자리에서 본 건물 그림을 얼려 벽면(z = 0)에, 창문 안쪽은 방 깊이쯤에 붙여 두고 다가간 만큼 새 장면으로 바꾼다.
// 큰 덩어리의 밝기와 색을 먼저 옮기고, 세부는 창문 가운데부터 바깥으로 또렷해진다. 두 장면을 함께 그리지 않아도 된다.
// 나올 때도 같은 그림을 써서 들어갈 때와 거꾸로 이어진다. 얼린 그림은 건물 좌표이고, 방은 자기 창문이 원점이라 쓸 때 맞춘다. (x, y)는 지금 원점의 건물 좌표
const frozen = new THREE.Matrix4(),
  shift = new THREE.Matrix4(),
  F = finalMat.uniforms;
export function freeze() {
  pass(copyMat, rtGhost);
  frozen.copy(view.vp);
  F.ghost.value = 1;
}
// amount: 가까운 장면으로 넘어간 정도(0~1), (hx, hy): 지금 좌표에서 창문 가운데
// pane: 유리의 반폭, 반높이, 유리 안쪽 그림을 놓을 깊이
export function blend(x, y, hx, hy, amount, w = 0.92, h = 0.62, deep = 0.9) {
  F.pane.value.set(w, h, deep);
  F.ghostVP.value.copy(frozen).multiply(shift.makeTranslation(x, y, 0));
  F.hole.value.set(hx, hy);
  F.cross_.value = amount;
  if (amount <= 0) F.ghost.value = 0;
}
export const dim = finalMat.uniforms.dim;

/* ---------- 화면 크기: 그림은 예산 안의 해상도로 그리고 화면에는 선명하게 키운다 ---------- */
const BUDGET = small ? 440e3 : 1000e3,
  sized = [];
let scale = 0,
  pace = [];
const top = () => Math.min(1, Math.sqrt(BUDGET / (canvas.width * canvas.height)));
export const onSize = f => {
  sized.push(f);
  if (scale) f(...size());
};
const size = () => [Math.round(canvas.width * scale), Math.round(canvas.height * scale)];
function apply() {
  const [W, H] = size();
  rtImage.setSize(W, H);
  rtGhost.setSize(W, H);
  rtBloom.setSize(W >> 2, H >> 2);
  texel.value.set(1 / W, 1 / H);
  finalMat.uniforms.ghost.value = 0;
  for (const f of sized) f(W, H);
}
export function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.75 : 1.5));
  renderer.setSize(innerWidth, innerHeight, false);
  scale = top();
  camera.aspect = innerWidth / innerHeight;
  finalMat.uniforms.aspect.value = camera.aspect;
  apply();
}
// 24장마다 가운뎃값으로 속도를 보고, 느릴수록 해상도를 크게 낮춘다. 잠깐 튄 장면과 탭을 떠난 구간(400ms 이상)에는 흔들리지 않는다
export function tune(ms) {
  if (ms > 400) return;
  pace.push(ms);
  if (pace.length < 24) return;
  const usual = pace.sort((a, b) => a - b)[12],
    floor = top() * (usual > 40 ? 0.45 : 0.6);
  pace = [];
  if (usual > 18.5 && scale > floor) {
    scale = Math.max(floor, scale * Math.max(0.7, Math.min(0.92, Math.sqrt(16 / usual))));
    apply();
  }
}
export const currentScale = () => scale;
