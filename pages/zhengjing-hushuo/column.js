(() => {
  'use strict'
  const $ = id => document.getElementById(id)
  const cards = window.ISSUES
  const byId = new Map(cards.map((card, index) => [card.id, index]))
  const months = cards.filter(card => card.id.length === 7).map(card => card.id)
  const pad = n => String(n).padStart(2, '0')
  const clock = new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Shanghai'})
  const dateInChina = () => clock.format(new Date())
  const label = month => month.slice(0,4) + ' 年 ' + Number(month.slice(5)) + ' 月'
  const src = id => './posters/' + id.slice(0,7) + '/' + id + '.jpg'
  const webp = (id,folder) => './' + folder + '/' + id.slice(0,7) + '/' + id + '.webp'
  const mobile = () => matchMedia('(max-width:820px)').matches
  const defaultIndex = () => byId.get(dateInChina()) ?? cards.length - 1
  const art = $('art')
  const nearby = new Map()
  let index, toastTimer, preloadTimer, selection = 0

  function loadImage(url, priority = 'high') {
    const image = new Image()
    image.fetchPriority = priority
    image.decoding = 'async'
    image.src = url
    const ready = image.decode
      ? image.decode().then(() => image, () => null)
      : new Promise(resolve => {
          image.onload = () => resolve(image)
          image.onerror = () => resolve(null)
        })
    return {image, ready}
  }

  function preview(n, priority) {
    if (!nearby.has(n)) nearby.set(n, loadImage(webp(cards[n].id, 'previews'), priority))
    const request = nearby.get(n)
    request.image.fetchPriority = priority
    return request.ready
  }

  function preloadNeighbors(n) {
    const connection = navigator.connection
    if (connection?.saveData || /2g|3g/.test(connection?.effectiveType)) return
    preloadTimer = setTimeout(() => {
      for (const i of [n-1, n+1]) {
        if (cards[i] && !nearby.has(i)) preview(i, 'low')
      }
    }, 250)
  }

  async function loadPoster(n) {
    const ticket = ++selection
    const started = performance.now()
    const {id,alt,color} = cards[n]
    const cover = id.length === 7
    clearTimeout(preloadTimer)
    for (const [i, request] of nearby) {
      if (Math.abs(i-n) <= 1) continue
      if (!request.image.complete) request.image.removeAttribute('src')
      nearby.delete(i)
    }

    // Detach the previous date before the browser can paint the new caption.
    $('sheet').replaceChildren()
    art.style.setProperty('--stock', color || (cover ? 'var(--ink)' : 'var(--paper)'))
    art.classList.toggle('cover', cover)
    art.dataset.state = 'loading'
    art.setAttribute('aria-busy', 'true')
    art.setAttribute('aria-label', '正在加载日签 · ' + id)
    $('stamp').textContent = id.replaceAll('-', '.') + (cover ? ' 月刊' : '')

    let image = await preview(n, 'high')
    if (ticket !== selection) return
    if (!image) {
      // Only fetch the large JPEG for a selected card whose WebP failed.
      const fallback = loadImage(src(id))
      nearby.set(n, fallback)
      image = await fallback.ready
      if (ticket !== selection) return
    }
    art.setAttribute('aria-busy', 'false')
    if (!image) {
      nearby.delete(n)
      art.dataset.state = 'error'
      art.setAttribute('aria-label', '日签加载失败，点击重试 · ' + id)
      $('stamp').textContent = '加载失败，点击重试'
      return
    }
    image.id = 'poster'
    image.alt = id + ' ' + alt
    image.classList.toggle('reveal', performance.now() - started > 80)
    $('sheet').append(image)
    art.dataset.state = 'ready'
    art.setAttribute('aria-label', '放大海报 · ' + alt)
    preloadNeighbors(n)
  }

  for (const month of months) {
    for (const menu of [$('month'), $('issue')]) menu.add(new Option(label(month), month))
  }
  function calendar(month, id, today) {
    const [year, m] = month.split('-').map(Number)
    const limit = new Date(year,m,0).getDate()
    const offset = (new Date(year,m-1,1).getDay()+6)%7
    $('calendar').replaceChildren()
    for (let day=1;day<=limit;day++) {
      const key = month + '-' + pad(day)
      const b = document.createElement('button')
      b.textContent = day
      if (day === 1) b.style.gridColumnStart = offset+1
      if (key === id) b.setAttribute('aria-current','date')
      if (key === today) b.className='now'
      b.disabled = !byId.has(key)
      b.setAttribute('aria-label', m+'月'+day+'日 '+(cards[byId.get(key)]?.title||'未收录'))
      b.onclick = () => show(byId.get(key),true)
      $('calendar').append(b)
    }
  }
  function show(n, focusPoster=false) {
    if (!cards[n]) return
    if (index !== n || art.dataset.state === 'error') {
      if ($('zoom').open) $('zoom').close()
      loadPoster(n)
    }
    index=n
    const {id,title,caption} = cards[index]
    const today = dateInChina()
    const month = id.slice(0,7), cover = id === month
    $('month').value=month
    $('date').textContent = id.replaceAll('-','.') + (cover?' · 封面':'')
    $('title').textContent = cover ? label(month)+'刊' : title
    $('caption').textContent = caption || '正经胡说，句句属实。'
    $('copyText').hidden = !caption
    $('cover').classList.toggle('active',cover)
    $('today').hidden = !byId.has(today)
    $('download').href = src(id)
    $('download').download = id+'-正经胡说-'+title+'.jpg'
    $('prev').disabled = index === 0
    $('next').disabled = index === cards.length-1
    document.title = title+' · '+id+'｜正经胡说 · 片刻欢愉'
    calendar(month,id,today)
    if(location.hash.slice(1)!==id) history.replaceState(null,'','#'+id)
    if(focusPoster && mobile()) window.scrollTo(0,0)
  }
  function browse(month) {
    $('issue').value=month
    $('wall').replaceChildren()
    cards.forEach(({id,alt,color},i)=>{
      if (!id.startsWith(month)) return
      const b=document.createElement('button'), image=new Image(1440,1920)
      b.setAttribute('aria-label',id+' '+alt)
      if (color) b.style.backgroundColor = color
      if(i===index) b.setAttribute('aria-current','true')
      image.loading='lazy'
      image.alt=id+' '+alt
      image.onerror = () => {
        image.onerror = null
        image.src = src(id).replace('/posters/', '/thumbs/')
      }
      image.src = webp(id, 'tiles')
      b.append(image)
      b.onclick=()=>{$('archive').close();show(i,true)}
      $('wall').append(b)
    })
    $('archive').scrollTop=0
  }
  async function copy(value,feedback) {
    try {
      await navigator.clipboard.writeText(value)
      clearTimeout(toastTimer)
      $('toast').textContent = feedback
      $('toast').hidden=false
      toastTimer=setTimeout(()=>{$('toast').hidden=true},1900)
    } catch {
      const input=$('fallback').querySelector('textarea')
      input.value=value
      $('fallback').showModal()
      input.select()
    }
  }
  async function openPoster() {
    const zoom = $('zoom'), hint = zoom.querySelector('p')
    const {id,alt} = cards[index]
    const image = $('poster')?.cloneNode() || new Image()
    image.removeAttribute('id')
    image.alt = id + ' ' + alt
    zoom.querySelector('img').replaceWith(image)
    hint.textContent = '正在加载高清图…'
    zoom.showModal()
    const full = await loadImage(src(id)).ready
    if (!zoom.open || !image.isConnected) return
    if (!full) {
      hint.textContent = '高清图加载失败，请关闭后重试'
      return
    }
    full.alt = image.alt
    image.replaceWith(full)
    hint.textContent = location.protocol === 'file:' ? '长按或右键图片保存' : '长按图片可保存'
  }
  $('prev').onclick=()=>show(index-1)
  $('next').onclick=()=>show(index+1)
  $('cover').onclick=()=>show(byId.get($('month').value),true)
  $('today').onclick=()=>show(defaultIndex(),true)
  $('month').onchange=e=>show(byId.get(e.target.value)+1,true)
  $('date').onclick=()=>{ $('picker').scrollIntoView({block:'center'}); $('month').focus({preventScroll:true}) }
  $('share').onclick=()=>copy(location.href,'日签链接已复制')
  $('copyText').onclick=()=>copy(cards[index].caption,'配文已复制')
  $('browse').onclick=()=>{browse($('month').value);$('archive').showModal()}
  $('issue').onchange=e=>browse(e.target.value)
  art.onclick=()=>{
    if (art.dataset.state === 'error') loadPoster(index)
    else if (art.dataset.state === 'ready') openPoster()
  }
  for (const dialog of document.querySelectorAll('dialog')) {
    dialog.querySelector('.close').onclick=()=>dialog.close()
    dialog.onclick=e=>{if(e.target===dialog||dialog===$('zoom'))dialog.close()}
  }
  if(location.protocol==='file:') {
    document.querySelector('.home').href='https://dev.instjoy.com/'
    $('share').hidden=true
    $('download').lastChild.textContent='查看高清图'
    $('download').onclick=e=>{e.preventDefault();openPoster()}
  }
  if(/MicroMessenger/i.test(navigator.userAgent)) $('download').onclick=e=>{e.preventDefault();openPoster()}
  document.addEventListener('keydown',e=>{
    if(document.querySelector('dialog[open]') || e.target.tagName==='SELECT' || e.altKey||e.ctrlKey||e.metaKey) return
    if(e.key==='ArrowLeft') show(index-1)
    if(e.key==='ArrowRight') show(index+1)
  })
  let start
  art.ontouchstart=e=>{start=e.touches.length===1?e.touches[0]:null}
  art.ontouchmove=e=>{if(e.touches.length>1)start=null}
  art.ontouchcancel=()=>{start=null}
  art.ontouchend=e=>{
    if(!start || window.visualViewport?.scale>1.05)return
    const t=e.changedTouches[0], dx=t.clientX-start.clientX, dy=t.clientY-start.clientY
    start=null
    if(Math.abs(dx)>48 && Math.abs(dx)>Math.abs(dy)*1.3)show(index+(dx<0?1:-1))
  }
  function readHash(){show(byId.get(location.hash.slice(1))??defaultIndex())}
  window.addEventListener('hashchange',readHash)
  readHash()
})()
