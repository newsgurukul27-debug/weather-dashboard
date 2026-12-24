// Vercel Node function. Only return the fields the dashboard displays.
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
    part:'snippet', type:'video', videoCategoryId:'10', videoEmbeddable:'true',
    maxResults:'6', q:q.trim(), fields:'nextPageToken,items(id/videoId,snippet(title,channelTitle))'
  })
  if (pageToken) params.set('pageToken', pageToken)
  try {
    const response = await fetch('https://www.googleapis.com/youtube/v3/search?' + params, {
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
    res.setHeader('Vercel-CDN-Cache-Control', 'public, max-age=300')
    return res.status(200).json({items, nextPageToken:result.nextPageToken || ''})
  } catch {
    return res.status(502).json({error:'upstream'})
  }
}
