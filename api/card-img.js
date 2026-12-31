/**
 * Allowlisted HTTPS card-image proxy for WebGL texture loading (CORS-safe).
 * Enables hosts like images.ygoprodeck.com to render directly onto the
 * Three.js 3D holographic card slab with scanlines, rim glow, parallax,
 * attack lunge, and 180-degree flip-to-inspect.
 */

const ALLOWED_HOSTS = new Set([
  'images.ygoprodeck.com',
  'cards.scryfall.io',
  'images.pokemontcg.io',
  'assets.tcgdex.net',
]);

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const rawUrl = Array.isArray(req.query?.url) ? req.query.url[0] : req.query?.url;
  if (!rawUrl || typeof rawUrl !== 'string') {
    res.status(400).json({ error: 'Missing url query parameter' });
    return;
  }

  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    res.status(400).json({ error: 'Invalid url parameter' });
    return;
  }

  if (parsed.protocol !== 'https:' || !ALLOWED_HOSTS.has(parsed.hostname.toLowerCase())) {
    res.status(403).json({ error: 'Host not allowlisted' });
    return;
  }

  try {
    const upstream = await fetch(parsed.toString(), {
      method: req.method === 'HEAD' ? 'HEAD' : 'GET',
      headers: { Accept: 'image/*' },
      signal: AbortSignal.timeout(10000),
    });

    if (!upstream.ok) {
      res.status(upstream.status === 404 ? 404 : 502).json({
        error: `Upstream returned ${upstream.status}`,
      });
      return;
    }

    const contentType = (upstream.headers.get('content-type') || '').toLowerCase();
    if (!contentType.startsWith('image/')) {
      res.status(502).json({ error: 'Upstream response was not an image' });
      return;
    }

    res.setHeader('Content-Type', contentType || 'image/jpeg');
    res.setHeader(
      'Cache-Control',
      'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400',
    );

    if (req.method === 'HEAD') {
      res.status(200).end();
      return;
    }

    const buf = Buffer.from(await upstream.arrayBuffer());
    res.status(200).send(buf);
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Upstream fetch failed',
    });
  }
};
