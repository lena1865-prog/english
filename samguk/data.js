// 게임 자료: 나라, 성, 길, 국책, 역사 사건. 수치를 바꾸고 싶으면 이 파일만 고치면 됩니다.
const DATA = {};

// mods: 1이 기본. 화면의 특성 설명(traits)과 반드시 같은 내용을 유지할 것.
DATA.nations = {
  gog: { name:'고구려', seal:'麗', color:'#b8322a', ruler:'장수왕', cap:'pyeongyang', diff:'보통',
    intro:'평양으로 도읍을 옮긴 지 13년. 북위와 송 사이에서 줄을 타며 남쪽 한강을 노린다.',
    traits:{ 내정:'산이 많아 농업 수입 -15%, 철 생산 +40%', 외교:'북위와 송을 함께 상대하는 등거리 외교. 사신 효과 +25%', 전투:'기병 전투력 +20%, 산성 덕분에 수성 효과 +25%' },
    mods:{ agri:.85, iron:1.4, envoy:1.25, cav:1.2, wall:1.25 },
    special:{ name:'개마무사 돌격', phase:'field', tac:'charge', mul:1.7, desc:'철갑 기병이 적진을 짓밟는다. 이번 합의 돌격 위력 +70%' },
    goal:{ text:'남진: 한성, 국원, 웅진을 점령한다', own:['hanseong','gukwon','ungjin'] } },
  bae: { name:'백제', seal:'濟', color:'#d99a2b', ruler:'비유왕', cap:'hanseong', diff:'어려움',
    intro:'한강의 도읍 한성은 풍요롭지만 고구려의 칼끝에 있다. 믿을 것은 신라와의 맹약과 바닷길이다.',
    traits:{ 내정:'농업 수입 +15%, 교역품 파는 값 +15%, 교역로 수송량 +1', 외교:'송·왜와 오랜 우호. 교역 협정을 맺기 쉽다', 전투:'수군 전투력 +30%, 바다를 건너 공격해도 불리하지 않다' },
    mods:{ agri:1.15, price:1.15, cap:1, tradeAcc:15, nav:1.3, sea:1 },
    special:{ name:'수군 기습', phase:'any', tac:null, mul:1.0, morale:22, desc:'배로 뒤를 찔러 적 사기를 즉시 22 떨어뜨린다' },
    goal:{ text:'근초고왕의 영광: 한성을 지키며 수곡성과 평양성을 점령한다', own:['hanseong','sugok','pyeongyang'] } },
  sil: { name:'신라', seal:'羅', color:'#3f9a78', ruler:'눌지 마립간', cap:'geumseong', diff:'어려움',
    intro:'고구려의 그늘에서 벗어나려는 작은 나라. 동쪽 바다에서는 해마다 왜가 온다.',
    traits:{ 내정:'내정 명령의 개발 효과 +30%, 국책 비용 -20%', 외교:'동맹군이 보내는 원군 2배. 동맹을 맺기 쉽다', 전투:'방어하는 전투에서 전투력 +20%' },
    mods:{ grow:1.3, reform:.8, aid:2, allyAcc:15, defend:1.2 },
    special:{ name:'결사 항전', phase:'any', tac:null, mul:1.45, selfMorale:15, desc:'이번 합의 위력 +45%, 아군 사기 +15' },
    goal:{ text:'한강으로: 한성과 금관을 차지한다', own:['hanseong','geumgwan'] } },
  gay: { name:'가야', seal:'加', color:'#8a6bb5', ruler:'취희왕', cap:'geumgwan', diff:'매우 어려움',
    intro:'철의 나라. 바다 건너까지 덩이쇠를 팔지만 여러 소국은 좀처럼 하나로 뭉치지 못한다.',
    traits:{ 내정:'철 생산 +80%, 철 수입의 절반만큼 금을 더 번다. 민심이 석 달마다 1씩 떨어진다', 외교:'철을 바라는 이웃이 많아 교역 협정을 맺기 쉽다', 전투:'철갑 보병 전투력 +30%, 징병 한도 -30%' },
    mods:{ iron:1.8, ironSell:1, order:-1, tradeAcc:20, inf:1.3, recruit:.7 },
    special:{ name:'철갑 방진', phase:'field', tac:'phalanx', mul:1.6, desc:'판갑을 두른 보병이 버틴다. 이번 합의 방진 위력 +60%' },
    goal:{ text:'가야 통합: 금관·아라가야·대가야를 지키며 모두 10개 성을 거느린다', own:['geumgwan','ara','daegaya'], cities:10 } },
  wae: { name:'왜', seal:'倭', color:'#c96f8e', ruler:'왜왕 진', cap:'yamato', diff:'쉬움',
    intro:'거대한 무덤을 쌓는 대왕의 시대. 열도의 호족을 묶고 바다 건너의 철과 책봉을 구한다.',
    traits:{ 내정:'농업 수입 +10%, 철 생산 -50%', 외교:'사들이는 교역품 값 -20%', 전투:'성을 공격해 이기면 약탈 2배, 바다를 건너 공격해도 불리하지 않다' },
    mods:{ agri:1.1, iron:.5, buy:.8, loot:2, sea:1 },
    special:{ name:'해안 약탈', phase:'any', tac:null, mul:1.2, loot:150, desc:'이번 합의 위력 +20%, 금 150을 빼앗는다' },
    goal:{ text:'대왕의 길: 게누와 구마소까지 열도를 묶고 세 나라와 교역하며 금 2,500을 모은다', own:['yamato','tsukushi','izumo','owari','kenu','kumaso'], trades:3, gold:2500 } },
  wei: { name:'북위', seal:'魏', color:'#4a6fa8', ruler:'태무제', cap:'pyeongseong', diff:'쉬움',
    intro:'지난해 북량을 멸하고 화북을 통일했다. 북쪽엔 유연, 남쪽엔 송. 안에는 호족과 한족의 갈등이 있다.',
    traits:{ 내정:'인구가 많아 징병 한도 +30%. 점령지와 한족의 불만으로 민심이 석 달마다 0.5씩 떨어진다', 외교:'조공을 요구하면 약한 나라가 따르기 쉽다', 전투:'기병 전투력 +25%, 수비할 때 전투력 +10%' },
    mods:{ recruit:1.3, order:-.5, tributeAcc:20, cav:1.25, defend:1.1 },
    special:{ name:'철기 포위', phase:'any', tac:null, mul:1.3, morale:10, desc:'이번 합의 위력 +30%, 적 사기 -10' },
    goal:{ text:'남벌: 건강과 양양을 점령한다', own:['geongang','yangyang'] } },
  song:{ name:'송', seal:'宋', color:'#cdbf8f', ruler:'문제', cap:'geongang', diff:'보통',
    intro:'원가의 치세. 강남은 풍요롭고 문물은 천하제일이다. 잃어버린 중원을 되찾을 때가 오고 있다.',
    traits:{ 내정:'상업 수입 +20%, 학예 진흥 효과 +25%', 외교:'책봉을 내려 사신 효과 +50%', 전투:'궁병 +15%, 수군 +20%, 기병 -25%. 원정에 서툴러 공격할 때 전투력 -15%' },
    mods:{ comm:1.2, culw:1.25, envoy:1.5, arc:1.15, nav:1.2, cav:.75, attack:.85 },
    special:{ name:'강노 일제사', phase:'any', tac:'volley', mul:1.6, desc:'쇠뇌를 한꺼번에 쏜다. 야전에서는 사격 위력 +60%, 공성전에서는 모든 위력 +60%' },
    goal:{ text:'북벌: 낙양과 장안을 되찾는다', own:['nakyang','jangan'] } },
  rou: { name:'유연', seal:'蠕', color:'#7d8c3c', ruler:'칙련가한', cap:'gahan', diff:'어려움',
    intro:'초원의 주인. 밭은 없지만 말이 있다. 북위의 변경은 언제나 가장 가까운 곳간이다.',
    traits:{ 내정:'농업 수입 -20%, 기병 모집 금 -40%, 기병 유지비 -60%, 병사 상한 1.9배', 외교:'북위와 대대로 원수. 동맹을 맺기 쉽다', 전투:'기병 +20%, 방어 +45%, 약탈 2배, 원정 보급 +2합에 겨울 감소 없음. 공성 -25%' },
    mods:{ agri:.8, herd:.4, levy:1.9, cavCost:.6, cav:1.2, loot:2, supply:1, defend:1.45, siege:.75, allyAcc:10 },
    special:{ name:'거짓 후퇴', phase:'field', tac:null, mul:1.5, desc:'달아나는 척 끌어들여 활을 쏜다. 이번 합의 위력 +50%, 상성에서 지지 않는다' , safe:1},
    goal:{ text:'초원의 복수: 평성과 통만성을 점령한다', own:['pyeongseong','tongman'] } },
};

