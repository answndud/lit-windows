// 새벽의 부엌. 냄비를 끓이면 유리창(화면)에 김이 서리고, 문지르면 닦인다.
import { catArt } from '../src/cat.js';

const SAFE = { x: 470, y: 60, w: 660, h: 920 };
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');

const bowl = (x, y, w, c, d) => `<path d="M${x - w} ${y - w * .75}H${x + w}Q${x + w * .85} ${y - 4} ${x + w * .4} ${y}H${x - w * .4}Q${x - w * .85} ${y - 4} ${x - w} ${y - w * .75}Z" fill="${c}"/><path d="M${x + w * .3} ${y - w * .75}H${x + w}Q${x + w * .85} ${y - 4} ${x + w * .4} ${y}H${x + w * .1}Q${x + w * .4} ${y - w * .4} ${x + w * .3} ${y - w * .75}Z" fill="${d}"/><path d="M${x - w} ${y - w * .75 + 5}H${x + w}" stroke="#fff3d6" stroke-width="2" opacity=".6"/>`;
const jar = (x, y, w, h, c, lid) => `<rect x="${x}" y="${y - h}" width="${w}" height="${h}" rx="7" fill="#d7e2cf" opacity=".45"/><path d="M${x + 3} ${y - h * .68}H${x + w - 3}V${y - 7}Q${x + w - 3} ${y - 3} ${x + w - 8} ${y - 3}H${x + 8}Q${x + 3} ${y - 3} ${x + 3} ${y - 7}Z" fill="${c}"/><rect x="${x + 2}" y="${y - h - 9}" width="${w - 4}" height="13" rx="3" fill="${lid}"/><path d="M${x + 8} ${y - h + 10}V${y - 14}" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".4"/>`;
const stool = (x, y) => `<g transform="translate(${x} ${y})"><ellipse cy="196" rx="92" ry="15" fill="#160f1e" opacity=".5"/><path d="M-50 14L-74 194H-56L-34 14ZM50 14L74 194H56L34 14Z" fill="#8f2b30"/><path d="M-22 14L-30 178H-16L-8 14ZM22 14L30 178H16L8 14Z" fill="#6d2030"/><path d="M-61 96H61V108H-63Z" fill="#a5333a"/><path d="M-72 0V12Q-70 26 0 28T72 12V0Z" fill="#a5333a"/><ellipse rx="72" ry="17" fill="#d9544c"/><ellipse cy="-2" rx="50" ry="10" fill="#e87362"/></g>`;

const defs = `<defs>
<linearGradient id="k-wall" x2="0" y2="1"><stop stop-color="#5c3036"/><stop offset=".6" stop-color="#a8613f"/><stop offset="1" stop-color="#b5703f"/></linearGradient>
<linearGradient id="k-tile" x2="0" y2="1"><stop stop-color="#74a08a"/><stop offset="1" stop-color="#4c7a70"/></linearGradient>
<pattern id="k-grid" width="52" height="52" patternUnits="userSpaceOnUse" y="430"><path d="M0 1H52M1 0V52" stroke="#d8dcb8" stroke-opacity=".34" stroke-width="2.500" fill="none"/><path d="M7 45V7H45" stroke="#e8f3cf" stroke-opacity=".13" stroke-width="3" fill="none"/></pattern>
<linearGradient id="k-top" x2="0" y2="1"><stop stop-color="#eab36c"/><stop offset="1" stop-color="#b06c3f"/></linearGradient>
<linearGradient id="k-cab" x2="0" y2="1"><stop stop-color="#75402f"/><stop offset="1" stop-color="#3c2229"/></linearGradient>
<linearGradient id="k-floor" x2="0" y2="1"><stop stop-color="#4a2c30"/><stop offset="1" stop-color="#1f1626"/></linearGradient>
<linearGradient id="k-pot"><stop stop-color="#a86a22"/><stop offset=".2" stop-color="#f6cf62"/><stop offset=".36" stop-color="#fff0ac"/><stop offset=".55" stop-color="#e6ab3d"/><stop offset="1" stop-color="#8a5120"/></linearGradient>
<linearGradient id="k-lid" x2="1"><stop stop-color="#c98d2f"/><stop offset=".35" stop-color="#fff0ac"/><stop offset="1" stop-color="#a86a22"/></linearGradient>
<linearGradient id="k-fridge"><stop stop-color="#b9d0bd"/><stop offset=".7" stop-color="#8fb0a4"/><stop offset="1" stop-color="#5d7f80"/></linearGradient>
<linearGradient id="k-night" x2="0" y2="1"><stop stop-color="#0e1637"/><stop offset="1" stop-color="#3b4176"/></linearGradient>
<radialGradient id="k-shadow" gradientUnits="userSpaceOnUse" cx="800" cy="500" r="1050"><stop stop-color="#ffc25e" stop-opacity=".22"/><stop offset=".24" stop-color="#ff9d48" stop-opacity=".05"/><stop offset=".4" stop-color="#2a1130" stop-opacity=".1"/><stop offset=".72" stop-color="#170d2b" stop-opacity=".66"/><stop offset="1" stop-color="#0a0a20" stop-opacity=".93"/></radialGradient>
<linearGradient id="k-cone" x2="0" y2="1"><stop stop-color="#ffe6a3" stop-opacity=".34"/><stop offset="1" stop-color="#ffd27c" stop-opacity="0"/></linearGradient>
<radialGradient id="k-halo"><stop stop-color="#fff6cf" stop-opacity=".95"/><stop offset=".25" stop-color="#ffd783" stop-opacity=".45"/><stop offset="1" stop-color="#ffad4f" stop-opacity="0"/></radialGradient>
<radialGradient id="k-blue"><stop stop-color="#7fb6ff" stop-opacity=".75"/><stop offset="1" stop-color="#3c62d8" stop-opacity="0"/></radialGradient>
<linearGradient id="k-cold"><stop stop-color="#e8fbff" stop-opacity=".75"/><stop offset="1" stop-color="#bfe8ff" stop-opacity="0"/></linearGradient>
</defs>`;

