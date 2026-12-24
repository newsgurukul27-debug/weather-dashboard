// Share successful pages across requests on a warm instance and at Vercel's edge.
const cache = new Map()
const lifetime = 300
const maxPages = 128

function sendPage(res, page, seconds) {
  res.setHeader('Vercel-CDN-Cache-Control', 'public, max-age=' + seconds)
  return res.status(200).json(page)
}

module.exports = async function search(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).json({error:'method'})
  }
  if (req.headers['sec-fetch-site'] === 'cross-site') {
    return res.status(403).json({error:'forbidden'})
  }

  const {q, pageToken = ''} = req.query
  if (typeof q !== 'string' || !q.trim() || q.length > 180 ||
      typeof pageToken !== 'string' || pageToken.length > 1024) {
    return res.status(400).json({error:'query'})
  }
  const key = process.env.YOUTUBE_API_KEY?.trim()
  if (!key) return res.status(503).json({error:'configuration'})

  const params = new URLSearchParams({
    part:'snippet', type:'video', order:'relevance', regionCode:'IN', videoEmbeddable:'true',
    maxResults:'6', q, fields:'nextPageToken,items(id/videoId,snippet(title,channelTitle))'
  })
  if (pageToken) params.set('pageToken', pageToken)
  // Key by the exact encoded request, including whitespace and the page token.
  const cacheKey = params.toString()
  const cached = cache.get(cacheKey)
  if (cached && cached.expires > Date.now()) {
    return sendPage(res, cached.page, Math.floor((cached.expires - Date.now()) / 1000))
  }
  cache.delete(cacheKey)
  try {
    const response = await fetch('https://www.googleapis.com/youtube/v3/search?' + cacheKey, {
      headers: {'X-Goog-Api-Key':key},
      redirect:'error',
      signal:AbortSignal.timeout(9000)
    })
    const result = await response.json()
    if (!response.ok) {
      // Provider errors can contain request details. Keep them off the client.
      const reason = JSON.stringify(result.error)
      if (response.status === 429 || /quota|dailyLimit|rateLimit/i.test(reason)) {
        return res.status(429).json({error:'quota'})
      }
      if (/API_KEY_INVALID|keyInvalid|key not valid|invalid key/i.test(reason) ||
          [401,403].includes(response.status)) {
        return res.status(503).json({error:'configuration'})
      }
      return res.status(502).json({error:'upstream'})
    }
    const items = result.items.filter(item => /^[\w-]{11}$/.test(item.id?.videoId)).map(item => ({
      source:item.id.videoId,
      title:item.snippet.title,
      by:item.snippet.channelTitle
    }))
    const page = {items, nextPageToken:result.nextPageToken || ''}
    if (cache.size >= maxPages) cache.delete(cache.keys().next().value)
    cache.set(cacheKey, {page, expires:Date.now() + lifetime * 1000})
    return sendPage(res, page, lifetime)
  } catch {
    return res.status(502).json({error:'upstream'})
  }
}
