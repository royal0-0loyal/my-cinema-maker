// Vercel Edge Function: /api/og
// Generates a dynamic 1200x630 PNG OGP card with official TMDB posters for X timeline sharing.

import { ImageResponse } from '@vercel/og';

export const config = {
  runtime: 'edge'
};

const THEMES = {
  gold:     { bg: '#0c0d12', border: '#e5a93c', accent: '#e5a93c', text: '#f5f2eb', sub: '#9ca3b5' },
  retro:    { bg: '#f2eadc', border: '#a65d2a', accent: '#a65d2a', text: '#261c14', sub: '#6e5a48' },
  midnight: { bg: '#080b1a', border: '#63b3ed', accent: '#63b3ed', text: '#f0f6ff', sub: '#94a3b8' },
  white:    { bg: '#fafaf9', border: '#18181b', accent: '#18181b', text: '#18181b', sub: '#71717a' }
};

function h(type, props, ...children) {
  const flat = children.flat().filter((c) => c !== null && c !== undefined && c !== false);
  return {
    type,
    props: {
      ...(props || {}),
      children: flat.length === 1 ? flat[0] : flat
    }
  };
}

async function fetchJapaneseFont(text) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2200);
  try {
    const unique = Array.from(new Set(Array.from(text))).join('');
    const cssUrl = `https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@700&text=${encodeURIComponent(unique)}`;
    const cssRes = await fetch(cssUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; U; Intel Mac OS X 10_6_8; de-at) AppleWebKit/533.21.1 (KHTML, like Gecko) Version/5.0.5 Safari/533.21.1'
      }
    });
    if (!cssRes.ok) return null;
    const css = await cssRes.text();
    const match = css.match(/src:\s*url\((https?:\/\/[^)]+)\)/);
    if (!match) return null;
    const fontRes = await fetch(match[1], { signal: controller.signal });
    if (!fontRes.ok) return null;
    return await fontRes.arrayBuffer();
  } catch (err) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchMovieMeta(tok, key) {
  const isTv = tok.startsWith('t');
  const numId = isTv ? tok.slice(1) : tok;
  const media = isTv ? 'tv' : 'movie';
  const isBearer = key.length > 40 || key.includes('.');
  const url = isBearer
    ? `https://api.themoviedb.org/3/${media}/${numId}?language=ja-JP`
    : `https://api.themoviedb.org/3/${media}/${numId}?language=ja-JP&api_key=${encodeURIComponent(key)}`;
  const headers = isBearer
    ? { Authorization: `Bearer ${key}`, accept: 'application/json' }
    : { accept: 'application/json' };
  try {
    const res = await fetch(url, { headers });
    if (!res.ok) return null;
    const d = await res.json();
    return {
      id: d.id,
      title: isTv ? (d.name || d.original_name || '') : (d.title || d.original_title || ''),
      posterUrl: d.poster_path ? `https://image.tmdb.org/t/p/w185${d.poster_path}` : ''
    };
  } catch (err) {
    return null;
  }
}

