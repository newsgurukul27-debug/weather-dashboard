// Run in an isolated Playwright context. Local and deployed builds use the same checks.
async function checkDashboard(browser, baseURL, prepare = async () => {}) {
  const ctx = await browser.newContext({viewport:{width:1280,height:900}})
  const passed = []
  const errors = []
  function check(value, label) {
    if (!value) throw Error(label + ' failed after ' + passed.join(', '))
  }
  function equal(actual, expected, label) {
    check(JSON.stringify(actual) === JSON.stringify(expected), label + ' got ' + JSON.stringify(actual))
  }
  try {
    const p = await ctx.newPage()
    p.setDefaultTimeout(6000)
    p.on('pageerror', error => errors.push(error.message))
    await prepare(p)
    // Never load external recordings. Record the API calls made by the actual controls.
    await p.route('**/api/audius?track=*', route => route.fulfill({status:204}))
    await p.route('https://www.youtube.com/iframe_api', route => route.fulfill({
      contentType:'application/javascript',
      body:`window.YT = {
        PlayerState:{ENDED:0, PLAYING:1},
        Player:class {
          constructor(host, {videoId, events}) {
            const frame = document.createElement('iframe')
            host.replaceWith(frame)
            this.destroy = () => frame.remove()
            this.playVideo = () => playback.push('play ' + videoId)
            this.pauseVideo = () => playback.push('pause ' + videoId)
            window.finish = () => events.onStateChange({target:this,data:0})
            events.onReady({target:this})
          }
        }
      }
      window.onYouTubeIframeAPIReady()`
    }))
    await p.addInitScript(() => {
      Object.defineProperty(navigator, 'geolocation', {value:null})
      window.playback = []
      window.queries = []
      const audio = HTMLMediaElement.prototype
      Object.defineProperty(audio, 'paused', {get() { return !this.running }})
      audio.play = async function() { this.running = true; this.onplay() }
      audio.pause = function() { this.running = false; this.onpause() }
      const range = Array.from({length:24}, (_, i) => i+1)
      const forecast = {timezone:'Asia/Kolkata',
        current:{time:0, temperature_2m:24, relative_humidity_2m:50, wind_speed_10m:10,
          weather_code:0, is_day:1, visibility:10000},
        hourly:{time:range, temperature_2m:range, weather_code:range.map(() => 0), is_day:range},
        daily:{time:range, weather_code:range.map(() => 0), temperature_2m_min:range, temperature_2m_max:range}}
      window.fetch = async (url, options) => {
        const {hostname, pathname, searchParams} = new URL(url, location.href)
        if (hostname === 'api.open-meteo.com') return Response.json(forecast)
        if (hostname === 'geocoding-api.open-meteo.com') return Response.json({results:[]})
        const query = searchParams.get('q')
        const token = searchParams.get('pageToken')
        const audius = pathname === '/api/audius'
        queries.push([pathname, ...searchParams])
        if (audius && (query.startsWith('fallback') || query === 'slow fallback')) {
          return Response.json({items:[]})
        }
        if (query === 'quota' || query === 'fallback quota') return Response.json({error:'quota'}, {status:429})
        if (query === 'nothing' || query === 'fallback empty') return Response.json({items:[]})
        if (query === 'fallback offline') throw new TypeError('Network unavailable')
        const names = token ? ['B','A'] : query === 'short page' ? ['C','D'] : ['Z','G','F','E','C','D']
        const items = names.map(name => ({
          source:audius ? 'audius:' + name : name + '0000000000',
          title:name + ' ' + query, by:(audius ? 'Artist ' : 'Channel ') + name, streamable:true
        }))
        // Deliberately ignore abort so a stale success or failure reaches the app.
        if ((!audius && query.startsWith('slow')) || (token && query === 'fallback')) {
          window.oldSignal = options.signal
          return new Promise(resolve => {
            window.release = () => resolve(query === 'slow error'
              ? Response.json({error:'quota'}, {status:429}) : Response.json({items}))
          })
        }
        return Response.json({items, nextPageToken:token ? '' : 'next+page='})
      }
    })
    await p.goto(baseURL)
    const box = p.locator('#query')
    const titles = () => p.locator('#results .row b').evaluateAll(rows => rows.map(r => r.firstChild.nodeValue))
    const submit = async q => {
      await box.fill(q)
      await box.press('Enter')
    }
    const lastRequest = () => p.evaluate(() => queries.at(-1))
    const source = p.locator('#provider')
    equal(await source.inputValue(), 'youtube', 'default source')
    for (const [label, q] of [
      ['normal', 'Indian classical dance'], ['Gujarati', 'ગુજરાતી ગરબા'],
      ['Hindi', 'हिंदी कविता'], ['special', '  C++   & 50% #? / = 🎧  ']
    ]) {
      await submit(q)
      equal(await lastRequest(), ['/api/search',['q',q]], label + ' parameters')
      equal(await titles(), ['Z','G','F','E','C','D'].map(c => c + ' ' + q), label + ' order')
      passed.push(label)
    }
    const before = await p.evaluate(() => queries.length)
    await box.fill('edited')
    equal(await titles(), [], 'old rows during edit')
    check(await p.locator('#more').isHidden(), 'stale pagination')
    for (const q of ['', '   ', 'x'.repeat(181)]) {
      await submit(q)
      equal(await titles(), [], 'empty or invalid results')
    }
    equal(await p.evaluate(() => queries.length), before, 'invalid request count')
    passed.push('edits and empty input')
    for (const delayed of ['slow success','slow error']) {
      await submit(delayed)
      await box.fill('latest')
      check(await p.evaluate(() => oldSignal.aborted), 'abort on edit')
      await box.press('Enter')
      await p.evaluate(() => release())
      equal((await titles())[0], 'Z latest', 'stale reply')
      check(await p.locator('#results p').count() === 0, 'stale message')
    }
    passed.push('two quick searches and late errors')
    await submit('short page')
    await p.click('#more')
    equal(await lastRequest(), ['/api/search',['q','short page'],['pageToken','next+page=']], 'pagination')
    equal(await titles(), ['B short page','A short page'], 'short second page')
    await p.click('#more')
    equal(await titles(), ['C short page','D short page'], 'back to first page')
    passed.push('pagination')
    for (const [q, message] of [['nothing','No results'], ['quota','Search quota used up']]) {
      await submit(q)
      equal(await titles(), [], q)
      check((await p.innerText('#results')).includes(message), message)
      passed.push(message)
    }
    await p.click('#changeLocation')
    const original = '  city + गीत  '
    await p.fill('.locationBox input', original)
    await p.click('.locationBox button')
    await p.click('.matches button')
    equal(await lastRequest(), ['/api/search',['q',original]], 'location shortcut')
    passed.push('location shortcut')
    await submit('demo')
    await p.locator('[aria-label="Save to city"]').first().click()
    await p.locator('#dialogForm button').first().click()
    await p.reload()
    await p.locator('#cities .open').first().click()
    equal(await titles(), ['Z demo'], 'saved playlist after reload')
    passed.push('saved playlist')
    await submit('demo')
    await p.locator('#results .open').first().click()
    await p.click('#dialogForm .primary')
    await p.waitForFunction(() => playback.length > 0)
    equal(await p.evaluate(() => playback.at(-1)), 'play Z0000000000', 'play')
    await p.locator('[aria-label="Add to Upcoming"]').nth(1).click()
    await p.click('#dialogForm .primary')
    equal(await p.locator('#strip .entry').count(), 1, 'queue addition')
    await p.evaluate(() => finish())
    equal(await p.evaluate(() => playback.at(-1)), 'play G0000000000', 'queue advance')
    equal(await p.locator('#strip .entry').count(), 0, 'queue removal')
    passed.push('play and queue')
    await p.keyboard.press('Escape')
    equal(await p.evaluate(() => playback.at(-1)), 'pause G0000000000', 'pause')
    check(await p.locator('#forecast').isVisible() && await p.locator('#days .day').count() === 7, 'forecast')
    await p.keyboard.press('Escape')
    check(await box.isVisible() && await p.locator('#playerCard').isVisible(), 'return to search')
    passed.push('Esc')
    for (const width of [390,320]) {
      await p.setViewportSize({width,height:844})
      await submit('ગુજરાતી '.repeat(20))
      await p.evaluate(() => document.fonts.ready)
      const frame = await p.locator('#embed iframe').boundingBox()
      const list = await p.locator('#locations').boundingBox()
      check(frame.width >= 200 && frame.height >= 200 && frame.y >= list.y + list.height, 'inline frame')
      check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'mobile overflow')
      for (const selector of ['#provider', '#query', '#submit', '#results .open', '#close']) {
        const rect = await p.locator(selector).first().boundingBox()
        check(rect && rect.width > 0 && rect.x >= 0 && rect.x + rect.width <= width, selector + ' width')
      }
      passed.push('mobile ' + width)
    }
    await p.click('#close')
    check(await p.locator('#playerCard').isHidden(), 'close')
    await submit('slow source switch')
    await source.selectOption('audius')
    check(await p.evaluate(() => oldSignal.aborted), 'abort on source change')
    await p.evaluate(() => release())
    equal(await lastRequest(), ['/api/audius',['q','slow source switch']], 'same text after switch')
    equal(await p.locator('#results .row small').first().innerText(), 'Artist Z', 'Audius result')
    equal(await p.innerText('#searchSource'), 'Audius · slow source switch', 'source label')
    passed.push('switch source during search')
    await submit('slow fallback')
    await submit('fallback')
    await p.evaluate(() => release())
    equal((await titles())[0], 'Z fallback', 'late fallback response')
    equal(await p.evaluate(() => queries.slice(-2)), [
      ['/api/audius',['q','fallback']], ['/api/search',['q','fallback']]
    ], 'empty Audius fallback')
    await p.click('#more')
    equal(await lastRequest(), ['/api/search',['q','fallback'],['pageToken','next+page=']], 'fallback next page')
    await submit('new search')
    await p.evaluate(() => release())
    equal((await titles())[0], 'Z new search', 'late next page')
    equal((await titles()).length, 6, 'latest search length')
    passed.push('late fallback and page responses')
    for (const [q, message] of [['fallback quota','Search quota used up'], ['fallback empty','No results'],
                                ['fallback offline','Could not connect']]) {
      await submit(q)
      equal(await lastRequest(), ['/api/search',['q',q]], 'YouTube fallback')
      check((await p.innerText('#searchSource')).startsWith('YouTube'), 'fallback source for ' + q)
      check((await p.innerText('#results')).includes(message), q)
      equal(await titles(), [], 'stale rows after ' + q)
      passed.push(q)
    }
    await submit('મેઘ  & rain')
    equal(await lastRequest(), ['/api/audius',['q','મેઘ  & rain']], 'Audius query')
    await p.locator('#results .open').first().click()
    equal(await p.innerText('#artist'), 'Artist Z', 'artist')
    equal(await p.getAttribute('#playPause','aria-label'), 'Pause', 'audio play')
    await p.click('#playPause')
    equal(await p.getAttribute('#playPause','aria-label'), 'Play', 'audio pause')
    await p.click('#playPause')
    await p.locator('[aria-label="Add to Upcoming"]').nth(1).click()
    await p.click('#next')
    equal(await p.innerText('#artist'), 'Artist G', 'audio next')
    await p.keyboard.press('Escape')
    check(await p.locator('audio').evaluate(el => el.paused), 'audio Esc')
    passed.push('Audius fallback, playback controls and Esc')
    equal(errors, [], 'uncaught browser errors')
    return passed
  } finally {
    await ctx.close()
  }
}

