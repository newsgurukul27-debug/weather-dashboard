// Keep manual selections across visits, but keep browser coordinates in memory only.
const bengaluru = {label: 'Bengaluru, India', latitude: 12.9716, longitude: 77.5946}
const refreshInterval = 15 * 60 * 1000
let weatherPlace
let report
let updatedAt
let forecastRequest
let locationVersion = 0
let refreshTimer
let nextRefresh = Infinity

const skyCodes = new Map()
function registerCodes(codes, description, symbol) {
  for (const code of codes) skyCodes.set(code, {description, symbol})
}
registerCodes([0], 'Clear sky', 'Sunny')
registerCodes([1], 'Mainly clear', 'Sunny')
registerCodes([2], 'Partly cloudy', 'Partly cloudy')
registerCodes([3], 'Overcast', 'Cloudy')
registerCodes([45,48], 'Fog', 'Fog')
registerCodes([51,53,55], 'Drizzle', 'Rain')
registerCodes([56,57], 'Freezing drizzle', 'Rain')
registerCodes([61], 'Light rain', 'Rain')
registerCodes([63], 'Rain', 'Rain')
registerCodes([65], 'Heavy rain', 'Rain')
registerCodes([66,67], 'Freezing rain', 'Rain')
registerCodes([71,73,75,77], 'Snow', 'Snow')
registerCodes([80,81,82], 'Rain showers', 'Rain')
registerCodes([85,86], 'Snow showers', 'Snow')
registerCodes([95], 'Thunderstorm', 'Storm')
registerCodes([96,99], 'Thunderstorm with hail', 'Storm')

function skyIcon(code, daylight) {
  const {description, symbol} = skyCodes.get(code)
  const img = weather(symbol, daylight !== 0)
  img.setAttribute('aria-label', description)
  img.title = description
  return img
}

function degree(temp) {
  return Math.round(data.unit === 'F' ? temp * 1.8 + 32 : temp) + '°'
}

function localTime(seconds, options) {
  return new Date(seconds * 1000).toLocaleString('en-US', {...options, timeZone: report.timezone})
}

function drawWeather() {
  $('conditions').hidden = $('hourly').hidden = !report
  $('days').replaceChildren()
  $('hours').replaceChildren()
  if (!report) return
  const {current, hourly, daily} = report
  const date = localTime(current.time, {weekday:'long', month:'long', day:'numeric'})
  const time = localTime(updatedAt, {hour:'numeric', minute:'2-digit', timeZoneName:'short'})
  $('weatherStatus').textContent = date + ' · Updated ' + time
  $('temp').textContent = degree(current.temperature_2m)
  $('condition').textContent = skyCodes.get(current.weather_code).description
  $('range').textContent = 'H ' + degree(daily.temperature_2m_max[0]) + ' · L ' + degree(daily.temperature_2m_min[0])
  $('wind').replaceChildren(icon('wind'), current.wind_speed_10m + ' km/h')
  $('humidity').replaceChildren(icon('drop'), current.relative_humidity_2m + '%')
  $('visibility').hidden = !Number.isFinite(current.visibility)
  if (!$('visibility').hidden) {
    $('visibility').replaceChildren(icon('eye'), Number((current.visibility / 1000).toFixed(1)) + ' km')
  }
  const start = hourly.time.findIndex(t => t > current.time)
  const now = el('div', '', 'tile')
  now.append('Now', skyIcon(current.weather_code, current.is_day), el('strong',degree(current.temperature_2m)))
  $('hours').append(now)
  for (let i = start; i < start + 23; i++) {
    const tile = el('div', '', 'tile')
    tile.append(localTime(hourly.time[i], {hour:'numeric'}),
      skyIcon(hourly.weather_code[i], hourly.is_day[i]), el('strong', degree(hourly.temperature_2m[i])))
    $('hours').append(tile)
  }
  for (let i = 0; i < 7; i++) {
    const row = el('div', '', 'day')
    const weekday = localTime(daily.time[i] + 43200, {weekday:'long'})
    const code = daily.weather_code[i]
    const condition = el('div', '', 'daySky')
    condition.append(skyIcon(code, 1), skyCodes.get(code).description)
    row.append(el('b',i ? weekday : 'Today'), condition,
      el('span',degree(daily.temperature_2m_min[i]) + ' / ' + degree(daily.temperature_2m_max[i])))
    $('days').append(row)
  }
}

async function requestJSON(url, controller) {
  const timeout = setTimeout(() => controller.abort(), 15000)
  try {
    const response = await fetch(url, {signal:controller.signal, cache:'no-store'})
    if (!response.ok) throw Error('Request failed')
    return await response.json()
  } finally {
    clearTimeout(timeout)
  }
}

function completeForecast({current, hourly, daily, timezone}) {
  if (!timezone || !current || !hourly || !daily) return false
  const start = hourly.time.findIndex(t => t > current.time)
  if (start < 0 || !skyCodes.has(current.weather_code)) return false
  if (![current.time, current.temperature_2m, current.relative_humidity_2m,
        current.wind_speed_10m, current.is_day].every(Number.isFinite)) return false
  for (let i = start; i < start + 23; i++) {
    if (!skyCodes.has(hourly.weather_code[i]) ||
        ![hourly.time[i], hourly.temperature_2m[i], hourly.is_day[i]].every(Number.isFinite)) return false
  }
  for (let i = 0; i < 7; i++) {
    if (!skyCodes.has(daily.weather_code[i]) ||
        ![daily.time[i], daily.temperature_2m_min[i], daily.temperature_2m_max[i]].every(Number.isFinite)) return false
  }
  return true
}

