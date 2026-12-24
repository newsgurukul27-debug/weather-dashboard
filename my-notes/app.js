const $ = id => document.getElementById(id)
const paths = {
  pin:'M20 10C20 16 12 22 12 22S4 16 4 10A8 8 0 1 1 20 10ZM15 10A3 3 0 1 1 9 10A3 3 0 1 1 15 10Z',
  wind:'M2 8H12A3 3 0 1 0 9 5M2 12H19A3 3 0 1 0 16 9M4 16H13A3 3 0 1 1 10 19',
  drop:'M12 2C10 6 5 11 5 15A7 7 0 1 0 19 15C19 11 14 6 12 2Z',
  eye:'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12Z',
  bookmark:'M6 3H18V21L12 17L6 21Z',
  down:'M6 9L12 15L18 9', more:'M5 12H5.2M12 12H12.2M19 12H19.2',
  plus:'M12 5V19M5 12H19', x:'M6 6L18 18M18 6L6 18',
  gear:'M10 2H14L15 5L18 6L20 5L22 9L20 11V13L22 15L20 19L17 18L15 19L14 22H10L9 19L6 18L4 19L2 15L4 13V11L2 9L4 5L7 6L9 5Z M15.5 12A3.5 3.5 0 1 1 8.5 12A3.5 3.5 0 1 1 15.5 12Z',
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
const keyName='weather-api-key'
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
  if(!localStorage.getItem(keyName) && localStorage.getItem('notes-api-key')) {
    localStorage.setItem(keyName,localStorage.getItem('notes-api-key'))
    localStorage.removeItem('notes-api-key')
  }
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
let results=null
let searchMessage=''
let page=0
let nextToken=''
let lastQuery=''
let loading=false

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
function reset() {
  searchId++
  selected=null
  results=null
  nextToken=''
  loading=false
  page=0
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

function rowButton(title,subtitle,fn) {
  const open=button('',fn)
  open.className='open'
  const name=el('b',title)
  name.append(el('small',subtitle))
  open.append(icon('pin'),name)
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
    row.append(rowButton(item.title,item.by,()=>requestItem(item,false)),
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
function currentList() {
  if(selected) return data.items.filter(item=>item.folder===selected.id)
  return results??cities
}
function locations() {
  const list=currentList()
  const container=$('results')
  container.replaceChildren()
  $('heading').textContent=selected?.name||'Locations'
  $('reset').hidden=!selected&&results===null&&!page
  page=Math.min(page,Math.max(0,Math.ceil(list.length/6)-1))
  if(selected && list.length) container.append(button('Add all to Upcoming',()=>enqueue(list)))
  list.slice(page*6,page*6+6).forEach(item=>container.append(resultRow(item)))
  if(!list.length||searchMessage&&results!==null) {
    const message=selected?'Save a location here using the bookmark beside a search result.':searchMessage
    container.append(el('p',message))
  }
  $('more').hidden=!(page||list.length>6||nextToken)
  $('more').disabled=loading
  const end=(page+1)*6>=list.length&&!nextToken
  $('more').replaceChildren(icon('down'),end?'First locations':'More locations')
}
$('more').onclick=()=>{
  if((page+1)*6<currentList().length) page++
  else if(nextToken) return search(nextToken)
  else page=0
  locations()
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
  if(!data.queue.length) strip.append(el('small','Add a search result or a local file.'))
  data.queue.forEach(item=>{
    const tile=el('div','','tile entry')
    const open=button('',()=>requestItem(item,false))
    open.title=item.title
    open.append(icon('pin'),el('b',item.title))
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
$('query').oninput=searchControls
function keyDialog(onSave) {
  const input=el('input')
  input.type='password'
  input.autocomplete='off'
  input.placeholder='API key'
  input.required=true
  input.setAttribute('aria-label','API key')
  input.value=localStorage.getItem(keyName)||''
  const submit=el('button',onSave?'Save and search':'Save key','primary')
  modal('Search settings',el('p','Enter a browser API key to search. This key stays in this browser and is sent to Google for searches. Restrict it to this site in Google Cloud.'),input,submit,
    button('Remove key',()=>{
      localStorage.removeItem(keyName)
      dialog.close()
      notify('Key removed.')
    }))
  form.onsubmit=e=>{
    e.preventDefault()
    if(!input.value.trim()) return
    try { localStorage.setItem(keyName,input.value.trim()) }
    catch { notify('Allow browser storage to save this key.'); return }
    dialog.close()
    onSave?.()
  }
  input.focus()
}
$('settings').onclick=()=>keyDialog()
let searchId=0
function errorMessage(code,details) {
  const error=JSON.stringify(details)
  if(code===429||/quota|dailyLimit|rateLimit/i.test(error)) return 'Search quota used up. Check Google Cloud quotas or try again after the reset.'
  if(/API_KEY_INVALID|keyInvalid|key not valid|invalid key/i.test(error)||code===401) return 'Invalid API key. Replace it in Settings.'
  if(code===403) return 'Access denied. Check that the API is enabled and your key allows this site.'
  return 'Search failed. Check the key in Settings and try again.'
}
function decodeTitle(value) {
  const field=el('textarea')
  field.innerHTML=value.replaceAll('<','&lt;')
  return field.value
}
async function search(token='') {
  const query=token?lastQuery:$('query').value.trim()
  if(!query) return reset()
  const key=localStorage.getItem(keyName)
  if(!key) return keyDialog(()=>search(token))
  const id=++searchId
  if(!token) {
    results=[]
    selected=null
    lastQuery=query
    nextToken=''
    page=0
  }
  loading=true
  searchMessage='Searching…'
  render()
  const params=new URLSearchParams({part:'snippet',type:'video',videoCategoryId:'10',videoEmbeddable:'true',maxResults:'6',q:query})
  if(token) params.set('pageToken',token)
  try {
    const response=await fetch('https://www.googleapis.com/youtube/v3/search?'+params,{headers:{'X-Goog-Api-Key':key}})
    const value=await response.json()
    if(searchId!==id) return
    if(!response.ok) searchMessage=errorMessage(response.status,value.error)
    else {
      const items=value.items.filter(i=>/^[\w-]{11}$/.test(i.id.videoId)).map(i=>({
        source:i.id.videoId,title:decodeTitle(i.snippet.title),by:i.snippet.channelTitle
      }))
      const previousLength=results.length
      results.push(...items)
      nextToken=value.nextPageToken||''
      if(token && items.length) page=Math.floor(previousLength/6)
      searchMessage=results.length?'':'No results. Try a different search.'
    }
  } catch {
    if(searchId!==id) return
    searchMessage='Could not connect. Check your connection and try again.'
  }
  if(searchId===id) {
    loading=false
    render()
  }
}
$('search').onsubmit=e=>{e.preventDefault();search()}
$('query').oninput=()=>{
  searchControls()
  if(!$('query').value) reset()
}
const audio=document.querySelector('audio')
const files=new Map()
const approved=new Set(data.publicDomain||[])
let player,apiReady,active,requestNumber=0
function requestItem(item,queue) {
  if(item.local||approved.has(item.source)) {
    if(queue) enqueue([item])
    else openItem(item)
    return
  }
  const link=el('a','View source ↗')
  link.href='https://www.youtube.com/watch?v='+item.source
  link.target='_blank'
  link.rel='noopener'
  const confirmItem=button('I confirm both are public domain',()=>{
    approved.add(item.source)
    data.publicDomain=Array.from(approved)
    save()
    dialog.close()
    requestItem(item,queue)
  })
  confirmItem.className='primary'
  modal('Check source',el('p','Only open material here when both the work and its recording are in the public domain. Check the source first. Otherwise use your own local files in Upcoming.'),link,confirmItem)
}
function enqueue(items) {
  const unchecked=items.filter(n=>!n.local&&!approved.has(n.source))
  if(unchecked.length) {
    const links=unchecked.map(n=>{
      const link=el('a',n.title+' ↗')
      link.href='https://www.youtube.com/watch?v='+n.source
      link.target='_blank'
      link.rel='noopener'
      return link
    })
    modal('Review city',el('p','Check each source. Only continue if all works and recordings below are in the public domain.'),...links,
      button('I confirm all are public domain',()=>{
        unchecked.forEach(n=>approved.add(n.source))
        data.publicDomain=Array.from(approved)
        enqueue(items)
      }))
    return
  }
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
data.queue=data.queue.filter(n=>!n.local)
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
  active=null
  player?.destroy()
  player=null
  audio.pause()
  audio.removeAttribute('src')
  audio.load()
  $('embed').replaceChildren()
  $('corner').hidden=true
  document.body.classList.remove('preview')
}
async function openItem(item) {
  closeItem()
  const ticket=requestNumber
  active=item
  if(item.qid) {
    data.queue=data.queue.filter(n=>n.qid!==item.qid)
    save()
    render()
  }
  $('corner').hidden=false
  document.body.classList.add('preview')
  $('current').textContent=item.title
  audio.hidden=!item.local
  if(item.local) {
    audio.src=files.get(item.source)
    audio.play().catch(()=>notify('Use the controls in the corner to continue.'))
    return
  }
  try {
    await loadAPI()
    if(ticket!==requestNumber) return
    const host=el('div')
    $('embed').append(host)
    player=new YT.Player(host,{
      width:'100%',height:205,videoId:item.source,
      playerVars:{origin:location.origin,playsinline:1,autoplay:0},
      events:{
        onReady:e=>{ if(!forecast && ticket===requestNumber) e.target.playVideo() },
        onAutoplayBlocked:()=>notify('Use the controls in the corner to continue.'),
        onError:()=>notify('This preview is unavailable. Try another item.'),
        onStateChange:e=>{
          if(ticket!==requestNumber) return
          if(forecast && e.data===YT.PlayerState.PLAYING) e.target.pauseVideo()
          if(!forecast && e.data===YT.PlayerState.ENDED) nextItem()
        }
      }
    })
  } catch { notify('Could not load the preview. Check your connection.') }
}
function nextItem() {
  if(forecast) return
  if(!data.queue.length) { closeItem(); return }
  const item=data.queue[0]
  if(!item.local && !approved.has(item.source)) {
    closeItem()
    requestItem(item,false)
  } else openItem(item)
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
    audio.pause()
    player?.pauseVideo?.()
  }
  $('dashboard').hidden=enabled
  $('search').hidden=enabled
  $('forecast').hidden=!enabled
  $('corner').hidden=enabled||!active
  document.body.classList.toggle('preview',!!active&&!enabled)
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