// 성: id 이름 경도 위도 주인(-는 독립) 지형 인구(천) 농업 상업 공업 문화 성벽 철맥(0~3) 특산(상업25에 개방) 명품(공업55 또는 문화55에 개방) 보병 궁병 기병 수군(천)
// 지명은 삼국사기 지리지와 송서·위서의 주군, 왜의 옛 구니를 바탕으로 했다. 440년 이름이 분명하지 않은 곳은 가장 널리 알려진 이름을 썼다.
DATA.cityText = `
pyeongyang 평양성 125.75 39.03 gog river 293 50 52 48 50 80 1 ginseng goldw 5.2 4 4 1.1
gungnae 국내성 126.19 41.13 gog mountain 146 32 34 45 48 85 2 bow armor 2.9 2.3 2.3 0
yodong 요동성 123.17 41.27 gog plain 207 50 36 50 30 88 3 iron armor 4.6 3.4 3.4 0
ansi 안시성 122.75 40.7 gog mountain 98 40 22 32 20 90 2 iron armor 2.9 2.3 0.9 0
sinseong 신성 124.0 42.0 gog mountain 98 35 22 30 20 85 2 horse armor 2.3 1.7 1.7 0
ogol 오골성 124.1 40.4 gog mountain 85 30 24 25 20 88 1 ginseng bow 1.7 1.7 0.6 0.3
bisa 비사성 121.75 39.1 gog mountain 85 28 30 25 18 85 0 sea celadon 1.7 1.4 0.3 1.1
jolbon 졸본 125.2 41.3 gog mountain 85 30 22 28 38 75 1 ginseng bow 1.1 1.1 0.9 0
chaek 책성 130.2 42.85 gog mountain 98 28 25 28 18 55 1 fur bow 1.4 0.9 0.9 0
buyeo 부여성 125.2 44.4 gog plain 134 48 25 30 30 55 1 horse jade 1.7 1.4 2.3 0
okjeo 옥저 127.6 39.9 gog coast 85 34 26 18 15 45 0 sea fur 1.1 0.9 0.3 0.5
biyeol 비열홀 127.45 39.1 gog mountain 73 30 20 20 14 65 1 ginseng bow 1.4 1.1 0.5 0
jangsu 장수산성 125.65 38.4 gog plain 122 52 34 30 28 78 2 salt goldw 2.1 1.7 0.7 0.5
sugok 수곡성 126.75 38.4 gog mountain 85 35 22 28 16 75 1 ginseng armor 2.9 2.3 1.1 0
hanseong 한성 127.1 37.55 bae river 202 58 54 46 50 85 1 salt goldw 4.3 3 1.5 1.9
danghang 당항성 126.7 37.12 bae coast 62 42 42 22 25 60 0 salt silk 0.9 0.8 0.2 1.2
gukwon 국원 127.93 36.95 bae mountain 70 42 28 40 24 60 3 iron armor 1.5 1.2 0.3 0.1
imjon 임존성 126.72 36.55 bae mountain 62 44 24 22 18 75 0 ramie lacquer 1.1 0.9 0.1 0.2
ungjin 웅진 127.2 36.42 bae river 106 48 35 32 34 70 1 ramie lacquer 1.7 1.4 0.4 0.7
wansan 완산 127.15 35.8 bae plain 114 62 30 30 26 50 1 ramie book 1.3 1 0.3 0.2
gosaburi 고사부리 126.68 35.65 bae plain 88 66 26 18 18 45 0 salt celadon 0.9 0.7 0.2 0.3
mujin 무진 126.95 35.2 bae plain 88 55 28 22 20 48 1 ramie lacquer 0.9 0.8 0.2 0.2
chimmi 침미다례 126.55 34.55 bae coast 70 48 34 18 16 45 0 sea celadon 0.9 0.6 0.1 1.1
gampyeong 감평 127.5 34.93 bae coast 53 42 26 20 14 50 1 sea lacquer 0.8 0.6 0.1 0.6
geumseong 금성 129.25 35.88 sil plain 170 46 46 48 42 75 2 silk goldw 4 2.8 .9 .5
dalgu 달구벌 128.58 35.88 sil plain 90 50 34 28 18 65 1 ramie goldw 1.6 1.2 .3 0
gurahwa 굴아화 129.28 35.52 sil coast 70 38 32 40 14 50 3 iron armor 1.2 .8 .2 .6
sabeol 사벌 128.12 36.42 sil plain 80 46 27 26 18 60 1 silk book 1.6 1.2 .3 0
wasan 와산 127.72 36.48 sil mountain 50 32 20 20 12 70 1 ginseng armor 1.5 1.3 .1 0
gota 고타 128.75 36.58 sil mountain 70 36 24 22 22 55 0 ramie book 1.1 .9 .2 0
siljik 실직 129.15 37.35 sil coast 50 28 26 18 10 60 1 sea armor 1 .8 .1 .3
haseulla 하슬라 128.88 37.76 sil mountain 60 28 22 18 14 62 0 sea ginseng 1.4 1.1 .2 .2
geumgwan 금관 128.85 35.22 gay coast 100 40 52 62 32 60 3 iron armor 3.2 1.6 .5 1
ara 아라가야 128.38 35.26 gay plain 80 40 32 46 26 55 2 iron celadon 1.8 1.1 .4 .3
gojaguk 고자국 128.3 34.96 gay coast 60 34 38 28 18 45 1 sea celadon 1 .8 .1 .7
bisabeol 비사벌 128.52 35.54 gay plain 60 42 28 32 20 50 1 ramie goldw 1.1 .8 .2 0
daegaya 대가야 128.2 35.76 gay mountain 90 42 30 50 26 65 3 iron goldw 2.2 1.2 .3 0
gimun 기문 127.5 35.42 gay mountain 60 40 24 34 14 55 2 iron armor 1.1 .9 .1 0
yamato 야마토 135.8 34.5 wae plain 220 52 45 38 38 55 0 lacquer goldw 4.2 2.4 .6 .9
kii 기이 135.3 34.0 wae coast 80 36 28 20 16 40 0 sea lacquer 1.2 .8 .1 1
kibi 기비 133.9 34.7 wae coast 120 48 32 36 22 45 1 salt armor 1.8 1.1 .1 .7
iyo 이요 132.8 33.75 wae coast 70 38 26 18 12 40 0 sea salt 1 .7 .1 .7
izumo 이즈모 132.8 35.3 wae mountain 80 36 26 34 30 45 2 jade iron 1.4 .8 .1 .4
tsukushi 쓰쿠시 130.55 33.5 wae coast 130 46 44 26 24 55 0 silk jade 2.6 1.5 .2 1.8
hi 히 130.7 32.8 wae plain 90 48 26 20 14 42 0 horse salt 1.3 .9 .2 .3
hyuga 휴가 131.4 32.1 wae mountain 70 34 20 16 12 38 0 horse sea 1.1 .8 .3 .2
tsushima 쓰시마 129.3 34.35 wae coast 30 12 34 12 8 50 0 sea jade .8 .6 0 1
owari 오와리 137.0 35.2 wae plain 110 46 28 24 14 40 0 celadon salt 1.4 1 .2 .2
koshi 고시 136.3 36.0 wae coast 80 40 26 22 14 38 0 jade sea 1.1 .8 .1 .5
musashi 무사시 139.45 35.75 wae plain 90 44 20 18 8 38 0 horse armor 1.2 .9 .4 .1
pyeongseong 평성 113.3 40.1 wei plain 304 40 50 48 42 80 1 horse buddha 8 5.8 10.2 0
seongrak 성락 111.8 40.4 wei steppe 94 24 22 20 16 55 0 horse armor 1.7 1.4 3.2 0
hoehwang 회황진 114.7 41.4 wei steppe 74 16 16 15 8 70 0 horse fur 1.4 1.4 3.5 0
gye 계 116.4 39.9 wei plain 220 48 40 35 32 70 1 salt silk 5.2 3.2 3.8 0
yongseong 용성 120.45 41.6 wei mountain 116 34 27 34 30 65 2 horse goldw 3.8 2.6 2.3 0
jungsan 중산 115.0 38.5 wei plain 231 56 42 40 36 60 1 silk celadon 2.9 2 1.4 0
sindo 신도 115.8 37.55 wei plain 242 64 40 34 32 50 0 silk book 2.6 1.9 1 0
eop 업 114.5 36.3 wei plain 315 62 52 46 48 72 1 silk celadon 4.6 3.5 2.3 0
jinyang 진양 112.5 37.8 wei mountain 200 42 35 48 34 78 3 iron armor 4.3 2.8 2.3 0
popan 포판 110.4 35.0 wei river 136 50 32 30 28 65 0 salt lacquer 2.3 1.7 1 0.4
horo 호뢰 113.4 34.85 wei river 116 46 28 24 22 88 0 ramie armor 3.8 3.2 1.2 0.3
nakyang 낙양 112.3 34.65 wei river 252 50 46 38 56 72 0 silk book 5.2 3.9 2.3 0.4
jangan 장안 108.9 34.3 wei plain 284 55 47 42 50 80 1 silk buddha 5.2 4.1 3.2 0
sanggyu 상규 105.7 34.6 wei mountain 105 34 28 24 18 65 1 horse armor 2.2 1.7 1.4 0
tongman 통만성 108.85 38.0 wei steppe 94 22 20 22 20 88 0 horse armor 2.2 1.6 2.9 0
bakgol 박골률 106.3 38.1 wei steppe 74 34 20 14 10 55 0 salt horse 1.4 1.2 1.9 0
gojang 고장 102.6 37.9 wei steppe 126 30 46 30 46 65 0 glass buddha 2.6 1.7 2.3 0
donhwang 돈황 97.5 39.9 wei steppe 74 22 50 24 48 60 0 glass buddha 1.7 1.3 1.2 0
geongang 건강 118.8 32.05 song river 350 68 78 58 76 85 0 silk book 5.1 4.4 0.8 3.8
gwangneung 광릉 119.5 32.6 song river 166 60 48 30 38 65 0 salt lacquer 1.5 1.4 0.3 1
hoegye 회계 120.6 30.0 song coast 258 68 62 56 58 50 0 celadon book 1.5 1.3 0.1 1.4
jinan 진안 119.3 26.4 song coast 83 40 36 24 18 45 0 tea sea 0.8 0.6 0 1
paengseong 팽성 117.2 34.25 song plain 193 55 45 42 40 82 2 iron armor 3.9 3.2 0.9 0.7
hyeonho 현호 114.4 32.95 song plain 110 54 28 24 22 72 0 ramie armor 1.7 1.4 0.3 0
yeokseong 역성 117.0 36.65 song plain 147 56 38 36 34 70 1 silk iron 1.7 1.4 0.5 0.1
dongyang 동양 118.5 36.7 song mountain 156 50 40 40 34 74 2 salt silk 2 1.7 0.5 0.3
suyang 수양 116.8 32.55 song river 175 58 40 28 32 75 0 tea celadon 2.4 2 0.4 0.8
simyang 심양 116.0 29.6 song river 156 58 44 34 34 55 1 tea celadon 1.3 1.2 0.2 1.6
gangha 강하 114.3 30.5 song river 156 58 42 36 28 65 2 iron lacquer 1.4 1.3 0.2 1.3
yangyang 양양 112.15 32.05 song river 166 50 42 36 36 85 1 lacquer armor 3.1 2.5 0.6 0.9
gangneung 강릉 112.2 30.3 song river 212 62 54 40 46 65 0 lacquer silk 1.9 1.6 0.3 1.5
jangsa 장사 113.0 28.2 song river 156 62 38 42 30 50 1 tea celadon 1 0.9 0.1 0.8
hanjung 한중 107.0 33.05 song mountain 101 42 27 32 22 78 2 ramie iron 1.7 1.6 0.3 0
padong 파동 109.5 31.0 song mountain 74 32 28 18 16 80 0 salt lacquer 1 0.9 0.1 0.5
pagun 파군 106.6 29.6 song river 120 50 36 28 22 60 0 salt tea 1.1 0.9 0.1 0.6
seongdo 성도 104.1 30.7 song plain 258 70 60 58 50 65 1 silk lacquer 2.2 1.8 0.3 0.3
gahan 가한정 102.8 47.3 rou steppe 156 26 24 22 22 35 0 horse glass 1.5 2.4 8.8 0
yaknak 약락수 107.0 47.7 rou steppe 117 22 16 14 10 25 0 horse fur 0.9 1.5 5.1 0
yeonyeon 연연산 99.5 45.3 rou steppe 91 20 15 20 8 28 2 horse iron 0.9 1.4 4.4 0
nanggeo 낭거서산 110.8 48.4 rou steppe 91 20 12 12 10 22 0 fur horse 0.7 1.2 4 0
daemak 막남 109.5 42.6 rou steppe 91 16 15 10 8 30 0 horse fur 1.1 1.5 6.6 0
geoyeon 거연 101.0 42.0 rou steppe 65 22 26 10 10 35 0 glass horse 0.9 1.3 3.7 0
daetaek 대택 117.2 47.6 rou steppe 91 24 12 10 6 25 0 fur horse 0.8 1.2 4.4 0
mulgil 물길 127.3 46.0 - mountain 80 28 14 16 8 45 0 fur bow 3 3 1.6 0
silwi 실위 123.6 48.2 - steppe 60 20 10 10 5 30 0 fur horse 1.8 2.4 2.4 0
gomakhae 고막해 118.8 44.3 - steppe 60 18 12 12 6 30 0 horse fur 1.4 2 3.4 0
georan 거란 120.9 43.3 - steppe 60 22 14 14 7 32 0 horse fur 1.4 2.2 3.6 0
usan 우산국 130.87 37.5 - coast 15 16 12 6 5 60 0 sea fur .9 .7 0 .8
tamna 탐라 126.55 33.38 - coast 45 28 26 10 12 40 0 sea horse 1.4 1 .3 1
kumaso 구마소 130.6 31.6 - mountain 60 30 14 12 6 45 0 horse sea 2.6 2 .3 .5
kenu 게누 139.0 36.4 - plain 110 46 20 26 14 42 1 horse armor 3 2.2 .7 0
emishi 에미시 140.6 38.4 - mountain 70 22 12 12 6 45 0 fur horse 2.8 2.8 .8 0
gujiguk 구지 104.9 33.4 - mountain 50 28 20 16 12 80 0 horse tea 2.6 2.2 1 0
toyokhon 토욕혼 100.6 36.3 - steppe 90 18 28 20 12 45 0 horse glass 2 2 4.6 0
`;
DATA.cities = {};
for (const l of DATA.cityText.trim().split('\n')) {
  const [id,name,lon,lat,o,terrain,...r]=l.split(' '), n=i=>+r[i];
  DATA.cities[id]={ name, lon:+lon, lat:+lat, o:o==='-'?null:o, terrain, pop:n(0), agri:n(1), comm:n(2), craft:n(3), cul:n(4), wall:n(5), vein:n(6), goods:[r[7],r[8]],
    t:{ inf:n(9)*1000, arc:n(10)*1000, cav:n(11)*1000, nav:n(12)*1000 } };
}
// 도시 특성: key를 at만큼 키울 때마다 1~3단계로 오른다. 특성 분야는 개발이 1.6배 빠르고 한계까지 큰다.
DATA.traits = {
  royal:{ name:'왕도', key:'cul', at:[40,60,80], desc:['이 성 금 +10%, 온 나라 민심 석 달마다 +0.3','이 성 금 +20%, 온 나라 민심 석 달마다 +0.6','이 성 금 +35%, 온 나라 민심 석 달마다 +1'] },
  grain:{ name:'곡창', key:'agri', at:[45,65,85], desc:['이 성 군량 +20%','이 성 군량 +45%','이 성 군량 +80%'] },
  mine:{ name:'철산', key:'craft', at:[40,60,80], desc:['이 성 철 +50%','이 성 철 +100%, 징병에 드는 철 -30%','이 성 철 +180%, 징병에 드는 철 -60%'] },
  port:{ name:'교역항', key:'comm', at:[35,55,75], desc:['이 성 금 +15%','이 성 금 +30%, 나라의 모든 교역로 수송량 +1','이 성 금 +50%, 나라의 모든 교역로 수송량 +2'] },
  silk:{ name:'비단길 관문', key:'comm', at:[35,55,75], desc:['이 성 금 +20%, 교역품 +20%','이 성 금 +35%, 교역품 +50%','이 성 금 +55%, 교역품 +100%'] },
  artisan:{ name:'장인의 고을', key:'craft', at:[40,60,80], desc:['이 성 교역품 +40%','이 성 교역품 +90%, 금 +10%','이 성 교역품 +150%, 금 +20%'] },
  scholar:{ name:'학문의 고을', key:'cul', at:[35,55,75], desc:['이웃한 우리 성의 문화 석 달마다 +0.3','이웃한 우리 성의 문화 석 달마다 +0.6','이웃한 우리 성의 문화 석 달마다 +1, 사신 효과 +10%'] },
  horse:{ name:'목마장', key:'train', at:[45,65,85], desc:['이 성 기병 징병 금 -20%, 기병 전투력 +5%','이 성 기병 징병 금 -35%, 기병 전투력 +10%','이 성 기병 징병 금 -50%, 기병 전투력 +18%'] },
  naval:{ name:'수군 기지', key:'train', at:[45,65,85], desc:['이 성 수군 전투력 +10%','이 성 수군 전투력 +20%, 바다를 건너도 불리하지 않다','이 성 수군 전투력 +35%, 바다를 건너도 불리하지 않다'] },
  fort:{ name:'난공불락', key:'wall', at:[70,90,110], desc:['성벽의 수성 효과 +15%','성벽의 수성 효과 +35%','성벽의 수성 효과 +60%, 이웃한 우리 성에 보내는 원군 2배'] },
  front:{ name:'변경 요새', key:'train', at:[45,65,85], desc:['이 성 군대의 전투력 +5%','이 성 군대의 전투력 +10%, 징병 한도 +20%','이 성 군대의 전투력 +16%, 징병 한도 +40%'] },
  holy:{ name:'제사의 땅', key:'order', at:[55,70,85], desc:['이웃한 우리 성의 민심 석 달마다 +0.5','이웃한 우리 성의 민심 석 달마다 +1','이웃한 우리 성의 민심 석 달마다 +1.5, 문화 +0.3'] },
  settle:{ name:'개척지', key:'agri', at:[35,55,75], desc:['인구 증가 2배, 징병 한도 +10%','인구 증가 3배, 징병 한도 +25%','인구 증가 4배, 징병 한도 +40%'] },
};
const TR = `royal:pyeongyang hanseong geumseong yamato pyeongseong geongang gahan
grain:jangsu wansan gosaburi sabeol owari eop sindo jungsan suyang seongdo jangsa hyeonho kibi
mine:yodong sinseong gukwon gurahwa geumgwan daegaya izumo jinyang gangha hanjung yeonyeon
port:danghang chimmi gojaguk tsukushi tsushima gwangneung hoegye dongyang jinan gampyeong simyang
silk:gojang donhwang geoyeon toyokhon jangan
artisan:ara bisabeol dalgu ungjin gangneung koshi yeokseong kii
scholar:gungnae nakyang popan mujin gota
horse:buyeo seongrak daemak yaknak daetaek hyuga kenu gomakhae georan musashi tamna bakgol
naval:bisa siljik iyo usan padong
fort:ansi ogol imjon wasan horo tongman yangyang gujiguk paengseong
front:sugok haseulla yongseong hoehwang gye biyeol gimun sanggyu kumaso
holy:jolbon nanggeo hi
settle:chaek okjeo mulgil silwi emishi pagun`;
for (const l of TR.split('\n')) { const [k,v]=l.split(':'); for (const i of v.split(' ')) DATA.cities[i].trait=k; }
// 나라마다 다른 병종. sp 이동력, rg 사거리, df 버티는 힘, at 위력
for (const [n,u] of Object.entries({ gog:{cav:{name:'개마무사',sp:3,df:1.25}}, bae:{nav:{name:'수군',sp:5}}, sil:{inf:{name:'보병',df:1.08}}, gay:{inf:{name:'판갑 보병',df:1.15}}, wae:{nav:{name:'수군',at:1.12}}, wei:{cav:{name:'철기',df:1.12}}, song:{arc:{name:'강노병',rg:4}}, rou:{cav:{name:'궁기병',sp:5,rg:2,at:.9}} })) DATA.nations[n].unit = u;

