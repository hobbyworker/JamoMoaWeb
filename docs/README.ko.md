<p align="center"><img src="../.github/icon.png" width="128" height="128" alt="자모모아"></p>

<h1 align="center">자모모아 웹 — 브라우저에서 파일 이름 고치기</h1>

<p align="center">
  <img alt="Web Component" src="https://img.shields.io/badge/Web%20Component-custom%20element-29ABE2?logo=webcomponentsdotorg&logoColor=white">
  <img alt="Runs in the browser: no server" src="https://img.shields.io/badge/runs%20in%20the%20browser-no%20server-2EA44F">
  <img alt="TypeScript 6" src="https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white">
  <img alt="Svelte 5" src="https://img.shields.io/badge/Svelte-5-FF3E00?logo=svelte&logoColor=white">
  <a href="../LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-yellow"></a>
</p>

<p align="center"><a href="https://hobbyworker.me/ko/services/jamomoa/">웹사이트</a> · <a href="https://hobbyworker.me/ko/projects/jamomoa/">블로그</a> · <a href="mailto:support@hobbyworker.me">문의</a></p>

<p align="center"><a href="../README.md">English</a> · <b>한국어</b> · <a href="README.ja.md">日本語</a> · <a href="README.vi.md">Tiếng Việt</a></p>

맥은 한글 파일 이름의 자모를 풀어서(NFD) 저장합니다. 그 파일이 윈도우나 다른 서비스로 가면 이름이 `ㅎㅏㄴㄱㅡㄹ`처럼
풀어져 보이거나, 검색과 정렬에서 다른 이름이 됩니다. 자모모아 웹은 그 이름을 합친 꼴(NFC)로 고쳐 돌려주는 웹 컴포넌트입니다. 설치할
것은 없고, 브라우저만 있으면 됩니다.

- **파일**을 넣으면 이름을 고친 파일을, **폴더나 여러 파일**을 넣으면 이름을 고친 zip을 내려받습니다.
- **zip**을 넣으면 안의 이름을 고친 zip을 내려받습니다. 압축된 데이터는 다시 압축하지 않고 그대로 옮깁니다(암호가 걸린
  것도). 맥이 만든 zip은 "이름은 UTF-8" 표시를 하지 않는데, 그 표시가 없으면 윈도우는 합친 이름까지 깨뜨립니다. 그래서
  이름마다 그 표시도 붙입니다.
- 고치기 전에 바뀔 이름을 먼저 보여 줍니다. 고치면 다른 파일과 이름이 같아지는 것은 그대로 둡니다. 앱(`.app`) 안의
  이름도 그대로 둡니다 — 앱의 서명이 그 이름까지 확인해서, 바꾸면 앱이 열리지 않을 수 있습니다.
- 맥에서만 쓰는 것(`__MACOSX` 폴더, `.DS_Store`, `._` 파일)은 빼고 내려받을 수 있습니다 — 처음에는 빼도록 골라져 있습니다.
- `?` · `*` · `|`처럼 윈도우에서 쓸 수 없는 문자가 든 이름이나, `CON` · `AUX`처럼 윈도우가 따로 쓰는 이름이 있으면 윈도우가 zip을 풀다가
  멈출 수 있습니다. 그래서 내려받는 것에서는 그 문자를 `_`로 바꾸고, 그런 이름에는 `_`를 붙입니다 — 그대로 둘 수도 있습니다.
- 일본어의 탁점(が = か + U+3099)과 베트남어의 성조(ế = e + U+0302 + U+0301)도 같은 방식으로 고칩니다.
- 표준 정규화(NFC)가 아예 다른 글자로 바꿔 버리는 몇몇 글자 — 일본어 인명에 쓰는 옛 글자꼴의 한자, 옴 기호(Ω) — 는 그대로
  두고 이름의 나머지만 합칩니다.
- **파일은 이 브라우저 밖으로 나가지 않습니다.** 서버가 없어서, 읽기와 고치기와 압축이 모두 브라우저 안에서 일어납니다.

