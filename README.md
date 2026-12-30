# 몰컴 헌터

정보 시간, 몰래 딴짓하는 학생들을 잡아라!

**[▶ 게임 하러 가기](https://dadaschool.github.io/molcom-hunter/)**

선생님이 되어 90초 동안 정보실을 돌아다니며, 몰래 게임하고 유튜브 보는 학생을 적발하는 1인칭 3D 게임입니다. 설치할 것 없이 웹 브라우저에서 바로 열립니다.

![게임 화면](screenshot.jpg)

## 하는 법

| 키 | 하는 일 |
|---|---|
| W A S D | 걷기 |
| Shift | 달리기 (발소리에 들켜요) |
| 마우스 | 둘러보기 |
| Space 또는 클릭 | 조준하고 적발 |
| E | 똑바로 관리 안 하나! 딴짓하는 학생이 잠시 빨갛게 보여요 |
| Esc, M | 잠깐 멈춤, 소리 끄기 |

휴대폰과 태블릿에서는 화면에 나오는 버튼으로 합니다.

- 학생 바로 뒤에서 모니터를 확인하세요. 게임이나 유튜브면 적발하고, 파이썬이면 지나가세요.
- 적발하면 100점, 연달아 맞히면 20점씩 더 붙습니다. 공부하던 학생을 잡으면 100점이 깎입니다.
- 1400점부터 S, 900점부터 A, 400점부터 B입니다.

## 게임 바꾸기

[settings.js](settings.js)를 열고 연필 모양을 누르면 제한 시간, 점수, 난이도, 학생들의 대사를 바꿀 수 있습니다. **Commit changes**로 저장하면 몇 분 뒤 게임에 반영됩니다.

## 인터넷 없이 하기

위쪽 초록색 **Code** 버튼에서 **Download ZIP**을 눌러 받은 다음, 압축을 풀고 `index.html`을 두 번 누르세요.

## 파일

| 파일 | 내용 |
|---|---|
| `index.html` | 화면의 뼈대 |
| `style.css` | 색과 크기 |
| `settings.js` | 시간, 점수, 난이도, 대사 |
| `game.js` | 게임 본체 |
| `three.min.js` | 3D 엔진 |
| `assets.js` | 글꼴과 소리 |

## 사용한 것

- [three.js](https://threejs.org) r170, MIT License
- [주아체(Jua)](https://fonts.google.com/specimen/Jua), SIL Open Font License 1.1

라이선스 전문은 [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt)에 있습니다.
