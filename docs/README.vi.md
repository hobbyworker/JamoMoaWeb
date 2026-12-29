<p align="center"><img src="../.github/icon.png" width="128" height="128" alt="Nối Dấu"></p>

<h1 align="center">Nối Dấu Web — sửa tên tệp ngay trong trình duyệt</h1>

<p align="center">
  <img alt="Web Component" src="https://img.shields.io/badge/Web%20Component-custom%20element-29ABE2?logo=webcomponentsdotorg&logoColor=white">
  <img alt="Runs in the browser: no server" src="https://img.shields.io/badge/runs%20in%20the%20browser-no%20server-2EA44F">
  <img alt="TypeScript 6" src="https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white">
  <img alt="Svelte 5" src="https://img.shields.io/badge/Svelte-5-FF3E00?logo=svelte&logoColor=white">
  <a href="../LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-yellow"></a>
</p>

<p align="center"><a href="https://hobbyworker.me/vi/services/jamomoa/">Trang web</a> · <a href="https://hobbyworker.me/vi/projects/jamomoa/">Blog</a> · <a href="mailto:support@hobbyworker.me">Liên hệ</a></p>

<p align="center"><a href="../README.md">English</a> · <a href="README.ko.md">한국어</a> · <a href="README.ja.md">日本語</a> · <b>Tiếng Việt</b></p>

Máy Mac lưu tên tệp tiếng Việt với các dấu bị tách rời khỏi chữ (NFD). Khi tệp được chuyển sang Windows hoặc một dịch vụ khác,
tên bị vỡ dấu, hoặc bị coi là một tên khác khi tìm kiếm và sắp xếp. Nối Dấu Web là một web component ghép các tên đó về dạng liền
(NFC). Không cần cài đặt gì, chỉ cần một trình duyệt.

- Thả hoặc chọn **một tệp** rồi tải xuống với tên đã sửa; **một thư mục hoặc nhiều tệp** được trả lại dưới dạng tệp zip có tên đã sửa.
- Thả **một tệp zip** rồi tải xuống bản đã sửa các tên bên trong. Dữ liệu nén được giữ nguyên, không nén lại — kể cả mục được mã hóa.
  Tệp zip tạo trên máy Mac không đánh dấu tên là UTF-8, và thiếu dấu hiệu đó thì Windows làm hỏng cả những tên đã liền dấu, nên mỗi
  tên cũng được thêm dấu hiệu này.
- Bạn thấy trước những tên sẽ thay đổi. Tên nào sửa xong sẽ trùng với tệp khác thì được giữ nguyên. Các tên bên trong ứng dụng
  (`.app`) cũng được giữ nguyên: chữ ký của ứng dụng bao gồm cả các tên đó, nên nếu đổi, ứng dụng có thể không mở được.
- Những thứ chỉ máy Mac dùng — thư mục `__MACOSX`, `.DS_Store`, các tệp `._` — có thể bỏ khỏi bản tải xuống; mặc định là bỏ.
- Tên có ký tự mà Windows không cho phép — như `?`, `*`, `|` — hay tên mà Windows dành riêng, như `CON`, `AUX`, có thể khiến Windows
  dừng giữa chừng khi giải nén tệp zip. Vì vậy, trong bản tải xuống, ký tự đó được thay bằng `_`, còn tên dành riêng thì được thêm `_`
  vào sau; bạn cũng có thể chọn giữ nguyên.
- Chữ Hàn (한 = ㅎ + ㅏ + ㄴ) và dấu đục tiếng Nhật (が = か + U+3099) cũng được sửa theo cùng một cách.
- Một số ký tự mà dạng chuẩn hóa tiêu chuẩn (NFC) sẽ thay hẳn bằng ký tự khác — chữ Hán dạng cũ trong tên người Nhật,
  ký hiệu ôm (Ω) — được giữ nguyên, và chỉ phần còn lại của tên được ghép.