// 내정 묶음: 권역(가까운 성끼리)과 특성 계열
DATA.regions = {}; for (const l of `요동:yodong ansi sinseong ogol bisa
압록강:gungnae jolbon
평양권:pyeongyang jangsu sugok
부여·동해:buyeo chaek okjeo biyeol mulgil
거란·실위:silwi gomakhae georan
한강:hanseong danghang gukwon
금강:ungjin imjon wansan gosaburi
남해안:mujin chimmi gampyeong tamna
서라벌:geumseong dalgu gurahwa
소백산맥:sabeol wasan gota
신라 동해안:siljik haseulla usan
가야 남부:geumgwan ara gojaguk
가야 북부:bisabeol daegaya gimun
기내:yamato kii owari
세토·이즈모:kibi iyo izumo
규슈:tsukushi hi hyuga tsushima kumaso
동국:koshi musashi kenu emishi
평성·북변:pyeongseong seongrak hoehwang bakgol tongman
하북:gye yongseong jungsan sindo eop
하동·하남:jinyang popan horo nakyang
관중:jangan sanggyu gujiguk
하서:gojang donhwang toyokhon
양주:geongang gwangneung hoegye jinan
회북·청주:paengseong hyeonho suyang yeokseong dongyang
형주:simyang gangha yangyang gangneung jangsa
파촉:hanjung padong pagun seongdo
막북:gahan yaknak yeonyeon nanggeo daetaek
막남:daemak geoyeon`.split('\n')) { const [k,v]=l.split(':'); DATA.regions[k]=v.split(' '); }
DATA.kinds = { '농업 고을':['grain','settle'], '상업 고을':['port','silk'], '공업 고을':['mine','artisan'], '문화 고을':['royal','scholar','holy'], '군사 고을':['horse','naval','fort','front'] };
DATA.policies = { trait:['특성 육성','성마다 제 특성에 맞는 분야를 키운다'], bal:['고르게','성마다 가장 뒤처진 분야를 키운다'], agri:['농업','군량 수입'], comm:['상업','금 수입'], craft:['공업','철과 교역품'], cul:['문화','문화와 명품'], order:['민심','반란을 막고 수입을 지킨다'], def:['방비','성벽을 고치고 군사를 훈련한다'], rec:['징병','성마다 모자란 병과를 뽑는다'], ship:['조선','항구마다 배를 짓는다. 공업 25 이상'], none:['쉬기','아무 일도 하지 않는다'] };