function art() {
  return `${defs}
<rect x="-1200" y="-900" width="4000" height="1700" fill="url(#k-wall)"/>
<path d="M-1200-900H2800V-70H-1200Z" fill="#331f2c" opacity=".5"/>
<rect x="-1200" y="430" width="4000" height="270" fill="url(#k-tile)"/><rect x="-1200" y="430" width="4000" height="270" fill="url(#k-grid)"/><path d="M-1200 426H2800" stroke="#e6cf9c" stroke-width="8" opacity=".5"/>
<g><rect x="96" y="66" width="310" height="318" fill="#4a2a2c"/><rect x="112" y="82" width="278" height="286" fill="url(#k-night)"/><path d="M112 368V270h40v-34h44v60h36v-88h50v70h44v-30h64v120z" fill="#141a3b"/><g fill="#f0b468"><path d="M166 256h7v9h-7zM246 226h7v9h-7zM262 250h7v9h-7zM340 268h7v9h-7zM214 316h7v9h-7z"/></g><path d="M130 100l-8 34M190 120l-8 34M260 96l-8 34M330 130l-8 34M362 96l-8 34M224 170l-8 34M300 196l-8 34M150 190l-8 34" stroke="#aebbe8" stroke-width="2" opacity=".5"/><path d="M251 82V368M112 214H390" stroke="#4a2a2c" stroke-width="10"/><path d="M84 380H418V396H84Z" fill="#8a4d38"/></g>
<g><rect x="-190" y="-60" width="230" height="1060" fill="#4d2a2c"/><path d="M-76-60V1000M-190 360H40" stroke="#2b1922" stroke-width="7"/><circle cx="-92" cy="470" r="8" fill="#d99a52"/><circle cx="-60" cy="470" r="8" fill="#d99a52"/></g>
<rect x="452" y="352" width="726" height="18" fill="#cf8b50"/><rect x="452" y="370" width="726" height="8" fill="#6b3830"/><path d="M500 378V412M1130 378V412" stroke="#6b3830" stroke-width="9"/>
${bowl(530, 352, 42, '#e9e0c4', '#b9a585')}${bowl(530, 330, 42, '#6d9aa0', '#466f7c')}${bowl(530, 308, 42, '#f0e6cb', '#bba989')}
${jar(594, 352, 46, 74, '#b5342b', '#e2b65e')}${jar(648, 352, 46, 62, '#e4c179', '#a3453a')}${jar(702, 352, 40, 80, '#64753a', '#e2b65e')}
<path d="M866 352V296Q866 286 876 286H930Q940 286 940 296V352Z" fill="#d0604b"/><path d="M866 306H940V332H866Z" fill="#f4dfb0"/><ellipse cx="903" cy="286" rx="37" ry="7" fill="#efa27a"/>
<path d="M962 352Q948 300 988 290H1010Q1050 300 1036 352Z" fill="#3e6b78"/><path d="M1034 326Q1062 318 1064 292" stroke="#3e6b78" stroke-width="10" fill="none"/><path d="M970 296Q998 238 1028 296" stroke="#29323f" stroke-width="7" fill="none"/><circle cx="999" cy="286" r="7" fill="#f0c36a"/><path d="M974 340Q966 312 984 302" stroke="#a5cdca" stroke-width="5" fill="none" stroke-linecap="round" opacity=".7"/>
${jar(1086, 352, 54, 58, '#8a4b2c', '#d8d0b4')}
<g id="k-clock"><circle cx="1078" cy="196" r="52" fill="#7a3f33"/><circle cx="1078" cy="196" r="43" fill="#fbeac2"/>${range(12, i => `<path transform="rotate(${i * 30} 1078 196)" d="M1078 158V${i % 3 ? 163 : 168}" stroke="#5b2f33" stroke-width="3"/>`)}<path id="k-hour" d="M1078 199V176" stroke="#3a2130" stroke-width="6" stroke-linecap="round"/><path id="k-min" d="M1078 201V163" stroke="#3a2130" stroke-width="4" stroke-linecap="round"/><circle cx="1078" cy="196" r="5" fill="#c9453b"/></g>
<path d="M482 410H1160" stroke="#d9a764" stroke-width="6"/>
<g stroke-linecap="round" fill="none"><path d="M512 410V510" stroke="#6b3b2c" stroke-width="8"/><path d="M566 410V494" stroke="#d6d3c0" stroke-width="6"/><path d="M622 410V482" stroke="#6b3b2c" stroke-width="8"/><path d="M1000 410V476" stroke="#d6d3c0" stroke-width="6"/></g>
<path d="M494 508H530L526 556H498Z" fill="#c9803f"/><path d="M546 492Q546 530 566 530T586 492Z" fill="#c4c4b4"/><path d="M546 492Q546 530 556 528Q554 510 556 492Z" fill="#f2f0dc"/><ellipse cx="622" cy="510" rx="22" ry="30" fill="#d59a58"/><circle cx="1000" cy="512" r="36" fill="#33333e"/><circle cx="1000" cy="512" r="28" fill="#4b4a53"/><path d="M980 496Q990 486 1004 486" stroke="#d3b68b" stroke-width="4" fill="none" stroke-linecap="round" opacity=".7"/>
<g><path d="M1128 410V452" stroke="#c9a26a" stroke-width="3"/>${range(7, i => `<ellipse cx="${1128 + (i % 2 ? 11 : -11)}" cy="${460 + i * 14}" rx="14" ry="12" fill="${i % 2 ? '#e9d9bd' : '#fff0d6'}"/><path d="M${1128 + (i % 2 ? 11 : -11)} ${450 + i * 14}v18" stroke="#bfa0a0" stroke-width="1.500"/>`)}</g>
<g><rect x="60" y="640" width="370" height="56" fill="#b8c4bd"/><path d="M90 650H400V696H90Z" fill="#667b80"/><path d="M246 640V560Q246 530 276 530T306 562" stroke="#dbe3d8" stroke-width="13" fill="none"/><path class="k-drip" d="M306 578q-7 11 0 15q7-4 0-15" fill="#cfeaf5"/></g>

<rect x="-1200" y="740" width="4000" height="270" fill="url(#k-cab)"/>${range(14, i => `<rect x="${-690 + i * 214}" y="764" width="190" height="226" fill="none" stroke="#2c1820" stroke-width="6"/><path d="M${-690 + i * 214 + 20} 784H${-690 + i * 214 + 168}" stroke="#a86347" stroke-width="3" opacity=".5"/><rect x="${-690 + i * 214 + 72}" y="800" width="46" height="8" rx="4" fill="#d99a52"/>`)}
<rect x="-1200" y="694" width="4000" height="40" fill="url(#k-top)"/><path d="M-1200 734H2800V746H-1200Z" fill="#5b2f2a"/><path d="M-1200 697H2800" stroke="#ffdf9e" stroke-width="4" opacity=".65"/>
<rect x="-1200" y="1006" width="4000" height="1000" fill="url(#k-floor)"/>${range(9, i => `<path d="M-1200 ${1010 + i * i * 5 + i * 34}H2800" stroke="#150f1f" stroke-width="3" opacity=".6"/>`)}${range(17, i => `<path d="M${800 + (i - 8) * 150} 1006L${800 + (i - 8) * 420} 1700" stroke="#150f1f" stroke-width="3" opacity=".45"/>`)}

<g transform="translate(-20 0)"><path d="M482 640H530L524 700H488Z" fill="#cfe6e0" opacity=".6"/><path d="M485 668H527L524 700H488Z" fill="#9fcfd0" opacity=".6"/><path d="M496 690V560Q494 520 476 500M507 690V540Q508 500 498 470M516 690V556Q520 516 540 494" stroke="#5f9446" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M496 690V628M507 690V622M516 690V630" stroke="#eaf0ca" stroke-width="9" stroke-linecap="round"/></g>
<g data-act="egg" tabindex="0" role="button" aria-label="달걀" transform="translate(-20 0)"><path d="M546 662H650Q646 702 616 704H580Q550 702 546 662Z" fill="#3f7280"/><path d="M546 662H650" stroke="#a5cdca" stroke-width="5"/><ellipse cx="575" cy="652" rx="19" ry="23" fill="#d79a6c"/><ellipse cx="621" cy="653" rx="18" ry="22" fill="#e0a87a"/><g id="k-egg"><ellipse cx="598" cy="645" rx="20" ry="25" fill="#f3c79c"/><ellipse cx="591" cy="635" rx="6" ry="9" fill="#fff0d8" opacity=".8"/></g><path d="M546 662H650Q648 684 636 694H560Q548 684 546 662Z" fill="#3f7280"/></g>

<g data-act="pot" tabindex="0" role="button" aria-label="냄비 끓이기" id="k-stove">
<ellipse cx="800" cy="702" rx="196" ry="14" fill="#4f2527" opacity=".5"/>
<path d="M632 650H968V694Q968 702 958 702H642Q632 702 632 694Z" fill="#2f6470"/><path d="M632 650H968V660H632Z" fill="#7fb4ae"/><circle cx="916" cy="680" r="15" fill="#e9dcb8"/><path id="k-knob" d="M916 668V680" stroke="#b03a33" stroke-width="5" stroke-linecap="round"/><path d="M656 680H760" stroke="#1d4450" stroke-width="5" stroke-linecap="round"/>
<path d="M694 650L706 636H894L906 650Z" fill="#22252f"/>
<g id="k-flame">${range(9, i => `<path class="k-tongue" style="animation-delay:${-i * .13}s" d="M${716 + i * 21} 642q-9-14 0-${22 + i % 3 * 4}q9 ${10 + i % 3 * 4} 0 ${22 + i % 3 * 4}" fill="${i % 2 ? '#7cc4ff' : '#4f8cff'}"/>`)}</g>
<path d="M662 540H630Q618 540 618 552V558Q618 570 630 570H666M938 540H970Q982 540 982 552V558Q982 570 970 570H934" fill="none" stroke="#c18a32" stroke-width="12"/>
<path d="M660 516Q664 616 690 626Q800 642 910 626Q936 616 940 516Z" fill="url(#k-pot)"/><path d="M672 588Q800 610 928 588" stroke="#9a6224" stroke-width="3" fill="none" opacity=".6"/><g fill="#fff6c8" opacity=".45"><ellipse cx="730" cy="562" rx="11" ry="5" transform="rotate(20 730 562)"/><ellipse cx="850" cy="578" rx="14" ry="5"/><ellipse cx="884" cy="546" rx="8" ry="4"/></g>
<ellipse cx="800" cy="516" rx="142" ry="33" fill="#fbdc7f"/><ellipse cx="800" cy="518" rx="130" ry="27" fill="#6a3a1c"/>
<g id="k-soup"><ellipse cx="800" cy="522" rx="124" ry="22" fill="#d4522b"/><ellipse cx="790" cy="519" rx="96" ry="14" fill="#ee7a3a" opacity=".7"/>
<g fill="none" stroke="#ffdc86" stroke-width="6" stroke-linecap="round">${range(9, i => `<path d="M${712 + i * 9} ${518 + i % 3 * 5}q14-13 28 0t28 0t28 0t24-2"/>`)}</g>
<g fill="#7fae4c"><ellipse cx="744" cy="514" rx="8" ry="4"/><ellipse cx="836" cy="532" rx="8" ry="4"/><ellipse cx="872" cy="516" rx="7" ry="4"/></g><g id="k-yolk"><ellipse cx="812" cy="520" rx="38" ry="12" fill="#fffaf0"/><ellipse cx="808" cy="517" rx="17" ry="8" fill="#ffb92e"/><ellipse cx="803" cy="514" rx="5" ry="2" fill="#fff0b0"/></g>
${range(5, i => `<circle class="k-bubble" style="animation-delay:${-i * .37}s" cx="${716 + i * 43}" cy="${524 + i % 2 * 6}" r="6" fill="#ffb27a"/>`)}</g>
<g id="k-lid-move"><g id="k-lid-g"><path d="M652 512Q668 470 800 462T948 512Q940 538 800 542T652 512Z" fill="url(#k-lid)"/><path d="M676 512Q700 486 800 480T924 512" fill="none" stroke="#a86a22" stroke-width="3" opacity=".6"/><path d="M784 464V450H816V464Z" fill="#6e3a22"/><ellipse cx="800" cy="446" rx="28" ry="10" fill="#3a2128"/><ellipse cx="796" cy="443" rx="16" ry="4" fill="#8a5a4a"/></g></g>
</g>

<g data-act="radio" tabindex="0" role="button" aria-label="라디오" id="k-radio"><path d="M1112 612V604H1016" stroke="#d8d0b4" stroke-width="4" fill="none"/><rect x="1000" y="612" width="122" height="84" rx="10" fill="#b8483a"/><rect x="1000" y="612" width="122" height="12" rx="6" fill="#e5795a"/><circle cx="1036" cy="660" r="25" fill="#3a2128"/><circle cx="1036" cy="660" r="16" fill="none" stroke="#8a5a4a" stroke-width="4" class="k-cone"/><rect x="1070" y="636" width="42" height="17" fill="#ffe4a0"/><path id="k-needle" d="M1080 637V652" stroke="#b8322c" stroke-width="3"/><circle cx="1080" cy="674" r="8" fill="#f1d9a4"/><circle cx="1104" cy="674" r="8" fill="#f1d9a4"/></g>

<g data-act="fridge" tabindex="0" role="button" aria-label="냉장고" id="k-fridge-g"><rect x="1226" y="190" width="276" height="826" rx="20" fill="#3a2a35"/><rect x="1236" y="200" width="256" height="800" fill="#eefbf4"/><path d="M1236 460H1492M1236 600H1492M1236 740H1492" stroke="#9fc4c4" stroke-width="7"/>${jar(1256, 456, 50, 78, '#c8402f', '#f4f0dc')}${jar(1318, 456, 50, 78, '#c8402f', '#f4f0dc')}<path d="M1390 456V380L1400 360H1416L1426 380V456Z" fill="#5a8f56"/><path d="M1440 456V396H1476V456Z" fill="#f6f2e4"/><path d="M1440 396L1458 376L1476 396" fill="#4b72b8"/><circle cx="1290" cy="568" r="30" fill="#7fae4c"/><path d="M1340 596V552H1440V596Z" fill="#e6b34a"/><path d="M1260 736V680H1350V736Z" fill="#e87362"/><path d="M1372 736Q1366 690 1392 690T1416 736Z" fill="#6b4a86"/>
<g id="k-door"><rect x="1227" y="414" width="274" height="16" fill="#46606a"/><path d="M1226 212Q1226 190 1246 190H1482Q1502 190 1502 212V416H1226ZM1226 428H1502V994Q1502 1016 1482 1016H1246Q1226 1016 1226 994Z" fill="url(#k-fridge)"/><path d="M1252 330V390M1252 456V560" stroke="#f4f0dc" stroke-width="12" stroke-linecap="round"/><path d="M1330 270h44v50h-44z" fill="#f8e8bd"/><circle cx="1352" cy="268" r="8" fill="#c9453b"/><path d="M1392 300h52v36h-52z" fill="#e58a5a"/><circle cx="1418" cy="300" r="7" fill="#3e6b78"/><path d="M1340 500h70v84h-70z" fill="#fff3d3"/><path d="M1352 564l18-26 12 16 8-10 12 20z" fill="#6d9aa0"/><circle cx="1392" cy="524" r="7" fill="#e8923e"/></g></g>
<path id="k-coldlight" d="M1240 220L640 60V1240L1240 1010Z" fill="url(#k-cold)" transform="matrix(-1 0 0 1 1880 0)" pointer-events="none"/>

${stool(640, 890)}${stool(964, 890)}
<g data-act="cat" tabindex="0" role="button" aria-label="고양이" id="k-cat" transform="translate(964 892)"><g id="k-cat-move">${catArt()}</g></g>

<g pointer-events="none">
<g id="k-beam"><path d="M736 262H864L1070 1010H530Z" fill="url(#k-cone)" opacity=".6"/><path d="M728 262H872L1190 1010H410Z" fill="url(#k-cone)" opacity=".6"/></g>
<rect x="-1200" y="-900" width="4000" height="3000" fill="url(#k-shadow)"/>
<g id="k-dark"><rect x="-1200" y="-900" width="4000" height="3000" fill="#080c26" opacity=".78"/><ellipse id="k-fireglow" cx="800" cy="630" rx="420" ry="230" fill="url(#k-blue)"/></g>
</g>
<g data-act="lamp" tabindex="0" role="button" aria-label="전등 줄" id="k-lamp"><g class="k-swing"><path d="M800-900V196" stroke="#24141f" stroke-width="6"/><path d="M850 250V352" stroke="#e8c98d" stroke-width="3"/><circle cx="850" cy="358" r="9" fill="#d9544c"/><rect x="826" y="250" width="48" height="126" fill="transparent"/><circle id="k-haloc" cx="800" cy="262" r="210" fill="url(#k-halo)" pointer-events="none"/><path d="M776 194H824L832 212Q884 222 894 262H706Q716 222 768 212Z" fill="#24544e"/><path d="M768 212Q716 222 706 262H734Q742 226 780 212Z" fill="#5f9a84"/><ellipse cx="800" cy="262" rx="94" ry="12" fill="#f4d695"/><circle id="k-bulb" cx="800" cy="268" r="21" fill="#fffbe6"/></g></g>`;
}