export default async function handler(req) {
  const { searchParams } = new URL(req.url);
  const rawIds = (searchParams.get('m') || '').split(',').map((s) => s.trim()).filter((s) => /^t?\d+$/.test(s)).slice(0, 10);
  const defaultTitle = rawIds.length <= 3 ? '人生が変わった映像作品 ベスト3' : (rawIds.length === 4 ? '人生が変わった映像作品 4選' : (rawIds.length >= 10 ? '人生が変わった映像作品 10選' : '人生が変わった映像作品 9選'));
  const title = (searchParams.get('t') || (rawIds.length ? defaultTitle : '人生が変わった映像作品')).slice(0, 36);
  const handle = (searchParams.get('u') || '').slice(0, 28);
  const themeKey = searchParams.get('th') || 'gold';
  const th = THEMES[themeKey] || THEMES.gold;

  const key = (process.env.TMDB_API_KEY || '').trim();
  const allText = `${title} ${handle} MY LIFE-CHANGING WORKS #人生が変わった映像作品 世界が変わった映像作品を公式ポスターでシェアしよう by 0123456789`;

  const [fetchedMovies, fontData] = await Promise.all([
    (key && rawIds.length > 0)
      ? Promise.all(rawIds.map((id) => fetchMovieMeta(id, key))).then((arr) => arr.filter(Boolean))
      : Promise.resolve([]),
    fetchJapaneseFont(allText)
  ]);
  const movies = fetchedMovies;

  const count = movies.length;
  // Choose clean poster sizing for 1200x630 card
  const isTwoRows = count > 5;
  const posterW = isTwoRows ? 132 : (count <= 3 ? 236 : (count === 4 ? 220 : 190));
  const posterH = Math.round(posterW * 1.48);

  const renderPoster = (m, idx) =>
    h(
      'div',
      {
        style: {
          display: 'flex',
          position: 'relative',
          width: `${posterW}px`,
          height: `${posterH}px`,
          borderRadius: '12px',
          overflow: 'hidden',
          border: `2px solid ${th.border}`,
          backgroundColor: '#1a1d29',
          boxShadow: '0 10px 24px rgba(0,0,0,0.45)'
        }
      },
      m.posterUrl
        ? h('img', {
            src: m.posterUrl,
            width: posterW,
            height: posterH,
            style: { width: '100%', height: '100%', objectFit: 'cover' }
          })
        : h(
            'div',
            {
              style: {
                display: 'flex',
                width: '100%',
                height: '100%',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '10px',
                color: '#f5f2eb',
                fontSize: '16px',
                textAlign: 'center'
              }
            },
            m.title
          ),
      h(
        'div',
        {
          style: {
            display: 'flex',
            position: 'absolute',
            top: '8px',
            left: '8px',
            padding: '3px 8px',
            borderRadius: '6px',
            backgroundColor: th.accent,
            color: themeKey === 'white' || themeKey === 'retro' ? '#ffffff' : '#0b0c10',
            fontSize: '14px',
            fontWeight: 700
          }
        },
        String(idx + 1).padStart(2, '0')
      )
    );

  const topRow = isTwoRows ? movies.slice(0, 5) : movies;
  const bottomRow = isTwoRows ? movies.slice(5, 10) : [];

  const tree = h(
    'div',
    {
      style: {
        display: 'flex',
        flexDirection: 'column',
        width: '1200px',
        height: '630px',
        backgroundColor: th.bg,
        padding: '28px 42px',
        fontFamily: fontData ? '"Noto Sans JP", sans-serif' : 'sans-serif',
        justifyContent: 'space-between'
      }
    },
    // Header
    h(
      'div',
      {
        style: {
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          borderBottom: `2px solid ${th.border}`,
          paddingBottom: '12px'
        }
      },
      h(
        'div',
        { style: { display: 'flex', flexDirection: 'column' } },
        h(
          'div',
          { style: { display: 'flex', fontSize: '15px', color: th.accent, letterSpacing: '0.12em' } },
          'MY LIFE-CHANGING WORKS'
        ),
        h(
          'div',
          { style: { display: 'flex', fontSize: '36px', fontWeight: 700, color: th.text, marginTop: '2px' } },
          title
        )
      ),
      h(
        'div',
        { style: { display: 'flex', flexDirection: 'column', alignItems: 'flex-end' } },
        handle
          ? h('div', { style: { display: 'flex', fontSize: '18px', color: th.sub } }, `by ${handle}`)
          : null,
        h('div', { style: { display: 'flex', fontSize: '18px', color: th.accent, marginTop: '2px' } }, '#人生が変わった映像作品')
      )
    ),
    // Posters Area
    count > 0
      ? h(
          'div',
          {
            style: {
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '14px',
              flex: 1
            }
          },
          h(
            'div',
            { style: { display: 'flex', flexDirection: 'row', gap: isTwoRows ? '16px' : '22px', alignItems: 'center', justifyContent: 'center' } },
            ...topRow.map((m, i) => renderPoster(m, i))
          ),
          bottomRow.length > 0
            ? h(
                'div',
                { style: { display: 'flex', flexDirection: 'row', gap: '16px', alignItems: 'center', justifyContent: 'center' } },
                ...bottomRow.map((m, i) => renderPoster(m, i + 5))
              )
            : null
        )
      : h(
          'div',
          {
            style: {
              display: 'flex',
              flex: 1,
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '28px',
              color: th.sub
            }
          },
          '世界が変わった映像作品を公式ポスターでシェアしよう'
        ),
    // Footer
    h(
      'div',
      {
        style: {
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: '14px',
          color: th.sub
        }
      },
      h('div', { style: { display: 'flex' } }, 'Data & Posters by TMDB'),
      h('div', { style: { display: 'flex', color: th.accent } }, '人生が変わった映像作品メーカー')
    )
  );

  return new ImageResponse(tree, {
    width: 1200,
    height: 630,
    headers: {
      'Cache-Control': 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400'
    },
    fonts: fontData
      ? [{ name: 'Noto Sans JP', data: fontData, style: 'normal', weight: 700 }]
      : []
  });
}