// 분야별 적성: 특성 분야는 S, 나머지는 440년 값에 따라 A·B·C. 성장 속도와 한계가 달라진다
DATA.grade = { S:{ mul:1.6, max:100 }, A:{ mul:1.15, max:88 }, B:{ mul:.8, max:72 }, C:{ mul:.5, max:58 } };
for (const c of Object.values(DATA.cities)) { c.apt={}; const k=DATA.traits[c.trait].key;
  for (const w of ['agri','comm','craft','cul']) c.apt[w]=w===k?'S':c[w]>=(w==='agri'?52:w==='cul'?38:42)?'A':c[w]>=(w==='agri'?38:w==='cul'?22:28)?'B':'C';
  c.apt.wall=k==='wall'?'S':c.wall>=75?'A':c.wall>=55?'B':'C'; c.apt.order=k==='order'?'S':'A'; c.apt.train=k==='train'?'S':'A'; }

// 역사의 흐름: 컴퓨터끼리는 이 원정을 따라 움직인다. n이 foe를 치고 take의 성을 차지한다(빈 목록은 땅을 얻지 못한 전쟁).
// 상대가 플레이어면 동맹·화친·좋은 관계로 원정을 막을 수 있다.
DATA.campaigns = [
  { n:'wei', foe:null, from:[442,10], to:[444,6], take:['gujiguk'], t:'북위가 구지로 군사를 보냈다' },
  { n:'wei', foe:'rou', from:[443,9], to:[444,2], take:[], t:'태무제가 막북으로 유연을 쳤다' },
  { n:'wei', foe:'rou', from:[449,9], to:[450,2], take:[], t:'태무제가 다시 유연을 쳤다' },
  { n:'wei', foe:'song', from:[450,9], to:[451,3], take:[], t:'송의 북벌에 맞서 태무제가 장강까지 밀고 내려갔다' },
  { n:'wae', foe:null, from:[456,1], to:[466,12], take:['kumaso'], t:'왜가 구마소를 정벌하러 나섰다' },
  { n:'wae', foe:'sil', from:[459,4], to:[459,9], take:[], t:'왜의 병선이 신라의 월성을 노렸다' },
  { n:'wae', foe:'sil', from:[463,2], to:[463,7], take:[], t:'왜가 삽량성으로 쳐들어왔다' },
  { n:'wae', foe:null, from:[463,8], to:[476,12], take:['kenu'], t:'왜가 동쪽 게누로 군사를 보냈다' },
  { n:'wei', foe:'song', from:[466,10], to:[469,6], take:['paengseong','hyeonho','yeokseong','dongyang'], t:'송의 내란을 틈타 북위가 회북과 청주로 밀려들었다' },
  { n:'gog', foe:'sil', from:[468,2], to:[469,1], take:['siljik'], t:'고구려가 말갈병을 이끌고 실직성을 쳤다' },
  { n:'wei', foe:'rou', from:[470,8], to:[471,1], take:[], t:'북위 헌문제가 유연을 쳤다' },
  { n:'gog', foe:'bae', from:[475,9], to:[477,3], take:['hanseong','danghang','gukwon'], t:'장수왕이 3만 군사로 한성을 향했다' },
  { n:'wae', foe:'sil', from:[476,6], to:[477,7], take:[], t:'왜가 신라의 동쪽 변경을 침범했다' },
];