// 전경 창문용. 방과 id가 겹치지 않게 k-를 pk-로 바꾸고 조작 속성을 뺀다.
export const preview = () => `<svg width="240" height="94" viewBox="280 240 1100 431" preserveAspectRatio="xMidYMid slice"><style>#pk-flame,#pk-yolk,#pk-coldlight,#pk-dark{opacity:0}</style><g pointer-events="none">${art().replace(/ (?:tabindex|role|aria-label|data-act)="[^"]*"/g, '').replace(/id="k-/g, 'id="pk-').replace(/url\(#k-/g, 'url(#pk-')}</g></svg>`;

const css = `
#room #k-flame,#room #k-yolk,#room #k-coldlight,#room #k-dark,#room #k-fireglow{opacity:0;transition:opacity .5s}
#room .boiling #k-flame,#room .boiling #k-fireglow,#room .egged #k-yolk,#room .cold #k-coldlight,#room .dark #k-dark{opacity:1}
.dark #k-haloc,.dark #k-beam{opacity:0}.dark #k-bulb{fill:#6f6a72}#k-haloc,#k-beam{transition:opacity .15s}
#k-knob{transform-origin:916px 680px;transition:transform .3s}.boiling #k-knob{transform:rotate(90deg)}
.k-tongue,.k-bubble,.k-cone,#k-lid-g{transform-box:fill-box}
.k-tongue{transform-origin:50% 100%;animation:k-burn .32s ease-in-out infinite alternate}
.k-bubble{transform-origin:center;opacity:0}.boiling.open .k-bubble{animation:k-pop 1.300s infinite}
#k-lid-move{transform-box:fill-box;transform-origin:20% 100%;transition:transform .8s cubic-bezier(.3,1.300,.5,1)}
.open #k-lid-move{transform:translate(-150px,92px) rotate(-64deg) scale(.86)}
#k-lid-g{transform-origin:center}.rattle #k-lid-g{animation:k-rattle .16s linear infinite}
.k-swing{transform-origin:800px -300px;animation:k-swing 5s ease-in-out infinite alternate}
.k-drip{animation:k-drip 3.300s ease-in infinite}
.radio .k-cone{transform-origin:center;animation:k-thump .5s ease-in-out infinite alternate}#k-needle{transition:transform .8s}.radio #k-needle{transform:translateX(18px)}
#k-door{transform-origin:1502px 600px;transition:transform .6s cubic-bezier(.4,0,.2,1)}.cold #k-door{transform:scaleX(.16) skewY(-5deg)}
@keyframes k-burn{from{transform:scaleY(.75)}to{transform:scaleY(1.150)}}@keyframes k-pop{0%{opacity:0;transform:scale(.2)}60%{opacity:1;transform:scale(1.200)}70%,100%{opacity:0;transform:scale(1.600)}}
@keyframes k-rattle{0%,100%{transform:translateY(0) rotate(-.8deg)}50%{transform:translateY(-5px) rotate(1.200deg)}}@keyframes k-swing{from{transform:rotate(-.7deg)}to{transform:rotate(.7deg)}}
@keyframes k-drip{0%,60%{transform:none;opacity:0}65%{opacity:1}100%{transform:translateY(64px);opacity:1}}@keyframes k-thump{to{transform:scale(1.200)}}`;

