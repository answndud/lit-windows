// 이미지 파일 없이 재질의 무늬, 요철, 거칠기를 계산해 만든다.
import * as THREE from 'three';

const hash = (x, y, s) => {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
// 가장자리가 이어지는 노이즈. u, v는 0~1, 칸 수는 정수.
export function noise(u, v, cells, seed = 0) {
  const x = u * cells,
    y = v * cells,
    xi = Math.floor(x),
    yi = Math.floor(y),
    a = x - xi,
    b = y - yi;
  const sx = a * a * (3 - 2 * a),
    sy = b * b * (3 - 2 * b),
    w = i => ((i % cells) + cells) % cells;
  const p = hash(w(xi), w(yi), seed),
    q = hash(w(xi + 1), w(yi), seed),
    r = hash(w(xi), w(yi + 1), seed),
    t = hash(w(xi + 1), w(yi + 1), seed);
  return p + (q - p) * sx + (r - p) * sy + (p - q - r + t) * sx * sy;
}
export function fbm(u, v, cells, octaves, seed = 0) {
  let sum = 0,
    amp = 0.5,
    total = 0;
  for (let i = 0; i < octaves; i++) {
    sum += noise(u, v, cells << i, seed + i) * amp;
    total += amp;
    amp *= 0.5;
  }
  return sum / total;
}
// height(u,v) → 요철, look(u,v,h) → [r,g,b,거칠기] (모두 0~1)
// 휴대폰에서는 화면이 작아 반 크기로도 같아 보인다
const half = Math.min(innerWidth, innerHeight) < 700;
export function surface(size, strength, height, look) {
  if (half && size > 128) {
    size /= 2;
    strength /= 2;
  }
  const h = new Float32Array(size * size),
    normal = new Uint8Array(size * size * 4),
    color = new Uint8Array(size * size * 4),
    rough = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) h[y * size + x] = height(x / size, y / size);
  const at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const nx = (at(x - 1, y) - at(x + 1, y)) * strength,
        ny = (at(x, y - 1) - at(x, y + 1)) * strength,
        l = 1 / Math.hypot(nx, ny, 1);
      normal[i] = (nx * l * 0.5 + 0.5) * 255;
      normal[i + 1] = (ny * l * 0.5 + 0.5) * 255;
      normal[i + 2] = (l * 0.5 + 0.5) * 255;
      normal[i + 3] = 255;
      const [r, g, b, k] = look(x / size, y / size, h[i / 4]);
      color[i] = r * 255;
      color[i + 1] = g * 255;
      color[i + 2] = b * 255;
      color[i + 3] = 255;
      rough[i + 1] = Math.min(1, Math.max(0.03, k)) * 255;
      rough[i + 3] = 255;
    }
  const texture = (data, srgb) => {
    const t = new THREE.DataTexture(data, size, size);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return { map: texture(color, true), normalMap: texture(normal), roughnessMap: texture(rough) };
}
// 물체의 UV 대신 세계 좌표로 무늬를 입힌다. 벽돌마다 무늬가 이어지거나 반복되지 않게 한다.
// time을 주면 빗물이 벽을 타고 흐르고, 깊은 틈은 어두워진다.
export function worldMapped(material, scale, time) {
  material.onBeforeCompile = shader => {
    shader.uniforms.wscale = { value: scale };
    if (time) {
      shader.uniforms.time = time;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWall;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvWall = wq.xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWall; uniform float time;')
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          float run = texture2D(roughnessMap, vWall.xy * vec2(.55, .028) + .31).g; float under = smoothstep(.1, -.05, abs(abs(vWall.x) - .98) - .06) * step(vWall.y, -.62) + smoothstep(.1, .0, abs(vWall.x - 1.33) - .05) * .7;
          run = clamp(smoothstep(.62, .3, run) + under * .8, 0., 1.);
          float film = texture2D(roughnessMap, vec2(vWall.x * 2.6, vWall.y * .22 + time * .05)).g;
          roughnessFactor = mix(roughnessFactor, .13 + film * .3, run * .8); diffuseColor.rgb *= mix(1., .5, run) * mix(.35, 1., smoothstep(-.03, -.004, vWall.z));`,
        );
    }
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float wscale;').replace(
      '#include <uv_vertex>',
      `
      vec4 wq = vec4(position, 1.);
      #ifdef USE_INSTANCING
        wq = instanceMatrix * wq;
      #endif
      wq = modelMatrix * wq;
      #include <uv_vertex>
      vec3 wn = abs(normal);
      vec2 wuv = (wn.y > .7 ? wq.xz : wn.x > .7 ? wq.zy : wq.xy) * wscale;
      #ifdef USE_MAP
        vMapUv = wuv;
      #endif
      #ifdef USE_NORMALMAP
        vNormalMapUv = wuv;
      #endif
      #ifdef USE_ROUGHNESSMAP
        vRoughnessMapUv = wuv;
      #endif`,
    );
  };
  material.customProgramCacheKey = () => 'world' + !!time;
  return material;
}

// 모든 재질이 같은 셰이더를 쓰도록 빠진 무늬를 1픽셀로 채운다. 셰이더 종류가 적을수록 첫 로딩이 빠르다.
const pixel = (...c) => {
  const t = new THREE.DataTexture(new Uint8Array(c), 1, 1);
  t.needsUpdate = true;
  return t;
};
const WHITE = pixel(255, 255, 255, 255),
  FLAT = pixel(128, 128, 255, 255);
export const plain = options =>
  new THREE.MeshStandardMaterial({ map: WHITE, roughnessMap: WHITE, normalMap: FLAT, side: THREE.DoubleSide, ...options });
