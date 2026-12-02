// Vercel Serverless Function: /api/share (rewritten from /s)
// Serves dynamic Open Graph & Twitter Card meta tags for X crawlers,
// and redirects human visitors straight into the interactive app with the shared movies loaded.

function escapeAttr(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export default async function handler(req, res) {
  const host = req.headers['x-forwarded-host'] || req.headers.host || '';
  const proto = req.headers['x-forwarded-proto'] || 'https';
  const origin = host ? `${proto}://${host}` : '';

  const m = String(req.query.m || '').replace(/[^0-9,]/g, '').slice(0, 120);
  const l = String(req.query.l || 'grid4').replace(/[^a-z0-9]/gi, '');
  const th = String(req.query.th || 'gold').replace(/[^a-z0-9]/gi, '');
  const t = String(req.query.t || '人生を変えた映画').slice(0, 60);
  const u = String(req.query.u || '').slice(0, 40);

  const params = new URLSearchParams();
  if (m) params.set('m', m);
  if (l) params.set('l', l);
  if (th) params.set('th', th);
  if (t) params.set('t', t);
  if (u) params.set('u', u);

  const qs = params.toString();
  const ogImageUrl = `${origin}/api/og${qs ? '?' + qs : ''}`;
  const shareUrl = `${origin}/s${qs ? '?' + qs : ''}`;
  const appUrl = `/${qs ? '?' + qs : ''}`;

  const pageTitle = u ? `${t} by ${u} | 人生を変えた映画メーカー` : `${t} | 人生を変えた映画メーカー`;
  const description = '選んだ映画を公式ポスター入りの1枚の画像でシェア！自分だけの「人生を変えた映画」も作れます。';

  const html = `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeAttr(pageTitle)}</title>
  <meta name="description" content="${escapeAttr(description)}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${escapeAttr(shareUrl)}">
  <meta property="og:title" content="${escapeAttr(pageTitle)}">
  <meta property="og:description" content="${escapeAttr(description)}">
  <meta property="og:image" content="${escapeAttr(ogImageUrl)}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeAttr(pageTitle)}">
  <meta name="twitter:description" content="${escapeAttr(description)}">
  <meta name="twitter:image" content="${escapeAttr(ogImageUrl)}">
  <script>window.location.replace(${JSON.stringify(appUrl)});</script>
</head>
<body style="background:#0b0c10;color:#f3f1eb;font-family:sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;">
  <div style="text-align:center;padding:24px;">
    <p style="margin-bottom:16px;">${escapeAttr(pageTitle)}</p>
    <a href="${escapeAttr(appUrl)}" style="display:inline-block;padding:12px 24px;border-radius:10px;background:#e5a93c;color:#0b0c10;font-weight:bold;text-decoration:none;">サイトを開く</a>
  </div>
</body>
</html>`;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  return res.status(200).send(html);
}