async function loadWeather() {
  clearTimeout(refreshTimer)
  nextRefresh = Infinity
  forecastRequest?.abort()
  const request = new AbortController()
  forecastRequest = request
  $('retry').hidden = true
  if (!report) $('weatherStatus').textContent = 'Loading weather…'
  const params = new URLSearchParams({
    latitude: weatherPlace.latitude, longitude: weatherPlace.longitude,
    current:'temperature_2m,weather_code,relative_humidity_2m,wind_speed_10m,visibility,is_day',
    hourly:'temperature_2m,weather_code,is_day',
    daily:'weather_code,temperature_2m_max,temperature_2m_min',
    timezone:'auto', forecast_days:'7', timeformat:'unixtime'
  })
  try {
    const payload = await requestJSON('https://api.open-meteo.com/v1/forecast?' + params, request)
    if (forecastRequest !== request) return
    if (!completeForecast(payload)) throw Error('Incomplete forecast')
    report = payload
    updatedAt = Date.now() / 1000
    drawWeather()
  } catch {
    if (forecastRequest !== request) return
    report = null
    drawWeather()
    $('weatherStatus').textContent = 'Weather unavailable. Check your connection or choose another location.'
    $('retry').hidden = false
  } finally {
    if (forecastRequest === request) {
      nextRefresh = Date.now() + refreshInterval
      refreshTimer = setTimeout(loadWeather, refreshInterval)
    }
  }
}

function chooseLocation(place, remember) {
  locationVersion++
  if (remember) {
    data.manualLocation = place
    save()
  }
  weatherPlace = place
  report = null
  $('place').textContent = place.label
  $('hours').scrollLeft = 0
  drawWeather()
  loadWeather()
}

function locate() {
  const version = ++locationVersion
  delete data.manualLocation
  save()
  $('place').textContent = 'Finding location…'
  $('weatherStatus').textContent = 'Allow location access or use Bengaluru.'
  $('retry').hidden = true
  clearTimeout(refreshTimer)
  nextRefresh = Infinity
  const previous = forecastRequest
  forecastRequest = null
  previous?.abort()
  report = null
  drawWeather()
  const fallback = () => {
    if (version === locationVersion) chooseLocation(bengaluru, false)
  }
  if (!navigator.geolocation) return fallback()
  navigator.geolocation.getCurrentPosition(({coords}) => {
    if (version !== locationVersion) return
    chooseLocation({label:'Current location', latitude:coords.latitude.toFixed(3),
      longitude:coords.longitude.toFixed(3)}, false)
  }, fallback, {maximumAge:300000,timeout:10000})
}

function locationPicker() {
  const input = el('input')
  input.type = 'search'
  input.placeholder = 'City or town'
  input.setAttribute('aria-label', 'Weather location')
  input.required = true
  input.minLength = 2
  input.maxLength = 100
  const matches = el('div', '', 'matches')
  matches.setAttribute('role', 'status')
  const submit = el('button', 'Find', 'primary')
  const box = el('div', '', 'locationBox')
  box.append(input, submit)
  modal('Change location', box, matches, button('Use my location', () => {
    dialog.close()
    locate()
  }))
  input.focus()
  let pending
  input.oninput = () => {
    pending?.abort()
    matches.replaceChildren()
  }
  form.onsubmit = async event => {
    event.preventDefault()
    pending?.abort()
    const controller = new AbortController()
    pending = controller
    const name = input.value.trim()
    if (name.length < 2) {
      matches.textContent = 'Enter at least two letters.'
      return
    }
    matches.textContent = 'Looking up cities…'
    const params = new URLSearchParams({name, count:6, language:'en', format:'json'})
    try {
      const response = await requestJSON('https://geocoding-api.open-meteo.com/v1/search?' + params, controller)
      if (controller !== pending || controller.signal.aborted) return
      matches.replaceChildren()
      for (const place of response.results || []) {
        const label = [...new Set([place.name, place.admin1, place.country].filter(Boolean))].join(', ')
        matches.append(button(label, () => {
          dialog.close()
          chooseLocation({label, latitude:place.latitude, longitude:place.longitude}, true)
        }))
      }
      if (!matches.children.length) {
        matches.textContent = 'No cities found. Looking for a song or artist?'
        matches.append(button('Search with ' + $('provider').selectedOptions[0].textContent, () => {
          dialog.close()
          if (forecast) restore()
          $('query').value = input.value
          searchControls()
          search()
        }))
      }
    } catch {
      if (controller === pending && input.value.trim() === name) {
        matches.textContent = 'City lookup failed. Check your connection and try again.'
      }
    }
  }
}

function startWeather() {
  $('changeLocation').onclick = locationPicker
  $('retry').onclick = loadWeather
  $('showWeek').onclick = () => toggleForecast(true)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Date.now() >= nextRefresh) loadWeather()
  })
  if (data.manualLocation) chooseLocation(data.manualLocation, false)
  else locate()
}
