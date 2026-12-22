// 고양이의 겉모습: 부드럽게 이어 붙인 덩어리(SDF)를 면으로 바꿔 뼈대에 입히고, 얇은 껍질을 여러 겹 씌워 털을 만든다.
import * as THREE from 'three';
import { BONES, createMover, rest, weigh } from './catrig.js';
import { plain } from './surfaces.js';

export const ball = (x, y, z, a, b, c) => (px, py, pz) => {
  const u = (px - x) / a,
    v = (py - y) / b,
    w = (pz - z) / c,
    k = Math.hypot(u, v, w);
  return (k - 1) * Math.min(a, b, c);
};
export const limb =
  (ax, ay, az, bx, by, bz, r1, r2, flat = 1) =>
  (px, py, pz) => {
    const dx = bx - ax,
      dy = by - ay,
      dz = bz - az,
      t = Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy + (pz - az) * dz) / (dx * dx + dy * dy + dz * dz)));
    return Math.hypot(px - ax - dx * t, py - ay - dy * t, (pz - az - dz * t) / flat) - (r1 + (r2 - r1) * t);
  };
export const blend = (parts, k) => (x, y, z) => {
  let d = 1;
  for (const p of parts) {
    const e = p(x, y, z),
      h = Math.max(0, k - Math.abs(d - e)) / k;
    d = Math.min(d, e) - h * h * k * 0.25;
  }
  return d;
};
const both = f => [f(1), f(-1)];

