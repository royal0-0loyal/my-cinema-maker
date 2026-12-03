// Vercel Serverless Function: /api/providers
// Fetches Japan (JP) streaming availability for a TMDB movie or TV series.

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const key = (process.env.TMDB_API_KEY || '').trim();
  if (!key) {
    return res.status(500).json({ error: 'TMDB_API_KEY is not configured.' });
  }

  const id = String(req.query.id || '').trim();
  const type = req.query.type === 'tv' ? 'tv' : 'movie';
  if (!/^\d+$/.test(id)) {
    return res.status(400).json({ error: 'Invalid id' });
  }

  const isBearer = key.length > 40 || key.includes('.');
  const url = isBearer
    ? `https://api.themoviedb.org/3/${type}/${id}/watch/providers`
    : `https://api.themoviedb.org/3/${type}/${id}/watch/providers?api_key=${encodeURIComponent(key)}`;
  const headers = isBearer
    ? { Authorization: `Bearer ${key}`, accept: 'application/json' }
    : { accept: 'application/json' };

  try {
    const tmdbRes = await fetch(url, { headers });
    if (!tmdbRes.ok) {
      return res.status(tmdbRes.status).json({ error: `TMDB returned ${tmdbRes.status}` });
    }
    const data = await tmdbRes.json();
    const jp = (data && data.results && data.results.JP) ? data.results.JP : null;

    const mapList = (arr) =>
      (Array.isArray(arr) ? arr : []).map((p) => ({
        id: p.provider_id,
        name: p.provider_name || '',
        logo: p.logo_path ? `https://image.tmdb.org/t/p/w92${p.logo_path}` : ''
      }));

    res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');
    return res.status(200).json({
      link: jp && jp.link ? jp.link : '',
      flatrate: jp ? mapList(jp.flatrate) : [],
      rent: jp ? mapList(jp.rent) : []
    });
  } catch (err) {
    return res.status(502).json({ error: 'Failed to fetch watch providers' });
  }
}
