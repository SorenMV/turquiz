'use strict'
// Prefer a device voice. If Danish is missing, synthesize locally with eSpeak NG.
const voice = (() => {
 const pref = 'turquiz-auto-da'
 let automatic = true
 try {automatic = localStorage.getItem(pref)!=='off'} catch{}
 let job=null, synth, context, engine
 try {synth=window.speechSynthesis; synth?.getVoices()} catch{}
 const hint='Tryk på Læs op for at starte lyden.'
 const speaker='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14"/></svg>'
 function controls(){
  return `<div class="speech">
    <button id="speakQ" aria-label="Læs spørgsmålet op" onclick="voice.toggle('q')">${speaker}Læs op</button>
    <button id="speakABCD" aria-label="Læs svarmulighederne op" onclick="voice.toggle('answers')" hidden>Læs A–D</button>
    <button id="autoSpeak" role="switch" aria-label="Automatisk oplæsning" aria-checked="${automatic}" onclick="voice.switchAuto()">Automatisk<span></span></button>
   </div><p id="voiceInfo" role="status"></p>`
 }
 function info(text){
  if($('voiceInfo'))$('voiceInfo').textContent=text
 }
 function paint(){
  if(!$('speakQ'))return
  const q=job?.part==='q', a=job?.part==='answers'
  $('speakQ').innerHTML=q?'■ Stop':speaker+'Læs op'
  $('speakQ').setAttribute('aria-label',q?'Stop oplæsning':'Læs spørgsmålet op')
  $('speakABCD').textContent=a?'■ Stop':'Læs A–D'
  $('speakABCD').setAttribute('aria-label',a?'Stop oplæsning':'Læs svarmulighederne op')
  $('speakABCD').hidden=$('choices').hidden
  $('autoSpeak').setAttribute('aria-checked',String(automatic))
 }
 function cancel(){
  const old=job
  job=null
  if(old){
   clearTimeout(old.timeout)
   if(old.native)synth.cancel()
   if(old.source)old.source.stop()
   paint()
  }
  info('')
 }
 function done(task,message=''){
  if(task!==job)return
  clearTimeout(task.timeout)
  job=null
  paint()
  info(message)
 }
 // Only load the fallback on demand. The files are pinned to espeak-ng 1.0.2.
 async function loadEngine(){
  const base='https://cdn.jsdelivr.net/npm/espeak-ng@1.0.2/dist/'
  const read=async(ext,hash)=>{
   const res=await fetch(base+'espeak-ng.'+ext,{integrity:'sha384-'+hash})
   if(!res.ok)throw Error('Voice download failed')
   return res.arrayBuffer()
  }
  const [js,wasmBinary]=await Promise.all([
   read('js','dM5tEwze4p7FNEsUVKxU/jbgYfSOJzQbULFy0DNJ/ZgJzHalEmJ1AoM1gN3RVmC+'),
   read('wasm','ePbpwItK5posIt54NMzMt7Hs6NLAssDoGLIPKibBi3nJrlwJTzJgXHQkwQQcfT9k')
  ])
  const url=URL.createObjectURL(new Blob([js],{type:'text/javascript'}))
  try{
   const {default:build}=await import(url)
   return async text=>{
    const mod=await build({wasmBinary,locateFile:name=>base+name,
     arguments:['-v','da','-s','148','-w','speech.wav',text]})
    return mod.FS.readFile('speech.wav').buffer
   }
  } finally {URL.revokeObjectURL(url)}
 }
 function unlock(){
  if(!context)context=new (window.AudioContext||window.webkitAudioContext)()
  if(context.state!=='running')context.resume().catch(()=>{})
 }
 async function fallback(task){
  if(job!==task||task.backup)return
  task.backup=true
  clearTimeout(task.timeout)
  if(task.native){task.native=null;synth.cancel()}
  try{
   unlock()
   if(!engine){
    info('Henter dansk reservestemme …')
    engine=loadEngine().catch(err=>{engine=null;throw err})
   }
   task.timeout=setTimeout(()=>done(task,'Stemmen er ikke klar. Prøv Læs op igen.'),35000)
   const render=await engine
   if(job!==task)return
   const wav=await render(task.text)
   if(job!==task)return
   const buffer=await context.decodeAudioData(wav)
   if(job!==task)return
   if(context.state!=='running')return done(task,hint)
   clearTimeout(task.timeout)
   const src=task.source=context.createBufferSource()
   src.buffer=buffer
   src.connect(context.destination)
   src.onended=()=>done(task)
   info('')
   src.start()
  }catch{done(task,'Kan ikke afspille dansk tale. Tjek forbindelsen eller enhedens danske stemme.')}
 }
 function read(part,initial=false){
  if(document.hidden||!$('cover').hidden||!$('speakQ'))return
  if(part==='answers'&&$('choices').hidden)return
  cancel()
  quietMusic()
  const text=part==='q'?app.querySelector('h2').textContent:
   current.choices.map((item,i)=>'Svar '+ 'ABCD'[i]+', '+item.replace(/[.!?]+$/,'')+'.').join(' ')
  const task=job={part,text}
  paint()
  try{
   const voices=synth?.getVoices()||[]
   const da=voices.filter(v=>/^da(?:[-_]|$)/i.test(v.lang))
   const selected=da.find(v=>v.localService)||da[0]
   const canSpeak=synth&&window.SpeechSynthesisUtterance&&(selected||!voices.length)
   if(initial && !selected)return done(task,hint)
   if(!canSpeak)return fallback(task)
   const msg=task.native=new SpeechSynthesisUtterance(text)
   msg.lang='da-DK'
   if(selected)msg.voice=selected
   msg.rate=0.96
   const fail=()=>{
    if(job!==task||task.backup)return
    if(initial){cancel();info(hint)}
    else fallback(task)
   }
   msg.onstart=()=>{
    if(job!==task||task.backup)return
    clearTimeout(task.timeout)
    task.timeout=setTimeout(()=>{if(job===task)cancel()},45000)
   }
   msg.onend=()=>{if(!task.backup)done(task)}
   msg.onerror=fail
   task.timeout=setTimeout(fail,3500)
   synth.speak(msg)
  }catch{if(initial)done(task,hint);else fallback(task)}
 }
 function switchAuto(){
  automatic=!automatic
  try{localStorage.setItem(pref,automatic?'on':'off')}catch{}
  cancel()
  paint()
  if(automatic)read($('choices').hidden?'q':'answers')
 }
 function reveal(show){
  paint()
  if(!show){if(job?.part==='answers')cancel();return}
  if(automatic)read('answers')
 }
 function begin(initial){
  paint()
  if(automatic&&current.pick===null&&pausedMs===null)read('q',initial)
 }
 return {controls,begin,reveal,cancel,switchAuto,paint,toggle(part){if(job?.part===part)cancel();else read(part)}}
})()
