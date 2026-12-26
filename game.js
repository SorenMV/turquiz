const $=id=>document.getElementById(id), app=$('app'), lengths=[1,2,4,8,15];
let mode,total,deck,index,points,correct,options,locked,audio,timer,frame,level,tries,kind='title'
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
 stop()
 $('status').textContent='Musik & paratviden'
 app.innerHTML=`<h1>Hvad skal vi spille?</h1>
 <div class="grid"><button class="card" onclick="start(true)">
 <svg viewBox="0 0 260 155" aria-hidden="true"><g transform="rotate(-10 130 78)" fill="#17181e"><rect x="39" y="22" width="182" height="114" rx="13"/><rect x="48" y="30" width="164" height="78" rx="7" fill="#ff946f"/><path d="M48 51h164v12H48z" fill="#ffeacb"/><rect x="72" y="58" width="116" height="40" rx="20"/><circle cx="94" cy="78" r="13" fill="#fff"/><circle cx="166" cy="78" r="13" fill="#fff"/><path d="M94 78h72" stroke="#17181e" stroke-width="10" stroke-linecap="round"/><path d="M78 132l8-17h88l8 17" fill="#555369"/></g></svg>
 Gæt sangen ↗<span>39 hits fra 90’erne og frem</span></button>
 <button class="card" onclick="start(false)">
 <svg viewBox="0 0 260 155" aria-hidden="true"><g transform="rotate(9 130 75)"><path d="M53 144V19" stroke="#15151c" stroke-width="8"/><circle cx="53" cy="14" r="8"/><path fill="#ef444a" d="M57 22Q95 9 134 22T211 22V119Q173 132 134 119T57 119Z"/><path stroke="white" fill="none" stroke-width="15" d="M107 17v97M57 70Q95 57 134 70T211 70"/></g></svg>
 Dansk paratviden ↗<span>16 spørgsmål fra Indfødsretsprøven</span></button></div>
 <div class="row"><label>Runde <select id="count"><option>5</option><option selected>10</option><option>15</option></select></label>
 <label>Gæt <select id="kind"><option value="title">Sangtitel</option><option value="artist">Kunstner</option></select></label></div>
 <p><small>Musik fra Deezer · Start med ét sekund. Hvert forkert gæt giver et længere klip. I paratviden har I ét forsøg.</small></p>`
}
function start(m){
 mode=m
 if($('count')){total=+$('count').value;kind=$('kind').value}
 deck=shuffle(mode?songs:facts);index=points=0;question()
}
function question(){
 stop();locked=false;level=tries=0
 $('status').textContent='Spørgsmål '+(index+1)+' / '+total+'   ·   '+points+' point'
 const item=deck[index],field=kind==='artist'?1:2
 correct=mode?item[field]:item[2][item[3]]
 options=shuffle(mode?[correct,...shuffle(songs.filter(s=>s!==item)).slice(0,3).map(s=>s[field])]:item[2])
 app.innerHTML=`<progress value="${index+1}" max="${total}"></progress><h2>${mode?(field===1?'Hvem spiller nummeret?':'Hvilken sang hører I?'):item[1]}</h2>
 ${mode?'<div class="panel" id="player"><div class="row"><button id="play" class="primary" onclick="play()" disabled>Henter klip …</button><button id="more" onclick="longer()">Længere klip</button></div><p id="notice"></p></div>':''}
 <div class="grid">${options.map((v,i)=>`<button class="answer" onclick="guess(${i})"><b>${'ABCD'[i]}</b>${v}</button>`).join('')}</div>
 <div id="result"><div class="row"><button onclick="finish(false)">Vis svar</button>${mode?'<button onclick="replaceSong()">Skift sang</button>':''}</div></div>`
 if(mode)loadClip()
 window.scrollTo(0,0)
}
function replaceSong(){
 if(deck.length>total){deck.splice(index,1);question()}else finish(false)
}
function loadClip(){
 stop()
 const f=frame=document.createElement('iframe')
 f.hidden=true;f.setAttribute('sandbox','allow-scripts')
 f.srcdoc='<script>function got(d){parent.postMessage({id:d.id,url:d.preview},"*")}<\/script><script src="https://api.deezer.com/track/'+deck[index][0]+'?output=jsonp&callback=got"><\/script>'
 document.body.append(f)
 $('play').disabled=true;$('play').textContent='Henter klip …';$('notice').textContent=''
 timer=setTimeout(failed,16000)
}
window.addEventListener('message',e=>{
 if(!frame||e.source!==frame.contentWindow||locked)return
 const d=e.data
 if(d?.id!==deck[index][0]||!/^https:\/\/[\w.-]+\.dzcdn\.net\//.test(d.url))return failed()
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
 level=Math.min(4,level+1);$('more').disabled=level===4
 if(audio)play()
}
function guess(i){
 const btn=document.querySelectorAll('.answer')[i]
 if(locked||btn.disabled)return
 if(options[i]===correct)return finish(true)
 btn.classList.add('bad');btn.disabled=true
 if(!mode||++tries===3)return finish(false)
 $('notice').textContent='Forkert. Prøv igen med et længere klip.'
 longer()
}
function finish(win){
 if(locked)return
 locked=true;stop();if(win)points++
 const s=deck[index],base='https://danskogproever.dk/media/'
 document.querySelectorAll('.answer').forEach((b,i)=>{b.disabled=true;if(options[i]===correct)b.classList.add('good')})
 if(mode)$('player').remove()
 const src=mode?`<a target="_blank" rel="noopener" href="https://www.deezer.com/track/${s[0]}">Kilde · Deezer ↗</a>`:
 `Indfødsretsprøven 27.11.2024 · nr. ${s[0]}<br><a target="_blank" rel="noopener" href="${base}0ajdmdql/indfoedsretsproeven-2024-11.pdf#page=${3+Math.floor((s[0]-1)/5)}">Spørgsmål ↗</a> <a target="_blank" rel="noopener" href="${base}flmdlg0u/indfoedsretsproeven-2024-11-retteark.pdf#page=${s[0]>30?2:1}">Facit ${'ABC'[s[3]]} i originalen ↗</a><br><small>Ekstra valgmulighed fra nr. ${s[4]}. Svarene er blandet.</small>`
 $('status').textContent=points+' point'
 $('result').innerHTML=`<div class="row"><strong>${win?'Rigtigt! +1':'Svaret er'} · ${mode?s[1]+' — '+s[2]:correct}</strong><button class="primary" onclick="advance()">${index+1===total?'Se resultat':'Næste'} →</button></div><div class="panel">${src}</div>`
 $('result').scrollIntoView({block:'nearest'})
}
function advance(){
 if(++index<total)return question()
 $('status').textContent='Runden er slut'
 app.innerHTML=`<h1>${points} af ${total} rigtige</h1><p>${mode?'Musikquiz':'Dansk paratviden'}</p><div class="grid"><button class="primary" onclick="start(mode)">Spil igen</button><button onclick="home()">Vælg quiz</button></div>`
}
home()
