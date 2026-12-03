// Vercel Serverless Function: /api/search
// Supports media=movie|tv across top_rated, popular, search, and index (50-on / A-Z).

const KANA_GROUPS = {
  'あ': { chars: 'あいうえおぁぃぅぇぉゔ', seeds: ['ア', 'イ', 'ウ', 'エ', 'オ', 'あ', 'い', 'う'] },
  'か': { chars: 'かきくけこがぎぐげご', seeds: ['カ', 'キ', 'ク', 'ケ', 'コ', 'ガ', 'グ', 'ゴ'] },
  'さ': { chars: 'さしすせそざじずぜぞ', seeds: ['サ', 'シ', 'ス', 'セ', 'ソ', 'ザ', 'ジ', 'ズ'] },
  'た': { chars: 'たちつてとだぢづでどっ', seeds: ['タ', 'チ', 'ツ', 'テ', 'ト', 'ダ', 'デ', 'ド'] },
  'な': { chars: 'なにぬねの', seeds: ['ナ', 'ニ', 'ヌ', 'ネ', 'ノ', 'な', 'に', 'の'] },
  'は': { chars: 'はひふへほばびぶべぼぱぴぷぺぽ', seeds: ['ハ', 'ヒ', 'フ', 'ヘ', 'ホ', 'バ', 'ビ', 'ブ', 'パ', 'ピ'] },
  'ま': { chars: 'まみむめも', seeds: ['マ', 'ミ', 'ム', 'メ', 'モ', 'ま', 'み', 'む'] },
  'や': { chars: 'やゆよゃゅょ', seeds: ['ヤ', 'ユ', 'ヨ', 'や', 'ゆ', 'よ'] },
  'ら': { chars: 'らりるれろ', seeds: ['ラ', 'リ', 'ル', 'レ', 'ロ', 'ら', 'り'] },
  'わ': { chars: 'わをんゎ', seeds: ['ワ', 'わ', 'ワン', 'ワー', 'ワイ', 'ウォ'] }
};

const ADULT_KEYWORD_RE = /(アダルト|人妻|熟女|痴漢|巨乳|爆乳|中出し|性感|官能|エロ|無修正|風俗|ソープ|陵辱|露出|グラビア|イメージビデオ|av女優|裏ビデオ|porn|erotic|hentai|softcore|uncensored|milf|jav\b)/i;

function toHiragana(str) {
  return String(str || '').normalize('NFKC').replace(/[\u30A1-\u30F6]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0x60)
  );
}

function getTitle(item, media) {
  return media === 'tv'
    ? (item.name || item.original_name || '無題')
    : (item.title || item.original_title || '無題');
}

function getOriginalTitle(item, media) {
  return media === 'tv' ? (item.original_name || '') : (item.original_title || '');
}

function getYear(item, media) {
  const dateStr = media === 'tv' ? item.first_air_date : item.release_date;
  return dateStr ? String(dateStr).slice(0, 4) : '';
}

function mapItem(item, media) {
  return {
    id: item.id,
    mediaType: media,
    title: getTitle(item, media),
    originalTitle: getOriginalTitle(item, media),
    year: getYear(item, media),
    posterPath: item.poster_path || '',
    overview: item.overview || '',
    voteAverage: typeof item.vote_average === 'number' ? Math.round(item.vote_average * 10) / 10 : null
  };
}

