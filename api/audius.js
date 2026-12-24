const api = 'https://api.audius.co/v1/tracks'
const app = 'WeatherDashboard'

function canStream(track) {
  const license = (track.license || '').trim()
  return /^(CC0( 1\.0( Universal)?)?|Public Domain( Dedication)?|https:\/\/creativecommons\.org\/publicdomain\/zero\/1\.0\/?)$/i.test(license)
    && track.is_streamable === true && !track.is_stream_gated && track.access?.stream !== false
    && !track.is_delete && track.is_available !== false
}

async function metadata(url) {
  const response = await fetch(url, {signal:AbortSignal.timeout(9000)})
  if (!response.ok) throw Error('Audius request failed')
  const result = await response.json()
  return result.data
}

module.exports = async function audius(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).json({error:'method'})
  }
  const {track, q, pageToken = '0'} = req.query
  try {
    if (track !== undefined) {
      if (typeof track !== 'string' || !/^[a-z0-9]{1,32}$/i.test(track)) {
        return res.status(400).json({error:'query'})
      }
      // Saved entries can outlive a license or access change.
      const info = await metadata(api + '/' + track + '?app_name=' + app)
      if (info?.id !== track || !canStream(info)) {
        return res.status(403).json({error:'local_file_required'})
      }
      return res.redirect(302, api + '/' + track + '/stream?app_name=' + app)
    }
    if (typeof q !== 'string' || !q.trim() || q.length > 180 ||
        typeof pageToken !== 'string' || !/^\d{1,5}$/.test(pageToken)) {
      return res.status(400).json({error:'query'})
    }
    const params = new URLSearchParams({query:q.trim(), offset:pageToken, limit:'7', app_name:app})
    const tracks = await metadata(api + '/search?' + params)
    const items = tracks.slice(0,6).map(track => ({
      source:'audius:' + track.id,
      title:track.title,
      by:track.user.name || track.user.handle,
      streamable:canStream(track)
    }))
    res.setHeader('Vercel-CDN-Cache-Control', 'public, max-age=300')
    return res.status(200).json({items, nextPageToken:tracks.length > 6 ? String(Number(pageToken)+6) : ''})
  } catch {
    return res.status(502).json({error:'upstream'})
  }
}
