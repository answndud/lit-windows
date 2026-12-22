// 고양이: 부드럽게 이어 붙인 덩어리(SDF)를 면으로 바꾸고, 얇은 껍질을 여러 겹 씌워 털을 만든다.
import * as THREE from 'three';
import { plain } from './surfaces.js';

const ball = (x, y, z, a, b, c) => (px, py, pz) => { const u = (px - x) / a, v = (py - y) / b, w = (pz - z) / c, k = Math.hypot(u, v, w); return (k - 1) * Math.min(a, b, c); };
const limb = (ax, ay, az, bx, by, bz, r1, r2, flat = 1) => (px, py, pz) => {
  const dx = bx - ax, dy = by - ay, dz = bz - az, t = Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy + (pz - az) * dz) / (dx * dx + dy * dy + dz * dz)));
  return Math.hypot(px - ax - dx * t, py - ay - dy * t, (pz - az - dz * t) / flat) - (r1 + (r2 - r1) * t);
};
const blend = (parts, k) => (x, y, z) => { let d = 1; for (const p of parts) { const e = p(x, y, z), h = Math.max(0, k - Math.abs(d - e)) / k; d = Math.min(d, e) - h * h * k * .25; } return d; };
const both = f => [f(1), f(-1)];

// 표면이 지나가는 칸마다 점을 하나씩 두고 잇는다 (surface nets)
function mesh(sdf, min, max, step) {
  const n = [0, 1, 2].map(i => Math.ceil((max[i] - min[i]) / step) + 1), [nx, ny, nz] = n, f = new Float32Array(nx * ny * nz), id = (x, y, z) => x + nx * (y + ny * z);
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) f[id(x, y, z)] = sdf(min[0] + x * step, min[1] + y * step, min[2] + z * step);
  const cell = new Int32Array(nx * ny * nz).fill(-1), pos = [], index = [];
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    let sx = 0, sy = 0, sz = 0, c = 0;
    const edge = (ax, ay, az, bx, by, bz) => { const a = f[id(x + ax, y + ay, z + az)], b = f[id(x + bx, y + by, z + bz)]; if ((a < 0) !== (b < 0)) { const t = a / (a - b); sx += ax + (bx - ax) * t; sy += ay + (by - ay) * t; sz += az + (bz - az) * t; c++; } };
    for (const i of [0, 1]) for (const j of [0, 1]) { edge(0, i, j, 1, i, j); edge(i, 0, j, i, 1, j); edge(i, j, 0, i, j, 1); }
    if (c) { cell[id(x, y, z)] = pos.length / 3; pos.push(min[0] + (x + sx / c) * step, min[1] + (y + sy / c) * step, min[2] + (z + sz / c) * step); }
  }
  const quad = (a, b, c, d, flip) => flip ? index.push(a, c, b, a, d, c) : index.push(a, b, c, a, c, d);
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const a = f[id(x, y, z)] < 0;
    if (a !== f[id(x + 1, y, z)] < 0) quad(cell[id(x, y - 1, z - 1)], cell[id(x, y, z - 1)], cell[id(x, y, z)], cell[id(x, y - 1, z)], !a);
    if (a !== f[id(x, y + 1, z)] < 0) quad(cell[id(x - 1, y, z - 1)], cell[id(x - 1, y, z)], cell[id(x, y, z)], cell[id(x, y, z - 1)], !a);
    if (a !== f[id(x, y, z + 1)] < 0) quad(cell[id(x - 1, y - 1, z)], cell[id(x, y - 1, z)], cell[id(x, y, z)], cell[id(x - 1, y, z)], !a);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals();
  return g;
}

