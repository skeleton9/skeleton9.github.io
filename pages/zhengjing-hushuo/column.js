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
  function preview(image, id, small = false) {
    const folder = small ? 'tiles' : 'previews'
    image.onerror = () => {
      image.onerror = null
      image.src = small ? src(id).replace('/posters/', '/thumbs/') : src(id)
    }
    image.src = './' + folder + '/' + id.slice(0,7) + '/' + id + '.webp'
  }
  const mobile = () => matchMedia('(max-width:820px)').matches
  const defaultIndex = () => byId.get(dateInChina()) ?? cards.length - 1
  let index, toastTimer
  for (const month of months) {
    for (const menu of [$('month'), $('issue')]) menu.add(new Option(label(month), month))
  }
  function calendar(month, id) {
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
      if (key === dateInChina()) b.className='now'
      b.disabled = !byId.has(key)
      b.setAttribute('aria-label', m+'月'+day+'日 '+(cards[byId.get(key)]?.title||'未收录'))
      b.onclick = () => show(byId.get(key),true)
      $('calendar').append(b)
    }
  }
  function show(n, focusPoster=false) {
    if (!cards[n]) return
    index=n
    const {id,title,alt,caption} = cards[index]
    const month = id.slice(0,7), cover = id === month
    $('month').value=month
    $('poster').alt = id + ' ' + alt
    $('poster').setAttribute('aria-label','放大海报 · '+alt)
    preview($('poster'), id)
    $('date').textContent = id.replaceAll('-','.') + (cover?' · 封面':'')
    $('title').textContent = cover ? label(month)+'刊' : title
    $('caption').textContent = caption || '正经胡说，句句属实。'
    $('copyText').hidden = !caption
    $('cover').classList.toggle('active',cover)
    $('today').hidden = !byId.has(dateInChina())
    $('download').href = src(id)
    $('download').download = id+'-正经胡说-'+title+'.jpg'
    $('prev').disabled = index === 0
    $('next').disabled = index === cards.length-1
    document.title = title+' · '+id+'｜正经胡说 · 片刻欢愉'
    calendar(month,id)
    if(location.hash.slice(1)!==id) history.replaceState(null,'','#'+id)
    if(focusPoster && mobile()) window.scrollTo(0,0)
  }
  function browse(month) {
    $('issue').value=month
    $('wall').replaceChildren()
    cards.forEach(({id,alt},i)=>{
      if (!id.startsWith(month)) return
      const b=document.createElement('button'), image=new Image(1440,1920)
      b.setAttribute('aria-label',id+' '+alt)
      if(i===index) b.setAttribute('aria-current','true')
      image.loading='lazy'
      image.alt=id+' '+alt
      preview(image, id, true)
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
  function openPoster() {
    const image=$('zoom').querySelector('img')
    image.src=src(cards[index].id)
    image.alt=$('poster').alt
    $('zoom').showModal()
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
  $('poster').onclick=openPoster
  $('poster').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openPoster()}}
  for (const dialog of document.querySelectorAll('dialog')) {
    dialog.querySelector('.close').onclick=()=>dialog.close()
    dialog.onclick=e=>{if(e.target===dialog||dialog===$('zoom'))dialog.close()}
  }
  if(location.protocol==='file:') {
    document.querySelector('.home').href='https://dev.instjoy.com/'
    $('share').hidden=true
    $('download').lastChild.textContent='查看高清图'
    $('download').onclick=e=>{e.preventDefault();openPoster()}
    $('zoom').querySelector('p').textContent='长按或右键图片保存'
  }
  if(/MicroMessenger/i.test(navigator.userAgent)) $('download').onclick=e=>{e.preventDefault();openPoster()}
  document.addEventListener('keydown',e=>{
    if(document.querySelector('dialog[open]') || e.target.tagName==='SELECT' || e.altKey||e.ctrlKey||e.metaKey) return
    if(e.key==='ArrowLeft') show(index-1)
    if(e.key==='ArrowRight') show(index+1)
  })
  let start
  const photo=$('poster')
  photo.ontouchstart=e=>{start=e.touches.length===1?e.touches[0]:null}
  photo.ontouchmove=e=>{if(e.touches.length>1)start=null}
  photo.ontouchcancel=()=>{start=null}
  photo.ontouchend=e=>{
    if(!start || window.visualViewport?.scale>1.05)return
    const t=e.changedTouches[0], dx=t.clientX-start.clientX, dy=t.clientY-start.clientY
    start=null
    if(Math.abs(dx)>48 && Math.abs(dx)>Math.abs(dy)*1.3)show(index+(dx<0?1:-1))
  }
  function readHash(){show(byId.get(location.hash.slice(1))??defaultIndex())}
  window.addEventListener('hashchange',readHash)
  readHash()
})()