변환기는 macOS 앱과 같은 언어 — 한국어, 영어, 일본어, 베트남어 — 로 말하고, 자기가 놓인 페이지의 언어를 따릅니다. 다른 언어의
페이지에서는 영어로 말합니다.

이 저장소의 소스는 MIT 라이선스입니다. 변환기의 화면에는 이름 · 아이콘 · 링크가 없습니다 — 그것은 변환기를 올리는
페이지의 것입니다.

## macOS와 웹

macOS 앱도 같은 규칙으로 이름을 고칩니다. 앱은 디스크의 이름을 그 자리에서 바꾸고 폴더를 지켜보기도 하지만, 이 변환기는 넣은 것을
읽어 고친 것을 내려받게 할 뿐입니다 — 프로그램을 깔 수 없거나 깔고 싶지 않을 때를 위한 것입니다.

| 저장소 | GitHub |
|---|---|
| **JamoMoaApple**<br><img alt="macOS 14+" src="https://img.shields.io/badge/macOS-14%2B-0A84FF?logo=apple&logoColor=white"> <img alt="Universal: Apple Silicon + Intel" src="https://img.shields.io/badge/Universal-Apple%20Silicon%20%2B%20Intel-5E5CE6"> <img alt="Swift 6" src="https://img.shields.io/badge/Swift-6-F05138?logo=swift&logoColor=white"> <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-yellow"> | [github.com/hobbyworker/JamoMoaApple](https://github.com/hobbyworker/JamoMoaApple) |
| **JamoMoaWeb**<br><img alt="Web Component" src="https://img.shields.io/badge/Web%20Component-custom%20element-29ABE2?logo=webcomponentsdotorg&logoColor=white"> <img alt="TypeScript 6" src="https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white"> <img alt="Svelte 5" src="https://img.shields.io/badge/Svelte-5-FF3E00?logo=svelte&logoColor=white"> <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-yellow"> | [github.com/hobbyworker/JamoMoaWeb](https://github.com/hobbyworker/JamoMoaWeb) |

## 어디서 도는가

