# Vertical Tabs for Google Sheets

[English](README.md) | **日本語**

Google スプレッドシートのシートタブバーを左側のサイドバーに移し、シートを縦に並べる Chrome 拡張機能です。シートがたくさんあるファイルで特に便利です。

リポジトリ: https://github.com/kanayankee/vertical-tabs-for-google-sheets

![icon](icons/icon128.png)

## 機能

- **シートを縦に並べて**左のサイドバーに表示。多いときは縦スクロール
- **幅を自由に調整**: サイドバーの右端をドラッグ (再読み込みしても保持)
- **ドラッグで上下に並び替え**。ドロップ先は青線で表示
- **シートの色**をシート名の左に丸で表示
- **シートのメニューはシートの右側に表示**。「左に移動 / 右に移動」は「上に移動 / 下に移動」と表示
- 行のどこをダブルクリックしても名前変更
- Shift / Ctrl / ⌘ クリックでの複数選択もそのまま使える
- 権限なし・データ収集なし。`docs.google.com/spreadsheets/*` の中だけで動作

## インストール

### ソースから

1. このリポジトリを clone
   ```bash
   git clone https://github.com/kanayankee/vertical-tabs-for-google-sheets.git
   ```
2. `chrome://extensions` を開き、**デベロッパーモード**をオン
3. **パッケージ化されていない拡張機能を読み込む**で、clone したフォルダを選択
4. スプレッドシートを開く (開いていれば再読み込み)

## 仕組み

- `styles.css` が、Sheets のシートタブバー (`<div role="navigation">`) を左に固定したサイドバーに組み替えます。色やフォントは Sheets のまま使います。
- `content.js` はページと同じ環境 (MAIN world) で `document_start` に動きます。Sheets にウィンドウ幅をサイドバーの分だけ狭く見せて、グリッドがサイドバーの横に収まるようにしています。
- 並び替えは、シートのメニューの「左に移動 / 右に移動」を使って行うので、共同編集者にも通常どおり反映されます。並び替えの直後なら、元に戻す (⌘Z) 1 回で並び替え全体が戻り、やり直しも 1 回でできます。

Google スプレッドシートの内部の DOM に依存しているため、Sheets の更新で一部が動かなくなることがあります。Issue や PR を歓迎します。

## プライバシー

この拡張機能は権限を要求せず、データを収集せず、通信も一切しません。`docs.google.com/spreadsheets/*` の中で、ページの見た目をブラウザ内で変えるだけです。サイドバーの幅はページの `localStorage` に保存され、端末の外には出ません。

## 開発

```text
manifest.json        拡張機能のマニフェスト (MV3)
content.js           レイアウト調整・幅のつまみ・並び替え・メニュー位置
styles.css           サイドバーのスタイル
_locales/            英語 / 日本語の文言
icons/               アイコン
tools/make_icons.py  アイコンを作り直す (Pillow が必要)
tools/build_zip.sh   Chrome ウェブストア用の zip を dist/ に作る
```

編集したら `chrome://extensions` で拡張機能を再読み込みし、スプレッドシートのタブも再読み込みしてください。

## コントリビュート

不具合の報告やプルリクエストは [GitHub](https://github.com/kanayankee/vertical-tabs-for-google-sheets) へどうぞ。表示崩れの報告には、スクリーンショットと Sheets の表示言語があると助かります。

## ライセンス

[MIT](LICENSE)

この拡張機能は Google とは関係がなく、Google が承認したものでもありません。Google スプレッドシートは Google LLC の商標です。