// 표면이 지나가는 칸마다 점을 하나씩 두고 잇는다 (surface nets)
export function mesh(sdf, min, max, step) {
  const n = [0, 1, 2].map(i => Math.ceil((max[i] - min[i]) / step) + 1),
    [nx, ny, nz] = n,
    f = new Float32Array(nx * ny * nz),
    id = (x, y, z) => x + nx * (y + ny * z);
  for (let z = 0; z < nz; z++)
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) f[id(x, y, z)] = sdf(min[0] + x * step, min[1] + y * step, min[2] + z * step);
  const cell = new Int32Array(nx * ny * nz).fill(-1),
    pos = [],
    index = [];
  for (let z = 0; z < nz - 1; z++)
    for (let y = 0; y < ny - 1; y++)
      for (let x = 0; x < nx - 1; x++) {
        let sx = 0,
          sy = 0,
          sz = 0,
          c = 0;
        const edge = (ax, ay, az, bx, by, bz) => {
          const a = f[id(x + ax, y + ay, z + az)],
            b = f[id(x + bx, y + by, z + bz)];
          if (a < 0 !== b < 0) {
            const t = a / (a - b);
            sx += ax + (bx - ax) * t;
            sy += ay + (by - ay) * t;
            sz += az + (bz - az) * t;
            c++;
          }
        };
        for (const i of [0, 1])
          for (const j of [0, 1]) {
            edge(0, i, j, 1, i, j);
            edge(i, 0, j, i, 1, j);
            edge(i, j, 0, i, j, 1);
          }
        if (c) {
          cell[id(x, y, z)] = pos.length / 3;
          pos.push(min[0] + (x + sx / c) * step, min[1] + (y + sy / c) * step, min[2] + (z + sz / c) * step);
        }
      }
  const quad = (a, b, c, d, flip) => (flip ? index.push(a, c, b, a, d, c) : index.push(a, b, c, a, c, d));
  for (let z = 1; z < nz - 1; z++)
    for (let y = 1; y < ny - 1; y++)
      for (let x = 1; x < nx - 1; x++) {
        const a = f[id(x, y, z)] < 0;
        if (a !== f[id(x + 1, y, z)] < 0)
          quad(cell[id(x, y - 1, z - 1)], cell[id(x, y, z - 1)], cell[id(x, y, z)], cell[id(x, y - 1, z)], !a);
        if (a !== f[id(x, y + 1, z)] < 0)
          quad(cell[id(x - 1, y, z - 1)], cell[id(x - 1, y, z)], cell[id(x, y, z)], cell[id(x, y, z - 1)], !a);
        if (a !== f[id(x, y, z + 1)] < 0)
          quad(cell[id(x - 1, y - 1, z)], cell[id(x, y - 1, z)], cell[id(x, y, z)], cell[id(x - 1, y, z)], !a);
      }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function furMaterial(length, part) {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.62 });
  m.onBeforeCompile = s => {
    s.uniforms.furLength = { value: length };
    s.uniforms.part = { value: part };
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float shell; uniform float furLength, part; varying float vShell; varying vec3 vSkin; varying vec3 vSkinN;',
      )
      .replace(
        '#include <begin_vertex>',
        `vec3 transformed = position; vShell = shell; vSkin = position; vSkinN = normal;
        float thin = part < .5 ? mix(.35, 1., smoothstep(.02, .15, position.y)) : 1.; vec3 comb = thin * normalize(normal + (part < .5 ? vec3(0., -.35, .7) : part < 1.5 ? vec3(0., -.75, .1) : vec3(0., 0., .8)) * shell); transformed += comb * shell * furLength * (part > .5 && part < 1.5 ? smoothstep(-.075, -.02, position.z) * .85 + .15 : 1.);`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
      varying float vShell; varying vec3 vSkin; varying vec3 vSkinN; uniform float part;
      vec3 fh(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }`,
      )
      .replace(
        '#include <map_fragment>',
        `
        vec3 g = vSkin * 620.; vec3 ci = floor(g); vec3 h = fh(ci + 400.); vec3 o = fract(g) - .5 - (h - .5) * .5; o -= vSkinN * dot(o, vSkinN);
        float tall = .45 + .55 * h.x; if (vShell > .01 && (vShell > tall || length(o) > .62 * (1. - vShell / tall * .8))) discard;
        float stripe = smoothstep(.1, .8, part < .5 ? sin(vSkin.z * 95. + sin(vSkin.x * 60.) * 1.3 + vSkin.y * 30.) : part < 1.5 ? sin(vSkin.y * 95. + sin(vSkin.x * 60.) * 1.3 + vSkin.z * 30.) : sin(vSkin.z * 120.)) * .6;
        vec3 coat = mix(vec3(.062, .05, .046), vec3(.012, .011, .013), stripe) * (.7 + .6 * h.y);
        float w = part < .5 ? smoothstep(-.125, -.15, vSkin.z) * smoothstep(.13, .16, vSkin.y) * smoothstep(.262, .225, vSkin.y) + smoothstep(.036, .024, vSkin.y) : part < 1.5 ? smoothstep(-.03, -.046, vSkin.z) * smoothstep(.006, -.008, vSkin.y - max(0., .012 - abs(vSkin.x)) * 2.) : smoothstep(.385, .4, vSkin.z); coat = mix(coat, vec3(.62, .55, .47) * (.8 + .3 * h.y), w);
        diffuseColor.rgb = coat * mix(.3, 1.35, vShell);`,
      )
      .replace(
        '#include <opaque_fragment>',
        `float rim = pow(1. - abs(dot(normalize(vViewPosition), normal)), 2.5); outgoingLight += rim * vShell * (reflectedLight.directDiffuse * 5. + reflectedLight.indirectDiffuse * 2.);
        #include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => 'fur';
  return m;
}
function furry(geometry, length, part, shells, skeleton) {
  const g = new THREE.InstancedBufferGeometry();
  g.index = geometry.index;
  Object.assign(g.attributes, geometry.attributes);
  g.setAttribute(
    'shell',
    new THREE.InstancedBufferAttribute(
      Float32Array.from({ length: shells }, (_, i) => i / (shells - 1)),
      1,
    ),
  );
  g.instanceCount = shells;
  const Mesh = skeleton ? THREE.SkinnedMesh : THREE.Mesh,
    fur = new Mesh(g, furMaterial(length, part)),
    shadow = new Mesh(geometry, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  fur.receiveShadow = shadow.castShadow = true;
  for (const m of [fur, shadow]) {
    m.frustumCulled = false;
    if (skeleton) m.bind(skeleton, new THREE.Matrix4());
  }
  return new THREE.Group().add(fur, shadow);
}

// 서 있는 자세의 관절을 따라 살을 붙인다. 다른 자세는 뼈대가 이 살을 접고 펴서 만든다
const REST = rest(),
  P3 = v => [v.x, v.y, v.z];
export function catSkin(step) {
  const { legs, spine, neck, head } = REST.joints,
    bone = (a, b, r1, r2) => limb(...P3(a), ...P3(b), r1, r2);
  const flesh = legs.flatMap(([a, b, c, d, e], i) => {
    const s = i % 2 ? 1 : -1;
    return i < 2
      ? [
          bone(a, b, 0.03, 0.02),
          bone(b, c, 0.0185, 0.0135),
          bone(c, d, 0.0135, 0.0125),
          ball(d.x, 0.0125, d.z - 0.007, 0.0185, 0.0135, 0.025),
        ]
      : [
          bone(a, b, 0.045, 0.028),
          ball(a.x + s * 0.006, a.y - 0.03, a.z + 0.004, 0.036, 0.06, 0.052),
          bone(b, c, 0.025, 0.014),
          bone(c, d, 0.013, 0.012),
          ball(d.x, 0.0125, d.z - 0.009, 0.018, 0.0135, 0.026),
        ];
  });
  const body = blend(
    [
      ball(0, 0.206, 0.1, 0.056, 0.058, 0.068),
      limb(...P3(spine[0]), ...P3(spine[2]), 0.056, 0.056),
      limb(0, 0.2, 0.03, 0, 0.192, -0.05, 0.051, 0.055),
      ball(0, 0.191, -0.078, 0.053, 0.064, 0.078),
      limb(0, 0.21, -0.12, neck.x, neck.y, neck.z, 0.046, 0.043),
      limb(...P3(neck), head.x, head.y - 0.006, head.z + 0.008, 0.043, 0.04),
      ...flesh,
    ],
    0.024,
  );
  const skin = (g, tail) => {
    const { index, weight } = weigh(g.attributes.position, REST.joints, tail);
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(index, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weight, 4));
    return g;
  };
  const path = new THREE.CatmullRomCurve3([REST.joints.spine[0].clone().add(new THREE.Vector3(0, 0.012, 0.02)), ...REST.joints.tail]),
    tube = new THREE.TubeGeometry(path, step > 0.015 ? 18 : 34, 0.0145, 8),
    tip = tube.attributes.position,
    end = REST.joints.tail.at(-1);
  for (let i = tip.count - 9; i < tip.count; i++) tip.setXYZ(i, end.x, end.y, end.z + 0.008);
  return { body: skin(mesh(body, [-0.12, -0.015, -0.27], [0.12, 0.38, 0.21], step)), tail: skin(tube, true), inverse: REST.inverse };
}
const skull = blend(
  [
    ball(0, 0.002, 0, 0.057, 0.048, 0.056),
    ...both(s => ball(s * 0.028, -0.014, -0.016, 0.031, 0.028, 0.034)),
    ball(0, -0.017, -0.047, 0.021, 0.015, 0.019),
    ball(0, 0.003, -0.05, 0.01, 0.014, 0.012),
    ...both(s => limb(s * 0.034, 0.028, 0.002, s * 0.047, 0.084, 0.006, 0.023, 0.002, 0.55)),
  ],
  0.016,
);
export const catHead = step => mesh(skull, [-0.1, -0.075, -0.09], [0.1, 0.11, 0.08], step);

