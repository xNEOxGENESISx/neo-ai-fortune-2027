// Cloudflare Pages用。/c/001 や /done/38 のような共有ページを cards.json から作り、X用の画像URLを公開先のドメインに合わせます。
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const html = (t, status = 200) => new Response(t, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' } });

/* コンプリートの共有画像。数字の帯だけをその場で描き、上下は用意済みのPNG部品（og/done-*.bin）をつなぐ。
   帯は無圧縮のまま入れるので計算が軽く、どんな回数でも画像を用意しておく必要がない */
const GLYPH = {"d": ["8:0.1c.22.41.41.41.41.41.41.41.41.41.22.1c.0.0", "8:0.38.8.8.8.8.8.8.8.8.8.8.8.8.0.0", "8:0.1c.22.41.41.41.2.4.18.20.40.40.40.7f.0.0", "8:0.1c.22.41.41.1.2.1c.2.1.41.41.22.1c.0.0", "8:0.1.3.3.5.5.9.9.11.11.21.7f.1.1.0.0", "8:0.7e.40.40.40.40.5c.63.41.1.1.41.22.1c.0.0", "8:0.1c.22.41.41.40.5c.63.41.41.41.41.22.1c.0.0", "8:0.7f.1.2.2.4.4.4.8.8.8.10.10.10.0.0", "8:0.1c.22.41.41.41.22.1c.22.41.41.41.22.1c.0.0", "8:0.1c.22.41.41.41.41.41.23.1d.1.41.22.1c.0.0"], "ja": "128:6000000001000.3ffe0000000000000009100800001000.2002fffc00002000fff9100800001000.200200c03ffc1804000e100800001000.23e201c8000406040008100800001000.22220224000401040008100800001c00.22220412000400080010100800001380.2222080800040008001010083ffc1060.22220800000400100020100800001018.23e20800000400200020100800001000.20020800000400400040001000001000.20020400000401800180001000001000.20020600000406000600002000001000.3ffe01f03ffc3800380000c000001000.200200000004000000000f0000001000.0", "en": "40:0.0.100000000.100000000.100000000.1d5c3c493e.2360424941.4140424941.4140025540.41403e553e.4140425501.4140422241.2340462241.1d4039223e.0.0"};
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
const chunk = data => {
  const o = new Uint8Array(data.length + 12), v = new DataView(o.buffer);
  v.setUint32(0, data.length); o.set([73, 68, 65, 84], 4); o.set(data, 8);
  let c = ~0; for (let i = 4; i < data.length + 8; i++) c = CRC[(c ^ o[i]) & 255] ^ (c >>> 8);
  v.setUint32(data.length + 8, ~c); return o;
};
const adler = d => { let a = 1, b = 0; for (let i = 0; i < d.length;) { const e = Math.min(i + 3800, d.length); for (; i < e; i++) { a += d[i]; b += a; } a %= 65521; b %= 65521; } return [a, b]; };
const join = ([a1, b1], [a2, b2], len) => [(a1 + a2 + 65520) % 65521, (b1 + b2 + (len % 65521) * (a1 + 65520)) % 65521];
function donePng(buf, n, lang) {
  const W = 1200, BH = 200, INK = 250, YEL = 251, row = W + 1, v = new DataView(buf), lenA = v.getUint32(0), split = x => [x & 65535, x >>> 16];
  const band = new Uint8Array(row * BH);
  for (let y = 0; y < BH; y++) { band.fill(YEL, y * row + 1, (y + 1) * row); band.fill(INK, y * row + 61, y * row + 1141); }
  const parts = [...[...String(n)].map(d => [GLYPH.d[d], 12, 6, 6]), [GLYPH[lang], 4, 122, 1]].map(([g, k, top, fat]) => { const [w, r] = g.split(':'); return { w: +w, k, top, fat, r: r.split('.').map(x => BigInt('0x' + x).toString(2).padStart(+w, '0')) }; });
  let x = Math.round((W - parts.reduce((s, p) => s + p.w * p.k, 0) - 24) / 2);
  parts.forEach((p, i) => {
    if (i === parts.length - 1) x += 24;
    p.r.forEach((bits, j) => { for (let c = 0; c < p.w; c++) if (bits[c] === '1') for (let q = 0; q < p.k + p.fat; q++) { const o = (p.top + j * p.k + q) * row + 1 + x + c * p.k; band.fill(YEL, o, o + p.k + p.fat); } });
    x += p.w * p.k;
  });
  const z = [];
  for (let i = 0; i < band.length; i += 65535) { const d = band.subarray(i, i + 65535), h = new Uint8Array(d.length + 5); h.set([0, d.length & 255, d.length >> 8, ~d.length & 255, (~d.length >> 8) & 255]); h.set(d, 5); z.push(chunk(h)); }
  const [a, b] = join(join(split(v.getUint32(4)), adler(band), band.length), split(v.getUint32(8)), v.getUint32(12));
  const end = new Uint8Array([0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130]);
  return new Blob([buf.slice(16, 16 + lenA), ...z, buf.slice(16 + lenA), chunk(new Uint8Array([b >> 8, b & 255, a >> 8, a & 255])), end]);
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
      if (d[1]) return new Response(donePng(await (await asset(`/og/done-${lang}.bin`)).arrayBuffer(), n, lang), { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=86400' } });
      const lr = +url.searchParams.get('lr'), hasLr = Number.isInteger(lr) && lr > 0 && lr <= n;
      const v = { ORIGIN: url.origin, N: String(n), LANG: lang, ...(en
        ? { HEAD: `All ${all} cards in ${n} draws!`, SITE: "NEO'S 2027 AI Fortune Cards", DESC: 'Tear open a pack and draw your AI fortune for 2027.', LEAD: hasLr ? `Legend Rare appeared on draw #${lr}.` : 'How many draws will you need?', CTA: 'Try it yourself', HOME: '/?lang=en', BY: 'Made by', Q: '?lang=en' }
        : { HEAD: `${n}回で全${all}種類コンプリート！`, SITE: "NEO'S 2027 AIおみくじ", DESC: 'パックを破って、2027年のAI運勢を引こう。', LEAD: hasLr ? `レジェンドレアは${lr}回目に登場しました` : 'あなたは何回でそろう？', CTA: '自分も引いてみる', HOME: '/', BY: '制作:', Q: '' }) };
      return html((await (await asset('/done.txt')).text()).replace(/__([A-Z]+)__/g, (_, k) => esc(v[k] ?? '')));
    }
    if (url.pathname === '/') return html((await (await asset('/')).text()).replaceAll('__ORIGIN__', url.origin));
    return env.ASSETS.fetch(request);
  }
};
