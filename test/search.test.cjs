const test = require('node:test')
const assert = require('node:assert/strict')
const {randomUUID} = require('node:crypto')
const youtube = require('../api/search')
const audius = require('../api/audius')

// Run the real handlers with a fake upstream. No account or network needed.
function upstream(t, reply) {
  const key = process.env.YOUTUBE_API_KEY
  process.env.YOUTUBE_API_KEY = randomUUID()
  t.after(() => {
    if (key === undefined) delete process.env.YOUTUBE_API_KEY
    else process.env.YOUTUBE_API_KEY = key
  })
  const calls = []
  t.mock.method(global, 'fetch', async (url, options) => {
    calls.push(new URL(url))
    return reply(calls.length, options)
  })
  return calls
}

async function request(query, handler = youtube) {
  const headers = {}
  const res = {
    setHeader(name, value) { headers[name] = value },
    status(code) { this.code = code; return this },
    json(body) { return {code:this.code, headers, body} }
  }
  return handler({method:'GET', headers:{}, query}, res)
}

function page(n) {
  const items = ['z','a','m'].map(letter => ({
    id:{videoId:letter + '0000000000'},
    snippet:{title:letter + n, channelTitle:'Channel'}
  }))
  return Response.json({items, nextPageToken:'next+page='})
}

for (const [language, q] of [
  ['normal', 'Indian classical dance'],
  ['Gujarati', 'ગુજરાતી ગરબા'],
  ['Hindi', 'हिंदी कविता'],
  ['special characters and spaces', '  A+B   & C#? / 50% = 🎧  ']
]) {
  test('YouTube forwards exact text and preserves API order — ' + language, async t => {
    const calls = upstream(t, page)
    const {code, body} = await request({q})
    assert.equal(code, 200)
    assert.equal(calls.length, 1)
    assert.equal(calls[0].origin + calls[0].pathname, 'https://www.googleapis.com/youtube/v3/search')
    const params = calls[0].searchParams
    assert.equal(params.size, 8)
    assert.deepEqual(Object.fromEntries(params), {
      part:'snippet', type:'video', order:'relevance', regionCode:'IN', videoEmbeddable:'true',
      maxResults:'6', q, fields:'nextPageToken,items(id/videoId,snippet(title,channelTitle))'
    })
    assert.deepEqual(body.items.map(i => i.title), ['z1','a1','m1'])
  })
}

test('cache separates full queries and page tokens, reuses exact hits and expires', async t => {
  t.mock.timers.enable({apis:['Date'], now:Date.now()})
  const calls = upstream(t, page)
  const first = {q:'એક બે'}
  const next = {...first, pageToken:'next+page='}
  const variants = [first, {q:'એક  બે'}, {q:' એક બે '}, {q:'એક+બે'}, {q:'એક બે ત્રણ'}, next]
  for (const [index, query] of variants.entries()) {
    const {body} = await request(query)
    assert.equal(body.items[0].title, 'z' + (index+1))
    assert.equal(calls[index].searchParams.get('q'), query.q)
    assert.equal(calls[index].searchParams.get('pageToken'), query.pageToken ?? null)
  }
  assert.equal((await request(first)).body.items[0].title, 'z1')
  assert.equal((await request(next)).body.items[0].title, 'z6')
  assert.equal(calls.length, 6)
  t.mock.timers.tick(300001)
  assert.equal((await request(first)).body.items[0].title, 'z7')
})

test('empty, repeated or invalid query parameters never reach either provider', async t => {
  const calls = upstream(t, page)
  for (const handler of [youtube, audius]) {
    for (const q of ['', '   ', undefined, ['one','two'], 'x'.repeat(181)]) {
      assert.equal((await request({q}, handler)).code, 400)
    }
  }
  assert.equal(calls.length, 0)
})

test('quota errors return 429, are never cached and differ from no matches', async t => {
  const calls = upstream(t, n => n === 1
    ? Response.json({error:{errors:[{reason:'quotaExceeded'}]}}, {status:403})
    : Response.json({items:[]}))
  const query = {q:'no matching result'}
  const failed = await request(query)
  assert.equal(failed.code, 429)
  assert.deepEqual(failed.body, {error:'quota'})
  assert.equal(failed.headers['Cache-Control'], 'no-store')
  assert.equal(failed.headers['Vercel-CDN-Cache-Control'], undefined)
  const empty = await request(query)
  assert.equal(empty.code, 200)
  assert.deepEqual(empty.body, {items:[], nextPageToken:''})
  assert.equal(calls.length, 2)
})

test('Audius receives the same unmodified text and returns artists in API order', async t => {
  const q = '  हवा + ગુજરાતી  & #1 '
  const calls = upstream(t, () => Response.json({
    data:['Z','A'].map(id => ({id, title:id, user:{name:'Artist ' + id}}))
  }))
  const {body} = await request({q}, audius)
  assert.equal(calls[0].searchParams.get('query'), q)
  assert.deepEqual(body.items.map(i => i.by), ['Artist Z','Artist A'])
})
