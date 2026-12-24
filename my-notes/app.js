const $ = id => document.getElementById(id)
const paths = {
  play:'M6 4L20 12L6 20Z',
  pause:'M6 5H10V19H6ZM14 5H18V19H14Z',
  next:'M5 5L16 12L5 19ZM19 5V19',
  upload:'M12 16V3M6 9L12 3L18 9M4 16V21H20V16',
  pin:'M20 10C20 16 12 22 12 22S4 16 4 10A8 8 0 1 1 20 10ZM15 10A3 3 0 1 1 9 10A3 3 0 1 1 15 10Z',
  wind:'M2 8H12A3 3 0 1 0 9 5M2 12H19A3 3 0 1 0 16 9M4 16H13A3 3 0 1 1 10 19',
  drop:'M12 2C10 6 5 11 5 15A7 7 0 1 0 19 15C19 11 14 6 12 2Z',
  eye:'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12Z',
  bookmark:'M6 3H18V21L12 17L6 21Z',
  down:'M6 9L12 15L18 9', more:'M5 12H5.2M12 12H12.2M19 12H19.2',
  plus:'M12 5V19M5 12H19', x:'M6 6L18 18M18 6L6 18',
  sun:'M17 12A5 5 0 1 1 7 12A5 5 0 1 1 17 12ZM12 1V3M12 21V23M1 12H3M21 12H23M4 4L6 6M18 18L20 20M4 20L6 18M18 6L20 4',
  moon:'M21 14A9.5 9.5 0 0 1 10 3A9.5 9.5 0 1 0 21 14Z',
  search:'M18 10.5A7.5 7.5 0 1 1 3 10.5A7.5 7.5 0 1 1 18 10.5ZM16 16L21 21',
}
function icon(name,fill='none') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('viewBox','0 0 24 24')
  svg.setAttribute('aria-hidden','true')
  svg.innerHTML = '<path d="'+paths[name]+'" fill="'+fill+'" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="'+(name==='more'?3:1.75)+'"/>'
  return svg
}
document.querySelectorAll('[data-icon]').forEach(el=>el.prepend(icon(el.dataset.icon)))
function el(tag,text='',cls='') {
  const node = document.createElement(tag)
  node.textContent = text
  node.className = cls
  return node
}
function button(label,action,symbol) {
  const b = el('button',symbol?'':label)
  b.type = 'button'
  if (symbol) {
    b.append(icon(symbol))
    b.title = label
    b.setAttribute('aria-label',label)
  }
  b.onclick = action
  return b
}
const uid = () => crypto.randomUUID()
let timer
function notify(message) {
  clearTimeout(timer)
  $('status').textContent = message
  timer = setTimeout(()=>$('status').textContent='',5000)
}
function save() {
  try { localStorage.setItem(storage,JSON.stringify(data)) }
  catch { notify('Browser storage is full or disabled. Changes could not be saved.') }
}
const dialog=document.querySelector('dialog')
const form=$('dialogForm')
function modal(title,...items) {
  $('dialogTitle').textContent=title
  form.replaceChildren(...items)
  form.onsubmit=e=>e.preventDefault()
  dialog.showModal()
}
$('cancel').onclick=()=>dialog.close()
function promptBox(title,label,initial,done) {
  const input=el('input')
  input.placeholder=label
  input.setAttribute('aria-label',label)
  input.required=true
  input.maxLength=42
  input.value=initial
  const submit=el('button','Save','primary')
  modal(title,input,submit)
  form.onsubmit=e=>{
    e.preventDefault()
    if(!input.value.trim()) return
    dialog.close()
    done(input.value.trim())
  }
  input.focus()
}
const storage='weather-v1'
// Remove keys left by the previous browser-based search on this origin.
localStorage.removeItem('weather-api-key')
localStorage.removeItem('notes-api-key')
const cities = [
  ['New York','United States',40.7128,-74.006],
  ['London','United Kingdom',51.5074,-0.1278],
  ['Tokyo','Japan',35.6762,139.6503],
  ['Paris','France',48.8566,2.3522],
  ['Sydney','Australia',-33.8688,151.2093],
  ['Mumbai','India',19.076,72.8777],
  ['Kyoto','Japan',35.0116,135.7681],
  ['Toronto','Canada',43.6532,-79.3832],
  ['Lisbon','Portugal',38.7223,-9.1393],
  ['Vancouver','Canada',49.2827,-123.1207],
  ['Rome','Italy',41.9028,12.4964],
  ['Singapore','Singapore',1.3521,103.8198]
]
const photos={London:'london.jpg',Kyoto:'kyoto.jpg',Paris:'paris.jpg'}
function readData() {
  const current=localStorage.getItem(storage)
  if(current) return JSON.parse(current)
  // Read the original storage once, retaining only collections with saved sources.
  const old=JSON.parse(localStorage.getItem('my-notes-v1')||'{}')
  const items=(old.notes||[]).filter(item=>item.source)
  const groups=(old.folders||[]).filter(group=>items.some(item=>item.folder===group.id))
  for(const name of Object.keys(photos)) {
    if(!groups.some(g=>g.name===name)) groups.push({name,id:uid()})
  }
  return {groups,items,queue:old.queue||[],publicDomain:old.publicDomain||[],
    theme:old.theme||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'),
    unit:'C'}
}
const data=readData()
let forecast=false
let selected=null
let resultPages=null
let searchMessage=''
let page=0
let nextToken=''
let lastQuery=''
let youtubeFallback=false
let pendingSearch=null

