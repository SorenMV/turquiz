'use strict'
const $ = id => document.getElementById(id)
const app = $('app'), lengths = [1,2,4,8,15], duration = 90*60*1000
const sources = {song:songs, dk:danish, vik:viking, ot:trivia, flag:flags}
const key = 'turquiz-90a'
let deck, index, current, audio, timer, frame, deadline, pausedMs, freePlay
let initialLoad=true, loopWanted=false, playId=0
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
function shuffle(list){
 const a = list.slice()
 for(let i=a.length-1;i>0;i--){
  const j = Math.floor(Math.random()*(i+1))
  ;[a[i],a[j]] = [a[j],a[i]]
 }
 return a
}
function topic(q){
 if(q.type==='song')return 'Musikklip'
 if(q.type==='flag')return 'Flag'
 return sources[q.type][q.id][0]
}
// Space the clips and images across the whole trip. Keep every item exactly once.
function spacedInsert(base, extras){
 const result=[], pool=shuffle(extras)
 const offset=Math.random()
 for(let i=0;i<base.length;i++){
  const before=Math.floor(i*extras.length/base.length+offset)
  const after=Math.floor((i+1)*extras.length/base.length+offset)
  if(after>before && Math.random()<.5) result.push(pool.pop(),base[i])
  else{
   result.push(base[i])
   if(after>before)result.push(pool.pop())
  }
 }
 return result
}
function makeDeck(){
 const cards = type => sources[type].map((_,id)=>({type,id,pick:null,level:0}))
 const text = shuffle([...cards('dk'),...cards('vik'),...cards('ot')])
 for(let i=1;i<text.length;i++){
  if(topic(text[i])===topic(text[i-1])){
   const next=text.findIndex((q,j)=>j>i && topic(q)!==topic(text[i-1]))
   if(next!==-1)[text[i],text[next]]=[text[next],text[i]]
  }
 }
 const mixed=spacedInsert(spacedInsert(text,cards('flag')),cards('song'))
 for(let i=1;i<mixed.length;i++){
  if(mixed[i].type==='song' && mixed[i-1].type==='song' && i+1<mixed.length)
   [mixed[i],mixed[i+1]]=[mixed[i+1],mixed[i]]
 }
 return mixed
}
function prepare(q){
 const item=sources[q.type][q.id]
 if(!q.choices){
  if(q.type==='song'||q.type==='flag'){
   const music=q.type==='song'
   q.field=music && Math.random()<.5?2:1
   const candidates=sources[q.type].map(v=>v[q.field])
   q.answer=item[q.field]
   const others=shuffle([...new Set(candidates)].filter(x=>x!==q.answer))
   q.choices=shuffle([q.answer,...others.slice(0,3)])
  }else{
   q.answer=item[2][item[3]]
   q.choices=shuffle(item[2])
  }
 }
 return item
}
function save(){
 try{localStorage.setItem(key,JSON.stringify({deck,index,deadline,pausedMs,freePlay}))}catch{}
}
function restore(){
 try{
  const s=JSON.parse(localStorage.getItem(key))
  if(!s || !Array.isArray(s.deck) || !s.deck[s.index] ||
   !s.deck.every(q=>sources[q.type]?.[q.id]))return false
  ;({deck,index,deadline,pausedMs,freePlay}=s)
  return true
 }catch{return false}
}
function newGame(){
 if(deck && !confirm('Start 90 minutter med en ny blanding? Det sletter svarene fra denne tur.'))return
 deck=makeDeck()
 index=0
 freePlay=false
 pausedMs=null
 deadline=Date.now()+duration
 hideModal()
 question()
 tick()
}
function modal(title,message,buttons){
 stop()
 $('main').inert=true
 $('cover').innerHTML=`<div class="panel"><h2 id="modalTitle">${title}</h2><p>${message}</p>${buttons}</div>`
 $('cover').hidden=false
 $('cover').querySelector('button').focus()
}
function hideModal(){
 $('cover').hidden=true
 $('main').inert=false
}
function tick(){
 $('track').hidden=freePlay
 if(freePlay){$('time').textContent='Uden ur';return}
 const ms=pausedMs??Math.max(0,deadline-Date.now())
 {
  const sec=Math.ceil(ms/1000)
  $('time').textContent=Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')
  $('remaining').style.width=100*ms/duration+'%'
  if(!ms && pausedMs===null){
   pausedMs=0
   save()
   showBreak()
  }
 }
}
function showBreak(){
 const end=pausedMs===0 && !freePlay
 modal(end?'90 minutter er gået':'Pause',end?'Fortsæt fra samme spørgsmål, eller start en ny tur.':'I er nået til spørgsmål '+(index+1)+'. Fortsæt, når I er klar.',
 `<button class="primary" onclick="resume()">${end?'Fortsæt uden ur':'Fortsæt'}</button>
 <button onclick="newGame()">Ny blanding · 90 min.</button>`)
}
function pauseGame(){
 pausedMs=freePlay?duration:Math.max(0,deadline-Date.now())
 save()
 showBreak()
}
function resume(){
 if(pausedMs===0)freePlay=true
 deadline=Date.now()+pausedMs
 pausedMs=null
 hideModal()
 question()
 tick()
}
function move(step){
 if(index+step<0)return
 if(index+step===deck.length){
  const skipped=deck.findIndex(q=>q.pick===null)
  modal('Hele blandingen er vist','I kan gå tilbage eller blande kortene igen med det samme ur.',
   (skipped<0?'':`<button class="primary" onclick="go(${skipped})">Find ubesvaret</button>`)+
   '<button onclick="go(index)"><span class="arrow">← </span>Tilbage</button><button onclick="deck.push(...makeDeck());go(index+1)">Bland igen</button>')
  return
 }
 go(index+step)
}
function go(i){
 index=i
 hideModal()
 question()
}
function nav(done){
 return `<nav class="${done?'done':''}"><button onclick="move(-1)" ${index?'':'disabled'}><span class="arrow">← </span>Tilbage</button>
 ${done?'':'<button onclick="finish(-1)">Vis facit</button>'}
 <button class="primary" onclick="move(1)">${done?'Næste':'Spring over'}<span class="arrow"> →</span></button></nav>`
}
function question(){
 stop()
 current=deck[index]
 const q=current,item=prepare(q)
 const music=q.type==='song',flag=q.type==='flag'
 const title=music?(q.field===1?'Hvem er hovedkunstneren?':'Hvilken sang hører I?'):flag?'Hvor hører flaget hjemme?':item[1]
 app.innerHTML=`
 <div class="meta"><span class="tag">${esc(topic(q))}</span><span>Spørgsmål ${index+1}</span></div>
 <h2>${esc(title)}</h2>
 ${voice.controls()}
 ${flag?`<img class="flag" alt="Gæt flaget på billedet" src="data:image/png;base64,${item[2]}">`:''}
 ${music && q.pick===null?`<div class="panel" id="player"><div id="levels"></div><div class="row"><button id="play" class="primary" onclick="play()" disabled>Henter klip …</button><button id="more" onclick="longer()">Længere klip</button></div><p id="notice"></p></div>`:''}
 <button id="toggle" aria-controls="choices" aria-expanded="false" onclick="toggleChoices()">Vis svarmuligheder</button>
 <div id="choices" class="grid" hidden>${q.choices.map((v,i)=>`<button class="answer" onclick="finish(${i})"><b>${'ABCD'[i]}</b><span>${esc(v)}</span></button>`).join('')}</div>
 <div id="result">${nav(false)}</div>`
 if(q.pick!==null)feedback(true)
 else if(music){drawLevels();loadClip()}
 voice.begin(initialLoad)
 save()
 window.scrollTo(0,0)
}
function toggleChoices(){
 const show=$('choices').hidden
 $('choices').hidden=!show
 $('toggle').textContent=show?'Skjul svarmuligheder':'Vis svarmuligheder'
 $('toggle').setAttribute('aria-expanded',String(show))
 voice.reveal(show)
}
function finish(i){
 if(current.pick!==null)return
 current.pick=i
 const wonSong=current.type==='song' && i>=0 && current.choices[i]===current.answer
 if(wonSong){
  voice.cancel()
  quietMusic()
 }else stop()
 if($('player'))$('player').remove()
 feedback(false)
 if(wonSong)startLoop()
 save()
}
function feedback(review){
 const q=current, i=q.pick, win=q.choices[i]===q.answer, item=sources[q.type][q.id]
 if(i>=0){
  $('choices').hidden=false
  $('toggle').hidden=true
 }
 document.querySelectorAll('.answer').forEach((b,j)=>{
  b.disabled=true
  if(q.choices[j]===q.answer)b.classList.add('good')
  else if(i===j)b.classList.add('bad')
  if(i===j)b.lastElementChild.append(' · Dit svar')
 })
 const answer=q.type==='song'?item[1]+' — '+item[2]:q.answer
 $('result').innerHTML=nav(true)+`<div class="panel"><strong role="status" style="color:${win?'#afffac':i<0?'white':'#ffa49b'}">${i<0?'Facit':win?'Rigtigt!':'Forkert!'} · ${esc(answer)}</strong>
 ${win&&q.type==='song'?'<button id="loopToggle" onclick="toggleLoop()">▶ Afspil musikklippet</button><p role="status" id="loopInfo"></p>':''}
 <details><summary>Kilde · ${({song:'Deezer',dk:'Indfødsretsprøven',vik:'VikingeQuiz',ot:'Open Trivia DB',flag:'Verdensflag'})[q.type]}</summary>${source(q,item)}</details></div>`
 voice.paint()
 if(!review)$('result').scrollIntoView({block:'nearest'})
}
function link(url,text){
 return `<a target="_blank" rel="noopener noreferrer" href="${esc(url)}">${esc(text)} ↗</a>`
}
function source(q,s){
 switch(q.type){
  case 'song':return link('https://www.deezer.com/track/'+s[0],'Se nummeret på Deezer')
  case 'flag':return link('https://www.verdensflag.dk/quiz','Verdensflag · quiz')+link('https://flagcdn.com/w160/'+s[0]+'.png','Flag · '+s[0].toUpperCase())+link('https://flagcdn.com/da/codes.json','Landekoder på dansk')
  case 'vik':return link('https://www.vikingequiz.dk/online-quiz/'+s[4]+'/', 'VikingeQuiz · nr. '+s[5])+'<br>Omformuleret fra den gratis prøvequiz. Facit vises efter afslutning hos VikingeQuiz.'
  case 'ot':return link('https://opentdb.com/browse.php?type=Question&query='+encodeURIComponent(s[4].replace(/[^a-zA-Z0-9 ]/g,'|').split('|').sort((a,b)=>b.length-a.length)[0].trim()),'Open Trivia DB')+
    `<p lang="en">${esc(s[4])} — ${esc(s[5])}</p>Dansk bearbejdelse af bidrag fra Open Trivia DB · `+link('https://creativecommons.org/licenses/by-sa/4.0/','CC BY-SA 4.0')
  case 'dk':{
   const [qpath,apath]=pdfs[s[4]],base='https://danskogproever.dk'
   return `Indfødsretsprøven ${s[4]} · nr. ${s[5]}<br>`+link(base+qpath+'#page='+s[6],'Originalt spørgsmål')+
   link(base+apath+'#page='+s[7],'Retteark · '+ 'ABC'[s[3]]+' i originalen')+'<br>Bearbejdet med en ekstra valgmulighed og blandet rækkefølge.'
  }
 }
}
function stop(){
 voice.cancel()
 releaseMusic()
}
function releaseMusic(){
 loopWanted=false
 playId++
 clearTimeout(timer)
 if(audio){
  audio.onerror=null
  audio.onplaying=null
  audio.pause()
  audio.removeAttribute('src')
  audio.load()
  audio=null
 }
 if(frame){frame.remove();frame=null}
}
function quietMusic(){
 loopWanted=false
 playId++
 if(audio){
  clearTimeout(timer)
  audio.onplaying=null
  audio.pause()
  if($('play'))label()
 }
 if($('loopToggle'))loopLabel()
}
function drawLevels(){
 $('levels').innerHTML=lengths.map((s,i)=>`<span class="${i<=current.level?'on':''}">${s} s</span>`).join('')
 $('more').disabled=current.level===lengths.length-1
}
function loadClip(){
 if(frame)return
 const f=frame=document.createElement('iframe')
 f.hidden=true
 f.setAttribute('sandbox','allow-scripts')
 f.srcdoc='<script>function got(d){parent.postMessage({id:d.id,url:d.preview},"*")}<\/script><script src="https://api.deezer.com/track/'+songs[current.id][0]+'?output=jsonp&callback=got"><\/script>'
 document.body.append(f)
 if($('play')){
  $('play').disabled=true
  $('play').textContent='Henter klip …'
  $('notice').textContent=''
 }
 timer=setTimeout(()=>{if(frame===f)failed()},16000)
}
window.addEventListener('message',e=>{
 if(!frame||e.source!==frame.contentWindow)return
 const d=e.data
 if(d?.id!==songs[current.id][0]||!/^https:\/\/[\w.-]+\.dzcdn\.net\//.test(d.url))return failed()
 clearTimeout(timer)
 frame.remove()
 frame=null
 const a=audio=new Audio()
 a.onerror=()=>{if(audio===a)failed()}
 a.src=d.url
 if($('play'))label()
 else if(loopWanted)startLoop()
})
function failed(){
 releaseMusic()
 if($('loopToggle'))loopLabel('Kunne ikke hente klippet. Tryk for at prøve igen.')
 if(!$('play'))return
 $('play').disabled=false
 $('play').textContent='Prøv igen'
 $('notice').textContent='Kunne ikke hente klippet. Prøv igen, eller spring over.'
}
function label(){
 $('play').disabled=false
 $('play').textContent='▶ Afspil '+lengths[current.level]+' sek.'
}
function play(){
 voice.cancel()
 if(!audio)return loadClip()
 const a=audio, id=++playId
 clearTimeout(timer)
 a.pause()
 a.loop=false
 a.currentTime=0
 $('play').disabled=true
 $('play').textContent='♪ '+lengths[current.level]+' sek.'
 timer=setTimeout(failed,15000)
 a.onplaying=()=>{
  if(audio!==a||id!==playId)return
  clearTimeout(timer)
  timer=setTimeout(()=>{
   if(id!==playId)return
   a.pause()
   label()
  },Math.max(0,lengths[current.level]-a.currentTime)*1000)
 }
 a.play().catch(()=>{if(audio===a && id===playId)failed()})
}
function longer(){
 current.level=Math.min(lengths.length-1,current.level+1)
 drawLevels()
 save()
 if(audio)play()
}
function loopLabel(message=''){
 $('loopToggle').textContent=loopWanted?'Ⅱ Sæt musikklippet på pause':'▶ Afspil musikklippet'
 $('loopInfo').textContent=message
}
function toggleLoop(){
 if(loopWanted)quietMusic()
 else startLoop()
}
// Keep the same media element on a win, including when a short hint is playing.
function startLoop(){
 voice.cancel()
 loopWanted=true
 if(!audio){
  loopLabel('Henter klip …')
  loadClip()
  return
 }
 const a=audio, id=++playId
 clearTimeout(timer)
 if(!a.loop)a.currentTime=0
 a.loop=true
 loopLabel('Klippet gentages, indtil I går videre.')
 a.onplaying=()=>{if(id===playId)clearTimeout(timer)}
 timer=setTimeout(()=>{if(id===playId)failed()},16000)
 a.play().then(()=>{
  if(audio===a && id===playId)clearTimeout(timer)
 },()=>{
  if(audio!==a||id!==playId)return
  quietMusic()
  loopLabel('Tryk på Afspil musikklippet for at starte lyden.')
 })
}
if(restore()){
 question()
 if(pausedMs!==null)showBreak()
 tick()
}else newGame()
initialLoad=false
setInterval(tick,500)
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){voice.cancel();quietMusic()}
 else tick()
})
window.addEventListener('pagehide',stop)
window.addEventListener('pageshow',e=>{
 if(e.persisted && pausedMs===null){tick();if(pausedMs===null)question()}
})
