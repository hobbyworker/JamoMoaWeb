<p align="center"><img src="../.github/icon.png" width="128" height="128" alt="濁点ピタッ"></p>

<h1 align="center">濁点ピタッ Web — ブラウザでファイル名を直す</h1>

<p align="center">
  <img alt="Web Component" src="https://img.shields.io/badge/Web%20Component-custom%20element-29ABE2?logo=webcomponentsdotorg&logoColor=white">
  <img alt="Runs in the browser: no server" src="https://img.shields.io/badge/runs%20in%20the%20browser-no%20server-2EA44F">
  <img alt="TypeScript 6" src="https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white">
  <img alt="Svelte 5" src="https://img.shields.io/badge/Svelte-5-FF3E00?logo=svelte&logoColor=white">
  <a href="../LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-yellow"></a>
</p>

<p align="center"><a href="https://hobbyworker.me/ja/services/jamomoa/">ウェブサイト</a> · <a href="https://hobbyworker.me/ja/projects/jamomoa/">ブログ</a> · <a href="mailto:support@hobbyworker.me">お問い合わせ</a></p>

<p align="center"><a href="../README.md">English</a> · <a href="README.ko.md">한국어</a> · <b>日本語</b> · <a href="README.vi.md">Tiếng Việt</a></p>

Macは日本語のファイル名の濁点・半濁点を文字から切り離して（NFD）保存します。そのファイルがWindowsやほかのサービスに渡ると、
名前が`か゛`のように分かれて見えたり、検索や並べ替えで別の名前として扱われたりします。濁点ピタッ Webは、その名前を結合した形（NFC）に
直して返すウェブコンポーネントです。インストールするものはなく、ブラウザだけで使えます。

- **ファイル**を入れると名前を直したファイルを、**フォルダや複数のファイル**を入れると名前を直したZIPをダウンロードできます。
- **ZIP**を入れると、中の名前を直したZIPをダウンロードできます。圧縮されたデータは圧縮し直さず、そのまま移します（暗号化されたものも）。
  Macで作ったZIPには「名前はUTF-8」という印がなく、印がないとWindowsは結合した名前まで文字化けさせます。そのため、名前ごとに
  その印も付けます。
- 直す前に、変わる名前を先に表示します。直すとほかのファイルと同じ名前になるものは、そのままにします。アプリ（`.app`）の中の名前も
  そのままにします。アプリの署名は中の名前まで確認するため、変えるとアプリが開かなくなることがあります。
- Macでしか使わないもの（`__MACOSX`フォルダ、`.DS_Store`、`._`ファイル）は除いてダウンロードできます。最初は除くようになっています。
- `?`・`*`・`|`のようなWindowsで使えない文字を含む名前や、`CON`・`AUX`のようにWindowsが特別に扱う名前があると、WindowsでのZIPの
  展開が途中で止まることがあります。そのため、ダウンロードするものではその文字を`_`に置き換え、そのような名前には`_`を付けます。
  そのまま残すこともできます。
- 韓国語のハングル（한 = ㅎ + ㅏ + ㄴ）とベトナム語の声調記号（ế = e + U+0302 + U+0301）も同じように直します。
- 標準の正規化（NFC）が別の文字に置き換えてしまう一部の文字 — 人名に使われる旧字体の漢字やオーム記号（Ω） — には手を
  付けず、名前の残りの部分だけを結合します。
- **ファイルはブラウザの外に出ません。** サーバーはなく、読み込みも修正も圧縮も、すべてお使いのコンピュータの中で行います。

変換ツールはmacOSアプリと同じ言語（日本語、英語、韓国語、ベトナム語）に対応し、置かれたページの言語に合わせます。ほかの言語の
ページでは英語で表示します。

このリポジトリのソースはMITライセンスです。変換ツールの画面には名前・アイコン・リンクがありません。それらは、ツールを置くページの
ものです。

## macOSとウェブ

macOSアプリも同じ規則で名前を直します。アプリはディスク上の名前をその場で変え、フォルダの監視もできますが、この変換ツールは
渡されたものを読み、直したものをダウンロードさせるだけです。アプリをインストールできないとき、したくないときのためのものです。

