// 뒤돌아선 사람: 몸통, 고개, 한쪽 팔을 따로 움직일 수 있게 나눠 만든다. 원점은 허리이고 -z를 바라본다.
import * as THREE from 'three';
import { ball, blend, limb, mesh } from './cat3d.js';
import { noise, surface } from './surfaces.js';
import { add, std } from './window.js';

const both = f => [f(1), f(-1)];
const weave = surface(
  192,
  1.2,
  (u, v) => (Math.sin(u * 192 * 1.05) * Math.sin(v * 192 * 1.05) * 0.5 + 0.5) * 0.5 + noise(u, v, 16, 4) * 0.4,
  (u, v, h) => [0.8 + h * 0.2, 0.8 + h * 0.2, 0.8 + h * 0.2, 1],
);
export const cloth = color => std({ ...weave, color, roughness: 1 });

// hood: 모자가 달린 옷, bun: 묶은 머리, size: 어른이 1
export function createFigure({ shirt, hair = '#1d1512', skin = '#c58a68', hood, bun, pants, size = 1 }) {
  const root = new THREE.Group(),
    head = new THREE.Group(),
    arm = new THREE.Group(),
    knit = cloth(shirt),
    face = std({ color: skin, roughness: 0.6 }),
    locks = std({ ...weave, color: hair, roughness: 0.62 });
  root.scale.setScalar(size);
  const creased = f => (x, y, z) => f(x, y, z) + Math.sin(y * 34 + Math.sin(x * 14) * 1.3) * 0.0016 + Math.sin((x * 1.5 + y) * 19) * 0.0009;
  // 왼팔은 몸에 붙이고 오른팔만 어깨에서 돌린다
  const torso = [
    limb(0, pants ? 0 : -0.1, 0, 0, 0.12, 0, 0.158, 0.15),
    limb(0, 0.12, 0, 0, 0.44, -0.02, 0.15, 0.105),
    ...both(s => limb(s * 0.05, 0.455, -0.02, s * 0.165, 0.43, -0.02, 0.064, 0.066)),
    limb(-0.18, 0.42, -0.02, -0.235, 0.2, 0, 0.062, 0.052),
    limb(-0.235, 0.2, 0, -0.17, 0.05, -0.17, 0.052, 0.04),
  ];
  if (hood) torso.push(ball(0, 0.45, 0.085, 0.115, 0.08, 0.055), limb(-0.07, 0.5, 0.03, 0.07, 0.5, 0.03, 0.05, 0.05));
  add(mesh(creased(blend(torso, 0.055)), [-0.34, -0.27, -0.26], [0.27, 0.6, 0.2], 0.0145), knit, 0, 0, 0, root);
  add(new THREE.SphereGeometry(0.038, 16, 12), face, -0.165, 0.045, -0.2, root);
  add(new THREE.CylinderGeometry(0.043, 0.05, 0.12, 20), face, 0, 0.52, -0.02, root);

  if (pants) {
    // 무릎을 굽힌 다리
    const legs = both(s => limb(s * 0.07, -0.08, 0, s * 0.105, -0.27, -0.17, 0.092, 0.066)).concat(
      both(s => limb(s * 0.105, -0.27, -0.17, s * 0.1, -0.56, -0.02, 0.064, 0.044)),
      both(s => limb(s * 0.1, -0.585, -0.02, s * 0.11, -0.6, -0.13, 0.042, 0.036)),
    );
    add(mesh(creased(blend(legs, 0.035)), [-0.22, -0.66, -0.26], [0.22, 0.04, 0.13], 0.0165), cloth(pants), 0, 0, 0, root);
  }

  arm.position.set(0.18, 0.42, -0.02);
  root.add(arm);
  add(
    mesh(
      creased(
        blend(
          [
            ball(0, 0, 0, 0.064, 0.064, 0.064),
            limb(0, 0, 0, 0.045, -0.22, 0, 0.062, 0.052),
            limb(0.045, -0.22, 0, 0.02, -0.41, -0.06, 0.052, 0.04),
          ],
          0.04,
        ),
      ),
      [-0.1, -0.48, -0.14],
      [0.13, 0.09, 0.09],
      0.0145,
    ),
    knit,
    0,
    0,
    0,
    arm,
  );
  add(new THREE.SphereGeometry(0.036, 16, 12), face, 0.017, -0.45, -0.075, arm).scale.y = 1.25;

  head.position.set(0, 0.545, -0.02);
  root.add(head);
  add(
    mesh(
      blend(
        [
          ball(0, 0.105, -0.012, 0.087, 0.108, 0.098),
          ball(0, 0.092, -0.108, 0.014, 0.018, 0.018),
          ...both(s => ball(s * 0.092, 0.09, 0.004, 0.014, 0.026, 0.018)),
        ],
        0.02,
      ),
      [-0.13, -0.03, -0.15],
      [0.13, 0.24, 0.11],
      0.013,
    ),
    face,
    0,
    0,
    0,
    head,
  );
  const mop = [ball(0, 0.135, 0.014, 0.106, 0.11, 0.108), limb(-0.045, 0.062, 0.045, 0.045, 0.062, 0.045, 0.06, 0.06)];
  if (bun) mop.push(ball(0, 0.225, 0.075, 0.05, 0.048, 0.05));
  else mop.push(ball(0.02, 0.235, 0.02, 0.035, 0.028, 0.035));
  add(
    mesh(
      (
        f => (x, y, z) =>
          f(x, y, z) + Math.sin(Math.atan2(x, z) * 30 + y * 20) * 0.0018
      )(blend(mop, 0.03)),
      [-0.14, -0.03, -0.12],
      [0.14, 0.31, 0.17],
      0.0115,
    ),
    locks,
    0,
    0,
    0,
    head,
  );
  return { root, head, arm };
}
