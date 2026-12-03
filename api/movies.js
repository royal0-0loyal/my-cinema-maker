// Vercel Serverless Function: /api/movies
// Fetches metadata for a list of TMDB movie IDs.

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const key = (process.env.TMDB_API_KEY || '').trim();
  if (!key) {
    return res.status(500).json({ error: 'TMDB_API_KEY is not configured.' });
  }

  const ids = String(req.query.ids || '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^\d+$/.test(s))
    .slice(0, 9);

  if (ids.length === 0) {
    return res.status(200).json({ results: [] });
  }

  const isBearer = key.length > 40 || key.includes('.');
  const headers = isBearer
    ? { Authorization: `Bearer ${key}`, accept: 'application/json' }
    : { accept: 'application/json' };

  try {
    const fetched = await Promise.all(
      ids.map(async (id) => {
        const url = isBearer
          ? `https://api.themoviedb.org/3/movie/${id}?language=ja-JP`
          : `https://api.themoviedb.org/3/movie/${id}?language=ja-JP&api_key=${encodeURIComponent(key)}`;
        const r = await fetch(url, { headers });
        if (!r.ok) return null;
        const item = await r.json();
        return {
          id: item.id,
          title: item.title || item.original_title || '無題',
          originalTitle: item.original_title || '',
          year: item.release_date ? item.release_date.slice(0, 4) : '',
          posterPath: item.poster_path || '',
          overview: item.overview || '',
          voteAverage: typeof item.vote_average === 'number' ? Math.round(item.vote_average * 10) / 10 : null
        };
      })
    );

    const results = fetched.filter(Boolean);
    res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');
    return res.status(200).json({ results });
  } catch (err) {
    return res.status(502).json({ error: 'Failed to load movies' });
  }
}
