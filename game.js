const $=id=>document.getElementById(id), app=$('app'), lengths=[1,2,4,8,15];
let mode,total,deck,index,correct,options,locked,audio,timer,frame,level,current
function shuffle(list){
 const a=list.slice()
 for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 return a
}
function stop(){
 clearTimeout(timer)
 if(audio){audio.pause();audio.onerror=null;audio=null}
 if(frame){frame.remove();frame=null}
}
function home(){
 if(deck && !confirm('Start en ny blanding og slet tidligere svar?'))return
 deck=shuffle([...songs,...facts]).map(item=>{
  const music=songs.includes(item),field=Math.random()<.5?1:2
  const answer=music?item[field]:item[2][item[3]]
  const choices=music?[answer,...shuffle(songs.filter(s=>s!==item)).slice(0,3).map(s=>s[field])]:item[2]
  return {item,music,field,answer,choices:shuffle(choices),level:0,pick:null}
 })
 total=deck.length;index=0;question()
}
function move(step){
 stop()
 index=Math.max(0,Math.min(total,index+step))
 if(index<total)return question()
 $('status').textContent='Slut på blandingen'
 app.innerHTML='<h1>Sidste spørgsmål er nået</h1><div class="row"><button onclick="move(-1)">← Tilbage</button>'+
 (deck.some(q=>q.pick===null)?'<button onclick="index=deck.findIndex(q=>q.pick===null);question()">Find ubesvaret</button>':'')+
 '<button class="primary" onclick="home()">Bland igen</button></div>'
}
function nav(done){
 return `<div class="row"><button onclick="move(-1)" ${index?'':'disabled'}>← Tilbage</button>
 ${done?'':'<button onclick="finish(-1)">Vis facit</button>'}
 <button class="primary" onclick="move(1)">${done?'Næste':'Spring over'} →</button></div>`
}
function question(){
 stop();locked=false;current=deck[index]
 const {item,field}=current
 mode=current.music;level=current.level;correct=current.answer;options=current.choices
 $('status').textContent=(mode?'Musik':'Paratviden')+' · '+(index+1)+' / '+total
 app.innerHTML=`<progress value="${index+1}" max="${total}"></progress><h2>${mode?(field===1?'Hvem spiller nummeret?':'Hvilken sang hører I?'):item[1]}</h2>
 ${mode?'<div class="panel" id="player"><div class="row"><button id="play" class="primary" onclick="play()" disabled>Henter klip …</button><button id="more" onclick="longer()">Længere klip</button></div><p id="notice"></p></div>':''}
 <button id="toggle" style="width:100%;margin:16px 0" aria-controls="choices" aria-expanded="false" onclick="toggleChoices()">Vis svarmuligheder</button>
 <div id="choices" style="display:none" class="grid">${options.map((v,i)=>`<button class="answer" onclick="guess(${i})"><b>${'ABCD'[i]}</b>${v}</button>`).join('')}</div>
 <div id="result">${nav(false)}</div>`
 if(current.pick!==null)finish(current.pick,true)
 else if(mode){$('more').disabled=level===4;loadClip()}
 window.scrollTo(0,0)
}
function loadClip(){
 stop()
 const f=frame=document.createElement('iframe')
 f.hidden=true;f.setAttribute('sandbox','allow-scripts')
 f.srcdoc='<script>function got(d){parent.postMessage({id:d.id,url:d.preview},"*")}<\/script><script src="https://api.deezer.com/track/'+current.item[0]+'?output=jsonp&callback=got"><\/script>'
 document.body.append(f)
 $('play').disabled=true;$('play').textContent='Henter klip …';$('notice').textContent=''
 timer=setTimeout(failed,16000)
}
window.addEventListener('message',e=>{
 if(!frame||e.source!==frame.contentWindow||locked)return
 const d=e.data
 if(d?.id!==current.item[0]||!/^https:\/\/[\w.-]+\.dzcdn\.net\//.test(d.url))return failed()
 stop()
 const a=audio=new Audio()
 a.onerror=()=>{if(audio===a)failed()}
 a.onplaying=()=>{
 if(audio!==a)return
 clearTimeout(timer)
 timer=setTimeout(()=>{a.pause();label()},lengths[level]*1000)
 }
 a.src=d.url;label()
})
function failed(){
 stop()
 $('play').disabled=false;$('play').textContent='Prøv igen'
 $('notice').textContent='Kunne ikke hente lyd. Prøv igen eller skift sang.'
}
function label(){
 $('play').disabled=false;$('play').textContent='▶  Afspil '+lengths[level]+' sek.'
}
function play(){
 if(!audio)return loadClip()
 const a=audio
 clearTimeout(timer);a.pause();a.currentTime=0
 $('play').disabled=true;$('play').textContent='♪  '+lengths[level]+' sek.'
 timer=setTimeout(failed,15000)
 a.play().catch(()=>{if(audio===a)failed()})
}
function longer(){
 current.level=level=Math.min(4,level+1);$('more').disabled=level===4
 if(audio)play()
}
function toggleChoices(){
 const show=$('choices').style.display==='none'
 $('choices').style.display=show?'grid':'none'
 $('toggle').textContent=show?'Skjul svarmuligheder':'Vis svarmuligheder'
 $('toggle').setAttribute('aria-expanded',String(show))
}
function guess(i){finish(i)}
function finish(i,review=false){
 if(locked)return
 locked=true;stop();current.pick=i
 if(i>=0 && $('choices').style.display==='none')toggleChoices()
 if(i>=0)$('toggle').remove()
 const win=options[i]===correct
 if(mode)$('player').remove()
 const s=current.item,base='https://danskogproever.dk/media/'
 document.querySelectorAll('.answer').forEach((b,j)=>{
  b.disabled=true
  if(options[j]===correct)b.classList.add('good')
  else if(i===j)b.classList.add('bad')
  if(i===j)b.append(' · Dit svar')
 })
 const src=mode?`<a target="_blank" rel="noopener" href="https://www.deezer.com/track/${s[0]}">Kilde · Deezer ↗</a>`:
 `Indfødsretsprøven 27.11.2024 · nr. ${s[0]}<br><a target="_blank" rel="noopener" href="${base}0ajdmdql/indfoedsretsproeven-2024-11.pdf#page=${3+Math.floor((s[0]-1)/5)}">Spørgsmål ↗</a> <a target="_blank" rel="noopener" href="${base}flmdlg0u/indfoedsretsproeven-2024-11-retteark.pdf#page=${s[0]>30?2:1}">Facit ${'ABC'[s[3]]} i originalen ↗</a><br><small>Ekstra valgmulighed fra nr. ${s[4]}. Svarene er blandet.</small>`

 $('result').innerHTML=nav(true)+`<div class="panel"><strong role="status" style="color:${win?'#afffac':i<0?'white':'#ffa49b'}">${i<0?'Facit':win?'Rigtigt!':'Forkert!'} · ${mode?s[1]+' — '+s[2]:correct}</strong><br>${src}</div>`
 if(!review)$('result').scrollIntoView({block:'nearest'})
}
home()
