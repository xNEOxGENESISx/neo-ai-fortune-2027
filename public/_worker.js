// Cloudflare Pages用。/c/001 のような共有ページを cards.json から作り、X用の画像URLを公開先のドメインに合わせます。
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const html = (t, status = 200) => new Response(t, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' } });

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
      const tpl = await (await asset('/share.txt')).text();
      return html(tpl.replace(/__([A-Z]+)__/g, (_, k) => esc(v[k] ?? '')));
    }
    if (url.pathname === '/') return html((await (await asset('/')).text()).replaceAll('__ORIGIN__', url.origin));
    return env.ASSETS.fetch(request);
  }
};