// 육로는 map.js(MAP.roads)에서 자동 계산한다. 여기는 자동 계산에 더하거나 뺄 길과 바닷길.
DATA.roadAdd = `kibi-yamato kibi-izumo kibi-tsukushi izumo-tsukushi izumo-yamato`;
DATA.roadCut = ``; // 예: `a-b c-d`
DATA.sea = `bisa-dongyang biyeol-siljik pyeongyang-danghang danghang-dongyang chimmi-tamna tamna-tsukushi tamna-hoegye geumgwan-tsushima gojaguk-tsushima tsushima-tsukushi geumseong-izumo gurahwa-tsushima ungjin-gwangneung siljik-usan haseulla-usan okjeo-haseulla iyo-kibi iyo-tsukushi iyo-kii hoegye-jinan izumo-koshi chimmi-tsushima`.split(' ').map(s=>s.split('-'));

// 교역품: 값은 1단위 금. cul:true는 문화 55에 열리는 명품. use는 나라 안에서 쓸 때(석 달에 1단위)의 효과.
DATA.goods = {
  iron:{ name:'덩이쇠', p:22, use:'철 매달 +14' }, horse:{ name:'말', p:26, use:'기병 모집 금 -25%' }, ginseng:{ name:'인삼', p:30, use:'인구 증가 +50%' },
  fur:{ name:'모피', p:24, use:'겨울 원정 보급 감소 없음' }, salt:{ name:'소금', p:14, use:'군량 소비 -8%' }, sea:{ name:'해산물', p:12, use:'군량 매달 +14' },
  ramie:{ name:'모시와 삼베', p:15, use:'병력 유지 금 -10%' }, tea:{ name:'차', p:22, use:'내정 비용 -10%' }, jade:{ name:'곡옥', p:30, use:'교역국과 관계 석 달마다 +0.5' },
  silk:{ name:'비단', p:34, use:'사신 효과 +15%' }, bow:{ name:'맥궁', p:36, use:'궁병 전투력 +8%' }, armor:{ name:'철갑주', p:40, use:'보병 전투력 +8%' },
  lacquer:{ name:'칠기', p:34, use:'상업 수입 +6%' }, celadon:{ name:'도자기', p:36, use:'교역품 파는 값 +8%' }, goldw:{ name:'금은 세공', p:48, use:'민심 석 달마다 +0.5' },
  glass:{ name:'서역 유리', p:52, use:'교역로마다 수송량 +1' }, book:{ name:'서적', p:44, cul:true, use:'모든 성의 문화 석 달마다 +0.25' }, buddha:{ name:'불상', p:46, cul:true, use:'민심 +0.5, 문화 +0.1' },
};
// 나라마다 특히 탐내는 물건(값 +45%)
DATA.wants = { gog:['silk','book','tea','salt'], bae:['book','silk','horse','iron'], sil:['book','horse','lacquer','glass'], gay:['silk','horse','book','salt'], wae:['iron','armor','book','goldw'], wei:['silk','ginseng','tea','bow'], song:['horse','fur','ginseng','bow'], rou:['silk','tea','iron','ramie'] };
// 나라 문화 단계
DATA.culture = [
  { min:0, name:'소박', desc:'효과 없음' }, { min:28, name:'개화', desc:'사신 효과 +10%' }, { min:42, name:'융성', desc:'사신 +20%, 파는 값 +10%' },
  { min:58, name:'찬란', desc:'사신 +30%, 파는 값 +20%, 하급 관리 +1명' }, { min:75, name:'천하의 중심', desc:'사신 +40%, 파는 값 +30%, 하급 관리 +2명' } ];

