# 칭찬 뽑기

세 딸 칭찬 도장 보상용 뽑기 앱이에요. 칭찬 도장 수만큼 동전(티켓)을 받아 인형뽑기, 밤 숲 보물찾기, 캡슐 뽑기 중 하나로 선물을 뽑아요.

* 웹 앱: https://johnny-park84.github.io/gacha/ (`gacha/` 폴더)
* 안드로이드 앱: `android/` 폴더, 웹 앱을 크롬으로 전체 화면에 띄우는 방식(TWA)
* 님봇 D110 라벨 인쇄: 크롬의 Web Bluetooth와 NiimBlueLib(MIT) 사용

## 빌드

`main`에 `android/` 변경이 올라오면 GitHub Actions가 APK와 AAB를 만들어 Releases에 올려요.
비밀값: `SIGNING_KEYSTORE_BASE64`, `SIGNING_STORE_PASSWORD`, `SIGNING_KEY_ALIAS`, `PLAY_SERVICE_ACCOUNT_JSON`

## 숲속 볼링장

웹캠 앞에서 팔을 휘둘러 공을 굴리는 가족 볼링 게임이에요. 노트북 크롬에서 열고 TV로 띄워서 해요.

* 웹 앱: https://johnny-park84.github.io/bowling/ (`bowling/` 폴더)
* three.js, Rapier, MediaPipe Pose 사용
