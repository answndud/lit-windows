// 방을 추가하려면 rooms/<이름>.js를 만들고 여기에 load를 적는다. load가 없는 창문은 불만 켜고 끈다.
export const rooms = [
  { id: 'kitchen', label: '새벽의 부엌', load: () => import('./kitchen.js') },
  { id: 'plants', label: '식물로 뒤덮인 방' },
  { id: 'space', label: '천장이 열리는 방' },
];
