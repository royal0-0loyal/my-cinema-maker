// Vercel Serverless Function: /api/share (rewritten from /s)
// Supports both movie IDs (278) and TV IDs (t1396) in ?m=...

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

  const m = String(req.query.m || '').replace(/[^0-9t,]/g, '').slice(0, 140);
  const count = m ? m.split(',').filter(Boolean).length : 0;
  const inferredL = count <= 3 ? 'top3' : (count === 4 ? 'grid4' : (count >= 10 ? 'grid10' : 'grid9'));
  const defaultTitles = { top3: '人生が変わった映像作品 ベスト3', grid4: '人生が変わった映像作品 4選', grid9: '人生が変わった映像作品 9選', grid10: '人生が変わった映像作品 10選' };
  const l = String(req.query.l || inferredL).replace(/[^a-z0-9]/gi, '');
  const th = String(req.query.th || 'gold').replace(/[^a-z0-9]/gi, '');
  const t = String(req.query.t || defaultTitles[l] || '人生が変わった映像作品').slice(0, 60);
  const u = String(req.query.u || '').slice(0, 40);

  const parts = [];
  if (m) parts.push(`m=${m}`);
  if (req.query.l) parts.push(`l=${encodeURIComponent(l)}`);
  if (req.query.th) parts.push(`th=${encodeURIComponent(th)}`);
  if (req.query.t) parts.push(`t=${encodeURIComponent(t)}`);
  if (u) parts.push(`u=${encodeURIComponent(u)}`);

  const qs = parts.join('&');
  const ogImageUrl = `${origin}/api/og${qs ? '?' + qs : ''}`;
  const shareUrl = `${origin}/s${qs ? '?' + qs : ''}`;
  const appUrl = `/${qs ? '?' + qs : ''}`;

  const pageTitle = u ? `${t} by ${u} | 人生が変わった映像作品メーカー` : `${t} | 人生が変わった映像作品メーカー`;
  const description = '選んだ映画・ドラマを公式ポスター入りの1枚の画像でシェア！自分だけのリストも作れます。';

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
