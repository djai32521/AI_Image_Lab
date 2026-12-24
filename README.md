# 🔴 AI 이미지 랩 (AI Image Lab)

> **Google AI Studio · Gemini API**로 만든 무료 브라우저 이미지 편집기
> 고칠 곳만 빨간 필름처럼 칠해서 지우고, 배경을 투명 PNG로 따고, 그림을 색깔별 레이어 SVG로 바꿉니다. 말로 시키면 Gemini가 편집 계획을 세웁니다.

**🔗 바로 사용:** https://djai32521.github.io/AI_Image_Lab/
**🧪 데모 모드(API 키 불필요):** https://djai32521.github.io/AI_Image_Lab/?demo

![AI 이미지 랩 화면](docs/plandone_ko.png)

## 주요 기능

| 기능 | 설명 | 키 필요 |
|---|---|---|
| 🎯 마스크 도구 | 스마트 박스(물체만 자동 선택), 붓, 지우개, 올가미, 요술봉, 원본 복원 | 아니요 |
| 🧽 지우고 배경 메우기 | 다중 해상도 PatchMatch로 주변 무늬를 이어 붙여 빈자리를 채움 | 아니요 |
| 🎨 부분 효과 | 흐리게, 모자이크, 밝게/어둡게, 여기만 컬러, 색 바꾸기(명암·흰 부분 유지), 투명하게 | 아니요 |
| ✂️ 투명 배경 | 가장자리 색에서 번져 나가는 배경 제거, 손잡이 구멍 처리, 테두리 번짐 색 제거, PNG 저장 | 아니요 |
| 🗂️ 레이어 SVG | 색 2~16개로 나눠 윤곽선을 곡선으로 추적, 색마다 `<g>` 레이어 하나, 색·이름·표시 편집 | 아니요 |
| 🧠 AI 편집 계획 | "풍선 지우고 줄무늬는 남색으로" → Gemini가 작업·위치·색을 JSON으로 계획, 확인 후 실행 | 예(데모는 예시) |
| 🏷️ AI 레이어 이름 | 색 레이어가 그림의 무엇인지 보고 이름 붙이기 | 예(데모는 예시) |
| 🖌️ AI로 다시 그리기 | 칠한 곳만 이미지 모델로 새로 그림(선택 기능) | 예 |

- 되돌리기 14단계, 전후 비교 슬라이더, 100~300% 확대, 파일 열기·끌어 놓기·붙여넣기
- 한국어/영어(`?lang=en`), 모바일 터치 지원
- 기본 그림 3장은 코드로 직접 그린 예제입니다. **데모의 AI 계획과 레이어 이름은 사전 준비된 예시**이고, 그 계획을 실행하는 이미지 처리는 실제로 동작합니다.

## 사용 방법

1. **사진 열기**(또는 끌어 놓기, Ctrl+V). 긴 변이 1280px보다 크면 줄여서 불러옵니다.
2. **마스크 편집** — 스마트 박스로 물체 둘레를 드래그하거나 붓으로 칠한 뒤 원하는 효과를 누릅니다.
3. **투명 배경** — 배경 자동 제거 → 남은 얼룩은 칠해서 ‘투명하게’, 지워진 곳은 ‘원본 복원’ → PNG 저장.
4. **레이어 SVG** — 색 개수를 고르고 ‘레이어로 나누기’ → SVG 저장. 레이어 이름표는 Inkscape 형식입니다.
5. AI 기능은 [Google AI Studio](https://aistudio.google.com/apikey)에서 키를 발급받아 **API 키** 버튼에 넣으면 됩니다. 기본 모델 `gemini-4-neon`, 선택 `gemini-4-carbon` / `gemini-helium` / 직접 입력, 이미지 모델 `gemini-nano-banana-3`.

단축키: S 스마트 박스 · B 붓 · E 지우개 · L 올가미 · W 요술봉 · R 복원 · [ ] 붓 크기 · Delete 지우고 메우기 · Esc 선택 해제 · Ctrl+Z / Ctrl+Shift+Z

## 핵심 코드 — 말을 편집 계획(JSON)으로

```js
const PLAN_SCHEMA = {
  type: "OBJECT",
  properties: {
    summary: { type: "STRING" },
    steps: { type: "ARRAY", items: { type: "OBJECT", properties: {
      op: { type: "STRING", enum: ["heal", "blur", "pixelate", "recolor", "brighten", "darken", "pop", "keep", "remove_bg", "vectorize"] },
      target: { type: "STRING" },
      box: { type: "ARRAY", items: { type: "INTEGER" } },   // [ymin, xmin, ymax, xmax] 0~1000
      color: { type: "STRING" }, strength: { type: "INTEGER" }, reason: { type: "STRING" }
    }, required: ["op", "target", "box", "strength", "reason"] } }
  },
  required: ["summary", "steps"]
};
// Gemini는 "어디에 무엇을"만 정하고, 실제 화소 처리는 전부 브라우저의 engine.js가 합니다.
```

## 잘 되는 것과 한계

- 배경 제거는 색 기반이라 **단색·부드러운 배경**에서 가장 잘 됩니다. 머리카락이나 복잡한 배경은 붓으로 손봐야 합니다.
- 메우기는 주변 무늬를 이어 붙이는 방식이라 가려진 물체를 상상해서 그리지는 못합니다. 그럴 때는 이미지 모델 기능을 쓰세요.
- SVG 변환은 로고·일러스트에 알맞습니다. 사진은 색 띠가 있는 포스터 느낌이 됩니다.

## 로컬 실행

```bash
git clone https://github.com/djai32521/AI_Image_Lab.git
cd AI_Image_Lab
npx serve .
```

## 파일 구조

```
index.html   화면 구조 + SEO 메타태그 + JSON-LD
app.js       도구·화면·되돌리기·저장, Gemini 호출(편집 계획·레이어 이름·다시 그리기)
engine.js    Lab 색공간, 배경 제거, 스마트 박스, PatchMatch 메우기, 부분 효과
trace.js     색 군집화, 윤곽선 추적, 곡선화, 레이어 SVG 생성
samples.js   코드로 그린 예제 그림 + 데모용 예시 응답
i18n.js      한국어/영어 문구
styles.css   스타일(반응형)
```

## 개인정보

운영 서버가 없습니다. 사진은 브라우저 안에서 처리되고, AI 기능을 쓸 때만 내 키로 Google Gemini API에 전송됩니다. 키는 localStorage에만 저장됩니다.

## 시리즈: Google AI Studio 신작 10선

다섯 번째 앱입니다. 다른 앱은 [GitHub 프로필](https://github.com/djai32521)에서 확인하세요.

## 라이선스

MIT

---

### English

**AI Image Lab** is a free browser image editor built around the Gemini API from Google AI Studio. Paint a rubylith-style mask to erase objects (multi-scale PatchMatch fill), blur, pixelate or recolor; cut a transparent PNG with edge color cleanup; or split a picture into an SVG with one `<g>` layer per color. Describe an edit in words and Gemini returns a step-by-step plan as structured JSON, which you review before the browser runs it. Everything except the AI features works without a key. In `?demo`, the plans and layer names are prepared examples, while the pixel processing is real. Default model `gemini-4-neon`.