// Optional production smoke test. Read metadata only and compare rendered rows to the wire response.
async function checkLiveSearch(browser, baseURL) {
  const ctx = await browser.newContext({viewport:{width:390,height:844}})
  const report = []
  const errors = []
  try {
    const p = await ctx.newPage()
    p.on('pageerror', error => errors.push(error.message))
    await p.addInitScript(() => Object.defineProperty(navigator, 'geolocation', {value:null}))
    await p.goto(baseURL)
    const box = p.locator('#query')
    if (await p.inputValue('#provider') !== 'youtube') throw Error('Unexpected default search source')
    for (const q of ['Tum Hi Ho Arijit Singh', 'ગુજરાતી ગરબા', 'हिंदी गाने', '  R&B   + jazz #1  ']) {
      await box.fill(q)
      if (await p.locator('#results .row').count()) throw Error('Previous results still visible')
      const [response] = await Promise.all([
        p.waitForResponse(r => new URL(r.url()).pathname === '/api/search', {timeout:15000}),
        box.press('Enter')
      ])
      const params = new URL(response.url()).searchParams
      if (params.size !== 1 || params.get('q') !== q) throw Error('Request changed for ' + q)
      if (!response.ok()) throw Error('Search returned HTTP ' + response.status() + ' for ' + q)
      const {items} = await response.json()
      if (!items.length) throw Error('No matches for ' + q)
      await p.waitForFunction(() => !document.querySelector('#results p'), null, {timeout:5000})
      const ordered = await p.evaluate(items => {
        const rows = Array.from(document.querySelectorAll('#results .row b'))
        const decoder = document.createElement('textarea')
        return rows.length === items.length && items.every(({title,by}, i) => {
          decoder.innerHTML = title.replaceAll('<','&lt;')
          return rows[i].firstChild.nodeValue === decoder.value && rows[i].querySelector('small').textContent === by
        })
      }, items)
      if (!ordered) throw Error('List differs from API order for ' + q)
      if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw Error('Mobile overflow')
      report.push({query:q, count:items.length, first:items[0].title})
    }
    if (errors.length) throw Error(errors.join('\n'))
    return report
  } finally {
    await ctx.close()
  }
}

module.exports = checkDashboard
module.exports.live = checkLiveSearch
if (require.main === module) {
  const {chromium} = require('playwright')
  chromium.launch().then(async browser => {
    try {
      const url = process.argv[2] || 'http://localhost:3000/'
      console.log(await checkDashboard(browser, url))
      if (process.argv.includes('--live')) console.log(await checkLiveSearch(browser, url))
    } finally {
      await browser.close()
    }
  }).catch(error => { console.error(error); process.exitCode = 1 })
}