function weather(kind, daylight = true) {
  const canvas=el('canvas','','weather')
  canvas.width=150
  canvas.height=140
  canvas.setAttribute('role','img')
  canvas.setAttribute('aria-label',kind)
  const ctx=canvas.getContext('2d')
  ctx.scale(3,3)
  ctx.lineCap='round'
  if(!daylight && (kind==='Sunny'||kind==='Partly cloudy')) {
    ctx.fillStyle='#89a9ec'
    ctx.save()
    ctx.translate(9,4)
    ctx.scale(1.4,1.4)
    ctx.fill(new Path2D(paths.moon))
    ctx.restore()
  } else if(kind==='Sunny'||kind==='Partly cloudy') {
    const full=kind==='Sunny'
    ctx.save()
    ctx.translate(full?25:30,full?23:17)
    ctx.scale(full?1:.78,full?1:.78)
    ctx.strokeStyle='#ffb22a'
    ctx.lineWidth=3.4
    for(let i=0;i<8;i++) {
      ctx.rotate(Math.PI/4)
      ctx.beginPath()
      ctx.moveTo(0,16)
      ctx.lineTo(0,20)
      ctx.stroke()
    }
    const sunlight=ctx.createLinearGradient(0,-12,0,12)
    sunlight.addColorStop(0,'#ffdc53')
    sunlight.addColorStop(1,'#ff9e16')
    ctx.fillStyle=sunlight
    ctx.beginPath()
    ctx.arc(0,0,12,0,2*Math.PI)
    ctx.fill()
    ctx.restore()
  }
  if(kind!=='Sunny') {
    if(['Rain','Snow','Storm','Fog'].includes(kind)) ctx.translate(0,-6)
    const cloud=ctx.createLinearGradient(0,12,0,40)
    cloud.addColorStop(0,kind==='Partly cloudy'?'#bfe6ff':'#c0d3e7')
    cloud.addColorStop(1,kind==='Partly cloudy'?'#6ab2f8':'#879fbe')
    ctx.fillStyle=cloud
    ctx.fill(new Path2D('M12 39C0 39 0 22 11 22C15 7 34 11 36 24C48 22 49 39 38 39Z'))
    if(kind==='Storm') {
      ctx.fillStyle='#ffbf32'
      ctx.fill(new Path2D('M24 30H32L25 40H30L17 52L21 42H16Z'))
    } else if(kind==='Snow') {
      ctx.fillStyle='#66a7f2'
      for(const x of [14,24,34]) ctx.fillRect(x,44,4,4)
    } else if(kind==='Fog') {
      ctx.strokeStyle='#98afc5'
      ctx.lineWidth=3
      ctx.stroke(new Path2D('M8 44H38 M14 49H43'))
    } else if(kind==='Rain') {
      ctx.strokeStyle='#519bf5'
      ctx.lineWidth=3
      ctx.stroke(new Path2D('M15 44l-2 5 M24 44l-2 6 M33 44l-2 5'))
    }
  }
  return canvas
}
$('logo').append(weather('Partly cloudy'))
function banner() {
  drawWeather()
  $('celsius').setAttribute('aria-pressed',data.unit==='C')
  $('fahrenheit').setAttribute('aria-pressed',data.unit==='F')
  document.documentElement.classList.toggle('dark',data.theme==='dark')
  $('theme').replaceChildren(icon(data.theme==='dark'?'sun':'moon'))
}
function preference(key,value) {
  data[key]=value
  save()
  render()
}
$('celsius').onclick=()=>preference('unit','C')
$('fahrenheit').onclick=()=>preference('unit','F')
$('theme').onclick=()=>preference('theme',data.theme==='dark'?'light':'dark')

