# NEO'S 2027 — AI FORTUNE CARDS

パックを破って、2027年のAI運勢を引くおみくじサイトです。日本語と英語に対応しています。

Tear open a pack and draw your AI fortune for 2027. English: https://neo-ai-fortune-2027.pages.dev/?lang=en

**遊ぶ → https://neo-ai-fortune-2027.pages.dev/**

![パック、大吉、神吉の画面](docs/screenshot.jpg)

## 遊び方
1. パックの水色の破線を横になぞって開ける（設定でタップにも変えられます）
2. 光の色が上がるほど、レア度が高い
3. 全6種類を集めると、最後にメッセージが出ます

N 35%・R 28%・SR 18%・SSR 11%・UR 6%・LR 2%

## しくみ
- ライブラリなし。WebGL2のシェーダーを直接書いています
- 背景は「1ドット=1ピクセル」の小さな画面に描いてから拡大。見た目はそのままで、描画を軽くしています
- ホロの光り方はレア度ごとに別の計算です
- 効果音は音声ファイルを使わず、`sound.js` でその場で合成しています（琴・太鼓・鈴・拍子木・箔の音）
- さわらないまま14秒たつと、描画を止めます
- 集めたカードは、そのブラウザの中だけに保存されます

## 動かす
```
npx wrangler pages dev public
```
公開は `npx wrangler pages deploy public`。`_worker.js` が、カード別の共有ページ（`/c/006` など）を作ります。

## カードを増やす
1. `public/img/` に `007.webp`（1024×1536）と `007-s.webp`（256×384）を置く
2. `public/og/` に `007.jpg`（1200×630）を置く
3. `public/cards.json` に1件足す

確率、運勢、文言（`En` が付く項目は英語）、ハッシュタグも `public/cards.json` で変えられます。`?test=006` を付けると必ずそのカードが出ます。`?test=thanks` はコンプリート画面の確認用です。

## クレジット
企画・デザイン・制作: **xNEOxGENESISx** — [X](https://x.com/xNEOxGENESISx) / [GitHub](https://github.com/xNEOxGENESISx)

フォント: [DotGothic16](https://fonts.google.com/specimen/DotGothic16)（SIL Open Font License 1.1）
