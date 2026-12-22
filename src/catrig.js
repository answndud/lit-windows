// 고양이의 뼈대와 움직임. 발은 바닥을 딛고 몸이 그 위에서 움직이며, 무릎과 팔꿈치는 그에 맞춰 접힌다.
// 고양이 좌표: 앞이 -z, 위가 +y, 바닥이 y = 0
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z),
  { sin, cos, min, max, PI } = Math,
  clamp = (x, a, b) => min(b, max(a, x)),
  ease = t => t * t * (3 - 2 * t),
  TAIL = 7;
/* 자세. ph pz 골반 높이와 앞뒤, ch cz 가슴, arch 등의 굽음, na nl 목의 각도와 길이, hp 고개, fx fz 앞발 자리, hx hz 뒷발 자리, hm 뒤꿈치를 든 각도, tb tc 꼬리가 들린 정도와 말림, ty tw 꼬리가 옆으로 감긴 정도 */
const POSES = {
  stand: {
    ph: 0.212,
    pz: 0.102,
    ch: 0.205,
    cz: -0.1,
    arch: 0.006,
    na: 0.78,
    nl: 0.104,
    hp: 0,
    fx: 0.034,
    fz: -0.11,
    hx: 0.037,
    hz: 0.1,
    hm: 1.13,
    tb: -0.35,
    tc: 0.16,
    ty: 0,
    tw: 0,
  },
  sit: {
    ph: 0.088,
    pz: 0.052,
    ch: 0.218,
    cz: -0.034,
    arch: 0.03,
    na: 1.4,
    nl: 0.108,
    hp: 0,
    fx: 0.03,
    fz: -0.09,
    hx: 0.076,
    hz: -0.05,
    hm: 0.1,
    tb: -1,
    tc: 0.3,
    ty: 0.75,
    tw: 0.3,
  },
  crouch: {
    ph: 0.148,
    pz: 0.085,
    ch: 0.102,
    cz: -0.095,
    arch: 0.018,
    na: 0.55,
    nl: 0.1,
    hp: 0.1,
    fx: 0.037,
    fz: -0.135,
    hx: 0.043,
    hz: 0.03,
    hm: 0.5,
    tb: -0.5,
    tc: 0.09,
    ty: 0,
    tw: 0,
  },
  reach: {
    ph: 0.17,
    pz: 0.125,
    ch: 0.185,
    cz: -0.13,
    arch: -0.008,
    na: 0.5,
    nl: 0.106,
    hp: 0,
    fx: 0.03,
    fz: -0.2,
    hx: 0.034,
    hz: 0.2,
    hm: 1.13,
    tb: -0.1,
    tc: 0.03,
    ty: 0,
    tw: 0,
  },
  tuck: {
    ph: 0.165,
    pz: 0.08,
    ch: 0.18,
    cz: -0.09,
    arch: 0.026,
    na: 0.6,
    nl: 0.1,
    hp: 0,
    fx: 0.034,
    fz: -0.2,
    hx: 0.04,
    hz: 0.02,
    hm: 1,
    tb: 0.15,
    tc: 0.09,
    ty: 0,
    tw: 0,
  },
  land: {
    ph: 0.21,
    pz: 0.085,
    ch: 0.115,
    cz: -0.1,
    arch: 0.022,
    na: 0.9,
    nl: 0.1,
    hp: 0.1,
    fx: 0.04,
    fz: -0.13,
    hx: 0.042,
    hz: 0.04,
    hm: 0.9,
    tb: 0.5,
    tc: 0.06,
    ty: 0,
    tw: 0,
  },
};
const KEYS = Object.keys(POSES.stand);
const ARM = [0.084, 0.088, 0.03],
  LEG = [0.098, 0.108, 0.064],
  PAW = 0.024;

/* ---------- 관절 자리 → 뼈마다 행렬 ---------- */
// 뼈 순서: 척추 0~3, 목 4, 머리 5, 앞다리 6~11, 뒷다리 12~19, 꼬리 20~26
export const BONES = 20 + TAIL;
const A = V(0, 0, 0),
  B = V(0, 0, 0),
  C = V(0, 0, 0),
  F = V(0, 0, 0),
  R = V(0, 0, 0),
  U = V(0, 0, 0);