export function mount(container, { sound, cat, air, reducedMotion, fit }) {
  const timers = new Set(), stop = new AbortController(), { signal } = stop;
  const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); };
  container.innerHTML = `<style>${css}</style><svg xmlns="http://www.w3.org/2000/svg">${art()}</svg>`;
  const svg = container.querySelector('svg'), q = id => svg.querySelector('#' + id), cls = svg.classList;
  if (cat.at !== 'kitchen') q('k-cat').remove();
  const now = new Date();
  q('k-min').setAttribute('transform', `rotate(${now.getMinutes() * 6} 1078 196)`);
  q('k-hour').setAttribute('transform', `rotate(${now.getHours() % 12 * 30 + now.getMinutes() / 2} 1078 196)`);

  /* ----- 김 서린 유리: 화면 1/3 해상도의 가림판 ----- */
  const Q = 3, mask = document.createElement('canvas'), tint = document.createElement('canvas');
  const mg = mask.getContext('2d'), tg = tint.getContext('2d');
  const blob = document.createElement('canvas'); blob.width = blob.height = 64;
  { const b = blob.getContext('2d'), g = b.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.5, '#fff8'); g.addColorStop(1, '#fff0'); b.fillStyle = g; b.fillRect(0, 0, 64, 64); }
  let W, H, k, vb, fogTime = 0, touched = false, greeted = false, puffs = [], drips = [], wiping = null, moved = 0, tick = 0;
  const at = (x, y) => [(x - vb.x) * k, (y - vb.y) * k];

  function resize() {
    W = innerWidth; H = innerHeight; vb = fit(SAFE); k = W / vb.w;
    svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
    mask.width = tint.width = Math.ceil(W / Q); mask.height = tint.height = Math.ceil(H / Q);
    drips = []; puffs = [];
    if (cls.contains('boiling') && fogTime > 6) { mg.fillStyle = '#fffc'; mg.fillRect(0, 0, mask.width, mask.height); }
  }
  addEventListener('resize', resize, { signal });
  resize();

  function erase(x0, y0, x1, y1, width) {
    mg.globalCompositeOperation = 'destination-out';
    mg.lineCap = 'round';
    for (const [scale, alpha] of [[1.35, .35], [1, 1]]) {
      mg.strokeStyle = `rgba(0,0,0,${alpha})`; mg.lineWidth = width * scale / Q;
      mg.beginPath(); mg.moveTo(x0 / Q, y0 / Q); mg.lineTo(x1 / Q + .01, y1 / Q); mg.stroke();
    }
    mg.globalCompositeOperation = 'source-over';
  }
  function drip(x, y) { if (fogTime > 3 && drips.length < 16) drips.push({ x, y, r: 2 + Math.random() * 2, v: 8 + Math.random() * 30, end: y + 60 + Math.random() * H * .5, seed: Math.random() * 9 }); }

  // 손대지 않으면 누군가 유리에 웃는 얼굴을 그려, 문지를 수 있다는 것을 알려 준다.
  function greet() {
    greeted = true;
    const s = Math.min(W, H) * .1, cx = W / 2, cy = Math.max(H * .24, 110 + s), pts = [];
    for (const side of [-1, 1]) { pts.push(null); for (let i = 0; i <= 6; i++) pts.push([cx + side * s * .42, cy - s * .6 + i * s * .07]); }
    pts.push(null); for (let i = 0; i <= 22; i++) { const a = Math.PI * (.9 - .8 * i / 22); pts.push([cx + Math.cos(a) * s, cy + Math.sin(a) * s * .85]); }
    pts.forEach((p, i) => later(() => { const o = pts[i - 1] ?? p; if (p && !touched) { erase(o[0], o[1], p[0], p[1], 15); if (i === pts.length - 1) { drip(p[0], p[1] + 6); drip(cx, cy + s * .9); } } }, i * 38));
  }

  const paint = (ctx, w, h, dt, t) => {
    const boiling = cls.contains('boiling'), open = cls.contains('open'), dark = cls.contains('dark');
    if (boiling && open) {
      fogTime += dt;
      if (puffs.length < 46 && Math.random() < dt * 22) puffs.push({ x: 712 + Math.random() * 176, y: 512, age: 0, life: 2.4 + Math.random() * 1.8, drift: Math.random() * 60 - 30 });
      if (!greeted && !touched && fogTime > 8) greet();
    } else if (fogTime > 0) fogTime = Math.max(0, fogTime - dt * 1.4);
    ctx.save();
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i], a = (p.age += dt) / p.life;
      if (a >= 1) { puffs.splice(i, 1); continue; }
      const [x, y] = at(p.x + p.drift * a + Math.sin(t * 1.3 + p.life * 9) * 24 * a, p.y - 360 * a), r = (46 + 170 * a) * k;
      ctx.globalAlpha = Math.sin(a * Math.PI) * .26;
      ctx.drawImage(blob, x - r, y - r, r * 2, r * 2);
    }
    ctx.restore();

    if ((tick += dt) > .06) {
      tick = 0;
      if (boiling && open && fogTime > .8) {
        const reach = Math.min(1, fogTime / 6), [px, py] = at(800, 420);
        mg.globalAlpha = .2;
        for (let i = 0; i < 13; i++) {
          const a = Math.random() * 7, d = Math.sqrt(Math.random()) * reach * Math.max(W, H) * .85, r = (70 + Math.random() * 110) / Q;
          const x = (px + Math.cos(a) * d) / Q, y = (py + Math.sin(a) * d) / Q;
          if (touched && wiping) continue;
          mg.drawImage(blob, x - r, y - r, r * 2, r * 2);
        }
        mg.globalAlpha = 1;
      } else if (!boiling) {
        mg.globalCompositeOperation = 'destination-out'; mg.fillStyle = 'rgba(0,0,0,.022)'; mg.fillRect(0, 0, mask.width, mask.height); mg.globalCompositeOperation = 'source-over';
      }
    }
    if (fogTime <= 0 && !drips.length) return;
    for (let i = drips.length - 1; i >= 0; i--) {
      const d = drips[i], x = d.x, y = d.y;
      d.y += d.v * (.35 + Math.max(0, Math.sin(t * 2.2 + d.seed)) * 1.7) * dt; d.x += Math.sin(d.y * .06 + d.seed) * .22;
      erase(x, y, d.x, d.y, d.r * 2);
      if (d.y > d.end || d.y > H) drips.splice(i, 1);
    }
    const [lx, ly] = at(800, dark ? 630 : 330), g = tg.createRadialGradient(lx / Q, ly / Q, 0, lx / Q, ly / Q, Math.max(W, H) * .75 / Q);
    if (dark) { g.addColorStop(0, '#7ea2e6'); g.addColorStop(.35, '#38477f'); g.addColorStop(1, '#141a3c'); }
    else { g.addColorStop(0, '#f8d9a4'); g.addColorStop(.3, '#e6b07e'); g.addColorStop(.7, '#a0685f'); g.addColorStop(1, '#4e3650'); }
    tg.globalCompositeOperation = 'copy'; tg.drawImage(mask, 0, 0);
    tg.globalCompositeOperation = 'source-in'; tg.fillStyle = g; tg.fillRect(0, 0, tint.width, tint.height);
    ctx.globalAlpha = .9; ctx.drawImage(tint, 0, 0, tint.width * Q, tint.height * Q); ctx.globalAlpha = 1;
    for (const d of drips) {
      ctx.fillStyle = dark ? '#8fa8e6aa' : '#ffe9c4aa'; ctx.beginPath(); ctx.ellipse(d.x, d.y, d.r, d.r * 1.5, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffffffcc'; ctx.beginPath(); ctx.arc(d.x - d.r * .3, d.y - d.r * .5, d.r * .32, 0, 7); ctx.fill();
    }
  };
  air.setPainter(paint);

  /* ----- 문지르기 ----- */
  container.addEventListener('pointerdown', e => { wiping = [e.clientX, e.clientY]; moved = 0; }, { signal });
  addEventListener('pointermove', e => {
    if (!wiping) return;
    const [x, y] = wiping, d = Math.hypot(e.clientX - x, e.clientY - y);
    if (d < 2) return;
    moved += d;
    if (fogTime > 0) { touched = true; erase(x, y, e.clientX, e.clientY, 54); if (Math.random() < d / 260) drip(e.clientX + (Math.random() - .5) * 40, e.clientY + 24); }
    wiping = [e.clientX, e.clientY];
  }, { signal });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => { wiping = null; }, { signal });

  /* ----- 물건들 ----- */
  function boilSound() {
    if (cls.contains('boiling')) {
      if (cls.contains('open')) sound.tone(150 + Math.random() * 260, { gain: .035, decay: .07, to: 420 + Math.random() * 300 });
      else if (cls.contains('rattle')) sound.tone(1500 + Math.random() * 900, { type: 'triangle', gain: .018, decay: .06 });
      later(boilSound, 50 + Math.random() * 130);
    }
  }
  const NOTES = [392, 440, 523, 587, 659, 784], SONG = [2, 4, 5, 4, 2, 1, 2, null, 0, 1, 2, 4, 3, 1, null, null];
  function play(i = 0) {
    if (!cls.contains('radio')) return;
    const n = SONG[i % SONG.length];
    if (n !== null) { sound.tone(NOTES[n], { type: 'triangle', gain: .045, attack: .02, decay: .7 }); if (i % 4 === 0) sound.tone(NOTES[n % 3] / 2, { gain: .05, attack: .03, decay: 1.3 }); }
    later(() => play(i + 1), 390);
  }
  const acts = {
    pot(el) {
      if (cls.contains('boiling')) { cls.remove('boiling', 'rattle', 'open', 'egged'); sound.tick(false); el.setAttribute('aria-label', '냄비 끓이기'); return; }
      cls.add('boiling'); greeted = touched = false;
      el.setAttribute('aria-label', '불 끄기');
      sound.puff(2600, { gain: .2, decay: .07 }); sound.puff(480, { gain: .16, decay: .5, delay: .07 });
      const run = acts.run = {};
      later(() => { if (acts.run === run && cls.contains('boiling')) { cls.add('rattle'); boilSound(); } }, 700);
      later(() => { if (acts.run === run && cls.contains('boiling')) { cls.remove('rattle'); cls.add('open'); sound.tone(900, { type: 'triangle', gain: .06, decay: .5, to: 700 }); } }, 2300);
    },
    egg() {
      const el = q('k-egg'), go = cls.contains('open') && !cls.contains('egged');
      if (!go) { if (!reducedMotion) el.animate([{ transform: 'none' }, { transform: 'translate(-2px,-9px)' }, { transform: 'none' }], 260); sound.tone(620, { gain: .04, decay: .05 }); return; }
      if (!reducedMotion) el.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(130px,-260px)', opacity: 1, offset: .55, easing: 'ease-in' }, { transform: 'translate(222px,-130px)', opacity: 1, offset: .97 }, { transform: 'translate(222px,-130px)', opacity: 0 }], { duration: 720, easing: 'ease-out' });
      later(() => { cls.add('egged'); sound.puff(1900, { gain: .16, decay: .05 }); sound.tone(240, { gain: .09, decay: .16, to: 120 }); }, reducedMotion ? 0 : 690);
    },
    lamp() { sound.tick(!cls.toggle('dark')); },
    radio() { const on = cls.toggle('radio'); sound.puff(1700, { gain: .06, decay: .35 }); if (on) later(play, 400); },
    fridge() { const open = cls.toggle('cold'); sound.tone(open ? 90 : 70, { gain: .16, decay: .14, to: 50 }); },
    cat(el) {
      if (el.dataset.gone) return;
      el.dataset.gone = '1';
      cat.flee('kitchen');
      sound.tone(560, { type: 'triangle', gain: .05, attack: .03, decay: .16, to: 840 }); sound.tone(130, { gain: .1, decay: .1, delay: .5, to: 60 });
      if (reducedMotion) return el.remove();
      q('k-cat-move').animate([{ transform: 'none' }, { transform: 'scale(1.1,.82)', offset: .16 }, { transform: 'translate(90px,-250px) scale(.95,1.1)', offset: .5 }, { transform: `translate(${W / k * .5 + 200}px,40px)` }], { duration: 850, easing: 'cubic-bezier(.4,0,.7,1)' }).finished.then(() => el.remove(), () => {});
    },
  };
  const use = el => { const { act } = el.dataset; if (Object.hasOwn(acts, act)) acts[act](el); };
  container.addEventListener('click', e => { const el = e.target.closest('[data-act]'); const dragged = moved >= 12; moved = 0; if (el && !dragged) use(el); }, { signal });
  container.addEventListener('keydown', e => {
    const el = e.target.closest('[data-act]');
    if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); moved = 0; use(el); }
  }, { signal });

  return () => { stop.abort(); timers.forEach(clearTimeout); cls.remove('radio', 'boiling'); };
}
