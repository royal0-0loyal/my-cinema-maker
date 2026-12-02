// Vercel Serverless Function: /api/search
// Proxies TMDB API requests using process.env.TMDB_API_KEY so visitors need no API key.

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const key = (process.env.TMDB_API_KEY || '').trim();
  if (!key) {
    return res.status(500).json({ error: 'TMDB_API_KEY is not configured on the server.' });
  }

  const mode = String(req.query.mode || 'search');
  const q = String(req.query.q || '').trim();
  const isBearer = key.length > 40 || key.includes('.');

  let endpoint = '';
  if (mode === 'popular') {
    endpoint = 'https://api.themoviedb.org/3/movie/popular?language=ja-JP&region=JP&page=1';
  } else if (mode === 'top_rated') {
    endpoint = 'https://api.themoviedb.org/3/movie/top_rated?language=ja-JP&page=1';
  } else {
    if (!q) {
      return res.status(400).json({ error: 'Missing query parameter q' });
    }
    endpoint = `https://api.themoviedb.org/3/search/movie?query=${encodeURIComponent(q)}&language=ja-JP&include_adult=false&page=1`;
  }

  if (!isBearer) {
    endpoint += `&api_key=${encodeURIComponent(key)}`;
  }

  try {
    const tmdbRes = await fetch(endpoint, {
      headers: isBearer
        ? { Authorization: `Bearer ${key}`, accept: 'application/json' }
        : { accept: 'application/json' }
    });

    if (!tmdbRes.ok) {
      return res.status(tmdbRes.status).json({ error: `TMDB returned ${tmdbRes.status}` });
    }

    const data = await tmdbRes.json();
    const results = (Array.isArray(data.results) ? data.results : []).map((item) => ({
      id: item.id,
      title: item.title || item.original_title || '無題',
      originalTitle: item.original_title || '',
      year: item.release_date ? item.release_date.slice(0, 4) : '',
      posterPath: item.poster_path || ''
    }));

    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
    return res.status(200).json({ results });
  } catch (err) {
    return res.status(502).json({ error: 'Failed to contact TMDB API' });
  }
}
