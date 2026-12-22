# 불 켜진 창문들

비 오는 밤의 벽돌 빌라. 창문마다 다른 장면이 있고, 모서리 표시가 있는 창문은 안으로 들어갈 수 있다.
설치나 빌드 없이 파일을 그대로 올리면 동작한다. 서버, 계정, 방문 기록은 쓰지 않는다.

## 열어 보기

```sh
python3 -m http.server 4173
```

브라우저에서 <http://localhost:4173>을 연다. 파일을 두 번 눌러 여는 방식으로는 동작하지 않는다.
`#kitchen`, `#plants`, `#space`, `#aquarium`, `#laundry`를 주소 뒤에 붙이면 그 방으로 바로 들어간다.

## 검사

```sh
npm install                       # 처음 한 번
npx playwright install chromium   # 처음 한 번
npm test                          # 전부. 몇 분 걸린다
npm test -- laundry music         # 고른 것만 (tests/parts의 파일 이름)
```

## 파일

| 파일 | 하는 일 |
| --- | --- |
| `src/main.js` | 진행: 시작, 전경, 방 드나들기, 고양이 이야기 |
| `src/stage.js` | 렌더러, 카메라, 마무리 보정, 해상도 조절, 장면 겹치기 |
| `src/city.js` | 골목과 건물. 창문 목록 `WINDOWS`가 여기 있다 |
| `src/rooms.js` | 건물에서 보이는 작은 방들 |
| `src/window.js` | 가까이서 본 창문: 벽, 창틀, 유리의 물방울과 김 |
| `src/kitchen.js` `src/greenhouse.js` `src/space.js` `src/aquarium.js` `src/laundry.js` | 들어갈 수 있는 방 |
| `src/cat3d.js` `src/catrig.js` | 고양이의 털과 뼈대 |
| `src/sound.js` `src/mixer.js` | 녹음 재생, 소리 조합판 |
| `src/music.js` `src/ambient.js` | 빨래방 음악, 우주방과 수조 방 음악 |
| `src/figure.js` | 우주방과 수조 방의 사람 |
| `src/stay.js` `src/clock.js` | 틀어 두기와 시계 |
| `src/marks.js` | 들어갈 수 있는 창문과 고양이의 모서리 표시 |
| `src/bag.js` `src/surfaces.js` `src/ivy.js` | 모양을 합치는 도구, 재질, 담쟁이 |

## 방 더하기

1. `src/city.js`의 `WINDOWS`에서 그 창문에 `enter: true`를 준다.
2. `createRoom(sound)`를 내보내는 파일을 만든다. 갖춰야 할 값은 `src/greenhouse.js`가 가장 짧은 본보기다.
3. `src/window.js`의 `SOURCES`에 더하고, 그 창문만의 창살과 배관은 `trims`에 넣는다. 보통 창문과 크기가 다르면 `src/laundry.js`의 `front`처럼 앞면도 만든다.
4. `src/rooms.js`의 같은 방을 새 방과 비슷하게 맞춘다. 다르면 들어갈 때 장면이 튄다.

## 알아 둘 것

- 소리 파일의 출처는 `sounds/README.md`에 있다. 원래 녹음자를 모르므로 널리 알리기 전에 확인하거나 바꾼다.
- 움직임은 항상 켜 둔다. 기기의 "동작 줄이기" 설정도 따르지 않는다.
- 주소 뒤에 `?perf`를 붙이면 검사용 손잡이 `window.app`이 생긴다.
