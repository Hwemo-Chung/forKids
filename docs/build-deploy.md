# 빌드와 배포

Node.js 22.12 이상이 필요합니다.

```sh
npm ci
npx playwright install chromium   # PDF와 브라우저 검사에 필요
npm run dev                       # 웹 교재 실행
npm run pdf                       # web/public/pdf/ 에 PDF 생성
npm run pdf korean                # 이름이 korean 으로 시작하는 책만
npm test                          # 콘텐츠 검사, 빌드, 브라우저 검사
SHOTS=/경로 npm test              # 검사하면서 화면 그림도 저장
npm run audit:furigana            # 후리가나를 형태소 분석기 읽기와 비교
```

## PDF

- `{과목}-workbook.pdf`, `{과목}-answers.pdf`: 과목별 1학기 (1~16주)
- `{과목}-2-workbook.pdf`, `{과목}-2-answers.pdf`: 과목별 2학기 (17~32주)
- `week-NN-workbook.pdf`, `week-NN-answers.pdf`: 주차별 모든 과목
- 1·2·4·5·6학년은 이름 앞에 `g1-`처럼 학년이 붙습니다. 3학년은 붙지 않습니다.
- `hangul-workbook.pdf`, `kana-workbook.pdf`, `kanji-g1-workbook.pdf`: 한글, 가나, 학년별 한자

책 목록은 `web/src/books.js`가 단원의 주차를 보고 만듭니다. PDF 생성과 보호자 화면의 링크가 이 목록을 함께 쓰므로, 단원 파일을 추가하면 둘 다 늘어납니다.

PDF는 네 갈래로 동시에 만듭니다.

A4, 배율 100%로 인쇄합니다. 빌드는 한 쪽을 넘치는 단원이 있으면 실패합니다. 원고지 칸 수 때문에 받아쓰기 문장은 30자(1학년은 15자), 한글 기초의 문장은 15자를 넘으면 콘텐츠 검사에서 멈춥니다.

## 브라우저 검사가 보지 못하는 것

검사 환경에는 음성이 없어서 가짜 음성으로 요청만 확인합니다. 실제 발음, 태블릿 화면 자판, 펜과 손바닥 구분은 쓰는 기기에서 확인합니다.

## 웹 성능

첫 화면에 필요한 것만 받도록 나눕니다.

- 단원 원고와 획순은 과목별 파일로 나뉘고, 그 과목을 열 때 받습니다.
- 글꼴은 `scripts/build-fonts.mjs`가 HarfBuzz(WebAssembly)로 교재에 나오는 글자만 추립니다. 아이가 교재에 없는 한글을 입력하면 그때 전체 글꼴을 받습니다.
- 번들은 Vite 8이 Rust로 만든 Rolldown으로 만듭니다.
- `web/src/sw.js`가 교재 전체를 기기에 저장해 두 번째부터는 인터넷 없이 열립니다. 새 버전은 바뀐 파일만 받아 두었다가 다음에 열 때 바꿉니다. PDF는 저장하지 않습니다.

`npm test`는 첫 화면이 받는 양(한도 220KB, gzip으로 압축해 받은 크기), 필요 없는 파일을 받지 않는지, 인터넷을 끊은 상태에서 과목이 열리는지도 확인합니다.

화면에서 돌아가는 코드는 JavaScript입니다. 오래 걸리는 계산이 없어 Rust를 WebAssembly로 넣으면 내려받는 양만 늘어납니다.

## GitHub Pages

`main`에 푸시하면 PDF 생성, 검사, 빌드를 거쳐 결과를 `gh-pages` 브랜치에 올리고, GitHub Pages가 그 브랜치를 https://hwemo-chung.github.io/forKids/ 에 공개합니다. 저장소 Settings → Pages의 Source는 `Deploy from a branch`, 브랜치는 `gh-pages`여야 합니다. `gh-pages`는 배포할 때마다 새로 만들어지므로 직접 고치지 않습니다.
