# 사국지 440

440년 동아시아, 여덟 나라의 턴제 전략 시뮬레이션. 한 턴은 한 달이고, 장수마다 한 달에 한 가지 일을 한다. `index.html`을 열면 바로 실행된다(빌드 없음).

- `data.js` 나라 특성, 성 104개와 도시 특성(`traits`)·적성(`grade`), 교역품, 국책, 역사 사건, 컴퓨터 나라가 따르는 역사 속 원정(`campaigns`). 수치 조정은 여기서
- `officers.js` 장수. 이름과 행적은 사료를 따르되 능력치와 활동 시기 일부는 게임용 추정치다
- 장수의 부상과 죽음은 `engine.js`의 `fates`, `die`(임금이면 `heir`가 뒤를 잇는다), 새 장수는 `arrive`, `rise`. 사서에 없는 인물은 소개에 ‘가상 인물’이라고 적는다
- `engine.js` 규칙(내정·무역·외교·전투·AI), 화면과 무관
- `ui.js`, `style.css` 화면. 전투의 육각형 판도 여기서 그린다
- `terrain.js` 성터 104곳 둘레의 실제 지형. `tools/render-terrain.py`가 만들고 첫 전투 전에 불러온다. 고도: AWS Terrain Tiles(SRTM 등), 땅 덮임: © ESA WorldCover 2021 (Copernicus Sentinel, CC BY 4.0). 오늘날의 땅이라 댐 호수나 바뀐 물길이 섞여 있다
- 직접 지휘하는 전투의 규칙은 `engine.js`의 `전장`부터 `aiMove`까지. 병종(`UT`, 나라별 `unit`), 지형(`GROUND`, `COST`), 피해 맞춤값(`KF`, `KS`). 다른 나라끼리의 전투는 칸 없이 계산한다
- 병사: 상한(`armyCap`)은 성마다 `cityCap`(인구 × 규모 × 개발도 × 민심)의 합, 유지비는 `upkeep`(금과 군량, 병종별 `UP`). 못 내면 `endTurn`에서 흩어진다. 공성전의 백성 사망은 `toll`, 전투 뒤 피난은 `flee`, 귀향은 `comeHome`
- 국책: 칸 수는 `slots`(내정 합계 `devSum`), 겹친 세기는 `rl`, 거두기 `repeal`, 바꾸기는 `reform`의 `out`
- 배: `ships`, `shipyard`. 바닷길로 군사를 보낼 때 떠나는 항구의 배가 줄고 군사와 함께 옮겨 간다
- `battle3d.js` 3D 전투 장면. `castle.js`의 성 모델과 `lib/three.min.js`(three.js r160, MIT)를 쓴다. WebGL이 없으면 `ui.js`의 그림 장면이 나온다
- `map.js` 자동 생성된 지도. 성의 위치를 바꾸면 `tools/build-map.js`로 다시 만든다 (해안선·강: Natural Earth, 퍼블릭 도메인)
- `routes.js` 자동 생성된 도로와 바닷길 모양 (`tools/render-routes.py`)
- `img/` 지도(`tools/render-map.py`)와 성 그림(`castle.js`의 3D 모델을 `tools/render-castles.js`로 찍은 것). 고도 자료: AWS Terrain Tiles(Mapzen, SRTM, GMTED2010, ETOPO1)
- 그림 만들기: `tools/render-castles.js`가 `compose.js`(그늘·번짐·색 보정)와 `items.js`(아이콘 모형)를 써서 성, `icons`, `items`(자원·내정·물품), `units`(병사)를 찍고, `tools/thumbs.py`가 작은 성 그림을 모은다. 인물 초상은 `ui.js`의 `face`가 그린다
- `tools/sim.js` 균형 점검: `node tools/sim.js 8`. 480년에 역사와 같은 성의 비율도 나온다. `PASSIVE=1`은 플레이어가 내정만 할 때, `V=1`은 어긋난 성 목록

이름이 분명하지 않은 440년의 성은 가장 널리 알려진 이름을 썼고, 인구·병력·개발도는 사료가 아니라 게임용 수치다.