function addCity(done) {
  promptBox('New saved city','City name','',name=>{
    let group=data.groups.find(g=>g.name.toLowerCase()===name.toLowerCase())
    if(!group) {
      group={name,id:uid()}
      data.groups.push(group)
    }
    done(group)
    save()
    render()
  })
}
function saveTo(item) {
  function store(group) {
    if(!data.items.some(i=>i.folder===group.id && i.source===item.source)) {
      data.items.push({...item,id:uid(),folder:group.id})
    }
    dialog.close()
    save()
    render()
    notify('Saved to '+group.name)
  }
  modal('Saved cities',...data.groups.map(group=>button(group.name,()=>store(group))),
    button('＋ New saved city',()=>addCity(store)))
}
function clearSearch() {
  pendingSearch?.abort()
  pendingSearch=null
  youtubeFallback=false
  selected=null
  resultPages=[]
  lastQuery=''
  nextToken=''
  searchMessage=''
  page=0
}
function reset() {
  clearSearch()
  resultPages=null
  $('query').value=''
  searchControls()
  render()
}
function openGroup(group) {
  reset()
  selected=group
  render()
  $('locations').scrollIntoView({block:'nearest'})
}
$('addCity').onclick=()=>addCity(openGroup)
$('addFile').onclick=()=>$('file').click()
$('reset').onclick=reset
$('home').onclick=()=>{ if(forecast) restore(); else reset() }