export function createCat(shells, scale) {
  const cat = new THREE.Group(),
    mover = createMover(scale),
    { body, tail, inverse } = catSkin(0.0105),
    bones = Array.from({ length: BONES }, () => {
      const b = new THREE.Bone();
      b.matrixAutoUpdate = false;
      return b;
    }),
    skeleton = new THREE.Skeleton(bones, inverse);
  cat.scale.setScalar(scale);
  cat.add(...bones, furry(body, 0.016, 0, shells, skeleton), furry(tail, 0.015, 2, shells, skeleton));
  const head = new THREE.Group();
  head.rotation.order = 'YXZ';
  cat.add(head);
  // 움직임을 뼈에 옮긴다
  const wear = rig => {
    cat.position.copy(mover.pos);
    cat.rotation.y = mover.yaw;
    rig.mats.forEach((m, i) => {
      bones[i].matrix.copy(m);
      bones[i].matrixWorldNeedsUpdate = true;
    });
    head.position.copy(rig.head.position);
    head.rotation.set(rig.head.pitch, rig.head.yaw, 0);
  };
  head.add(furry(catHead(0.0068), 0.0095, 1, shells));
  const eye = new THREE.ShaderMaterial({
    uniforms: { glow: { value: 1 }, open: { value: 1 } },
    vertexShader: 'varying vec3 q; void main(){ q = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 q; uniform float glow, open; void main(){ vec3 n = normalize(q); float r = length(n.xy); if (abs(n.y) > open * .95) { gl_FragColor = vec4(.012, .01, .01, 1.); return; }
    float slit = smoothstep(.1, .2, abs(n.x) + n.y * n.y * .12); vec3 iris = mix(vec3(1.5, .95, .15), vec3(.45, .75, .12), smoothstep(.2, .7, r)) * (.6 + .4 * sin(atan(n.y, n.x) * 26.)); vec3 c = iris * slit * smoothstep(.92, .7, r) * glow;
    c += smoothstep(.16, .08, length(n.xy - vec2(-.32, .38))) * 3.; gl_FragColor = vec4(c, 1.); }`,
  });
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.0135, 24, 18), eye);
    e.position.set(s * 0.0245, 0.007, -0.0505);
    e.rotation.y = -s * 0.3;
    e.scale.z = 0.8;
    head.add(e);
  }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 16, 12), plain({ color: '#b0605c', roughness: 0.3 }));
  nose.position.set(0, -0.007, -0.07);
  nose.scale.set(1.2, 0.8, 0.8);
  head.add(nose);
  const hair = plain({ color: '#d8c8b4', roughness: 0.5 });
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const c = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.016, -0.016 - i * 0.002, -0.06),
        new THREE.Vector3(s * 0.05, -0.012 + (1.5 - i) * 0.006, -0.062),
        new THREE.Vector3(s * 0.088, -0.02 + (1.5 - i) * 0.013, -0.045),
      ]);
      head.add(new THREE.Mesh(new THREE.TubeGeometry(c, 10, 0.0004, 4), hair));
    }
  return { cat, head, eye, mover, wear };
}