| リポジトリ | GitHub |
|---|---|
| **JamoMoaApple**<br><img alt="macOS 14+" src="https://img.shields.io/badge/macOS-14%2B-0A84FF?logo=apple&logoColor=white"> <img alt="Universal: Apple Silicon + Intel" src="https://img.shields.io/badge/Universal-Apple%20Silicon%20%2B%20Intel-5E5CE6"> <img alt="Swift 6" src="https://img.shields.io/badge/Swift-6-F05138?logo=swift&logoColor=white"> <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-yellow"> | [github.com/hobbyworker/JamoMoaApple](https://github.com/hobbyworker/JamoMoaApple) |
| **JamoMoaWeb**<br><img alt="Web Component" src="https://img.shields.io/badge/Web%20Component-custom%20element-29ABE2?logo=webcomponentsdotorg&logoColor=white"> <img alt="TypeScript 6" src="https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white"> <img alt="Svelte 5" src="https://img.shields.io/badge/Svelte-5-FF3E00?logo=svelte&logoColor=white"> <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-yellow"> | [github.com/hobbyworker/JamoMoaWeb](https://github.com/hobbyworker/JamoMoaWeb) |

## 動作環境

[hobbyworker.me](https://hobbyworker.me/ja/services/jamomoa/)で使えます。このリポジトリにあるのはソースだけで、リリースも公開ページも
ありません。変換ツールはページに埋め込むカスタム要素`<jamomoa-converter>`で（[ページに埋め込む](#ページに埋め込む)）、バージョンごとに
`web/v<バージョン>`のタグを付けます。

- 現行のChrome・Edge・Firefox・Safari向けに作っています。フォルダを選ぶボタン（`webkitdirectory`）とフォルダのドロップは、ブラウザに
  よって対応の度合いが違います。うまくいかないときは、フォルダをZIPにまとめて入れてください。
- どこにも何も送信しないので、`file://`以外ならどのアドレスでも動きます。

## 使い方

1. ファイル・フォルダ・ZIPをドロップするか、ボタンで選ぶか、ペーストします。フォルダを読み込んでいる間は、見つかったファイルの数を
   表示します。
2. すべての名前と、それぞれがどうなるかを確認します。変わる名前が先に変更前と変更後で並び、続いてそのままの名前が理由とともに並びます。
   分解された名前は、Windowsでの見え方（`か゛`）で表示します。複数のものを入れると、名前を直す数、UTF-8の印だけを付ける数、直す必要の
   ない数、そのままにする数を上に示し、ファイル1つなら名前だけを表示します。
3. Macでしか使わないものが入っていれば除くかどうかを、Windowsで使えない名前があれば直すかどうかを選びます。
4. **直したファイルをダウンロード**（または**直した ZIP ファイルをダウンロード**）を押します。大きなZIPを作る間は進行状況バーが出ます。
5. ほかのものを直すには、ドロップするか、選ぶか、ペーストします。ドロップする場所は結果の上にいつも残っていて、表示中のものに代わって
   新しいものを読み込みます。

Appleのデバイスは、保存するときに名前をまた分解します。Safariはダウンロードしたファイルの名前を、Finderは展開したファイルの名前を
分解します。そのため、そこではファイル1つでもZIPに入れて渡し、ZIPを展開せずにそのまま送るよう案内します。Windowsなどのほかの
システムで展開すれば名前は正しくなり、そのMacで展開するとまた分解されます。ZIPファイル自身の名前も、そこでは直せません。中に直す
名前がなければ、ダウンロードするものはありません。

名前がピリオドで始まるファイルは、どのシステムでもZIPに入れて渡します。ブラウザは先頭のピリオドを取り除いて保存しますが、ZIPの中なら
名前がそのまま残ります。

## ページに埋め込む

```html
<script type="module" src="/path/to/jamomoa.js"></script>
<jamomoa-converter></jamomoa-converter>
```

| 属性 | |
|---|---|
| `lang` | 表示する言語 — `en`、`ko`、`ja`、`vi`（`ko-KR`のような地域付きの形も使えます）。それ以外は英語。指定がなければ、いちばん近い祖先要素の`lang`（`<html>`まで）に合わせ、ページがそれを変えると追従します。ページのどこにも言語の指定がないときだけ、ブラウザの言語を使います。 |

ライトとダークはデバイスの設定に従います。ページのダークモードに合わせるには、要素に`color-scheme`を指定します。
`jamomoa-converter { color-scheme: inherit; }`ならページのものを引き継ぎ、ページが暗い間だけ
`jamomoa-converter { color-scheme: dark; }`にすることもできます。サイト独自のダークモードの印は読み取りません。

変換ツールは自分のshadow rootの中に描くので、ページのスタイルと混ざりません。フォントはページのものを使います。言語ごとの文言は
`jamomoa.js`と同じ場所のファイル（`jamomoa-<言語>-<ハッシュ>.js`）で、その言語が選ばれたときに`jamomoa.js`を基準に読み込みます。
`dist/`フォルダはまとめて置いてください。文言が届くまでは何も描かず、読み込めないときは英語で表示します。

独自のビルドで部品を足すこともできます。`src/app/index.ts`の`ConverterElement`を継承し、`buttonRowItem()`（ボタンの列の最後）と
`footer()`（いちばん下）からSvelteコンポーネントを返すと、変換ツールの色と表示中の言語でその場所に描かれます。継承した要素は
`defineConverter()`で登録します。ポップオーバーを開く部品には、変換ツールの`Popover`が使えます。

何が起きたかもページに知らせます。渡されたものを調べ終えたとき、ダウンロードをブラウザに渡したとき、問題で止まったときに、
`jamomoa`イベントを送ります（バブリングし、shadow rootの外に出ます）。`detail.action`は`inspect`・`download`・`problem`のいずれかで、
種類と数だけを含み、ファイル名は含みません。変換ツール自身がどこかへ送信することはありません。

| `detail.action` | 一緒に届く値 |
|---|---|
| `inspect` | `source` — `file`（ファイル1つ）・`archive`（ZIP）・`files`（複数、またはフォルダ）— と名前の数: `renamed`（直す名前）・`marked`（そのままだがUTF-8の印を付けて書き直す名前）・`collisions`（重なるためそのままにする名前）・`unreadable`（読み取れなかった名前）・`macOnly`（Macだけが使うもの） |
| `download` | `source`、`wrapped`（ファイル1つをZIPに入れたか）、`leftOut`（除いた数） |
| `problem` | `problem` — `unreadable`・`empty`・`notAnArchive`・`damaged`・`unsupported` |

コンテンツセキュリティポリシー（CSP）を使うページで必要なのは、変換ツールのスクリプトファイル（`script-src`）と、shadow rootの中の
`<style>`（`style-src`）だけです。ダウンロードは`blob:`リンクで、`connect-src`に足すものはありません。

## ビルド

Node 24以降。

```sh
npm install
npm run dev     # 開発用ページ http://localhost:5190 (?lang=ja&theme=dark&width=420)
npm test        # レイヤーごとのテスト (Vitest) — ブラウザなし
npm run check   # 書式・型（Svelteも含む。警告は失敗）・内側のレイヤーを個別に・importの向き
npm run build   # dist/
```

## 構成

規則は、importが内側だけを向くレイヤーに置いています。外側を向くimportがあると`scripts/check-layers.mjs`が検査を失敗させます。内側の
レイヤーはそれぞれ独立したTypeScriptプロジェクトで（`tsconfig.layers.json`）、domainとpresentationはDOMなしでコンパイルします。

```
src/
├── domain/        名前の規則（NFC）・ZIPに書かれた名前の読み方・変更の計画・Mac専用ファイル・Windowsで使えない名前、ブラウザに求めることのポート、ユースケース（importなし）
├── data/          そのポートのブラウザでの実装 — 選んだ・ドロップした・ペーストしたファイルとフォルダの読み込み、ZIPの読み取り・書き直し・作成（Zip64も）、ダウンロード、ページの言語
├── presentation/  ページの状態と画面が描く値、表示する言語の選択 — 文言もブラウザもない
├── ui/            Svelte 5 — presentationだけを見る。言語ごとの文言の表 (l10n/)
└── app/           <jamomoa-converter>と組み立て — すべてのレイヤーを知る唯一の場所
tests/             Vitest — ZIPは本物（Finder・zipコマンド・Zip64・古いコードページ）と、テストがバイト単位で組み立てたもの
```

警告ゼロが基準です。警告は消さずに、直します。

## 制限

- macOSのSafari・Chrome・Firefoxでテストし、WindowsのEdgeとChromeでも試しています。スマートフォンではまだです。
- 古いコードページ（CP949など）で名前を書いたZIPは、名前を読み取れないためそのままにします。
- 分割されたZIPは扱えません。
- ブラウザが渡すのはファイルの名前と中身だけで、実行権限もシンボリックリンクも渡しません。そのため、フォルダごと入れたアプリ（`.app`）は、
  ここで作ったZIPを展開したときに開けないことがあり、ダウンロードの前にそう知らせます。アプリはFinderで圧縮してください。ZIPを
  そのまま入れた場合、中身はそのまま残ります。
- フォルダや複数のファイルから作るZIPは、圧縮せずに格納します。送るファイルはたいてい圧縮済みで、大きなものも速く作れます。

## ライセンス

MIT — [LICENSE](../LICENSE)。