- **Tệp của bạn không rời khỏi trình duyệt.** Không có máy chủ: việc đọc, sửa và nén đều diễn ra trên máy của bạn.

Công cụ có các ngôn ngữ của ứng dụng macOS — tiếng Việt, tiếng Anh, tiếng Hàn và tiếng Nhật — và theo ngôn ngữ của trang chứa nó.
Trên trang dùng ngôn ngữ khác, nó hiển thị tiếng Anh.

Mã nguồn trong kho này theo giấy phép MIT. Trên màn hình, công cụ không có tên, biểu tượng hay liên kết riêng — những thứ đó thuộc về
trang chứa nó.

## macOS và web

Ứng dụng macOS sửa tên theo cùng quy tắc. Ứng dụng đổi tên tệp ngay tại chỗ và có thể theo dõi thư mục; còn công cụ này đọc những gì bạn
đưa vào và trả lại bản đã sửa để tải xuống — dành cho khi bạn không thể hoặc không muốn cài ứng dụng.

| Kho mã nguồn | GitHub |
|---|---|
| **JamoMoaApple**<br><img alt="macOS 14+" src="https://img.shields.io/badge/macOS-14%2B-0A84FF?logo=apple&logoColor=white"> <img alt="Universal: Apple Silicon + Intel" src="https://img.shields.io/badge/Universal-Apple%20Silicon%20%2B%20Intel-5E5CE6"> <img alt="Swift 6" src="https://img.shields.io/badge/Swift-6-F05138?logo=swift&logoColor=white"> <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-yellow"> | [github.com/hobbyworker/JamoMoaApple](https://github.com/hobbyworker/JamoMoaApple) |
| **JamoMoaWeb**<br><img alt="Web Component" src="https://img.shields.io/badge/Web%20Component-custom%20element-29ABE2?logo=webcomponentsdotorg&logoColor=white"> <img alt="TypeScript 6" src="https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white"> <img alt="Svelte 5" src="https://img.shields.io/badge/Svelte-5-FF3E00?logo=svelte&logoColor=white"> <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-yellow"> | [github.com/hobbyworker/JamoMoaWeb](https://github.com/hobbyworker/JamoMoaWeb) |

## Chạy ở đâu