DATA.terrain = {
  plain:{ name:'평야', inf:1, arc:1, cav:1.2, nav:.7 }, mountain:{ name:'산지', inf:1.1, arc:1.15, cav:.7, nav:.6 },
  river:{ name:'강가', inf:1, arc:1, cav:.9, nav:1.5 }, coast:{ name:'해안', inf:1, arc:1, cav:.95, nav:1.5 }, steppe:{ name:'초원', inf:.9, arc:1, cav:1.35, nav:.5 },
};
// 병종: 1,000명당 비용
DATA.units = {
  inf:{ name:'보병', base:1, gold:22, iron:6, desc:'방진에 강하고 성을 지키는 기본 병력' },
  arc:{ name:'궁병', base:1, gold:26, iron:4, desc:'사격과 산지, 공성전에 강하다' },
  cav:{ name:'기병', base:1.45, gold:48, iron:14, desc:'돌격과 평야·초원에 강하다. 공성전에는 약하다' },
  nav:{ name:'수군', base:1, gold:32, iron:4, desc:'강가·해안과 바닷길 공격에 강하다' },
};
DATA.works = {
  agri:{ name:'농지 개간', gold:36, desc:'군량 수입' }, comm:{ name:'시장 진흥', gold:36, desc:'금 수입' }, craft:{ name:'공업 육성', gold:40, desc:'철 생산, 고급 교역품' },
  cul:{ name:'학예 진흥', gold:42, desc:'나라 문화, 서적과 불상, 이웃 성 감화' },
  train:{ name:'군사 훈련', gold:22, desc:'이 성 병력의 전투력' },
  wall:{ name:'성벽 보수', gold:44, desc:'수성 효과' }, order:{ name:'민심 위무', gold:26, desc:'수입·징병, 반란 방지' },
};
DATA.reforms = {
  yul:{ name:'율령 반포', desc:'모든 성의 민심이 석 달마다 1 오른다' },
  ugyeong:{ name:'우경 보급', desc:'농업 수입 +15%' },
  taehak:{ name:'태학 설립', desc:'하급 관리 +1명, 학예 진흥 효과 +30%' },
  sijeon:{ name:'시전과 객관', desc:'교역로마다 수송량 +1, 상업 수입 +8%' },
  bul:{ name:'불교 공인', desc:'사신 효과 +20%, 처음 시행할 때 민심 +10' },
  gongbang:{ name:'공방 정비', desc:'공업 개발 효과 +25%, 교역품 생산 +20%, 철 생산 +15%' },
  yeokcham:{ name:'역참 정비', desc:'원정 보급 +3합' },
  gongseong:{ name:'공성 병기', desc:'성벽 공격과 총공격 +30%' },
};
DATA.unique = {
  gog:{ name:'남진 정책', desc:'성을 공격할 때 전투력 +12%' }, bae:{ name:'담로제', desc:'상업 수입 +15%, 민심이 석 달마다 1 오른다' },
  sil:{ name:'부자 상속제', desc:'하급 관리 +1명, 처음 시행할 때 민심 +10' }, gay:{ name:'가야 결속', desc:'민심이 석 달마다 2 오르고 방어 전투력 +15%' },
  wae:{ name:'대왕의 부민제', desc:'징병 한도 +30%, 농업 수입 +10%' }, wei:{ name:'한화 정책', desc:'민심이 석 달마다 2 오르고 문화가 석 달마다 +0.2' },
  song:{ name:'원가의 치', desc:'상업과 농업 수입 +12%, 문화가 석 달마다 +0.2' }, rou:{ name:'군당 편제', desc:'기병 전투력 +12%' },
};
// 처음 외교 상태: 관계(-100~100)
DATA.relations = `gog-bae:-65 gog-sil:5 gog-gay:-15 gog-wae:-35 gog-wei:5 gog-song:35 gog-rou:25 bae-sil:55 bae-gay:35 bae-wae:50 bae-wei:0 bae-song:55 sil-gay:0 sil-wae:-60 sil-wei:0 sil-song:10 gay-wae:45 gay-song:15 wae-song:40 wei-song:-55 wei-rou:-80 song-rou:30`;
DATA.start = { ally:['bae-sil'], trade:['bae-song','bae-wae','gay-wae','gog-song'], war:['wei-rou'], truce:['wei-song:12'] };