function isSafeItem(item, media, minVotes) {
  if (!item || !item.id || item.adult === true) return false;
  if (minVotes > 0 && (Number(item.vote_count) || 0) < minVotes) return false;
  const hay = `${getTitle(item, media)} ${getOriginalTitle(item, media)} ${item.overview || ''}`;
  if (ADULT_KEYWORD_RE.test(hay)) return false;
  return true;
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const key = (process.env.TMDB_API_KEY || '').trim();
  if (!key) {
    return res.status(500).json({ error: 'TMDB_API_KEY is not configured on the server.' });
  }

  const media = req.query.media === 'tv' ? 'tv' : 'movie';
  const mode = String(req.query.mode || 'search');
  const q = String(req.query.q || '').trim();
  const isBearer = key.length > 40 || key.includes('.');
  const headers = isBearer
    ? { Authorization: `Bearer ${key}`, accept: 'application/json' }
    : { accept: 'application/json' };
  const withKey = (url) => (isBearer ? url : `${url}&api_key=${encodeURIComponent(key)}`);

  // ---- MODE: index (50-on kana or A-Z paginated deep fetch) ----
  if (mode === 'index') {
    const group = String(req.query.group || '');
    const ch = String(req.query.char || '').trim();
    const batchPage = Math.max(1, Math.min(5, parseInt(String(req.query.page || '1'), 10) || 1));

    try {
      let urls = [];
      let matcher = () => true;

      if (group === 'kana' && KANA_GROUPS[ch]) {
        const cfg = KANA_GROUPS[ch];
        const pStart = (batchPage - 1) * 2 + 1;
        const pEnd = pStart + 1;
        cfg.seeds.slice(0, 8).forEach((seed) => {
          for (let p = pStart; p <= pEnd; p++) {
            urls.push(withKey(`https://api.themoviedb.org/3/search/${media}?query=${encodeURIComponent(seed)}&language=ja-JP&include_adult=false&page=${p}`));
          }
        });
        matcher = (item) => {
          const first = toHiragana(getTitle(item, media)).trim().charAt(0);
          return cfg.chars.includes(first);
        };
      } else if (group === 'alpha' && (/^[A-Z]$/i.test(ch) || ch === '0-9')) {
        const upper = ch.toUpperCase();
        if (upper === '0-9') {
          const p = batchPage;
          ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'].forEach((d) => {
            urls.push(withKey(`https://api.themoviedb.org/3/search/${media}?query=${d}&language=ja-JP&include_adult=false&page=${p}`));
          });
          matcher = (item) => {
            const cands = [getTitle(item, media), getOriginalTitle(item, media)].map((s) => s.normalize('NFKC').trim());
            return cands.some((s) => /^[0-9]/.test(s));
          };
        } else {
          const pStart = (batchPage - 1) * 10 + 1;
          const pEnd = pStart + 9;
          for (let p = pStart; p <= pEnd; p++) {
            urls.push(withKey(`https://api.themoviedb.org/3/search/${media}?query=${encodeURIComponent(upper)}&language=ja-JP&include_adult=false&page=${p}`));
          }
          matcher = (item) => {
            const orig = getOriginalTitle(item, media).normalize('NFKC').trim();
            const cands = [
              getTitle(item, media).normalize('NFKC').trim(),
              orig,
              orig.replace(/^(the|a|an)\s+/i, '')
            ].map((s) => s.toUpperCase());
            return cands.some((s) => s.startsWith(upper));
          };
        }
      } else {
        return res.status(400).json({ error: 'Invalid index parameters' });
      }

      const responses = await Promise.all(
        urls.map((u) => fetch(u, { headers }).then((r) => (r.ok ? r.json() : null)).catch(() => null))
      );

      const minVotes = media === 'tv' ? 10 : 15;
      const seen = new Set();
      const matched = [];
      for (const data of responses) {
        if (!data || !Array.isArray(data.results)) continue;
        for (const item of data.results) {
          if (!item || !item.id || seen.has(item.id) || !item.poster_path) continue;
          if (!isSafeItem(item, media, minVotes)) continue;
          if (!matcher(item)) continue;
          seen.add(item.id);
          matched.push(item);
        }
      }

      matched.sort((a, b) => (b.popularity || 0) - (a.popularity || 0));

      const results = matched.slice(0, 240).map((item) => mapItem(item, media));
      const hasMore = batchPage < 5 && results.length >= 15;

      res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');
      return res.status(200).json({
        results,
        page: batchPage,
        nextPage: hasMore ? batchPage + 1 : null,
        totalPages: hasMore ? 5 : batchPage,
        totalResults: results.length
      });
    } catch (err) {
      return res.status(502).json({ error: 'Failed to contact TMDB API' });
    }
  }

  // ---- MODE: top_rated / popular / search ----
  const startPage = Math.max(1, Math.min(500, parseInt(String(req.query.page || '1'), 10) || 1));
  const defaultPages = mode === 'search' ? 3 : 10;
  const pageCount = Math.max(1, Math.min(10, parseInt(String(req.query.pages || String(defaultPages)), 10) || defaultPages));

  if (mode === 'search' && !q) {
    return res.status(400).json({ error: 'Missing query parameter q' });
  }

  const genreId = String(req.query.genre || '').replace(/[^0-9,]/g, '');
  if (mode === 'genre' && !genreId) {
    return res.status(400).json({ error: 'Missing query parameter genre' });
  }

  const buildUrl = (p) => {
    let url = '';
    if (mode === 'genre') {
      const minV = media === 'tv' ? 20 : 50;
      url = `https://api.themoviedb.org/3/discover/${media}?with_genres=${encodeURIComponent(genreId)}&sort_by=popularity.desc&vote_count.gte=${minV}&include_adult=false&language=ja-JP&page=${p}`;
    } else if (mode === 'popular') {
      url = media === 'tv'
        ? `https://api.themoviedb.org/3/tv/popular?language=ja-JP&page=${p}`
        : `https://api.themoviedb.org/3/movie/popular?language=ja-JP&region=JP&page=${p}`;
    } else if (mode === 'top_rated') {
      url = `https://api.themoviedb.org/3/${media}/top_rated?language=ja-JP&page=${p}`;
    } else {
      url = `https://api.themoviedb.org/3/search/${media}?query=${encodeURIComponent(q)}&language=ja-JP&include_adult=false&page=${p}`;
    }
    return withKey(url);
  };

  try {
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

    const minVotes = mode === 'search' ? 0 : (media === 'tv' ? 10 : 15);
    const seen = new Set();
    const results = [];
    for (const data of allPages) {
      const list = Array.isArray(data.results) ? data.results : [];
      for (const item of list) {
        if (!item || !item.id || seen.has(item.id)) continue;
        if (!isSafeItem(item, media, minVotes)) continue;
        seen.add(item.id);
        results.push(mapItem(item, media));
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