function setBone(m, at, dir, right) {
  F.copy(dir).normalize();
  R.copy(right).addScaledVector(F, -right.dot(F)).normalize();
  U.crossVectors(R, F);
  m.makeBasis(R, U, B.copy(F).negate()).setPosition(at);
}
// 두 마디를 접어 끝을 목표에 놓는다. 너무 멀면 끝을 끌어온다
function bend(from, to, l1, l2, pole, out) {
  A.subVectors(to, from);
  let d = A.length();
  const m = (l1 + l2) * 0.997;
  if (d > m) {
    to.addScaledVector(A, m / d - 1);
    A.multiplyScalar(m / d);
    d = m;
  }
  A.divideScalar(d);
  const k = clamp((l1 * l1 - l2 * l2 + d * d) / (2 * d), -l1, l1),
    h = Math.sqrt(max(0, l1 * l1 - k * k));
  C.copy(pole).addScaledVector(A, -pole.dot(A)).normalize();
  return out.copy(from).addScaledVector(A, k).addScaledVector(C, h);
}

export function createSkeleton() {
  const mats = Array.from({ length: BONES }, () => new THREE.Matrix4()),
    head = { position: V(0, 0, 0), yaw: 0, pitch: 0, roll: 0 },
    spine = Array.from({ length: 5 }, () => V(0, 0, 0)),
    rights = Array.from({ length: 5 }, () => V(1, 0, 0)),
    joints = { spine, neck: V(0, 0, 0), head: head.position, legs: [], tail: Array.from({ length: TAIL + 1 }, () => V(0, 0, 0)) };
  for (let i = 0; i < 4; i++) joints.legs.push([V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)]);
  const P = V(0, 0, 0),
    Q = V(0, 0, 0),
    D = V(0, 0, 0),
    G = V(0, 0, 0),
    H = V(0, 0, 0),
    pole = V(0, 0, 0),
    dir = V(0, 0, 0),
    mid = V(0, 0, 0);
  // p 자세, x { pitch 공중에서 몸이 들린 각도, bend 몸통이 옆으로 휜 각도, roll, look 고개 돌림, feet 발 네 개의 자리, limp 발이 떠 있는 정도, floor, wave(i) 꼬리 흔들림 }
  function solve(p, x) {
    P.set(0, p.ph, p.pz);
    D.set(0, p.ch, p.cz);
    const l = Math.hypot(p.ch - p.ph, p.cz - p.pz),
      ny = (p.pz - p.cz) / l,
      nz = (p.ch - p.ph) / l;
    Q.set(0, (p.ph + p.ch) / 2 + ny * p.arch * 2, (p.pz + p.cz) / 2 + nz * p.arch * 2);
    const cp = cos(x.pitch),
      sp = sin(x.pitch),
      PIVOT = 0.16;
    mid.copy(P).add(D).multiplyScalar(0.25).addScaledVector(Q, 0.5);
    const place = (v, t) => {
      const a = x.bend * (t - 0.5),
        y0 = v.x - mid.x,
        z0 = v.z - mid.z,
        c = cos(a),
        s = sin(a);
      v.x = mid.x + y0 * c + z0 * s;
      v.z = mid.z - y0 * s + z0 * c;
      const y = v.y - PIVOT,
        z = v.z;
      v.y = PIVOT + y * cp - z * sp;
      v.z = z * cp + y * sp;
      v.x += x.sway * (1 - t);
      return v;
    };
    for (let i = 0; i < 5; i++) {
      const t = i / 4,
        s = 1 - t;
      spine[i]
        .set(0, 0, 0)
        .addScaledVector(P, s * s)
        .addScaledVector(Q, 2 * s * t)
        .addScaledVector(D, t * t);
      place(spine[i], t);
      const a = x.bend * (t - 0.5);
      rights[i].set(cos(a), x.roll * (1 - t), -sin(a));
    }
    for (let i = 0; i < 4; i++) setBone(mats[i], spine[i], dir.subVectors(spine[i + 1], spine[i]), rights[i]);
    const from = (m, a, b, c, out) => out.set(a, b, c).applyMatrix4(m);
    // 목과 머리
    const chest = mats[3],
      L = 0.0505;
    from(chest, 0, 0.02, -L - 0.03, joints.neck);
    const yaw = x.bend * 0.5 + x.look * 0.3,
      na = p.na + x.pitch * 0.55;
    dir.set(-sin(yaw) * cos(na), sin(na), -cos(yaw) * cos(na));
    head.position.copy(joints.neck).addScaledVector(dir, p.nl);
    setBone(mats[4], joints.neck, dir, G.set(cos(yaw), 0, -sin(yaw)));
    head.yaw = x.bend * 0.5 + x.look;
    head.pitch = p.hp + x.pitch * 0.35 + x.nod;
    const hc = cos(head.pitch);
    setBone(
      mats[5],
      head.position,
      dir.set(-sin(head.yaw) * hc, sin(head.pitch), -cos(head.yaw) * hc),
      G.set(cos(head.yaw), 0, -sin(head.yaw)),
    );
    // 다리: 0 1 앞, 2 3 뒤
    for (let i = 0; i < 4; i++) {
      const front = i < 2,
        s = i % 2 ? 1 : -1,
        j = joints.legs[i],
        [root, knee, ankle, toe, tip] = j,
        [l1, l2, l3] = front ? ARM : LEG,
        limp = x.limp[i],
        right = rights[front ? 4 : 0];
      if (front) from(chest, s * 0.036, -0.022, -L + 0.002, root);
      else from(mats[0], s * (0.03 + p.hx * 0.12), -0.012, -0.002, root);
      toe.copy(x.feet[i]);
      const a = front ? 1.15 : p.hm;
      G.set(0, sin(a), cos(a));
      H.subVectors(root, toe).normalize();
      const far = clamp((C.copy(toe).addScaledVector(G, l3).distanceTo(root) / (l1 + l2) - 0.9) / 0.16, 0, 1);
      G.lerp(H, max(limp * 0.75, front ? far * 0.7 : far)).normalize();
      ankle.copy(toe).addScaledVector(G, l3);
      const want = H.copy(ankle);
      if (front) pole.set(s * 0.15, 0, 1);
      else pole.set(s * p.hx * 5, 0.15, -1);
      if (x.pitch) {
        const y = pole.y,
          z = pole.z;
        pole.y = y * cp - z * sp;
        pole.z = z * cp + y * sp;
      }
      bend(root, ankle, l1, l2, pole, knee);
      toe.add(ankle).sub(want);
      tip
        .set(s * 0.12, -0.1, -1)
        .normalize()
        .lerp(G.negate(), limp * 0.7)
        .normalize()
        .multiplyScalar(PAW)
        .add(toe);
      const b = front ? 6 + i * 3 : 12 + (i - 2) * 4;
      setBone(mats[b], root, dir.subVectors(knee, root), right);
      setBone(mats[b + 1], knee, dir.subVectors(ankle, knee), right);
      setBone(mats[b + 2], ankle, dir.subVectors(front ? tip : toe, ankle), right);
      if (!front) setBone(mats[b + 3], toe, dir.subVectors(tip, toe), right);
    }
    // 꼬리: 바닥이 있으면 바닥에 눕는다
    from(mats[0], 0, 0.022, 0.05, joints.tail[0]);
    for (let i = 0; i < TAIL; i++) {
      const e = p.tb + p.tc * i - x.pitch * 0.7 + x.wave(i, 1),
        y = p.ty + p.tw * i - x.bend * 0.5 + x.wave(i, 0),
        a = joints.tail[i],
        b = joints.tail[i + 1];
      b.set(sin(y) * cos(e), sin(e), cos(y) * cos(e))
        .multiplyScalar(0.041)
        .add(a);
      if (b.y < x.floor) b.y += (x.floor - b.y) * x.ground;
      setBone(mats[20 + i], a, dir.subVectors(b, a), G.set(cos(y), 0, -sin(y)));
    }
    return mats;
  }
  return { mats, head, joints, solve };
}
const still = () => 0,
  homes = p => [V(-p.fx, 0.009, p.fz), V(p.fx, 0.009, p.fz), V(-p.hx, 0.009, p.hz), V(p.hx, 0.009, p.hz)];
