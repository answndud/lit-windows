// 전경 그림. 세계 좌표: 아파트는 x 0~720, 옥상 y 0, 땅 y 980.
import { catArt } from './cat.js';

export const SAFE = { x: -20, y: -190, w: 760, h: 1350 };
export const GROUND = 980;
export const START = 'w3-2';

function seeded(a) {
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const rnd = seeded(20);
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const between = (a, b) => a + rnd() * (b - a);

/* ---------- 창문 배치 ---------- */
const colX = c => 36 + c * 136;
const floorY = f => 50 + f * 128;
const SPECIAL = { '0-2': ['space', 2], '2-0': ['plants', 2], '4-3': ['kitchen', 2] };
const SCENES = [
  'shade ghost .', 'tv sleeper dance shelf sill', 'reader telescope curtain', 'student laundry cat ghost fish',
  'easel lantern piano', 'sleeper cake tv telescope blinds',
];
const DARK = new Set(['0-1', '1-1', '2-3', '3-3', '4-1', '5-0', '5-3']);

export const windows = [];
for (let f = 0; f < 6; f++) {
  const kinds = SCENES[f].split(' ');
  for (let c = 0; c < 5; c++) {
    const sp = SPECIAL[`${f}-${c}`];
    if (sp) { windows.push({ id: sp[0], special: true, x: colX(c), y: floorY(f) - 6, w: 240, h: 94, on: true }); c += sp[1] - 1; }
    else windows.push({ id: `w${f}-${c}`, x: colX(c), y: floorY(f), w: 104, h: 84, kind: kinds.shift() ?? '.', on: !DARK.has(`${f}-${c}`) });
  }
}

/* ---------- 창문 속 작은 장면 (104×84) ---------- */
const INK = '#4a2433';
const person = (x, y, s = 1, extra = '') => `<g transform="translate(${x} ${y}) scale(${s})"><circle cy="-31" r="8" fill="${INK}"/><path d="M-13 0C-14-15-9-22 0-22S14-15 13 0Z" fill="${INK}"/>${extra}</g>`;
const bg = tone => `<rect width="104" height="84" fill="url(#t-${tone})"/>`;
const scenes = {
  '.': () => `${bg('amber')}<path d="M0 0H26Q20 40 27 84H0ZM104 0H78Q84 40 77 84H104Z" fill="#c9673f" opacity=".75"/><path d="M8 0Q5 40 9 84M17 0Q13 40 18 84M96 0Q99 40 95 84M87 0Q91 40 86 84" stroke="#7d3535" fill="none" opacity=".5"/><circle cx="52" cy="22" r="9" fill="#fff1c9"/><path d="M52 0V13" stroke="${INK}"/>`,
  shade: () => `${bg('peach')}<path d="M52 0V24" stroke="${INK}"/><path d="M36 40Q40 22 52 22T68 40Z" fill="#fff0c4"/><path d="M16 84V62H88V84" fill="${INK}"/><path d="M30 62V52H38V62M66 62Q62 48 72 44Q70 54 72 62" fill="${INK}"/>${person(50, 66, .8)}`,
  reader: () => `${bg('amber')}<path d="M80 84V34" stroke="${INK}" stroke-width="2"/><path d="M70 36L75 20H87L92 36Z" fill="#fff0c4"/><path d="M22 84V52Q22 42 32 44V64H62V56Q70 54 70 64V84Z" fill="#8f3f3c"/>${person(44, 68, .95, '<path d="M4-14L20-20V-8L4-3Z" fill="#ffe9bd"/>')}<rect x="8" y="14" width="22" height="16" fill="none" stroke="${INK}" stroke-width="2"/>`,
  lantern: () => `${bg('peach')}<path d="M52 0V12" stroke="${INK}"/><ellipse cx="52" cy="25" rx="18" ry="14" fill="#fff3d0"/><path d="M35 21H69M34 26H70M37 32H67" stroke="#e7a763" fill="none"/><path d="M20 84V66H84V84" fill="${INK}"/>${person(28, 70, .9)}${person(76, 70, .9)}<path d="M48 66V58H56V66" fill="#fff0c4"/>`,
  tv: () => `${bg('tv')}<g class="flicker"><rect width="104" height="84" fill="#a9d4ff" opacity=".4"/></g><rect x="60" y="28" width="38" height="24" fill="#e6f6ff"/><path d="M4 84V62Q4 54 12 56H54Q60 54 60 62V84Z" fill="#1c2547"/><g opacity=".9"><circle cx="24" cy="48" r="8" fill="#1c2547"/><circle cx="42" cy="50" r="7" fill="#1c2547"/></g>`,
  blinds: () => `${bg('amber')}${range(12, i => `<path d="M0 ${i * 7 + 2}H104" stroke="#9b4b38" stroke-width="2.600" opacity=".75"/>`)}<path d="M84 0V60" stroke="${INK}"/><circle cx="84" cy="62" r="2" fill="${INK}"/>`,
  dance: () => `${bg('rose')}<g class="sway">${person(43, 80, 1.2)}${person(63, 80, 1.1)}<path d="M46 62Q54 56 62 62M34 56Q26 44 34 36" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/></g><path d="M0 8Q26 20 52 8T104 8" stroke="${INK}" fill="none"/>${range(8, i => `<circle cx="${8 + i * 13}" cy="${i % 2 ? 11 : 15}" r="2.400" fill="#fff3c0"/>`)}`,
  shelf: () => `${bg('amber')}${[4, 31, 58].map(y => { let x = 4, s = ''; while (x < 94) { const w = between(3, 8), h = between(14, 22); s += `<rect x="${x.toFixed(1)}" y="${(y + 24 - h).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${['#8f3f3c', '#4a2433', '#c86b3c', '#5d5a4a', '#e6b06a'][rnd() * 5 | 0]}"/>`; x += w + (rnd() < .12 ? 10 : .8); } return s + `<rect y="${y + 24}" width="104" height="3" fill="${INK}"/>`; }).join('')}`,
  sill: () => `${bg('peach')}<path d="M0 0H18Q14 40 20 84H0Z" fill="#fff0cf" opacity=".55"/><path d="M30 84V70H46V84M62 84V66H82V84" fill="#9c4a34"/><path d="M38 70Q28 58 30 46Q38 52 38 70Q40 50 50 48Q48 62 38 70M72 66Q58 50 60 30Q72 40 72 66Q74 36 86 26Q90 48 72 66" fill="#3f5a3c"/>`,
  fish: () => `${bg('aqua')}<rect x="10" y="30" width="84" height="42" fill="#7fe3dc" opacity=".55"/><path d="M20 72Q16 58 22 50Q20 62 26 72M80 72Q86 54 78 44Q76 60 72 72" fill="#1c5b5a"/><g class="swim"><path d="M40 48q8-6 14 0l5-4v8l-5-4q-6 6-14 0" fill="#ff8a4c"/><path d="M60 60q-6-4-10 0l-4-3v6l4-3q4 4 10 0" fill="#ffd37a"/></g><path d="M6 72H98V84H6Z" fill="#17383f"/><path d="M10 30H94" stroke="#dffcf6" stroke-width="2"/>`,
  curtain: () => `${bg('amber')}${person(56, 86, 1.55, '<path d="M10-14L18-20V-13Z" fill="#fff0c4"/>')}<path d="M0 0H36Q28 38 38 84H0Z" fill="#e79a5c" opacity=".8"/><path d="M10 0Q7 40 12 84M23 0Q18 40 25 84" stroke="#a24f3a" fill="none" opacity=".55"/>`,
  student: () => `${bg('peach')}<path d="M8 84V64H96V84" fill="${INK}"/><path d="M76 64V46L66 36" stroke="${INK}" stroke-width="2.500" fill="none"/><path d="M58 42L64 30L73 38Z" fill="#fff3d0"/><g class="nod">${person(40, 66, 1.05)}</g><rect x="50" y="60" width="18" height="4" fill="#fff0c4"/><path d="M10 12H34V34H10Z" fill="#c86b3c" opacity=".6"/>`,
  cat: () => `${bg('amber')}<path d="M0 0H104V7H0Z" fill="#c9673f"/><path d="M0 0H20Q14 44 21 84H0ZM104 0H84Q90 44 83 84H104Z" fill="#c9673f" opacity=".85"/><path d="M9 0Q6 44 10 84M95 0Q98 44 94 84" stroke="#7d3535" fill="none" opacity=".5"/><path d="M62 0V16" stroke="${INK}"/><path d="M50 28Q52 15 62 15T74 28Z" fill="#fff3d0"/>`,
  laundry: () => `${bg('amber')}<path d="M0 14Q52 22 104 12" stroke="${INK}" fill="none"/><path d="M12 16L30 18L32 46H12ZM42 19H58L60 58H52L50 36L48 58H40ZM70 18L92 15L94 40L70 42Z" fill="#a34b3e"/><path d="M12 24L6 32L10 36ZM30 24L37 32L33 36Z" fill="#a34b3e"/>`,
  ghost: () => `${bg('violet')}<g class="float"><path d="M34 74V38Q34 14 53 14T72 38V74L65 67L59 74L53 67L47 74L41 67Z" fill="#f4efff"/><circle cx="46" cy="37" r="3.500" fill="${INK}"/><circle cx="60" cy="37" r="3.500" fill="${INK}"/><ellipse cx="53" cy="47" rx="3" ry="4" fill="${INK}"/></g>`,
  sleeper: () => `${bg('violet')}<path d="M6 84V46M6 66H98V84" stroke="${INK}" stroke-width="5" fill="none"/><path d="M34 66Q38 48 62 52T98 66Z" fill="#e58a6a"/><path d="M10 66Q10 57 22 57T34 66Z" fill="#fff0dc"/><circle cx="26" cy="54" r="8" fill="${INK}"/><g class="float" fill="none" stroke="#ffe9bd" stroke-width="2"><path d="M40 36h7l-7 8h7M52 20h10l-10 11h10"/></g><circle cx="84" cy="20" r="8" fill="#ffe9bd"/>`,
  telescope: () => `${bg('violet')}${range(16, i => `<circle cx="${(i * 41) % 100 + 2}" cy="${(i * 17) % 40 + 4}" r="${i % 3 ? .9 : 1.600}" fill="#fff3d8"/>`)}<path d="M58 84L66 56L76 84M66 56V84" stroke="${INK}" stroke-width="2.500" fill="none"/><path d="M48 62L84 36L90 44L54 68Z" fill="#e6b06a"/>${person(36, 84, 1.25)}`,
  easel: () => `${bg('amber')}${person(30, 84, 1.35, '<path d="M8-14L24-22" stroke="#4a2433" stroke-width="4" stroke-linecap="round"/>')}<path d="M58 84L74 20L90 84M74 20V14" stroke="${INK}" stroke-width="2.500" fill="none"/><rect x="54" y="28" width="42" height="34" fill="#fff6df"/><path d="M54 62V52Q66 38 76 50T96 46V62Z" fill="#5f9a84"/><circle cx="86" cy="37" r="5" fill="#d9544c"/>`,
  piano: () => `${bg('rose')}<path d="M52 84V34H98V84Z" fill="${INK}"/><path d="M42 58H56V64H42Z" fill="#fff0dc"/><g class="nod">${person(28, 76, 1.2, '<path d="M6-14L18-14" stroke="#4a2433" stroke-width="4" stroke-linecap="round"/>')}</g><path d="M18 78H38V84H18Z" fill="${INK}"/><rect x="66" y="20" width="16" height="14" fill="#fff3d0"/>`,
  cake: () => `${bg('rose')}<path d="M10 84V68H94V84" fill="${INK}"/>${person(24, 70, .9)}${person(80, 70, .9)}${person(52, 62, .7)}<rect x="40" y="58" width="24" height="10" fill="#fff0dc"/><g class="flicker"><path d="M46 58V52M52 58V52M58 58V52" stroke="#fff7d8" stroke-width="2"/><circle cx="52" cy="48" r="11" fill="#fff3b8" opacity=".5"/></g>`,
};

/* ---------- 들어갈 수 있는 창문의 겉모습 (240×94) ---------- */
const leaf = (x, y, r, s, fill) => `<path transform="translate(${x} ${y}) rotate(${r}) scale(${s})" d="M0 0C-9-8-9-24 0-34C9-24 9-8 0 0Z" fill="${fill}"/>`;
const fallback = {
  plants: () => `<rect width="240" height="94" fill="url(#t-green)"/><circle cx="128" cy="26" r="13" fill="#fdf7c8"/><path d="M128 0V14" stroke="#17321f"/>${range(46, i => leaf((i * 37) % 244, 96 - (i % 5) * 7, between(-60, 60), between(.7, 1.5), ['#1d4a33', '#2e6a3f', '#12372c', '#4f8a48'][i % 4]))}<g class="sway">${range(14, i => leaf(8 + i * 17, 0, 180 + between(-35, 35), between(.6, 1.1), ['#1d4a33', '#2e6a3f', '#12372c'][i % 3]))}</g>`,
  space: () => `<rect width="240" height="94" fill="url(#t-violet)"/>${range(38, () => `<circle cx="${between(4, 236).toFixed(0)}" cy="${between(3, 60).toFixed(0)}" r="${between(.5, 1.5).toFixed(1)}" fill="#fff3d8"/>`)}<g class="float"><circle cx="150" cy="34" r="20" fill="url(#planet)"/><ellipse cx="150" cy="34" rx="35" ry="7" fill="none" stroke="#ffd9a0" stroke-width="3" transform="rotate(-16 150 34)" stroke-dasharray="78 40" stroke-dashoffset="80"/></g><circle cx="58" cy="26" r="7" fill="#8fd0e8"/><path d="M0 94V76H240V94Z" fill="#2a1c48"/><path d="M96 76V66H128V76" fill="#5e3c74"/>${person(66, 80, 1)}<path d="M74 66L88 50" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`,
};

const hue = w => w.id === 'plants' ? 'green' : w.id === 'space' || ['ghost', 'sleeper', 'telescope'].includes(w.kind) ? 'violet' : w.kind === 'tv' || w.kind === 'fish' ? 'blue' : 'warm';
function frame(w, art) {
  const { x, y } = w;
  const mull = w.special ? [w.w / 3, w.w * 2 / 3] : [w.w / 2];
  const spill = `<ellipse class="spill" cx="${w.w / 2}" cy="${w.h * .62}" rx="${w.w * .78}" ry="${w.h * .92}" fill="url(#spill-${hue(w)})"/>`;
  return `<g class="win${w.special ? ' special' : ''}" id="win-${w.id}" data-id="${w.id}" transform="translate(${x} ${y})">${spill}
<rect x="-6" y="-6" width="${w.w + 12}" height="${w.h + 12}" fill="#191a32"/><rect x="-6" y="-6" width="${w.w + 12}" height="3" fill="#4a466a"/>
<rect width="${w.w}" height="${w.h}" fill="url(#glass)"/><path d="M${w.w * .12} ${w.h}L${w.w * .45} 0H${w.w * .62}L${w.w * .29} ${w.h}Z" fill="#7f93cc" opacity=".08"/>
<svg class="lit" width="${w.w}" height="${w.h}" viewBox="0 0 ${w.w} ${w.h}">${art}<rect width="${w.w}" height="${w.h}" fill="url(#pane)"/></svg>
${mull.map(m => `<path d="M${m} 0V${w.h}" stroke="#1d1b33" stroke-width="4"/>`).join('')}${w.special ? '' : `<path d="M0 ${w.h * .3}H${w.w}" stroke="#1d1b33" stroke-width="2.500"/>`}
<rect x="-11" y="${w.h + 4}" width="${w.w + 22}" height="7" fill="#46415f"/><rect x="-11" y="${w.h + 11}" width="${w.w + 22}" height="4" fill="#121328"/>
${w.special ? `<rect class="ring" x="-10" y="-10" width="${w.w + 20}" height="${w.h + 20}" rx="3" fill="none" stroke="#ffe2a6" stroke-width="3"/>` : ''}<rect class="hit" x="-10" y="-10" width="${w.w + 20}" height="${w.h + 24}" fill="transparent"/></g>`;
}

/* ---------- 배경 ---------- */
function skyline(base, minH, maxH, fill, light, x0 = -1700, x1 = 2400) {
  let d = '', lights = '';
  for (let x = x0; x < x1;) {
    const w = between(50, 130), h = between(minH, maxH), top = base - h;
    d += `M${x | 0} ${base + 500}V${top | 0}h${w * .3 | 0}v${-(rnd() * 26 | 0)}h${w * .4 | 0}V${top + 6 | 0}H${x + w | 0}V${base + 500}Z`;
    for (let i = 0; i < w * h / 1500; i++) if (rnd() < .5) lights += `M${x + 8 + (rnd() * (w - 20) / 11 | 0) * 11 | 0} ${top + 14 + (rnd() * h / 15 | 0) * 15 | 0}h4v5h-4z`;
    x += w + (rnd() < .3 ? between(6, 30) : 0);
  }
  return `<path d="${d}" fill="${fill}"/><path d="${lights}" fill="${light}"/>`;
}
export const backArt = () => `
<defs>
<linearGradient id="sky" x2="0" y2="1"><stop stop-color="#050817"/><stop offset=".34" stop-color="#0d1533"/><stop offset=".56" stop-color="#262a55"/><stop offset=".7" stop-color="#5a3f62"/><stop offset="1" stop-color="#34264a"/></linearGradient>
<radialGradient id="moonglow"><stop stop-color="#ffe9c4" stop-opacity=".5"/><stop offset=".3" stop-color="#c9b2c9" stop-opacity=".2"/><stop offset="1" stop-color="#8f94d0" stop-opacity="0"/></radialGradient>
<radialGradient id="moon" cx=".4" cy=".35"><stop stop-color="#fff6df"/><stop offset="1" stop-color="#e9c9a0"/></radialGradient>
<linearGradient id="haze" x2="0" y2="1"><stop stop-color="#5b4a78" stop-opacity="0"/><stop offset="1" stop-color="#6b4e74" stop-opacity=".55"/></linearGradient>
<radialGradient id="cloud"><stop stop-color="#454b7c" stop-opacity=".55"/><stop offset="1" stop-color="#2a3160" stop-opacity="0"/></radialGradient>
</defs>
<rect x="-2400" y="-1300" width="5600" height="3300" fill="url(#sky)"/>
<circle cx="545" cy="-52" r="430" fill="url(#moonglow)"/><circle cx="545" cy="-52" r="104" fill="url(#moon)"/>
<g fill="#d4ae8b" opacity=".35"><circle cx="512" cy="-84" r="19"/><circle cx="574" cy="-34" r="27"/><circle cx="520" cy="-18" r="11"/><circle cx="584" cy="-96" r="9"/></g>
<g class="clouds">${range(13, i => `<ellipse cx="${-1100 + i * 270}" cy="${-190 + (i * 97) % 330}" rx="${300 + (i * 53) % 190}" ry="${46 + (i * 31) % 50}" fill="url(#cloud)"/>`)}<path d="M330-22Q440-50 560-20T790-26Q700-2 560-4T330-22Z" fill="#363c6c" opacity=".55"/></g>
<path d="M-1900 620Q-1300 330-820 380T-120 560T600 520T1300 400T2600 600V1300H-1900Z" fill="#1d2149"/>
<path d="M-803 384V250h-7v-18h7v-62h5v62h7v18h-7v134z" fill="#1d2149"/><circle class="beacon" cx="-800" cy="168" r="4" fill="#ff6b62"/>
<path d="${range(260, () => { const x = between(-1500, 2200); return `M${x | 0} ${between(540, 700) | 0}h3v3h-3z`; })}" fill="#e8a566" opacity=".7"/>
${skyline(760, 130, 400, '#171b3e', '#8d6b6b')}<rect x="-2400" y="340" width="5600" height="560" fill="url(#haze)"/>${skyline(840, 60, 300, '#10142f', '#d99a5c')}`;

function neighbor(x, y, w, dir) {
  let s = `<rect x="${x}" y="${y}" width="${w}" height="${GROUND - y}" fill="url(#neighbor)"/><rect x="${x - 8}" y="${y - 12}" width="${w + 16}" height="14" fill="#262847"/>`;
  for (let yy = y + 50; yy < 780; yy += 120) for (let xx = x + 42; xx < x + w - 80; xx += 124) {
    const lit = rnd() < .24;
    s += `<rect x="${xx}" y="${yy}" width="78" height="60" fill="${lit ? 'url(#dimlit)' : '#0d1126'}"/><path d="M${xx + 39} ${yy}v60M${xx - 5} ${yy + 64}h88" stroke="#24264a" stroke-width="4"/>`;
    if (lit && rnd() < .7) s += `<path d="M${xx} ${yy}h26q-6 30 0 60h-26z" fill="#4c2a37" opacity=".6"/>`;
  }
  return s + `<path d="M${dir > 0 ? x : x + w} ${y}V${GROUND}" stroke="#4d4668" stroke-width="3" opacity=".7"/>`;
}
const rooftop = (x, y) => `<g fill="#24274a"><path d="M${x} ${y}v-58h96v58zM${x + 190} ${y}v-30h8v30zM${x + 250} ${y}v-30h8v30zM${x + 176} ${y - 28}v-52q48-20 96 0v52z"/><path d="M${x + 400} ${y}v-84m-24 12h48m-40 14h32" stroke="#24274a" stroke-width="4"/></g><path d="M${x + 176} ${y - 28}v-52q14-6 26-8v60z" fill="#4c4770"/>`;
const tree = (x, s, c) => `<g transform="translate(${x} ${GROUND}) scale(${s})"><path d="M-7 0Q-2-60-8-120H8Q4-60 9 0Z" fill="#1a1a34"/><path d="M0-80Q-74-70-78-130T-52-196Q-50-262 6-262T66-200Q98-170 78-122T0-80Z" fill="${c}"/><path d="M8-92Q66-96 74-136T58-196Q56-244 18-258Q48-206 30-166T8-92Z" fill="#4b466c" opacity=".55"/></g>`;
// 아파트 양옆 골목: 전화 부스, 버스 정류장, 가로수
const street = () => `${tree(-640, 1.15, '#23284c')}${tree(-330, .95, '#262a50')}${tree(-820, 1.4, '#1d2244')}${tree(905, 1.05, '#23284c')}${tree(1480, 1.3, '#1f2446')}
<g transform="translate(-520 ${GROUND})"><rect y="-176" width="84" height="176" fill="#8f3038"/><rect x="8" y="-148" width="68" height="138" fill="url(#shop)"/><path d="M42-148V-10M8-102H76M8-56H76" stroke="#8f3038" stroke-width="5"/><rect x="50" y="-108" width="18" height="34" rx="2" fill="#3b2433"/><path d="M54-74Q46-50 58-46" stroke="#3b2433" stroke-width="2" fill="none"/><rect x="-6" y="-184" width="96" height="14" fill="#c04a48"/><rect x="12" y="-168" width="60" height="13" fill="#fff0c4"/></g>
<g transform="translate(1040 ${GROUND})"><rect x="10" y="-150" width="286" height="136" fill="#7fb4e0" opacity=".2"/><path d="M12 0V-158M294 0V-158M154-150V-14" stroke="#6d7196" stroke-width="6"/><path d="M-10-170H316V-156H-10Z" fill="#7a7fa6"/><rect x="10" y="-156" width="286" height="5" fill="#e8f6ff"/><rect x="210" y="-138" width="70" height="106" fill="#dff2ff"/><path d="M210-32V-70Q232-96 252-72T280-76V-32Z" fill="#5f8fc4"/><circle cx="260" cy="-112" r="10" fill="#ffd27c"/><path d="M34-36H184V-28H34ZM48-28V0M170-28V0" stroke="#4b4f74" stroke-width="5" fill="#8d92b8"/><g fill="#1c1c38"><circle cx="92" cy="-92" r="13"/><path d="M70-34Q68-78 92-78T114-34H132V0H122V-22H80Z"/></g><path d="M146-36L152-108" stroke="#d9544c" stroke-width="7" stroke-linecap="round"/><path d="M340 0V-196" stroke="#6d7196" stroke-width="6"/><circle cx="340" cy="-208" r="24" fill="#4b72b8"/><circle cx="340" cy="-208" r="17" fill="none" stroke="#e8f6ff" stroke-width="3"/></g>`;
const ac = (x, y) => `<g transform="translate(${x} ${y})"><rect width="50" height="35" rx="2" fill="#57546f"/><rect width="50" height="4" fill="#7b7690"/><circle cx="19" cy="20" r="13" fill="#272842"/><g class="fan"><path d="M19 8Q24 14 19 20Q14 26 19 32M7 20Q13 15 19 20Q25 25 31 20" stroke="#6d6a86" stroke-width="3" fill="none"/></g><path d="M37 9h8M37 14h8M37 19h8M37 24h8" stroke="#32324d" stroke-width="2"/><path d="M4 35v7M46 35v7" stroke="#33334f" stroke-width="3"/></g>`;

const tones = { amber: ['#ffdf94', '#ee8f45'], peach: ['#ffe6b2', '#ef9d64'], rose: ['#ffd5a4', '#db6f5c'], tv: ['#5f86c4', '#2c3d7c'], aqua: ['#bdeedd', '#357f8a'], green: ['#f1f0a4', '#4f9a62'], violet: ['#2b2160', '#a0609a'] };

export function mainArt(previews) {
  const lights = windows.map(w => {
    const depth = 1050 + (GROUND - w.y - w.h) * .34;
    return `<ellipse class="mirror" id="ref-${w.id}" cx="${w.x + w.w / 2}" cy="${depth | 0}" rx="${w.w * .56 | 0}" ry="62" fill="url(#pool-${hue(w)})"/>`;
  }).join('');
  return `
<defs>
${Object.entries(tones).map(([k, [a, b]]) => `<linearGradient id="t-${k}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`).join('')}
${Object.entries({ warm: '#ffae58', green: '#a5d977', violet: '#c48ae0', blue: '#7fb4ff' }).map(([k, c]) => `<radialGradient id="spill-${k}"><stop stop-color="${c}" stop-opacity=".42"/><stop offset=".55" stop-color="${c}" stop-opacity=".13"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient><radialGradient id="pool-${k}"><stop stop-color="${c}" stop-opacity=".62"/><stop offset=".5" stop-color="${c}" stop-opacity=".25"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('')}
<radialGradient id="planet" cx=".35" cy=".3"><stop stop-color="#ffe0a6"/><stop offset="1" stop-color="#cf5f55"/></radialGradient>
<linearGradient id="glass" x2="1" y2="1"><stop stop-color="#1b2348"/><stop offset="1" stop-color="#0c1128"/></linearGradient>
<linearGradient id="pane" x2="1" y2="1"><stop stop-color="#fff" stop-opacity=".16"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#4c1c33" stop-opacity=".22"/></linearGradient>
<linearGradient id="wall" x2="1" y2="1"><stop stop-color="#4a3e60"/><stop offset=".5" stop-color="#3a3354"/><stop offset="1" stop-color="#2c2a48"/></linearGradient>
<linearGradient id="neighbor" x2="0" y2="1"><stop stop-color="#1e2143"/><stop offset="1" stop-color="#121630"/></linearGradient>
<linearGradient id="dimlit" x2="0" y2="1"><stop stop-color="#b98458"/><stop offset="1" stop-color="#7a4646"/></linearGradient>
<linearGradient id="road" x2="0" y2="1"><stop stop-color="#1c2140"/><stop offset=".45" stop-color="#0d1127"/><stop offset="1" stop-color="#070916"/></linearGradient>
<linearGradient id="cone" x2="0" y2="1"><stop stop-color="#ffd693" stop-opacity=".42"/><stop offset="1" stop-color="#ffd693" stop-opacity="0"/></linearGradient>
<linearGradient id="shop" x2="0" y2="1"><stop stop-color="#fff0bd"/><stop offset="1" stop-color="#f3a457"/></linearGradient>
<pattern id="brick" width="28" height="16" patternUnits="userSpaceOnUse"><path d="M0 .5H28M0 8.500H28M7 0V8M21 8V16" stroke="#1c1b36" stroke-opacity=".5" fill="none"/></pattern>
</defs>
${rooftop(-700, 388)}${rooftop(1160, 250)}${neighbor(-880, 400, 790, -1)}${neighbor(806, 262, 830, 1)}
<rect x="-2400" y="${GROUND}" width="5600" height="1100" fill="url(#road)"/>
${street()}
<g id="tower">
<g class="tank"><path d="M150-6V-34M224-6V-34" stroke="#20203c" stroke-width="7"/><path d="M136-34V-108Q187-128 238-108V-34Z" fill="#c98a3b"/><path d="M136-34V-108Q146-113 160-116V-34Z" fill="#f0b558"/><path d="M200-34V-119Q222-116 238-108V-34Z" fill="#8a5838"/><path d="M136-62H238M136-88H238" stroke="#7c4a34" stroke-width="2" opacity=".7"/></g>
<rect x="506" y="-74" width="132" height="76" fill="#2c2947"/><rect x="498" y="-82" width="148" height="10" fill="#4e4767"/><rect x="532" y="-56" width="36" height="58" fill="#171831"/><rect x="586" y="-52" width="34" height="24" fill="#f1ae62"/>
<path d="M430 0V-128M408-116H452M414-102H446M420-88H440" stroke="#23233f" stroke-width="4"/><path d="M300 0V-40M380 0V-40M300-36Q340-28 380-36" stroke="#2c2c4a" stroke-width="3" fill="none"/><path d="M308-34L326-32V-8H308ZM336-31H356V-2H336Z" fill="#6b5f88"/>
<circle cx="80" cy="-18" r="17" fill="#565272"/><path d="M80-18L94-30M80 0V-6" stroke="#8c86a4" stroke-width="3"/>
<rect width="720" height="${GROUND}" fill="url(#wall)"/><rect width="720" height="${GROUND}" fill="url(#brick)"/>
<path d="M640 0H720V${GROUND}H640Z" fill="#15162d" opacity=".25"/>
<rect x="-14" y="-8" width="748" height="24" fill="#5d5474"/><rect x="-14" y="-8" width="748" height="4" fill="#958aa3"/><rect x="-14" y="16" width="748" height="6" fill="#1b1b35"/>
${range(5, i => `<path d="M0 ${163 + i * 128}H720" stroke="#5a506f" stroke-width="5"/><path d="M0 ${167 + i * 128}H720" stroke="#1d1c36" stroke-width="3"/>`)}
<path d="M14 20V${GROUND}M298 20V300M298 300V790" stroke="#6a607c" stroke-width="6"/><path d="M16 20V${GROUND}M300 20V790" stroke="#25243f" stroke-width="2"/>${range(6, i => `<path d="M8 ${90 + i * 140}h12" stroke="#25243f" stroke-width="4"/>`)}
<path d="M706 22V700H566V800" stroke="#a5813f" stroke-width="4" fill="none"/>
</g>
<g id="ground-floor">
<rect y="796" width="720" height="184" fill="#262541"/><rect y="792" width="720" height="10" fill="#615876"/>
<rect x="36" y="832" width="104" height="148" fill="#10132a"/><path d="M48 980V846H128V980Z" fill="#c9d0b0"/><path d="M48 980V962H128M60 962V946H128M72 946V930H128M84 930V914H128" fill="#6e7d78"/><path d="M48 846H128V856H48Z" fill="#f7ffe0"/><path d="M88 846V980" stroke="#10132a" stroke-width="4"/><path d="M26 826H150V834H26Z" fill="#7a6d86"/>
<rect x="176" y="850" width="296" height="130" fill="url(#shop)"/>
<g>${range(3, r => `<path d="M186 ${882 + r * 26}H330" stroke="#8a4a36" stroke-width="3"/>` + range(13, i => `<rect x="${188 + i * 11}" y="${882 + r * 26 - 10 - (i * 7 + r * 5) % 8}" width="8" height="${10 + (i * 7 + r * 5) % 8}" fill="${['#c44f3d', '#4d7f6a', '#e8c25a', '#49618e', '#8f3f3c'][(i * 3 + r) % 5]}"/>`))}</g>
<rect x="346" y="862" width="54" height="118" fill="#dff6ee"/><path d="M373 862V980M346 890H400M346 918H400M346 946H400" stroke="#50717a" stroke-width="2"/>${range(18, i => `<rect x="${350 + (i % 6) * 8}" y="${876 + (i / 6 | 0) * 28}" width="5" height="13" fill="${['#4a9c74', '#d8693e', '#5a7fc0'][i % 3]}"/>`)}
<g transform="translate(436 980)">${person(0, 0, 1.9)}</g>
<path d="M338 850V980M408 850V980" stroke="#3c2937" stroke-width="5"/>
<path d="M166 838H482L496 876H152Z" fill="#a83f3e"/>${range(6, i => `<path d="M${193 + i * 53} 838h26l${(i - 2.5) * 1.2 + 1} 38h-28z" fill="#f0d3a8"/>`)}<path d="M152 876H496" stroke="#5f2836" stroke-width="5"/>
${range(3, i => `<path d="M${184 + i * 48} 980v-22h42v22z" fill="#6b3f36"/>${range(5, k => `<circle cx="${190 + i * 48 + k * 7.500}" cy="${956 - (k % 2) * 4}" r="5.500" fill="${['#e87b35', '#cc4640', '#86a24a'][i]}"/>`)}`)}
<rect x="522" y="842" width="92" height="138" fill="#4e4865"/>${range(13, i => `<path d="M522 ${850 + i * 10}H614" stroke="#312e4c" stroke-width="2"/>`)}
<g class="vending"><rect x="630" y="866" width="68" height="114" rx="3" fill="#c0463f"/><rect x="637" y="874" width="42" height="64" fill="#eafcff"/>${range(12, i => `<rect x="${641 + (i % 4) * 9.500}" y="${879 + (i / 4 | 0) * 20}" width="6" height="13" rx="1" fill="${['#e8923e', '#4a9c74', '#d8504a', '#4b72b8'][(i * 3) % 4]}"/>`)}<rect x="640" y="948" width="36" height="16" fill="#3b1c2b"/><rect x="684" y="884" width="8" height="22" fill="#ffdf94"/></g>
</g>
<g id="gloom"><rect x="-2400" y="-400" width="5600" height="2500" fill="#04060f"/></g>
<g id="shoplight"><ellipse cx="324" cy="960" rx="270" ry="150" fill="url(#spill-warm)"/><ellipse cx="664" cy="930" rx="90" ry="110" fill="url(#spill-blue)"/><ellipse cx="324" cy="1060" rx="215" ry="120" fill="url(#pool-warm)"/><ellipse cx="664" cy="1050" rx="54" ry="110" fill="url(#pool-blue)"/><ellipse cx="88" cy="1040" rx="60" ry="84" fill="url(#pool-green)"/><ellipse cx="-478" cy="1050" rx="70" ry="110" fill="url(#pool-warm)"/><ellipse cx="1190" cy="1050" rx="210" ry="96" fill="url(#pool-blue)"/><ellipse cx="-478" cy="900" rx="150" ry="150" fill="url(#spill-warm)"/><ellipse cx="1190" cy="900" rx="260" ry="180" fill="url(#spill-blue)"/></g>
<g id="mirrors">${lights}</g>
<g id="windows">${windows.map(w => frame(w, w.special ? previews[w.id] ?? fallback[w.id]() : scenes[w.kind]())).join('')}</g>
<g pointer-events="none" class="decor">
${ac(170, 266)}${ac(588, 246)}${ac(470, 510)}${ac(40, 640)}${ac(446, 763)}
${range(15, i => leaf(26 + i * 18, 408 + (i % 3) * 5, 150 + (i * 47) % 60, .6 + (i % 4) * .22, ['#1d4a3a', '#2f6a48', '#17392f', '#4a8450'][i % 4]))}
<path d="M44 410Q38 450 52 480T40 548M140 410Q150 440 138 470M246 410Q258 456 242 500T252 560" stroke="#23513c" stroke-width="3" fill="none"/>${range(20, i => { const k = i % 3, y = 420 + (i / 3 | 0) * 19; return y > (k === 1 ? 470 : 556) ? '' : leaf([46, 143, 249][k] + (i % 2 ? 5 : -3), y, i % 2 ? 110 : 240, .42, i % 2 ? '#2f6a48' : '#3f7d4e'); })}
<path d="M-90 992V640Q-90 606-58 606H-34" stroke="#1b1d38" stroke-width="9" fill="none"/><path d="M-46 602H-10L-6 614H-50Z" fill="#30304e"/>
</g>
<g id="lamp" pointer-events="none"><path d="M-42 614H-14L48 1010H-126Z" fill="url(#cone)"/><path d="M-46 614H-10L92 1010H-166Z" fill="url(#cone)" opacity=".45"/><ellipse cx="-28" cy="616" rx="20" ry="6" fill="#fff3cf"/><ellipse cx="-36" cy="1012" rx="150" ry="22" fill="#ffd693" opacity=".22"/></g>
<g id="cat" pointer-events="none">${catArt()}</g>
<g pointer-events="none">
<path d="M-2400 980H3200V992H-2400Z" fill="#5a536e" opacity=".55"/><path d="M-2400 992H3200V1003H-2400Z" fill="#101329" opacity=".8"/>
<g stroke="#0a0d1f" opacity=".5">${range(44, i => { const y = 1014 + i * i * .3 + i * 6; return `<path d="M${-1500 + (i * 283) % 500} ${y | 0}H2200" stroke-width="${(1 + i * .09).toFixed(1)}" stroke-dasharray="${90 + (i * 61) % 170} ${18 + (i * 37) % 60}"/>`; })}</g>
<g fill="#a9adc8" opacity=".13">${range(9, i => `<path d="M${-820 + i * 290} 1150h140l16 20h-150z"/>`)}</g>
<g transform="translate(520 1000)" stroke="#0b0e20" fill="none" stroke-width="5"><circle cx="0" cy="-22" r="21"/><circle cx="76" cy="-22" r="21"/><path d="M0-22L24-58H62L76-22M24-58L38-22H0M38-22L62-58L58-70H70M16-62H32"/></g>
</g>`;
}

export const frontArt = () => `<g fill="none" stroke="#080b1b">
<path d="M-2400-60Q-1500 60-250-86Q300 60 1010-120Q1800 40 3200-90" stroke-width="4"/><path d="M-2400-20Q-1500 100-250-60Q300 92 1010-94Q1800 80 3200-50" stroke-width="3"/><path d="M-250-60Q200 210 1010-60" stroke-width="2.500"/>
</g><g fill="#080b1b"><path d="M1000 1500L1003-190H1021L1026 1500Z"/><rect x="950" y="-126" width="124" height="10"/><rect x="960" y="-92" width="104" height="8"/><rect x="1026" y="-50" width="36" height="62" rx="5"/><path d="M-260 1500L-257-150H-240L-236 1500Z"/><rect x="-302" y="-92" width="110" height="9"/></g>`;
