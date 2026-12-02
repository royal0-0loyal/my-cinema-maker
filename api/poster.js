// Vercel Serverless Function: /api/poster
// Same-origin proxy for TMDB official poster images so HTML5 Canvas PNG export works without CORS tainting.

const VALID_PATH_RE = /^\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/i;

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).send('Method not allowed');
  }

  const posterPath = String(req.query.path || '');
  if (!VALID_PATH_RE.test(posterPath)) {
    return res.status(400).send('Invalid poster path');
  }

  const targetUrl = `https://image.tmdb.org/t/p/w500${posterPath}`;

  try {
    const imgRes = await fetch(targetUrl);
    if (!imgRes.ok) {
      return res.status(imgRes.status).send('Image not found');
    }

    const contentType = imgRes.headers.get('content-type') || 'image/jpeg';
    const arrayBuffer = await imgRes.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=604800, s-maxage=604800, immutable');
    return res.status(200).send(buffer);
  } catch (err) {
    return res.status(502).send('Failed to fetch poster image');
  }
}
