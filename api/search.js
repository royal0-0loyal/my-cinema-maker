// Vercel Serverless Function: /api/search
// Fetches multiple TMDB pages in parallel (up to 10 pages = 200 movies per request)
// and caches at the Vercel Edge CDN.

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
  const startPage = Math.max(1, Math.min(500, parseInt(String(req.query.page || '1'), 10) || 1));
  const defaultPages = mode === 'search' ? 3 : 10; // 10 pages = 200 movies
  const pageCount = Math.max(1, Math.min(10, parseInt(String(req.query.pages || String(defaultPages)), 10) || defaultPages));
  const isBearer = key.length > 40 || key.includes('.');

  if (mode === 'search' && !q) {
    return res.status(400).json({ error: 'Missing query parameter q' });
  }

  const buildUrl = (p) => {
    let url = '';
    if (mode === 'popular') {
      url = `https://api.themoviedb.org/3/movie/popular?language=ja-JP&region=JP&page=${p}`;
    } else if (mode === 'top_rated') {
      url = `https://api.themoviedb.org/3/movie/top_rated?language=ja-JP&page=${p}`;
    } else {
      url = `https://api.themoviedb.org/3/search/movie?query=${encodeURIComponent(q)}&language=ja-JP&include_adult=false&page=${p}`;
    }
    if (!isBearer) url += `&api_key=${encodeURIComponent(key)}`;
    return url;
  };

  const headers = isBearer
    ? { Authorization: `Bearer ${key}`, accept: 'application/json' }
    : { accept: 'application/json' };

  try {
    // Fetch first page to discover actual total_pages, then fetch remaining pages in parallel
    const firstRes = await fetch(buildUrl(startPage), { headers });
    if (!firstRes.ok) {
      return res.status(firstRes.status).json({ error: `TMDB returned ${firstRes.status}` });
    }
    const firstData = await firstRes.json();
    const totalPages = Math.min(firstData.total_pages || 1, 500);
    const totalResults = firstData.total_results || 0;

    const lastPage = Math.min(totalPages, startPage + pageCount - 1);
    const extraPromises = [];
    for (let p = startPage + 1; p <= lastPage; p++) {
      extraPromises.push(
        fetch(buildUrl(p), { headers })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null)
      );
    }

    const extraDatas = await Promise.all(extraPromises);
    const allPages = [firstData, ...extraDatas.filter(Boolean)];

    const seen = new Set();
    const results = [];
    for (const data of allPages) {
      const list = Array.isArray(data.results) ? data.results : [];
      for (const item of list) {
        if (!item || !item.id || seen.has(item.id)) continue;
        seen.add(item.id);
        results.push({
          id: item.id,
          title: item.title || item.original_title || '無題',
          originalTitle: item.original_title || '',
          year: item.release_date ? item.release_date.slice(0, 4) : '',
          posterPath: item.poster_path || ''
        });
      }
    }

    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
    return res.status(200).json({
      results,
      page: startPage,
      lastFetchedPage: lastPage,
      nextPage: lastPage < totalPages ? lastPage + 1 : null,
      totalPages,
      totalResults
    });
  } catch (err) {
    return res.status(502).json({ error: 'Failed to contact TMDB API' });
  }
}