function rowButton(title,subtitle,fn,symbol='pin') {
  const open=button('',fn)
  open.className='open'
  const name=el('b',title)
  name.append(el('small',subtitle))
  open.append(icon(symbol),name)
  return open
}
function resultRow(item) {
  const row=el('div','','row')
  if(Array.isArray(item)) {
    const [city,country,latitude,longitude]=item
    const saved=data.groups.find(g=>g.name===city)
    row.append(rowButton(city,country,()=>{
      chooseLocation({label:city+', '+country,latitude,longitude},true)
      window.scrollTo({top:0,behavior:'smooth'})
    }))
    const bookmark=button(saved?'Open '+city:'Save '+city,()=>{
      if(saved) return openGroup(saved)
      data.groups.push({id:uid(),name:city})
      save()
      render()
    },'bookmark')
    if(saved) bookmark.replaceChildren(icon('bookmark','currentColor'))
    row.append(bookmark)
  } else {
    const localRequired=needsFile(item)
    const label=localRequired ? item.by+' · Use local file' : item.by
    const symbol=localRequired ? 'upload' : 'play'
    row.append(rowButton(item.title,label,()=>requestItem(item,false),symbol),
      button('Add to Upcoming',()=>requestItem(item,true),'plus'))
    if(selected) {
      row.append(button('Remove from city',()=>{
        data.items=data.items.filter(n=>n.id!==item.id)
        save()
        render()
      },'x'))
    } else row.append(button('Save to city',()=>saveTo(item),'bookmark'))
  }
  return row
}
function locations() {
  const list=selected?data.items.filter(item=>item.folder===selected.id):cities
  // A provider can return fewer than six items even when it has a next page.
  const pageCount=resultPages?.length??Math.ceil(list.length/6)
  page=Math.min(page,Math.max(0,pageCount-1))
  const items=resultPages===null?list.slice(page*6,page*6+6):resultPages[page]||[]
  const container=$('results')
  container.replaceChildren()
  $('heading').textContent=selected?.name||'Locations'
  $('searchSource').hidden=!lastQuery
  $('searchSource').textContent=''
  if(lastQuery) {
    const provider=$('provider').selectedOptions[0].textContent
    const source=youtubeFallback?'YouTube (no Audius matches)':provider
    $('searchSource').textContent=source+' · '+lastQuery
  }
  $('reset').hidden=!selected&&resultPages===null&&!page
  if(selected && list.length) container.append(button('Add all to Upcoming',()=>enqueue(list)))
  items.forEach(item=>container.append(resultRow(item)))
  if(!items.length||searchMessage) {
    const message=selected?'Save a location here using the bookmark beside a search result.':searchMessage
    container.append(el('p',message))
  }
  $('more').hidden=pageCount<=1&&!nextToken
  $('more').disabled=!!pendingSearch
  const end=page+1>=pageCount&&!nextToken
  $('more').replaceChildren(icon('down'),end?'First locations':'More locations')
  $('more').onclick=()=>{
    if(page+1<pageCount) page++
    else if(nextToken) return search(nextToken)
    else page=0
    searchMessage=''
    locations()
  }
}
function savedCities() {
  $('cities').replaceChildren()
  for(const group of data.groups) {
    const city=cities.find(c=>c[0]===group.name)
    const count=data.items.filter(item=>item.folder===group.id).length
    const row=el('div','','city')
    const open=button('',()=>openGroup(group))
    open.className='open'
    const photo=photos[group.name]
    if(typeof photo==='string') {
      const image=el('img')
      image.src=photo
      image.alt=''
      open.append(image)
    } else {
      const badge=el('span','','badge')
      badge.append(icon('pin'))
      open.append(badge)
    }
    const name=el('b',group.name)
    name.append(el('small',count||!city?count+(count===1?' location':' locations'):city[1]))
    open.append(name)
    row.append(open,button('Manage '+group.name,()=>{
      modal(group.name,button('Open city',()=>{dialog.close();openGroup(group)}),
        button('Rename city',()=>promptBox('Rename city','City name',group.name,value=>{
          group.name=value
          save()
          render()
        })),
        button('Remove city',()=>{
          if(!confirm('Remove this city and its saved locations?')) return
          dialog.close()
          data.groups=data.groups.filter(g=>g!==group)
          data.items=data.items.filter(i=>i.folder!==group.id)
          save()
          reset()
        }))
    },'more'))
    $('cities').append(row)
  }
}
function upcoming() {
  const strip=$('strip')
  strip.replaceChildren()
  $('next').disabled=!data.queue.length
  $('showQueue').textContent='Queue ('+data.queue.length+')'
  if(!data.queue.length) strip.append(el('small','Add a search result or a local file.'))
  data.queue.forEach(item=>{
    const tile=el('div','','tile entry')
    const open=button('',()=>requestItem(item,false))
    open.title=item.title
    open.append(icon('play'),el('b',item.title))
    if(item.by) open.append(el('small',item.by))
    tile.append(open,button('Remove from Upcoming',()=>{
      data.queue=data.queue.filter(n=>n.qid!==item.qid)
      save()
      render()
    },'x'))
    strip.append(tile)
  })
}
function render() {
  banner()
  if(forecast) return
  locations()
  savedCities()
  upcoming()
}
function searchControls() {
  $('submit').hidden=!$('query').value.trim()
  document.querySelector('kbd').hidden=!$('submit').hidden
}
$('query').onfocus=()=>{ $('query').placeholder='Song or artist' }
$('query').onblur=()=>{ $('query').placeholder='Search city' }
$('provider').value=data.provider==='audius'?'audius':'youtube'
$('provider').onchange=()=>{
  data.provider=$('provider').value
  save()
  if($('query').value.trim()) search()
  else reset()
}
function searchError(code) {
  if(code==='quota') return 'Search quota used up. Please try again after the daily reset.'
  if(code==='configuration') return 'Search is unavailable until the site owner completes server setup.'
  if(code==='query') return 'Enter a shorter search and try again.'
  return 'Search is temporarily unavailable. Please try again.'
}
function decodeTitle(value) {
  const field=el('textarea')
  field.innerHTML=value.replaceAll('<','&lt;')
  return field.value
}
async function fetchResults(provider,query,token,signal) {
  const params=new URLSearchParams({q:query})
  if(token) params.set('pageToken',token)
  const endpoint=provider==='audius'?'/api/audius':'/api/search'
  const response=await fetch(endpoint+'?'+params, {redirect:'error',signal})
  const value=await response.json()
  if(!response.ok) return {error:value.error||'upstream'}
  return value
}
async function search(token='') {
  const query=$('query').value
  if(!query.trim() || query.length>180 || (token && query!==lastQuery)) {
    return editSearch()
  }
  if(!token) clearSearch()
  if(pendingSearch) return
  const request=new AbortController()
  pendingSearch=request
  lastQuery=query
  searchMessage='Searching…'
  locations()
  const provider=$('provider').value
  try {
    let value=await fetchResults(youtubeFallback?'youtube':provider,query,token,request.signal)
    if(pendingSearch!==request) return
    if(!token && provider==='audius' && !value.error && value.items.length===0) {
      youtubeFallback=true
      locations()
      value=await fetchResults('youtube',query,'',request.signal)
      if(pendingSearch!==request) return
    }
    if(value.error) searchMessage=searchError(value.error)
    else {
      const items=provider==='audius'&&!youtubeFallback?value.items:value.items.map(item=>({
        source:item.source,title:decodeTitle(item.title),by:item.by
      }))
      if(items.length) {
        resultPages.push(items)
        page=resultPages.length-1
      }
      nextToken=value.nextPageToken||''
      searchMessage=items.length?'':token?'No more results.':'No results. Try just the song title or artist name.'
    }
  } catch {
    if(pendingSearch!==request) return
    searchMessage='Could not connect. Check your connection and try again.'
  }
  pendingSearch=null
  locations()
  if(!forecast && !dialog.open && $('query').value===query) {
    $('query').blur()
    $('locations').scrollIntoView({block:'start'})
  }
}
$('search').onsubmit=e=>{e.preventDefault();search()}
function editSearch() {
  clearSearch()
  searchControls()
  const query=$('query').value
  searchMessage=query.length>180?'Enter a search of up to 180 characters.':
    query.trim()?'Press Search to see results.':'Enter a title or artist to search.'
  locations()
}
$('query').oninput=editSearch
const audio=document.querySelector('audio')
const files=new Map()
const isAudius=item=>item.source.startsWith('audius:')
const needsFile=item=>isAudius(item)&&!item.streamable&&!files.has(item.source)
const approved=new Set(data.publicDomain||[])
let player,apiReady,requestNumber=0
let allowAutoplay=false
let mode='audio'
let ytTimer=null
function reviewSources(items, proceed) {
  const unchecked=items.filter(item=>!item.local&&!isAudius(item)&&!approved.has(item.source))
  if(!unchecked.length) return proceed()
  const details=unchecked.map(item=>{
    const row=el('div',item.title,'sourceDetails')
    if(item.by) row.append(el('small',item.by))
    return row
  })
  const confirm=button('I confirm public domain status',()=>{
    for(const item of unchecked) approved.add(item.source)
    data.publicDomain=Array.from(approved)
    save()
    dialog.close()
    proceed()
  })
  confirm.className='primary'
  modal('Check source',...details,
    el('p','Continue only if each work and its recording are in the public domain. You can also add your own local files in Upcoming.'),confirm)
}
function requestItem(item,queue) {
  if(needsFile(item)) {
    const picker=$('matchFile')
    picker.value=''
    picker.onchange=()=>{
      const file=picker.files[0]
      if(!file) return
      files.set(item.source,URL.createObjectURL(file))
      render()
      requestItem(item,queue)
    }
    picker.click()
    return
  }
  if(queue) return enqueue([item])
  reviewSources([item],()=>openItem(item))
}
function enqueue(items) {
  const playable=items.filter(item=>!needsFile(item))
  if(!playable.length) return notify('Choose a local file for each of these items first.')
  reviewSources(playable,()=>{
    addToQueue(playable)
    if(playable.length<items.length) notify('Added available items. Others need a local file.')
  })
}
function addToQueue(items) {
  dialog.close()
  data.queue.push(...items.map(n=>({...n,qid:uid()})))
  save()
  render()
  notify('Added to Upcoming.')
}
$('file').onchange=()=>{
  const items=Array.from($('file').files,file=>{
    const source=uid()
    files.set(source,URL.createObjectURL(file))
    return {title:file.name,source,local:true}
  })
  $('file').value=''
  if(items.length) enqueue(items)
}
// Local file access expires when this page closes.
data.queue=data.queue.filter(n=>!n.local&&!needsFile(n))