[hobbyworker.me](https://hobbyworker.me/ko/services/jamomoa/)에서 쓸 수 있습니다. 이 저장소에는 소스만 있습니다 — 릴리스도, 올려 둔
페이지도 없습니다. 변환기는 페이지가 넣어 쓰는 사용자 지정 요소
`<jamomoa-converter>`이고([페이지에 넣기](#페이지에-넣기)), 판마다 `web/v<판>` 태그를 붙입니다.

- 요즘 판의 Chrome · Edge · Firefox · Safari를 겨냥합니다. 폴더를 고르는 단추(`webkitdirectory`)와 폴더를 끌어다 놓는 것은
  브라우저마다 되는 정도가 다릅니다 — 안 되면 폴더를 zip으로 묶어 넣습니다.
- 파일을 어디로도 보내지 않으므로 `file://`이 아닌 어느 주소에서든 돕니다.

## 쓰기

1. 파일 · 폴더 · zip을 끌어다 놓거나, 단추로 고르거나, 붙여 넣습니다. 폴더를 읽는 동안에는 지금까지 찾은 파일 수를 보여 줍니다.
2. 모든 이름과 그 이름에 일어날 일을 봅니다 — 바뀌는 이름이 먼저 앞뒤로, 그다음 그대로인 이름이 그 까닭과 함께. 풀어진
   이름은 윈도우에서 보이는 모습(`ㅎㅏㄴㄱㅡㄹ`)으로 보여 줍니다. 여러 개를 넣으면 몇 개를 고치는지, UTF-8 표시만 붙이는 것,
   고칠 것이 없는 것, 그대로 두는 것이 몇 개인지를 위에 세어 주고, 파일 하나면 그 이름만 보여 줍니다.
3. 맥에서만 쓰는 것이 들어 있으면 그것을 뺄지, 윈도우에서 쓸 수 없는 이름이 있으면 그것을 고칠지 고릅니다.
4. **고친 파일 내려받기**(또는 **고친 zip 파일 내려받기**). 큰 zip을 묶는 동안에는 진행 막대가 나옵니다.
5. 다른 것을 고치려면 끌어다 놓거나 고르거나 붙여 넣습니다 — 놓는 칸은 결과 위에 늘 남아 있고, 보이던 것 대신 새로 넣은 것을
   읽습니다.

Apple 기기는 이름을 다시 풀어 저장합니다 — Safari는 내려받는 파일의 이름을, Finder는 압축을 푸는 파일의 이름을. 그래서 그곳에서는
파일 하나도 zip에 담아 주고, 그 zip은 풀지 말고 그대로 보내라고 알려 줍니다. 윈도우 같은 다른 시스템에서 풀면 이름이 바르게
나오고, 그 Mac에서 풀면 다시 풀어집니다. zip 파일 자신의 이름도 그곳에서는 고쳐 줄 수 없습니다 — 안의 이름에 고칠 것이 없으면
내려받을 것이 없습니다.

이름이 점으로 시작하는 파일은 어느 시스템에서나 zip에 담아 줍니다. 브라우저는 맨 앞의 점을 빼고 저장하지만, zip 안에서는 이름이 그대로
남습니다.

## 페이지에 넣기

```html
<script type="module" src="/path/to/jamomoa.js"></script>
<jamomoa-converter></jamomoa-converter>
```

| 속성 | |
|---|---|
| `lang` | 말할 언어 — `en`, `ko`, `ja`, `vi` (`ko-KR` 같은 지역 꼴도 됩니다). 그 밖은 영어. 없으면 가장 가까운 상위 요소의 `lang`(`<html>`까지)이고, 페이지가 그것을 바꾸면 따라갑니다. 페이지 어디에도 언어가 적혀 있지 않을 때만 브라우저의 언어를 씁니다. |

밝은 모드와 어두운 모드는 기기의 설정을 따릅니다. 페이지의 다크 모드를 따르게 하려면 요소에 `color-scheme`을 줍니다 —
`jamomoa-converter { color-scheme: inherit; }`은 페이지의 것을 물려받고, 페이지가 어두운 동안 `jamomoa-converter { color-scheme: dark; }`로
정할 수도 있습니다. 변환기는 사이트가 다크 모드를 표시하는 자기만의 방법을 읽지 않습니다.

변환기는 자기 shadow root 안에 그려서 페이지의 스타일과 섞이지 않고, 글꼴은 페이지의 것을 씁니다. 언어마다의 문구는
`jamomoa.js` 옆의 파일(`jamomoa-<언어>-<해시>.js`)이고 그 언어를 고를 때 그 모듈을 기준으로 불러오므로, `dist/` 폴더를 통째로 함께
둡니다. 문구가 오기 전에는 아무것도 그리지 않고, 불러오지 못하면 영어로 말합니다.

자기 빌드는 변환기에 덧붙일 수 있습니다 — `src/app/index.ts`의 `ConverterElement`를 상속해 `buttonRowItem()`(단추 줄 끝)과
`footer()`(변환기 맨 아래)에서 Svelte 컴포넌트를 돌려주면 변환기의 색과 지금 언어로 그 자리에 그려지고, 그 상속한 요소를
`defineConverter()`로 등록합니다. 팝업을 여는 부분은 변환기의 `Popover`를 쓸 수 있습니다.

변환기는 무슨 일이 있었는지 페이지에 알리기도 합니다 — 넣은 것을 살폈을 때, 내려받기를 넘겼을 때, 문제가 생겼을 때마다
`jamomoa` 이벤트(버블링하고 shadow root를 나간다)를 냅니다. `detail.action`은 `inspect` · `download` · `problem`이고 종류와 개수만
담습니다 — 파일 이름은 담지 않습니다. 변환기 자신은 아무것도 어디로 보내지 않습니다.

| `detail.action` | 함께 오는 값 |
|---|---|
| `inspect` | `source` — `file`(파일 하나) · `archive`(zip) · `files`(여러 개나 폴더) — 와 이름의 수: `renamed`(고칠 이름) · `marked`(그대로지만 UTF-8 표시를 붙여 다시 쓰는 이름) · `collisions`(서로 겹쳐 그대로 두는 이름) · `unreadable`(읽지 못한 이름) · `macOnly`(맥에서만 쓰는 것) |
| `download` | `source`, `wrapped`(파일 하나를 zip에 담았는가), `leftOut`(뺀 수) |
| `problem` | `problem` — `unreadable` · `empty` · `notAnArchive` · `damaged` · `unsupported` |

콘텐츠 보안 정책(CSP)을 쓰는 페이지라면 변환기의 스크립트 파일(`script-src`)과 shadow root 안의 `<style>`(`style-src`)만 허용하면 됩니다.
내려받기는 `blob:` 링크이고, `connect-src`에 더할 것은 없습니다.

## 빌드

Node 24 이상.

```sh
npm install
npm run dev     # 개발 페이지 http://localhost:5190 (?lang=ko&theme=dark&width=420)
npm test        # 레이어마다의 시험 (Vitest) — 브라우저 없이
npm run check   # 서식 · 타입(Svelte 포함, 경고는 실패) · 안쪽 레이어마다 따로 · import의 방향
npm run build   # dist/
```

## 구조

규칙은 import가 안쪽으로만 향하는 레이어에 있습니다 — `scripts/check-layers.mjs`는 바깥을 향하는 import가 있으면 검사를 실패시키고,
안쪽 레이어는 저마다 TypeScript 프로젝트입니다(`tsconfig.layers.json`) — domain과 presentation은 DOM 없이 컴파일합니다.

```
src/
├── domain/        이름의 규칙(NFC) · zip에 적힌 이름을 읽는 법 · 바꿀 계획 · 맥 전용 파일 · 윈도우에서 쓸 수 없는 이름, 브라우저에 바라는 일의 포트, 유스케이스 (import 없음)
├── data/          그 포트의 브라우저 구현 — 고르거나 끌어다 놓거나 붙여 넣은 파일과 폴더 읽기, zip 읽기 · 다시 쓰기 · 묶기(Zip64까지), 내려받기, 페이지의 언어
├── presentation/  페이지의 상태와 화면이 그리는 값, 말할 언어 고르기 — 문구도 브라우저도 없음
├── ui/            Svelte 5 — presentation만 본다. 언어마다의 문구 표 (l10n/)
└── app/           <jamomoa-converter>와 조립 — 레이어를 모두 아는 유일한 곳
tests/             Vitest — zip은 실제 파일(Finder · zip 명령 · Zip64 · 옛 코드 페이지)과 시험이 바이트로 직접 짠 것으로
```

경고 0이 기준입니다. 경고는 끄지 않고 고칩니다.

## 한계

- macOS의 Safari · Chrome · Firefox에서 시험하고, Windows의 Edge와 Chrome에서 해 보았습니다. 휴대폰에서는 아직입니다.
- 옛 코드 페이지(CP949 같은)로 이름을 적은 zip은 이름을 읽을 수 없어 그대로 둡니다.
- 여러 조각으로 나눈 zip은 다루지 않습니다.
- 브라우저는 파일의 이름과 내용만 넘겨줍니다 — 실행 권한도 심볼릭 링크도 넘겨주지 않습니다. 그래서 폴더째 넣은 앱(`.app`)은
  여기서 만든 zip을 풀었을 때 열리지 않을 수 있고, 내려받기 전에 그렇게 알려 줍니다. 앱은 Finder에서 압축하세요. zip을 그대로
  넣으면 그 안에 담긴 것은 그대로 남습니다.
- 폴더나 여러 파일로 만드는 zip은 압축하지 않고 담습니다(저장 방식) — 보내는 파일은 대개 이미 압축되어 있고, 큰 것도 빨리 만들어집니다.

## 라이선스

MIT — [LICENSE](../LICENSE).