Bạn có thể dùng tại [hobbyworker.me](https://hobbyworker.me/vi/services/jamomoa/). Kho này chỉ chứa mã nguồn — không có bản phát hành hay
trang chạy sẵn. Công cụ là một phần tử tùy chỉnh, `<jamomoa-converter>`, để nhúng vào trang (xem [Nhúng vào trang](#nhúng-vào-trang)); mỗi
phiên bản được gắn thẻ `web/v<phiên bản>`.

- Dành cho các phiên bản hiện nay của Chrome, Edge, Firefox và Safari. Nút chọn thư mục (`webkitdirectory`) và việc thả thư mục được hỗ
  trợ khác nhau tùy trình duyệt — nếu không được, hãy nén thư mục rồi thả tệp zip.
- Công cụ không gửi gì đi đâu, nên chạy được ở mọi địa chỉ trừ `file://`.

## Cách dùng

1. Thả tệp, thư mục hoặc tệp zip, chọn bằng nút, hoặc dán vào. Trong lúc đọc thư mục, số tệp đã tìm thấy được hiển thị.
2. Xem mọi tên và điều sẽ xảy ra với từng tên — những tên thay đổi đứng trước, kèm bản trước và sau; rồi đến những tên giữ nguyên, kèm lý
   do. Với nhiều mục, phía trên có số tên sẽ sửa, số tên chỉ thêm dấu hiệu UTF-8, số không cần sửa và số được giữ nguyên; với một tệp thì
   chỉ hiện tên của nó.
3. Nếu có thứ chỉ máy Mac dùng, chọn có bỏ chúng hay không; nếu có tên mà Windows không cho phép, chọn có sửa hay không.
4. Bấm **Tải xuống tệp đã sửa** (hoặc **Tải xuống tệp zip đã sửa**). Thanh tiến trình hiện ra trong lúc tạo tệp zip lớn.
5. Để sửa thứ khác, hãy thả, chọn hoặc dán — vùng thả luôn nằm phía trên kết quả, và thứ mới đưa vào sẽ thay cho thứ đang hiển thị.

Thiết bị Apple lại tách dấu khi lưu tên: Safari tách tên tệp tải xuống, còn Finder tách tên các tệp nó giải nén. Vì vậy trên các thiết bị
đó, ngay cả một tệp cũng được đóng gói thành tệp zip, và trang nhắc bạn gửi nguyên tệp zip — giải nén trên hệ thống khác như Windows thì
tên sẽ đúng; giải nén ngay trên máy Mac thì tên lại bị tách. Tên của chính tệp zip cũng không sửa được ở đó: nếu bên trong không có
tên nào cần sửa thì không có gì để tải xuống.

Tệp có tên bắt đầu bằng dấu chấm được đóng gói thành tệp zip trên mọi hệ thống: trình duyệt bỏ dấu chấm ở đầu khi lưu, còn trong tệp zip
thì tên được giữ nguyên.

## Nhúng vào trang

```html
<script type="module" src="/path/to/jamomoa.js"></script>
<jamomoa-converter></jamomoa-converter>
```

| Thuộc tính | |
|---|---|
| `lang` | Ngôn ngữ hiển thị — `en`, `ko`, `ja` hoặc `vi` (dạng có vùng như `ko-KR` cũng được); ngoài ra là tiếng Anh. Nếu không có, công cụ theo `lang` của phần tử cha gần nhất, tới `<html>`, và đổi theo khi trang thay đổi. Chỉ khi không nơi nào trên trang ghi ngôn ngữ thì mới dùng ngôn ngữ của trình duyệt. |

Chế độ sáng hay tối theo cài đặt của thiết bị. Để công cụ theo chế độ tối của trang, hãy đặt `color-scheme` cho phần tử:
`jamomoa-converter { color-scheme: inherit; }` lấy theo trang, hoặc `jamomoa-converter { color-scheme: dark; }` khi trang đang tối. Công cụ
không đọc cách đánh dấu chế độ tối riêng của từng trang.

Công cụ vẽ trong shadow root nên kiểu của trang và của nó không lẫn vào nhau; phông chữ thì lấy theo trang. Câu chữ của mỗi ngôn ngữ là một
tệp nằm cạnh `jamomoa.js` (`jamomoa-<ngôn ngữ>-<mã băm>.js`), được tải theo vị trí của `jamomoa.js` khi ngôn ngữ đó được chọn — hãy đặt cả
thư mục `dist/` cùng nhau. Chưa có câu chữ thì chưa vẽ gì; nếu không tải được, công cụ hiển thị tiếng Anh.

Bản dựng riêng có thể thêm phần của mình: kế thừa `ConverterElement` từ `src/app/index.ts`, trả về component Svelte từ `buttonRowItem()`
(cuối hàng nút) và `footer()` (dưới cùng) — mỗi phần được vẽ tại đó với màu và ngôn ngữ đang hiển thị của công cụ — rồi đăng ký lớp kế thừa
bằng `defineConverter()`. Phần nào mở cửa sổ nổi có thể dùng `Popover` của công cụ.

Công cụ cũng báo cho trang biết chuyện gì xảy ra: sự kiện `jamomoa` (nổi bọt và ra khỏi shadow root) mỗi khi xem xong thứ được đưa vào, khi
chuyển bản tải xuống cho trình duyệt, hoặc khi có lỗi phải dừng. `detail.action` là `inspect`, `download` hoặc `problem`, chỉ gồm loại và số
lượng, không bao giờ có tên tệp. Bản thân công cụ không gửi gì đi đâu.

| `detail.action` | Giá trị đi kèm |
|---|---|
| `inspect` | `source` — `file` (một tệp), `archive` (tệp zip) hoặc `files` (nhiều thứ, hoặc một thư mục) — và số tên: `renamed` (sẽ sửa), `marked` (giữ nguyên nhưng ghi lại kèm dấu UTF-8), `collisions` (giữ nguyên vì trùng nhau), `unreadable` (không đọc được), `macOnly` (thứ chỉ máy Mac dùng) |
| `download` | `source`; `wrapped` — một tệp đơn có được đặt vào tệp zip hay không; `leftOut` — số mục bị bỏ ra |
| `problem` | `problem` — `unreadable`, `empty`, `notAnArchive`, `damaged` hoặc `unsupported` |

Với trang dùng Content Security Policy, chỉ cần cho phép các tệp script của công cụ (`script-src`) và `<style>` trong shadow root
(`style-src`). Bản tải xuống là liên kết `blob:`; không cần thêm gì vào `connect-src`.

## Dựng

Node 24 trở lên.

```sh
npm install
npm run dev     # trang phát triển tại http://localhost:5190 (?lang=vi&theme=dark&width=420)
npm test        # kiểm thử từng lớp (Vitest) — không cần trình duyệt
npm run check   # định dạng, kiểu (cả Svelte, cảnh báo là lỗi), từng lớp bên trong riêng, hướng import
npm run build   # dist/
```

## Cấu trúc

Các quy tắc nằm trong những lớp chỉ import hướng vào trong — `scripts/check-layers.mjs` báo lỗi khi có lớp hướng ra ngoài, và mỗi lớp bên
trong là một dự án TypeScript riêng (`tsconfig.layers.json`), trong đó domain và presentation được biên dịch không có DOM.

```
src/
├── domain/        quy tắc đặt tên (NFC), cách đọc tên ghi trong tệp zip, kế hoạch đổi tên, thứ chỉ máy Mac dùng, tên Windows không cho phép; các cổng cho những gì cần ở trình duyệt; các use case (không import gì)
├── data/          các cổng đó trong trình duyệt — đọc tệp và thư mục được chọn, thả hoặc dán; đọc, ghi lại và đóng gói zip (cả Zip64); tải xuống; ngôn ngữ của trang
├── presentation/  trạng thái của trang, các giá trị để vẽ, chọn ngôn ngữ hiển thị — không có câu chữ, không có trình duyệt
├── ui/            Svelte 5 — chỉ thấy presentation; bảng câu chữ cho từng ngôn ngữ (l10n/)
└── app/           <jamomoa-converter> và nơi lắp ráp: chỗ duy nhất biết mọi lớp
tests/             Vitest — tệp zip là tệp thật (tạo bằng Finder, lệnh zip, với Zip64, bằng bảng mã cũ) và tệp do bài kiểm thử tự ghép từng byte
```

Tiêu chuẩn là không có cảnh báo nào. Cảnh báo được sửa, không bị tắt đi.

## Hạn chế

- Được kiểm thử trong Safari, Chrome và Firefox trên macOS, và đã thử trong Edge và Chrome trên Windows. Trên điện thoại thì chưa.
- Tệp zip có tên viết bằng bảng mã cũ (chẳng hạn CP949) thì không đọc được tên, nên tên được giữ nguyên.
- Không xử lý tệp zip bị chia thành nhiều phần.
- Trình duyệt chỉ trao tên và nội dung của tệp — không trao quyền chạy, cũng không trao liên kết tượng trưng. Vì vậy một ứng dụng
  (`.app`) đưa vào cùng thư mục có thể không mở được sau khi giải nén tệp zip tạo ở đây; trang báo điều đó trước khi tải xuống. Hãy
  nén ứng dụng bằng Finder. Tệp zip đưa vào nguyên vẹn thì giữ nguyên những gì nó chứa.
- Tệp zip tạo từ thư mục hoặc nhiều tệp chỉ được lưu, không nén — tệp người ta gửi phần lớn đã nén sẵn, và cách này nhanh với cả tệp lớn.

## Giấy phép

MIT — xem [LICENSE](../LICENSE).