function furMaterial(length, part) {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .62 });
  m.onBeforeCompile = s => {
    s.uniforms.furLength = { value: length }; s.uniforms.part = { value: part };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float shell; uniform float furLength, part; varying float vShell; varying vec3 vSkin; varying vec3 vSkinN;')
      .replace('#include <begin_vertex>', `vec3 transformed = position; vShell = shell; vSkin = position; vSkinN = normal;
        vec3 comb = normalize(normal + vec3(0., -.75, .1) * shell); transformed += comb * shell * furLength * (part > .5 && part < 1.5 ? smoothstep(-.075, -.02, position.z) * .85 + .15 : 1.);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vShell; varying vec3 vSkin; varying vec3 vSkinN; uniform float part;
      vec3 fh(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }`)
      .replace('#include <map_fragment>', `
        vec3 g = vSkin * 620.; vec3 ci = floor(g); vec3 h = fh(ci + 400.); vec3 o = fract(g) - .5 - (h - .5) * .5; o -= vSkinN * dot(o, vSkinN);
        float tall = .45 + .55 * h.x; if (vShell > .01 && (vShell > tall || length(o) > .62 * (1. - vShell / tall * .8))) discard;
        float stripe = smoothstep(.1, .8, sin(vSkin.y * 95. + sin(vSkin.x * 60.) * 1.3 + vSkin.z * 30.)) * .6;
        vec3 coat = mix(vec3(.062, .05, .046), vec3(.012, .011, .013), stripe) * (.7 + .6 * h.y);
        float w = part < .5 ? smoothstep(-.05, -.085, vSkin.z) * smoothstep(.05, .12, vSkin.y) + smoothstep(.035, .015, vSkin.y) * step(vSkin.z, -.06) : part < 1.5 ? smoothstep(-.03, -.046, vSkin.z) * smoothstep(.006, -.008, vSkin.y - max(0., .012 - abs(vSkin.x)) * 2.) : smoothstep(.1, .125, vSkin.y); coat = mix(coat, vec3(.62, .55, .47) * (.8 + .3 * h.y), w);
        diffuseColor.rgb = coat * mix(.3, 1.35, vShell);`)
      .replace('#include <opaque_fragment>', `float rim = pow(1. - abs(dot(normalize(vViewPosition), normal)), 2.5); outgoingLight += rim * vShell * (reflectedLight.directDiffuse * 5. + reflectedLight.indirectDiffuse * 2.);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'fur';
  return m;
}
function furry(geometry, length, part, shells) {
  const g = new THREE.InstancedBufferGeometry(); g.index = geometry.index; g.attributes.position = geometry.attributes.position; g.attributes.normal = geometry.attributes.normal;
  g.setAttribute('shell', new THREE.InstancedBufferAttribute(Float32Array.from({ length: shells }, (_, i) => i / (shells - 1)), 1)); g.instanceCount = shells;
  const fur = new THREE.Mesh(g, furMaterial(length, part)); fur.frustumCulled = false; fur.receiveShadow = true;
  const shadow = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); shadow.castShadow = true;
  return new THREE.Group().add(fur, shadow);
}

export function createCat(shells) {
  const cat = new THREE.Group();
  const body = blend([
    ...both(s => ball(s * .06, .068, .012, .06, .072, .085)), ball(0, .115, .004, .078, .125, .076), ball(0, .2, -.028, .062, .08, .058), limb(0, .24, -.035, 0, .3, -.045, .044, .04),
    ...both(s => limb(s * .036, .165, -.055, s * .032, .015, -.09, .027, .019)), ...both(s => ball(s * .034, .012, -.1, .02, .013, .03)), ...both(s => ball(s * .083, .014, -.03, .024, .015, .05)),
  ], .035);
  cat.add(furry(mesh(body, [-.16, -.01, -.16], [.16, .36, .14], .0115), .017, 0, shells));
  const head = new THREE.Group(); head.position.set(0, .335, -.05); cat.add(head);
  const skull = blend([
    ball(0, .002, 0, .057, .048, .056), ...both(s => ball(s * .028, -.014, -.016, .031, .028, .034)), ball(0, -.017, -.047, .021, .015, .019), ball(0, .003, -.05, .01, .014, .012),
    ...both(s => limb(s * .034, .028, .002, s * .047, .084, .006, .023, .002, .55)),
  ], .016);
  head.add(furry(mesh(skull, [-.1, -.075, -.09], [.1, .11, .08], .0068), .0095, 1, shells));
  const eye = new THREE.ShaderMaterial({ uniforms: { glow: { value: 1 }, open: { value: 1 } }, vertexShader: 'varying vec3 q; void main(){ q = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 q; uniform float glow, open; void main(){ vec3 n = normalize(q); float r = length(n.xy); if (abs(n.y) > open * .95) { gl_FragColor = vec4(.012, .01, .01, 1.); return; }
      float slit = smoothstep(.1, .2, abs(n.x) + n.y * n.y * .12); vec3 iris = mix(vec3(1.5, .95, .15), vec3(.45, .75, .12), smoothstep(.2, .7, r)) * (.6 + .4 * sin(atan(n.y, n.x) * 26.)); vec3 c = iris * slit * smoothstep(.92, .7, r) * glow;
      c += smoothstep(.16, .08, length(n.xy - vec2(-.32, .38))) * 3.; gl_FragColor = vec4(c, 1.); }` });
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.0135, 24, 18), eye); e.position.set(s * .0245, .007, -.0505); e.rotation.y = -s * .3; e.scale.z = .8; head.add(e); }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(.0055, 16, 12), plain({ color: '#b0605c', roughness: .3 })); nose.position.set(0, -.007, -.07); nose.scale.set(1.2, .8, .8); head.add(nose);
  const hair = plain({ color: '#d8c8b4', roughness: .5 });
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const c = new THREE.CatmullRomCurve3([new THREE.Vector3(s * .016, -.016 - i * .002, -.06), new THREE.Vector3(s * .05, -.012 + (1.5 - i) * .006, -.062), new THREE.Vector3(s * .088, -.02 + (1.5 - i) * .013, -.045)]); head.add(new THREE.Mesh(new THREE.TubeGeometry(c, 10, .0004, 4), hair)); }
  const tail = new THREE.Group(); tail.position.set(.06, .02, .075); cat.add(tail);
  const path = new THREE.CatmullRomCurve3([[0, .01, -.02], [.07, .004, .03], [.15, .006, .025], [.2, .03, -.01], [.215, .085, -.02], [.19, .125, -.02]].map(p => new THREE.Vector3(...p)));
  const tube = new THREE.TubeGeometry(path, 28, .0145, 8); tail.add(furry(tube, .015, 2, shells));
  return { cat, head, tail, eye };
}