function clock(seconds) {
  return Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0')
}
function syncAudio() {
  const length=Number.isFinite(audio.duration)?audio.duration:0
  $('elapsed').textContent=clock(audio.currentTime)
  $('duration').textContent=clock(length)
  $('seek').disabled=!length
  $('seek').max=length||1
  $('seek').value=audio.currentTime
  $('playPause').replaceChildren(icon(audio.paused?'play':'pause','currentColor'))
  $('playPause').setAttribute('aria-label',audio.paused?'Play':'Pause')
}
function playAudio() {
  const ticket=requestNumber
  $('audioStatus').textContent=''
  audio.play().catch(error=>{
    if(ticket!==requestNumber||forecast||error.name==='AbortError') return
    $('audioStatus').textContent=error.name==='NotAllowedError'
      ?'Press Play to start.':'Audio unavailable. Try another item or a local file.'
  })
}
audio.onplay=()=>{
  if(forecast) audio.pause()
  syncAudio()
}
audio.onpause=audio.onloadedmetadata=audio.ontimeupdate=syncAudio
audio.onerror=()=>{
  if(audio.hasAttribute('src')) $('audioStatus').textContent='Audio unavailable. Try another item or a local file.'
}
function syncPlayer() {
  if(!player?.getCurrentTime) return
  const time=player.getCurrentTime()||0
  const length=player.getDuration()||0
  $('elapsed').textContent=clock(time)
  $('duration').textContent=clock(length)
  $('seek').disabled=!length
  $('seek').max=length||1
  $('seek').value=time
  const paused=player.getPlayerState()!==YT.PlayerState.PLAYING
  $('playPause').replaceChildren(icon(paused?'play':'pause','currentColor'))
  $('playPause').setAttribute('aria-label',paused?'Play':'Pause')
}
function videoHidden() {
  return data.videoHidden!==false
}
function applyVideoVisibility() {
  const hidden=videoHidden()
  $('embed').classList.toggle('noVideo',hidden)
  $('toggleVideo').textContent=hidden?'Show video':'Hide video'
}
$('toggleVideo').onclick=()=>{
  data.videoHidden=!videoHidden()
  save()
  applyVideoVisibility()
}
$('seek').oninput=()=>{
  const time=Number($('seek').value)
  if(mode==='video') player?.seekTo(time,true)
  else audio.currentTime=time
}
$('playPause').onclick=()=>{
  if(mode==='video') {
    if(!player?.getPlayerState) return
    if(player.getPlayerState()===YT.PlayerState.PLAYING) player.pauseVideo()
    else if(!forecast) player.playVideo()
  } else audio.paused?playAudio():audio.pause()
}
$('showQueue').onclick=()=>$('strip').scrollIntoView({block:'center'})
function loadAPI() {
  if(apiReady) return apiReady
  apiReady=new Promise((resolve,reject)=>{
    const script=el('script')
    window.onYouTubeIframeAPIReady=resolve
    script.src='https://www.youtube.com/iframe_api'
    script.onerror=()=>{apiReady=null;reject(Error('Preview failed'))}
    document.head.append(script)
  })
  return apiReady
}
function closeItem() {
  requestNumber++
  allowAutoplay=false
  mode='audio'
  clearInterval(ytTimer)
  ytTimer=null
  $('audioControls').hidden=true
  $('toggleVideo').hidden=true
  $('embed').classList.remove('noVideo')
  player?.destroy()
  player=null
  audio.pause()
  audio.removeAttribute('src')
  audio.load()
  $('embed').replaceChildren()
  $('playerCard').hidden=true
}
async function openItem(item) {
  closeItem()
  const ticket=requestNumber
  allowAutoplay=true
  if(item.qid) {
    data.queue=data.queue.filter(n=>n.qid!==item.qid)
    save()
    render()
  }
  $('playerCard').hidden=false
  const audioOnly=item.local||isAudius(item)
  mode=audioOnly?'audio':'video'
  $('embed').hidden=audioOnly
  $('audioControls').hidden=!audioOnly
  $('toggleVideo').hidden=audioOnly
  $('toggleVideo').textContent=videoHidden()?'Show video':'Hide video'
  $('playerCard').scrollIntoView({block:'nearest'})
  if(audioOnly) {
    $('trackName').textContent=item.title
    $('artist').textContent=item.by||'Local file'
    audio.src=files.get(item.source)||'/api/audius?track='+encodeURIComponent(item.source.slice(7))
    syncAudio()
    playAudio()
    return
  }
  // Keep the video out of sight: the audio controls stand in for it.
  applyVideoVisibility()
  $('trackName').textContent=item.title
  $('artist').textContent=item.by||'YouTube'
  $('elapsed').textContent='0:00'
  $('duration').textContent='0:00'
  $('seek').disabled=true
  $('seek').max=1
  $('seek').value=0
  $('playPause').replaceChildren(icon('play','currentColor'))
  $('playPause').setAttribute('aria-label','Play')
  try {
    await loadAPI()
    if(ticket!==requestNumber) return
    const host=el('div')
    $('embed').append(host)
    player=new YT.Player(host,{
      width:'100%',height:'100%',videoId:item.source,
      playerVars:{origin:location.origin,playsinline:1,autoplay:0},
      events:{
        onReady:e=>{
          if(ticket!==requestNumber) return
          syncPlayer()
          if(allowAutoplay && !forecast) e.target.playVideo()
        },
        onAutoplayBlocked:()=>notify('Use the preview controls to continue.'),
        onError:()=>notify('This preview is unavailable. Try another item.'),
        onStateChange:e=>{
          if(ticket!==requestNumber) return
          if(forecast && e.data===YT.PlayerState.PLAYING) e.target.pauseVideo()
          if(!forecast && e.data===YT.PlayerState.ENDED) nextItem()
          syncPlayer()
        }
      }
    })
    clearInterval(ytTimer)
    ytTimer=setInterval(syncPlayer,500)
  } catch { notify('Could not load the preview. Check your connection.') }
}
function nextItem() {
  if(forecast) return
  if(!data.queue.length) { closeItem(); return }
  requestItem(data.queue[0],false)
}
audio.onended=nextItem
$('close').onclick=closeItem
$('next').onclick=nextItem
let scrollPosition=0
function toggleForecast(enabled) {
  forecast=enabled
  dialog.close()
  document.activeElement?.blur()
  if(enabled) {
    scrollPosition=window.scrollY
    $('status').textContent=''
    allowAutoplay=false
    audio.pause()
    player?.pauseVideo?.()
  }
  $('dashboard').hidden=enabled
  $('search').hidden=enabled
  $('forecast').hidden=!enabled
  render()
  window.scrollTo(0,enabled?0:scrollPosition)
}
function restore() {
  toggleForecast(false)
}
$('back').onclick=restore
document.addEventListener('keydown',e=>{
  if(e.key==='Escape') {
    e.preventDefault()
    if(!e.repeat) toggleForecast(!forecast)
  } else if(e.key==='/'&&!forecast&&!dialog.open&&!e.target.matches('input')) {
    e.preventDefault()
    $('query').focus()
  }
},true)
save()
render()
startWeather()
