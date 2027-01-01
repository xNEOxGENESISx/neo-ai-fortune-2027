// Cloudflare Pages用。/c/001 や /done/38 のような共有ページを cards.json から作り、X用の画像URLを公開先のドメインに合わせます。
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const html = (t, status = 200) => new Response(t, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' } });

/* コンプリートの共有画像。数字の帯だけをその場で描き、上下は用意済みのPNG部品（og/done-*.bin）をつなぐ。
   帯は無圧縮のまま入れるので計算が軽く、どんな回数でも画像を用意しておく必要がない */
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
const chunk = data => {
  const o = new Uint8Array(data.length + 12), v = new DataView(o.buffer);
  v.setUint32(0, data.length); o.set([73, 68, 65, 84], 4); o.set(data, 8);
  let c = ~0; for (let i = 4; i < data.length + 8; i++) c = CRC[(c ^ o[i]) & 255] ^ (c >>> 8);
  v.setUint32(data.length + 8, ~c); return o;
};
const adler = d => { let a = 1, b = 0; for (let i = 0; i < d.length;) { const e = Math.min(i + 3800, d.length); for (; i < e; i++) { a += d[i]; b += a; } a %= 65521; b %= 65521; } return [a, b]; };
const join = ([a1, b1], [a2, b2], len) => [(a1 + a2 + 65520) % 65521, (b1 + b2 + (len % 65521) * (a1 + 65520)) % 65521];
async function donePng(buf, n) {
  const W = 1200, BH = 170, row = W + 1, v = new DataView(buf), lenA = v.getUint32(0), lenB = v.getUint32(16), split = x => [x & 65535, x >>> 16];
  const raw = new DataView(await new Response(new Blob([buf.slice(20 + lenA + lenB)]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  const G = []; for (let p = 0; p < raw.byteLength;) { const w = raw.getUint16(p), h = raw.getUint16(p + 2); G.push({ w, h, d: new Uint8Array(raw.buffer, p + 4, w * h) }); p += 4 + w * h; }
  const band = new Uint8Array(row * BH).fill(250); for (let y = 0; y < BH; y++) band[y * row] = 0;
  const ds = [...String(n)].map(d => G[+d]), word = G[10], gap = 24, base = BH - 18;
  let x = Math.round((W - ds.reduce((s, g) => s + g.w - 2, 0) - gap - word.w) / 2);
  const put = (g, bottom) => { for (let y = 0; y < g.h; y++) for (let i = 0; i < g.w; i++) { const c = g.d[y * g.w + i]; if (c) band[(bottom - g.h + y) * row + 1 + x + i] = c; } };
  for (const g of ds) { put(g, base); x += g.w - 2; }
  x += gap; put(word, base - 10);
  const z = [];
  for (let i = 0; i < band.length; i += 65535) { const d = band.subarray(i, i + 65535), h = new Uint8Array(d.length + 5); h.set([0, d.length & 255, d.length >> 8, ~d.length & 255, (~d.length >> 8) & 255]); h.set(d, 5); z.push(chunk(h)); }
  const [a, b] = join(join(split(v.getUint32(4)), adler(band), band.length), split(v.getUint32(8)), v.getUint32(12));
  const end = new Uint8Array([0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130]);
  return new Blob([buf.slice(20, 20 + lenA), ...z, buf.slice(20 + lenA, 20 + lenA + lenB), chunk(new Uint8Array([b >> 8, b & 255, a >> 8, a & 255])), end]);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const asset = path => env.ASSETS.fetch(new Request(new URL(path, url)));

    const m = url.pathname.match(/^\/c\/([\w-]+)\/?$/);
    if (m) {
      const db = await (await asset('/cards.json')).json();
      const card = db.cards.find(c => c.id === m[1]);
      if (!card) return Response.redirect(url.origin + '/', 302);
      const v = { ORIGIN: url.origin, ID: card.id, TITLE: card.title, JA: card.ja, RARITY: card.rarity, FORTUNE: db.rarities[card.rarity].fortune };
      const en = url.searchParams.get('lang') === 'en';
      Object.assign(v, en
        ? { LANG: 'en', FORTUNE: db.rarities[card.rarity].fortuneEn, SITE: "NEO'S 2027 AI Fortune Cards", DESC: 'Tear open a pack and draw your AI fortune for 2027.', LEAD: `${card.rarity} "${card.title}" appeared!`, CTA: 'Draw yours', HOME: '/?lang=en', BY: 'Made by', Q: '?lang=en' }
        : { LANG: 'ja', SITE: "NEO'S 2027 AIおみくじ", DESC: 'パックを破って、2027年のAI運勢を引こう。', LEAD: `${card.rarity}「${card.ja}」のカードが出ました`, CTA: '自分も引いてみる', HOME: '/', BY: '制作:', Q: '' });
      const tpl = await (await asset('/share.txt')).text();
      return html(tpl.replace(/__([A-Z]+)__/g, (_, k) => esc(v[k] ?? '')));
    }
    /* コンプリートの共有: /done/38 がページ、/og/done/38.png がXに出る画像 */
    const d = url.pathname.match(/^\/(og\/)?done\/([1-9]\d{0,3})(\.png)?\/?$/);
    if (d && !d[1] === !d[3]) {
      const n = +d[2], en = url.searchParams.get('lang') === 'en', lang = en ? 'en' : 'ja';
      const db = await (await asset('/cards.json')).json(), all = db.cards.length;
      if (n < all) return Response.redirect(url.origin + '/', 302);
      if (d[1]) return new Response(await donePng(await (await asset(`/og/done-${lang}.bin?v=4`)).arrayBuffer(), n), { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=86400' } });
      const lr = +url.searchParams.get('lr'), hasLr = Number.isInteger(lr) && lr > 0 && lr <= n;
      const v = { ORIGIN: url.origin, N: String(n), LANG: lang, IQ: '?v=4' + (en ? '&lang=en' : ''), /* 画像のデザインを変えたら番号を上げる。保存された古い画像を出さないため */ ...(en
        ? { HEAD: `All ${all} cards in ${n} draws!`, SITE: "NEO'S 2027 AI Fortune Cards", DESC: 'Tear open a pack and draw your AI fortune for 2027.', LEAD: hasLr ? `Legend Rare appeared on draw #${lr}.` : 'How many draws will you need?', CTA: 'Try it yourself', HOME: '/?lang=en', BY: 'Made by', Q: '?lang=en' }
        : { HEAD: `${n}回で全${all}種類コンプリート！`, SITE: "NEO'S 2027 AIおみくじ", DESC: 'パックを破って、2027年のAI運勢を引こう。', LEAD: hasLr ? `レジェンドレアは${lr}回目に登場しました` : 'あなたは何回でそろう？', CTA: '自分も引いてみる', HOME: '/', BY: '制作:', Q: '' }) };
      return html((await (await asset('/done.txt')).text()).replace(/__([A-Z]+)__/g, (_, k) => esc(v[k] ?? '')));
    }
    if (url.pathname === '/') return html((await (await asset('/')).text()).replaceAll('__ORIGIN__', url.origin));
    return env.ASSETS.fetch(request);
  }
};