const calmly = p => ({
  pitch: 0,
  bend: 0,
  roll: 0,
  sway: 0,
  look: 0,
  nod: 0,
  feet: homes(p),
  limp: [0, 0, 0, 0],
  floor: 0.014,
  ground: 1,
  wave: still,
});
// 살을 붙일 때의 자세: 서 있는 고양이
export function rest() {
  const s = createSkeleton();
  s.solve({ ...POSES.stand, tb: 0, tc: 0 }, calmly(POSES.stand));
  return { joints: s.joints, inverse: s.mats.map(m => m.clone().invert()) };
}

/* ---------- 살이 어느 뼈를 따라가는지 ---------- */
export function weigh(position, joints, tail) {
  const n = position.count,
    index = new Uint16Array(n * 4),
    weight = new Float32Array(n * 4),
    seg = [],
    [a, b, c, d] = joints.legs;
  if (tail) joints.tail.slice(1).forEach((q, i) => seg.push([20 + i, joints.tail[i], q, 0, 0]));
  else {
    for (let i = 0; i < 4; i++) seg.push([i, joints.spine[i], joints.spine[i + 1], 0.045, 0]);
    seg.push([4, joints.neck, joints.head, 0.036, 0], [5, joints.head, joints.head, 0.03, 0]);
    [a, b, c, d].forEach((j, i) => {
      const s = i % 2 ? 1 : -1,
        k = i < 2 ? 6 + i * 3 : 12 + (i - 2) * 4,
        r = i < 2 ? [0.024, 0.016, 0.012] : [0.034, 0.017, 0.012, 0.01];
      r.forEach((w, t) => seg.push([k + t, j[t], i < 2 && t === 2 ? j[4] : j[t + 1], w, s]));
    });
  }
  const v = V(0, 0, 0),
    u = V(0, 0, 0),
    w = V(0, 0, 0);
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(position, i);
    const all = seg
        .map(([bone, p, q, r, side]) => {
          u.subVectors(q, p);
          w.subVectors(v, p);
          const t = clamp(w.dot(u) / (u.lengthSq() || 1), 0, 1),
            dist = max(0, w.addScaledVector(u, -t).length() - r) + 0.007;
          let k = 1 / dist ** (tail ? 2 : 3);
          if (side) k *= ease(clamp((v.x * side - 0.004) / 0.022, 0, 1));
          return [bone, k];
        })
        .sort((x, y) => y[1] - x[1])
        .slice(0, 4),
      sum = all.reduce((s, x) => s + x[1], 0);
    all.forEach(([bone, k], j) => {
      index[i * 4 + j] = bone;
      weight[i * 4 + j] = k / sum;
    });
  }
  return { index, weight };
}

