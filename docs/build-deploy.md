# 빌드와 배포

Node.js 22 이상이 필요합니다.

```sh
npm ci
npx playwright install chromium   # PDF와 브라우저 검사에 필요
npm run dev                       # 웹 교재 실행
npm run pdf                       # web/public/pdf/ 에 PDF 생성
npm run pdf korean                # 이름이 korean 으로 시작하는 책만
npm test                          # 콘텐츠 검사, 빌드, 브라우저 검사
npm run audit:furigana            # 후리가나를 형태소 분석기 읽기와 비교
```

## PDF

- `{과목}-workbook.pdf`, `{과목}-answers.pdf`: 과목별 16주
- `week-NN-workbook.pdf`, `week-NN-answers.pdf`: 주차별 여섯 과목
- `hangul-workbook.pdf`: 한글 기초

A4, 배율 100%로 인쇄합니다. 빌드는 한 쪽을 넘치는 단원이 있으면 실패합니다.

## GitHub Pages

저장소 Settings → Pages → Source를 `GitHub Actions`로 바꾼 뒤 기본 브랜치에 푸시합니다. 배포는 기본 브랜치에서만 하고, 다른 브랜치는 검사와 빌드만 합니다.

## 저장소에 올리기

```sh
git remote add origin https://github.com/<계정>/kids-bilingual-workbook-10y.git
git push -u origin main model/claude
```