// 군주 교체(그해 봄). 실제 재위 연도를 따른다.
DATA.rulers = [[444,'rou','처라가한'],[443,'wae','왜왕 제'],[451,'gay','질지왕'],[452,'wei','문성제'],[453,'song','효무제'],[455,'bae','개로왕'],[458,'sil','자비 마립간'],[462,'wae','왜왕 흥'],[464,'rou','수라부진가한'],[465,'song','명제'],[465,'wei','헌문제'],[471,'wei','효문제'],[475,'bae','문주왕'],[478,'wae','왜왕 무'],[479,'sil','소지 마립간']];

// 역사 사건. eff: {gold, grain, iron, order, rel:{나라:값}}. 조작하는 나라면 선택지가 뜬다.
DATA.events = [
  { y:441,s:0,n:'gog',t:'풍홍의 잔당',d:'멸망한 북연에서 넘어온 유민이 요동에 모여 있다. 북위는 이들을 넘기라 한다.',c:[['받아들여 정착시킨다',{pop:['yodong',15],rel:{wei:-15}}],['북위에 넘긴다',{rel:{wei:20},order:-3}]] },
  { y:442,s:2,n:'gay',t:'덩이쇠의 값',d:'왜와 백제의 상인이 덩이쇠를 더 많이 사겠다고 한다.',c:[['값을 올려 판다',{gold:260,iron:-60,rel:{wae:-6,bae:-6}}],['싸게 넘겨 인심을 얻는다',{gold:90,iron:-60,rel:{wae:12,bae:12}}]] },
  { y:443,s:1,n:'wae',t:'송의 책봉',d:'송에 사신을 보내 관작을 청할 때가 되었다.',c:[['정중히 책봉을 받는다',{gold:-80,order:6,rel:{song:20}}],['대등한 예를 고집한다',{order:3,rel:{song:-12}}]] },
  { y:444,s:1,n:'sil',m:4,t:'왜의 금성 포위',d:'왜군이 금성을 열흘 동안 에워쌌다가 식량이 떨어져 물러간다. 왕은 추격하려 한다.',c:[['추격한다',{rel:{wae:-15},order:4,troops:['geumseong',-.12],gold:120}],['성을 지킨다',{order:-2,wall:['geumseong',8]}]] },
  { y:446,s:0,n:'wei',t:'폐불령',d:'태무제가 승려를 의심하여 불교를 금하려 한다.',c:[['불교를 탄압한다',{gold:450,order:-9}],['명을 거둔다',{order:4,gold:-60}]] },
  { y:448,s:2,n:'song',t:'원가력',d:'하승천의 새 역법이 자리를 잡아 농사의 때를 바로 알게 되었다.',c:[['널리 반포한다',{gold:-150,grain:600,order:4}],['주변국에 나누어 준다',{gold:-100,rel:{bae:12,gog:8,wae:8}}]] },
  { y:450,s:2,n:'sil',m:7,t:'실직의 사냥터',d:'하슬라 성주 삼직이 사냥하던 고구려 장수를 죽였다. 고구려가 크게 노했다.',c:[['사죄하고 예물을 보낸다',{gold:-150,rel:{gog:10}}],['고구려의 간섭을 끊는다',{order:9,rel:{gog:-40,bae:10}}]] },
  { y:450,s:3,n:'song',t:'북벌 논의',d:'왕현모가 북벌을 권한다. 심경지는 준비가 모자란다며 말린다.',c:[['군비를 늘린다',{gold:-300,iron:200,rel:{wei:-20}}],['내실을 다진다',{grain:300,rel:{wei:8}}]] },
  { y:455,s:2,n:'bae',m:10,t:'고구려의 침입',d:'고구려가 변경을 침범하자 신라가 맹약에 따라 구원군을 보내겠다고 한다.',c:[['구원군을 맞이한다',{grain:-120,rel:{sil:15,gog:-10}}],['스스로 막는다',{order:4,troops:['hanseong',-.06]}]] },
  { y:460,s:0,n:'rou',t:'서역의 길',d:'고창으로 가는 대상로를 손에 넣을 기회가 왔다.',c:[['통행세를 걷는다',{gold:350}],['대상을 보호한다',{gold:150,order:6}]] },
  { y:468,s:1,n:'gog',m:2,t:'말갈과 실직성',d:'말갈의 군사가 함께 남쪽을 치자고 한다.',c:[['말갈병을 받아들인다',{recruit:['pyeongyang','cav',2000],grain:-100}],['교역만 허락한다',{gold:200}]] },
  { y:469,s:2,n:'bae',m:10,t:'청목령의 큰 목책',d:'쌍현성을 고치고 청목령에 목책을 세워 북쪽을 막자는 건의가 올라왔다.',c:[['목책을 세운다',{gold:-150,wall:['hanseong',18]}],['백성을 쉬게 한다',{order:6}]] },
  { y:470,s:1,n:'sil',t:'삼년산성',d:'세 해에 걸쳐 쌓은 산성이 완성되었다.',c:[['군사를 보강한다',{gold:-100,wall:['wasan',25],recruit:['wasan','inf',800]}],['백성을 돌려보낸다',{wall:['wasan',15],order:4}]] },
  { y:472,s:0,n:'bae',t:'북위에 보내는 국서',d:'개로왕은 북위에 글을 보내 함께 고구려를 치자고 청하려 한다.',c:[['국서를 보낸다',{gold:-60,rel:{wei:20,gog:-25}}],['그만둔다',{rel:{gog:6}}]] },
  { y:473,s:2,n:'bae',t:'도림의 바둑',d:'고구려에서 도망쳐 왔다는 승려 도림이 궁궐과 성곽을 크게 지으라고 권한다.',c:[['궁궐을 새로 짓는다',{gold:-450,order:-12,wall:['hanseong',10]}],['첩자로 의심해 내친다',{order:3,rel:{gog:-5}}]] },
];
if (typeof module!=='undefined') module.exports = DATA;
