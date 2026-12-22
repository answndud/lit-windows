// 원점은 앉은 고양이의 바닥 가운데, 키는 약 160.
export const catArt = () => `
<g class="cat-tail"><path d="M30-12C76-4 98-40 78-74" fill="none" stroke="#262a49" stroke-width="15" stroke-linecap="round"/></g>
<path d="M-42 0C-54-46-36-94 0-98C36-94 54-46 42 0Z" fill="#262a49"/>
<path d="M30-84C48-60 50-28 42 0H30C40-30 40-60 30-84Z" fill="#6d5a6a" opacity=".55"/>
<path d="M-18-82C-25-54-15-30 0-25C15-30 25-54 18-82Z" fill="#f6e6d0"/>
<ellipse cx="-17" cy="-5" rx="15" ry="8" fill="#f6e6d0"/><ellipse cx="17" cy="-5" rx="15" ry="8" fill="#f6e6d0"/>
<g class="cat-head">
<path d="M-38-116L-35-160L-8-140Q0-142 8-140L35-160L38-116Q42-80 0-78Q-42-80-38-116Z" fill="#2d3154"/>
<path d="M-31-134L-30-149L-18-140ZM31-134L30-149L18-140Z" fill="#c98383"/>
<path d="M0-122C-5-108-19-100-15-88C-8-79 8-79 15-88C19-100 5-108 0-122Z" fill="#f6e6d0"/>
<g class="cat-eyes"><ellipse cx="-18" cy="-111" rx="7.500" ry="8.500" fill="#ffc64f"/><ellipse cx="18" cy="-111" rx="7.500" ry="8.500" fill="#ffc64f"/><ellipse cx="-17" cy="-111" rx="2.600" ry="7" fill="#11142b"/><ellipse cx="17" cy="-111" rx="2.600" ry="7" fill="#11142b"/></g>
<path d="M-4-99H4L0-94Z" fill="#c98383"/><path d="M0-94Q-1-88-7-89M0-94Q1-88 7-89" fill="none" stroke="#5a4350" stroke-width="1.600" stroke-linecap="round"/>
<path d="M-20-94L-46-98M-20-90L-45-87M20-94L46-98M20-90L45-87" stroke="#f6e6d0" stroke-width="1" opacity=".6"/>
</g>`;

// 고양이가 어느 창문에 있는지와 본 방을 메모리에만 둔다.
export function createCat(ids) {
  const seen = new Set();
  let at = ids[0];
  return {
    get at() { return at; },
    seen,
    flee(from) {
      seen.add(from);
      at = ids.find(id => !seen.has(id)) ?? 'roof';
      return at;
    },
  };
}