/* ---------- 움직임 ---------- */
// pos, yaw: 부모 좌표에서 고양이가 있는 바닥 자리와 바라보는 방향. scale: 몸 크기
export function createMover(scale, hurry = 1) {
  const bones = createSkeleton(),
    p = { ...POSES.sit },
    speed = Object.fromEntries(KEYS.map(k => [k, 0])),
    pos = V(0, 0, 0),
    from = V(0, 0, 0),
    goal = V(0, 0, 0),
    stance = V(0, 0, 0),
    q = V(0, 0, 0),
    feet = Array.from({ length: 4 }, () => ({ at: V(0, 0, 0), from: V(0, 0, 0), local: V(0, 0, 0), step: 1, down: true }));
  let yaw = 0,
    turn = 0,
    want = 0,
    face = 0,
    phase = 'sit',
    t = 0,
    u = 0,
    span = 1,
    arc = 0,
    path = [],
    pitch = 0,
    pitchV = 0,
    bendy = 0,
    look = 0,
    nod = 0,
    sway = 0,
    drop = 0,
    clock = 0,
    excited = 0,
    wiggle = 0.4,
    pace = 0,
    route = [];
  const lag = Array.from({ length: TAIL }, () => [0, 0, 0, 0]),
    x = { ...calmly(p), feet: feet.map(f => f.local), wave: (i, up) => lag[i][up ? 2 : 0] };
  const world = (v, out, a = yaw) => {
    const c = cos(a),
      s = sin(a);
    return out.set(pos.x + (v.x * c + v.z * s) * scale, pos.y + v.y * scale, pos.z + (-v.x * s + v.z * c) * scale);
  };
  const local = (v, out) => {
    const X = (v.x - pos.x) / scale,
      Z = (v.z - pos.z) / scale,
      c = cos(yaw),
      s = sin(yaw);
    return out.set(X * c - Z * s, (v.y - pos.y) / scale, X * s + Z * c);
  };
  const home = (i, out) => out.set((i % 2 ? 1 : -1) * (i < 2 ? p.fx : p.hx), 0.009, i < 2 ? p.fz : p.hz),
    near = a => {
      while (a > PI) a -= 2 * PI;
      while (a < -PI) a += 2 * PI;
      return a;
    };
  const go = next => {
    phase = next;
    t = 0;
  };
  function aim() {
    const n = path.shift();
    from.copy(pos);
    goal.copy(n.to);
    const dx = goal.x - pos.x,
      dz = goal.z - pos.z;
    want = yaw + near(Math.atan2(-dx, -dz) - yaw);
    if (n.stance) stance.copy(n.stance);
    else stance.copy(pos);
    const l = Math.hypot(dx, dz),
      h = goal.y - pos.y;
    span = 0.4 + 0.1 * Math.hypot(l, h);
    arc = 0.1 + l * 0.11 + max(0, h) * 0.06;
    if (n.span) [span, arc] = n.span;
    route = n.walk ? n.walk.slice() : [];
    if (route.length) want = heading(route[0]);
    go('rise');
  }
  const heading = v => yaw + near(Math.atan2(pos.x - v.x, pos.z - v.z) - yaw);
  function stand(at, angle) {
    pos.copy(at);
    yaw = want = face = angle;
    turn = 0;
    Object.assign(p, POSES.sit);
    for (const k of KEYS) speed[k] = 0;
    pitch = pitchV = bendy = look = nod = sway = 0;
    path = [];
    phase = 'sit';
    feet.forEach((f, i) => {
      world(home(i, q), f.at);
      f.step = 1;
      f.down = true;
      x.limp[i] = 0;
    });
    pose();
  }
  const spring = (pose, k, h) => {
    for (const key of KEYS) {
      speed[key] += ((pose[key] - p[key]) * k * k - speed[key] * 2 * k) * h;
      p[key] += speed[key] * h;
    }
  };
  function tick(h, still) {
    t += h;
    clock += h;
    const elev = Math.atan2(goal.y - pos.y, Math.hypot(goal.x - pos.x, goal.z - pos.z));
    let pose = POSES.sit,
      k = 9,
      tilt = 0,
      eye = still.look,
      up = still.nod,
      k2 = 7;
    const turning = near(want - yaw);
    if (phase === 'rise') {
      pose = POSES.stand;
      k = 9;
      eye = clamp(turning * 1.1, -1.4, 1.4);
      up = clamp(elev * 0.3, -0.3, 0.5);
      pos.lerp(stance, 1 - Math.exp(-h * 3));
      if (t > 0.34 && Math.abs(turning) < 0.3) go(route.length ? 'walk' : 'aim');
    } else if (phase === 'walk') {
      // 한 발씩 디디며 걸어간다
      pose = POSES.stand;
      k = 9;
      const v = route[0],
        left = Math.hypot(v.x - pos.x, v.z - pos.z);
      pace += (min(0.95, left * 3.2 + 0.1) - pace) * min(1, h * 6);
      eye = sin(clock * 2) * 0.12;
      up = -0.12;
      pos.lerp(v, min(1, (pace * h) / max(left, 1e-4)));
      if (left < 0.03) {
        route.shift();
        stance.copy(pos);
        pace = 0;
        want = route.length ? heading(route[0]) : heading(goal);
        go(route.length ? 'walk' : 'rise');
      }
    } else if (phase === 'aim') {
      pose = POSES.crouch;
      k = 10;
      eye = 0;
      up = clamp(elev * 0.75, -0.5, 0.9);
      pos.lerp(stance, 1 - Math.exp(-h * 5));
      if (t > 0.42 + wiggle) {
        from.copy(pos);
        go('air');
        u = 0;
        drop = 0;
        feet[0].down = feet[1].down = false;
      }
    } else if (phase === 'air') {
      u = min(1, u + (h / span) * min(1, 0.25 + t / 0.13));
      const was = pos.y;
      pos.lerpVectors(from, goal, u);
      pos.y += arc * 4 * u * (1 - u);
      const vy = (pos.y - was) / h,
        vh = Math.hypot(goal.x - from.x, goal.z - from.z) / span + 0.4;
      tilt = clamp(Math.atan2(vy, vh) * 0.72, -0.7, 1.1);
      pose = u < 0.3 ? POSES.reach : u < 0.72 ? POSES.tuck : POSES.reach;
      k = 13;
      k2 = 12;
      eye = 0;
      up = -tilt * 0.4 + (u > 0.6 ? -0.25 : 0.1);
      if (u > 0.9) tilt *= 0.5;
      if (u === 1) {
        go('land');
        pos.copy(goal);
        for (const i of [0, 1]) {
          world(home(i, q), feet[i].at);
          feet[i].at.y = pos.y + 0.009 * scale;
          feet[i].down = true;
          feet[i].step = 1;
        }
        api.onLand?.(!path.length);
      }
    } else if (phase === 'land') {
      pose = t < 0.16 ? POSES.land : POSES.stand;
      k = t < 0.16 ? 20 : 9;
      eye = path.length ? 0 : 0.2;
      if (t > 0.07)
        for (const i of [2, 3])
          if (!feet[i].down) {
            world(home(i, q), feet[i].at);
            feet[i].at.y = pos.y + 0.009 * scale;
            feet[i].down = true;
            feet[i].step = 1;
          }
      if (t > (path.length ? 0.3 : 0.5)) {
        if (path.length) aim();
        else {
          want = yaw + near(face - yaw);
          go('settle');
        }
      }
    } else if (phase === 'settle') {
      pose = POSES.stand;
      eye = clamp(turning, -1.2, 1.2);
      if (Math.abs(turning) < 0.3) go('sit');
    }
    spring(pose, k, h);
    const steer = phase === 'aim' || phase === 'rise' || phase === 'walk' || phase === 'settle' || phase === 'sit' ? 1 : 0;
    turn += (steer * turning * 30 - turn * 11) * h;
    if (steer) yaw += turn * h;
    bendy += (clamp(near(want - yaw) * 0.55 * steer + still.bend * (phase === 'sit'), -0.7, 0.7) - bendy) * min(1, h * 9);
    look += (eye - look) * min(1, h * k2);
    nod += (up - nod) * min(1, h * 7);
    pitchV += ((tilt - pitch) * 190 - pitchV * 25) * h;
    pitch += pitchV * h;
    const shake = phase === 'aim' && t > 0.34 ? sin((t - 0.34) * 27) * 0.007 * min(1, (t - 0.34) * 8) : 0;
    sway += (shake - sway) * min(1, h * 30);
    // 발: 땅에 있으면 자리를 지키다가 몸에서 멀어지면 한 발씩 옮긴다
    const slack = (phase === 'sit' ? 0.006 : 0.024) * scale;
    let busy = [0, 0];
    feet.forEach((f, i) => {
      if (f.step < 1) busy[i >> 1]++;
    });
    feet.forEach((f, i) => {
      const pair = i >> 1;
      home(i, q);
      if (phase === 'walk') q.z -= (pace * 0.1) / scale;
      if (f.down) {
        x.limp[i] += (0 - x.limp[i]) * min(1, h * 22);
        const spot = world(q, stepTo);
        if (
          f.step >= 1 &&
          !busy[pair] &&
          spot.distanceTo(f.at) > slack &&
          phase !== 'air' &&
          !(i % 2 !== (Math.floor(clock * 5) + pair) % 2 && spot.distanceTo(f.at) < slack * 3)
        ) {
          f.step = 0;
          f.from.copy(f.at);
          busy[pair]++;
        }
        if (f.step < 1) {
          f.step = min(1, f.step + h / (phase === 'walk' ? 0.15 : 0.17));
          const e = ease(f.step);
          f.at.lerpVectors(f.from, spot, e);
          f.at.y += sin(f.step * PI) * min(0.03, f.from.distanceTo(spot) * 0.35) * scale;
          x.limp[i] = sin(f.step * PI) * 0.5;
        }
        const near_ = local(f.at, q);
        if (phase === 'land' || t < 0.12) f.local.lerp(near_, min(1, h * 38));
        else f.local.lerp(near_, min(1, h * 90));
        if (phase === 'air' && f.local.distanceTo(bones.joints.legs[i][0]) > 0.262) f.down = false; // 다 뻗으면 땅에서 떨어진다
      } else {
        x.limp[i] += (1 - x.limp[i]) * min(1, h * 16);
        const s = i % 2 ? 1 : -1,
          off = s * 0.012,
          g = pair
            ? u < 0.3
              ? [0.02, 0.33]
              : u < 0.7
                ? [0.075, 0.06]
                : [0.05, -0.02]
            : u < 0.22
              ? [0.1, -0.15]
              : u < 0.6
                ? [0.11, -0.28]
                : [0.0, -0.235],
          y = g[0] - 0.16,
          z = g[1] + off,
          c = cos(pitch),
          n = sin(pitch);
        q.set(s * (pair ? 0.038 : 0.032), 0.16 + y * c - z * n, z * c + y * n);
        f.local.lerp(q, min(1, h * 15));
      }
    });
    // 꼬리는 뿌리부터 끝으로 늦게 따라온다
    const fly = phase === 'air' ? 1 : 0,
      wag = phase === 'aim' ? 0.2 : 0.06 + excited * 0.2,
      rate = phase === 'aim' ? 11 : 1.5 + excited * 7;
    drop += ((fly ? clamp(((goal.y - from.y + arc * 4 * (1 - 2 * u)) / span) * 0.12, -0.5, 0.5) : 0) - drop) * min(1, h * 8);
    tailPhase += h * rate;
    for (let i = 0; i < TAIL; i++) {
      const a = lag[i],
        sideways = sin(tailPhase - i * 0.5) * wag * (0.3 + i * 0.16) - turn * 0.09 * (phase === 'sit' ? 0 : 1) * (1 - i * 0.08),
        lift = -drop * (0.5 + i * 0.12) + sin(tailPhase * 0.7 - i * 0.6) * wag * 0.35,
        K = 260 - i * 26;
      a[1] += ((sideways - a[0]) * K - a[1] * 20) * h;
      a[0] += a[1] * h;
      a[3] += ((lift - a[2]) * K - a[3] * 20) * h;
      a[2] += a[3] * h;
    }
  }
  const stepTo = V(0, 0, 0),
    calm_ = { look: 0, nod: 0, bend: 0 };
  let tailPhase = 0;
  function pose() {
    if (phase === 'sit' && t < 0) t = 0;
    feet.forEach(f => {
      if (f.down && phase === 'sit' && speed.ph === 0) local(f.at, f.local);
    });
    x.pitch = pitch;
    x.bend = bendy;
    x.roll = sway * 9;
    x.sway = sway;
    x.look = look;
    x.nod = nod;
    x.ground = phase === 'air' ? 0 : 1;
    bones.solve(p, x);
  }
  const api = {
    pos,
    bones,
    onLand: null,
    get yaw() {
      return yaw;
    },
    get phase() {
      return phase;
    },
    get busy() {
      return phase !== 'sit';
    },
    get progress() {
      return phase === 'air' ? u : 0;
    },
    stand,
    set excited(v) {
      excited = v;
    },
    set wiggle(v) {
      wiggle = v;
    },
    set face(v) {
      face = v;
      if (phase === 'sit') {
        want = yaw + near(v - yaw);
        if (Math.abs(want - yaw) > 0.3) go('settle');
      }
    },
    // stops: [{ to, walk? 먼저 걸어갈 자리들, stance? 뛰기 전에 설 자리, span? [떠 있는 시간, 솟는 높이] }]. 차례로 뛰어간다
    leap(stops) {
      path = stops.slice();
      aim();
    },
    update(dt, still = calm_) {
      let left = dt * hurry;
      while (left > 1e-5) {
        const h = min(left, 1 / 90);
        tick(h, still);
        left -= h;
      }
      pose();
      return bones;
    },
  };
  return api;
}
