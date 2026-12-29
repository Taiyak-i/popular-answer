'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const rnd=n=>Math.floor(Math.random()*n);
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=rnd(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
const store={get(k,d){try{return JSON.parse(localStorage.getItem('pa.'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('pa.'+k,JSON.stringify(v));return true}catch{return false}}};

/* ---------- questions ---------- */
function makeAnswer(txt,pts){const v=txt.split('/').map(s=>s.trim()).filter(Boolean);return{t:v[0],p:pts,v}}
function parseLine(line){const parts=line.split('|');const q={q:parts[0],a:[],w:[]};
 for(const p of parts.slice(1)){if(p[0]==='~')q.w=p.slice(1).split(',');else{const i=p.lastIndexOf('=');q.a.push(makeAnswer(p.slice(0,i),+p.slice(i+1)))}}return q}
const BANK=RAW.trim().split('\n').map(parseLine);
const cleanMine=list=>(Array.isArray(list)?list:[]).filter(x=>x&&typeof x.q==='string'&&x.q.trim()&&Array.isArray(x.a)&&x.a.length>=3&&x.a.length<=8&&x.a.every(a=>a&&typeof a.t==='string'&&a.t.split('/')[0].trim()&&a.p>=1&&a.p<=100))
 .map(x=>({q:x.q.trim().slice(0,110),a:x.a.map(a=>({t:a.t.slice(0,120),p:Math.round(a.p)})).sort((m,n)=>n.p-m.p)}));
let mine=cleanMine(store.get('mine',[]));
const mineAsQ=()=>mine.map(x=>({q:x.q,a:x.a.map(a=>makeAnswer(a.t,a.p)),w:[]}));

let seen=store.get('seen',[]);
function pickQuestions(n,src,used){ // used = this game's questions, so your own don't repeat until everything has been played
 let built=BANK.filter(x=>!seen.includes(x.q));
 if(built.length<n){seen=seen.slice(-15);used.clear();seen.forEach(q=>used.add(q));built=BANK.filter(x=>!seen.includes(x.q))}
 built=shuffle(built);const m=shuffle(mineAsQ()).filter(x=>!used.has(x.q));
 let list=src==='mine'?[...m,...built]:src==='both'?shuffle([...m,...built]):built;
 list=list.slice(0,n);
 list.forEach(x=>{seen.push(x.q);used.add(x.q)});store.set('seen',seen);
 return list}

/* ---------- answer matching ---------- */
const STOP=new Set('a an the my your to of their his her our some in on at it its and or for with i you they them is are be'.split(' '));
const VAGUE=new Set('thing place people person good bad go get take make have new old out up no not too do look use big small someone something'.split(' '));
const stem=w=>/ies$/.test(w)&&w.length>4?w.slice(0,-3)+'y':/(ch|sh|x|ss|bus)es$/.test(w)?w.slice(0,-2):/[^s]s$/.test(w)&&w.length>3&&w!=='gas'?w.slice(0,-1):w;
function toks(s){const all=s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim().split(' ').filter(Boolean);
 const k=all.filter(w=>!STOP.has(w));return(k.length?k:all).map(stem)}
function dist(a,b){const d=[...Array(a.length+1)].map((_,i)=>[i]);for(let j=1;j<=b.length;j++)d[0][j]=j;
 for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]!==b[j-1]));
  if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1)}return d[a.length][b.length]}
const VOCAB=new Set();BANK.forEach(q=>{q.a.forEach(a=>a.v.forEach(v=>{const t=toks(v);t.forEach(w=>VOCAB.add(w));VOCAB.add(t.join(''))}));q.w.forEach(w=>toks(w).forEach(x=>VOCAB.add(x)))});
const near=(g,v)=>{if(g===v)return true;const m=Math.min(g.length,v.length);if(VOCAB.has(g)||m<4||(m<5&&g[0]!==v[0]))return false;return dist(g,v)<=(v.length>=8?2:1)};
function match(q,guess){
 const g=toks(guess);if(!g.length)return-1;const gj=g.join('');let best=0,at=-1;const part=[];
 q.a.forEach((a,i)=>{let s=0;for(const v of a.v){const t=toks(v),tj=t.join('');
  if(gj===tj)s=Math.max(s,100);
  else if(t.every(w=>g.includes(w)))s=Math.max(s,50+Math.min(30,tj.length)-(t.every(w=>VAGUE.has(w))?60:0));
  else if(near(gj,tj))s=Math.max(s,45);
  else if(t.every(w=>g.some(x=>near(x,w))))s=Math.max(s,40);
  else if(g.every(w=>t.includes(w))&&!g.every(w=>VAGUE.has(w))&&gj.length>=4&&!part.includes(i))part.push(i)}
  if(s>best){best=s;at=i}});
 if(at<0&&part.length===1)at=part[0];
 return at}

/* ---------- sound ---------- */
let AC,muted=store.get('mute',false);
function tone(f,t,d,type='sine',v=.2,f2){if(muted)return;try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume();
 const o=AC.createOscillator(),g=AC.createGain(),s=AC.currentTime+t;o.type=type;o.frequency.setValueAtTime(f,s);if(f2)o.frequency.exponentialRampToValueAtTime(f2,s+d);
 g.gain.setValueAtTime(.0001,s);g.gain.exponentialRampToValueAtTime(v,s+.012);g.gain.setValueAtTime(v,s+d*.5);g.gain.exponentialRampToValueAtTime(.0001,s+d);
 o.connect(g).connect(AC.destination);o.start(s);o.stop(s+d+.05)}catch{}}
const sfx={
 bell(){tone(1900,0,.35,'sine',.22);tone(2500,.1,.5,'sine',.16)},
 good(){tone(784,0,.16,'triangle',.28);tone(1047,.13,.16,'triangle',.28);tone(1568,.26,.5,'triangle',.24)},
 horn(){for(const t of[0,.24]){const d=t?.6:.17;tone(349,t,d,'sawtooth',.13);tone(440,t,d,'sawtooth',.13)}},
 tick(){tone(900,0,.05,'square',.05)},
 train(){for(let i=0;i<9;i++){tone(95,i*.27,.07,'square',.09);tone(80,i*.27+.1,.07,'square',.09)}tone(660,.1,.4,'triangle',.13);tone(523,.5,.7,'triangle',.13)},
 win(){[523,659,784,1047,784,1047,1319].forEach((f,i)=>tone(f,i*.13,i===6?.9:.2,'triangle',.26))},
 low(){tone(330,0,.25,'triangle',.2);tone(247,.25,.5,'triangle',.2)}};

/* ---------- background music: an original 16-bar tune, played live by the browser ---------- */
const hz=m=>440*2**((m-69)/12);
const BEAT=60/88,SONG=[ // chord notes, then four walking bass notes
 [[62,65,69,72,76],[38,41,45,44]],[[59,65,69,71,76],[43,47,50,49]],[[60,64,67,71,74],[36,40,43,40]],[[61,64,67,70,74],[45,43,40,39]],
 [[62,65,69,72,76],[38,41,45,44]],[[59,65,69,71,76],[43,41,38,37]],[[60,64,67,71,74],[36,43,40,43]],[[60,64,67,69,74],[45,43,40,41]],
 [[60,64,65,69,72],[41,45,48,42]],[[60,63,66,69,72],[42,45,48,42]],[[60,64,67,71,76],[43,40,36,40]],[[61,64,67,70,73],[45,49,52,51]],
 [[62,65,69,72,76],[50,48,45,44]],[[59,65,68,71,74],[43,47,50,47]],[[60,64,67,71,74],[36,40,43,45]],[[59,62,65,68,71],[43,41,38,37]]];
const TUNE=[ // [beat, note, length] for each bar
 [[0,76,1],[1.67,74,.4],[2,72,1.5]],[[1,71,.6],[1.67,74,.4],[2,76,1.6]],[[0,79,1],[1.67,76,.4],[2,74,1.8]],[],
 [[0,77,1],[1.67,76,.4],[2,74,1]],[[0,72,.6],[.67,71,.4],[1,69,.8],[2,71,1.6]],[[0,67,1],[1,72,.8],[2,76,1.8]],[],
 [[0,81,1.4],[1.67,79,.4],[2,77,1]],[[0,78,1.4],[1.67,75,.4],[2,72,1]],[[0,76,.8],[1,79,.8],[2,83,1.6]],[[1,81,.6],[1.67,79,.4],[2,76,1.4]],
 [[0,77,.8],[1,74,.8],[2,72,1]],[[0,71,.8],[1,74,.8],[2,77,1.6]],[[0,76,3]],[]];
function playNote(c,out,f,t,d,type,v,a=.01){const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+a);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g).connect(out);o.start(t);o.stop(t+d+.05)}
let noise=null;
function brush(c,out,t,v,d){if(!noise||noise.sampleRate!==c.sampleRate){noise=c.createBuffer(1,c.sampleRate/4,c.sampleRate);const b=noise.getChannelData(0);for(let i=0;i<b.length;i++)b[i]=Math.random()*2-1}
 const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=noise;f.type='highpass';f.frequency.value=6500;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);s.connect(f).connect(g).connect(out);s.start(t);s.stop(t+d)}
function playBar(c,out,n,t){const b=n%16,[ch,bass]=SONG[b];
 bass.forEach((m,i)=>playNote(c,out,hz(m),t+i*BEAT,BEAT*.95,'triangle',.34));
 for(const [at,len] of[[0,1.5],[1.67,1.9]])ch.forEach(m=>playNote(c,out,hz(m),t+at*BEAT,len*BEAT,'sine',.055,.02));
 if(n%32>=4)TUNE[b].forEach(([at,m,len])=>{playNote(c,out,hz(m),t+at*BEAT,len*BEAT+.5,'sine',.13);playNote(c,out,hz(m)*4,t+at*BEAT,.25,'sine',.018)});
 [0,1,1.67,2,3,3.67].forEach(x=>brush(c,out,t+x*BEAT,x%2===1?.1:.05,x%2===1?.13:.06))}
let musicOn=store.get('music',true),band=null;
function startMusic(){if(!musicOn||band||document.hidden)return;try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume();
 const out=AC.createGain();out.gain.value=.55;out.connect(AC.destination);let bar=startMusic.bar||0,next=AC.currentTime+.15;
 const fill=()=>{if(AC.state!=='running'){next=Math.max(next,AC.currentTime+.1);return}while(next<AC.currentTime+1.5){playBar(AC,out,bar++,next);next+=BEAT*4;startMusic.bar=bar}};
 fill();band={out,timer:setInterval(fill,200)}}catch{}}
function stopMusic(){if(!band)return;clearInterval(band.timer);const o=band.out;band=null;o.gain.setTargetAtTime(0,AC.currentTime,.08);setTimeout(()=>o.disconnect(),700)}
for(const e of['pointerdown','keydown'])addEventListener(e,ev=>{if(ev.target.id!=='music')startMusic()});// browsers only allow sound after a click or key press
document.addEventListener('visibilitychange',()=>document.hidden?stopMusic():AC&&startMusic());

/* ---------- skyline ---------- */
const cv=$('#city'),cx=cv.getContext('2d');let light=.16,lightNow=.16;
function drawCity(){const W=cv.width=innerWidth,H=cv.height=innerHeight;let seed=7;const r=()=>(seed=seed*16807%2147483647)/2147483647;
 const g=cx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#0d2233');g.addColorStop(.42,'#2a5b70');g.addColorStop(.72,'#c98a63');g.addColorStop(1,'#f0aa62');cx.fillStyle=g;cx.fillRect(0,0,W,H);
 cx.fillStyle='#fff8';for(let i=0;i<50;i++)cx.fillRect(r()*W,r()*H*.3,1.6,1.6);
 [['#3d6373',.30,.24,0],['#234657',.19,.32,.45],['#10283a',.06,.34,1]].forEach(([c,lo,span,lit])=>{let x=-20;while(x<W){const w=48+r()*78,h=H*(lo+r()*span),y=H-h;cx.fillStyle=c;cx.fillRect(x,y,w,h);
  const k=r();if(k<.2)cx.fillRect(x+w/2-2,y-34,4,34);else if(k<.4)cx.fillRect(x+w*.2,y-14,w*.6,14);else if(k<.52){cx.beginPath();cx.moveTo(x,y);cx.lineTo(x+w/2,y-26);cx.lineTo(x+w,y);cx.fill()}
  if(lit)for(let wy=y+13;wy<H-10;wy+=21)for(let wx=x+10;wx<x+w-13;wx+=16){const q=r();if(q<lightNow){cx.fillStyle=q*97%1<.75?'#ffd883':'#fff0c4';cx.globalAlpha=lit===1?.95:.6;cx.fillRect(wx,wy,8,11);cx.globalAlpha=1}}
  x+=w+(lit===1?r()*12:0)}})}
function setLight(v){light=Math.min(1,v);const step=()=>{if(Math.abs(light-lightNow)<.012)lightNow=light;else{lightNow+=(light-lightNow)*.2;requestAnimationFrame(step)}drawCity()};step()}
addEventListener('resize',drawCity);

/* ---------- screens and flow control ---------- */
class Quit extends Error{}
let run=0,G=null,pending=null; // pending = {resolve,reject} for the thing the game is waiting on
function show(id){['menu','setup','edit','game'].forEach(x=>$('#'+x).hidden=x!==id);$('#quit').hidden=id!=='game';scrollTo(0,0)}
function wait(fn){const me=run;return new Promise((res,rej)=>{let clean=()=>{};const done=(f,v)=>{if(pending===p)pending=null;clean();f(v)};
 const p={reject:()=>done(rej,new Quit())};pending=p;clean=fn(v=>me===run?done(res,v):done(rej,new Quit()))||clean})}
const paused=()=>!!document.querySelector('dialog[open]');
const sleep=ms=>wait(ok=>{let left=ms;const t=setInterval(()=>{if(!paused()&&(left-=50)<=0)ok()},50);return()=>clearInterval(t)});
const dock=h=>{$('#dock').innerHTML=h};
const say=t=>`<p class="say">${t}</p>`;
function choose(html,opts){dock(html+`<div class="row" style="justify-content:center">${opts.map((o,i)=>`<button class="btn ${o.c||''}" data-i="${i}">${o.t}</button>`).join('')}</div>`);
 return wait(ok=>{$$('#dock [data-i]').forEach(b=>b.onclick=()=>ok(+b.dataset.i));$('#dock [data-i]').focus({preventScroll:true})})}
const nm=t=>`<span style="color:var(--${t?'b':'a'})">${esc(G.names[t])}</span>`;

function active(t,label=''){[0,1].forEach(i=>{const el=$('.t'+i);el.classList.toggle('on',i===t);el.querySelector('.st').textContent=i===t?label:''})}
function setScores(){[0,1].forEach(i=>$(`.t${i} .pts`).textContent=G.mode==='alone'&&i?Math.max(G.best,G.score[0]):G.score[i])}
function setStrikes(n){$('.lights').hidden=G.free;$('#tries').hidden=!G.free;$('#tries b').textContent=n;$('#tries small').textContent=n===1?'miss':'misses';$$('.lights i').forEach((e,i)=>e.classList.toggle('on',i<n));$('.lights').setAttribute('aria-label',`${n} red light${n===1?'':'s'}`)}
function flash(n,total=3){$('#flash').innerHTML=`<div class="lamp">${[...Array(total)].map((_,i)=>`<i class="${i<n?'on':''}"></i>`).join('')}</div>`;setTimeout(()=>$('#flash').innerHTML='',1100)}
async function train(text){$('#train p').textContent=text;const t=$('#train');t.classList.remove('go');void t.offsetWidth;t.classList.add('go');sfx.train();try{await sleep(2700)}finally{t.classList.remove('go')}}
function setBank(){$('#bank').textContent=G.bank;$('#mult').textContent=['','points in play','double points','triple points'][G.mult]}

function drawBoard(q){const rows=Math.ceil(q.a.length/2),b=$('#board');b.style.gridTemplateRows=`repeat(${rows},1fr)`;
 b.innerHTML=q.a.map((a,i)=>`<div class="shop" data-n="${i}"><div class="in"></div><button class="shut" tabindex="-1" aria-label="Answer ${i+1}, closed"><em>${i+1}</em></button></div>`).join('')}
function openShop(i,late){const s=$(`#board [data-n="${i}"]`);s.querySelector('.in').innerHTML=`<span>${esc(G.q.a[i].t)}</span><b>${G.q.a[i].p}</b>`;s.classList.add('open');if(late)s.classList.add('late');G.open.add(i)}

/* host's private answer key in a second window */
let keyWin=null,hostPick=null;
function drawKey(){if(!keyWin||keyWin.closed||!G||!G.q)return;const d=keyWin.document;d.title='Answer key';
 d.body.style.cssText='font:600 20px Arial;background:#10283a;color:#f4f1e6;padding:16px';
 d.body.innerHTML=`<h2 style="font-size:22px">${esc(G.q.q)}</h2>`+G.q.a.map((a,i)=>`<button data-k="${i}" ${G.open.has(i)?'disabled':''} style="display:block;width:100%;text-align:left;font:inherit;padding:10px;margin:8px 0;border-radius:8px;border:0;background:${G.open.has(i)?'#5b6f7a':'#ffe2a0'};color:#1b1405">${i+1}. ${esc(a.t)} (${a.p})</button>`).join('')+`<button data-k="-1" style="font:inherit;padding:12px 18px;border:0;border-radius:8px;background:#ff4a36;color:#1f0400">Wrong answer</button>`;
 d.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>hostPick&&hostPick(+b.dataset.k))}
function openKey(){keyWin=window.open('','paKey','width=480,height=640');if(!keyWin){$('#dock .err')?.replaceChildren('Your browser blocked the answer key window. Allow pop-ups for this file and try again.');return}drawKey()}

/* one guess. returns {i:index or -1, quit:true if they gave up} */
const QUIT=Symbol('give up'),GIVEUP='<button type="button" class="btn" id="giveup">Give up</button>';
async function guess(t,label,secs,canQuit){
 active(t,label);let note='';
 if(G.mode==='solo'&&t===1)return cpuGuess(label);
 if(G.mode==='host'){const i=await hostGuess(t,label,secs,canQuit);return{i,quit:i===-2}}
 let left=secs;
 for(;;){
  dock(say(note||`${nm(t)}: ${label}`)+`<form><input type="text" maxlength="40" aria-label="Your answer" placeholder="Type an answer" autocomplete="off" spellcheck="false"><button class="btn ${t?'b':'main'}">Answer</button>${canQuit?GIVEUP:''}${secs?`<div class="clock" role="timer">${left}</div>`:''}</form>`);
  const r=await wait(ok=>{const f=$('#dock form'),inp=f.querySelector('input');inp.focus({preventScroll:true});
   f.onsubmit=e=>{e.preventDefault();const v=inp.value.trim();if(v)ok(v)};if(canQuit)$('#giveup').onclick=()=>ok(QUIT);return clock(()=>left,v=>left=v,secs,()=>ok(null))});
  if(r===QUIT)return{i:-1,quit:true};
  if(r===null){dock(say('Out of time.'));return{i:-1}}
  const i=match(G.q,r);
  if(i>=0&&G.open.has(i)){note=`“${esc(G.q.a[i].t)}” is already open. Try another.`;continue}
  dock(say(`“${esc(r)}”…`));await sleep(650);return{i}}
}
function clock(get,set,secs,end){if(!secs)return()=>{};const t=setInterval(()=>{if(paused())return;const n=get()-1;set(n);const c=$('#dock .clock');if(c){c.textContent=Math.max(0,n);c.classList.toggle('low',n<=5)}if(n<=5&&n>0)sfx.tick();if(n<=0)end()},1000);return()=>clearInterval(t)}
async function hostGuess(t,label,secs,canQuit){let left=secs;
 dock(say(`${nm(t)}: ${label}`)+`<div class="row" style="justify-content:center"><button class="btn stop" id="bad">Wrong answer<kbd>X</kbd></button><button class="btn" id="key">Open answer key</button>${canQuit?GIVEUP:''}${secs?`<div class="clock" role="timer">${left}</div>`:''}</div><p class="hint">Host: click the matching shutter, or press its number.</p><p class="err"></p>`);
 $('#board').classList.add('hosting');drawKey();
 return wait(ok=>{hostPick=i=>{if(i<0||(i<G.q.a.length&&!G.open.has(i)))ok(i)};
  $('#bad').onclick=()=>hostPick(-1);if(canQuit)$('#giveup').onclick=()=>ok(-2);$('#key').onclick=openKey;$$('#board .shut').forEach((b,i)=>b.onclick=()=>hostPick?.(i));
  const k=e=>{if(paused()||e.repeat||e.ctrlKey||e.metaKey)return;if(e.key.toLowerCase()==='x')hostPick(-1);else if(/^[1-8]$/.test(e.key))hostPick(+e.key-1)};addEventListener('keydown',k);
  const c=clock(()=>left,v=>left=v,secs,()=>{});// host decides, the clock only warns
  return()=>{hostPick=null;removeEventListener('keydown',k);c();$('#board').classList.remove('hosting')}})}
async function cpuGuess(label){
 const closed=G.q.a.map((_,i)=>i).filter(i=>!G.open.has(i));
 const chance=[.42,.6,.8][G.level]*(.62+.38*closed.length/G.q.a.length);
 let i=-1,text;
 if(Math.random()<chance){let tot=closed.reduce((s,k)=>s+G.q.a[k].p,0),x=Math.random()*tot;i=closed.find(k=>(x-=G.q.a[k].p)<0)??closed[0];text=G.q.a[i].t}
 else text=G.wrong.pop()||shuffle(['I have no idea','Umm… pass','My mind went blank'])[0];
 dock(say(`${nm(1)}: ${label}`)+`<div class="cpu">Thinking…</div>`);await sleep(1100+rnd(1300));
 for(let n=1;n<=text.length;n++){$('#dock .cpu').textContent=text.slice(0,n);await sleep(50)}
 await sleep(600);return{i}}

function buzz(){const solo=G.mode==='solo';
 dock(say('Hands on the buzzer!')+`<div class="row" style="justify-content:center">${solo?'<button class="btn main big" data-b="0">Buzz in<kbd>Space</kbd></button>':`<button class="btn main big" data-b="0">${esc(G.names[0])}<kbd>A</kbd></button><button class="btn b big" data-b="1">${esc(G.names[1])}<kbd>L</kbd></button>`}</div>`);
 document.activeElement?.blur();
 return wait(ok=>{const hit=t=>{sfx.bell();ok(t)};$$('#dock [data-b]').forEach(b=>b.onclick=()=>hit(+b.dataset.b));
  const k=e=>{if(paused()||e.repeat)return;const c=e.key.toLowerCase();if(solo){if(c===' '){e.preventDefault();hit(0)}}else if(c==='a')hit(0);else if(c==='l')hit(1)};addEventListener('keydown',k);
  let left=solo?[8,6,4][G.level]*1000+rnd(3500):0;const t=solo?setInterval(()=>{if(!paused()&&(left-=100)<=0)hit(1)},100):0;
  return()=>{removeEventListener('keydown',k);clearInterval(t)}})}

async function good(i){openShop(i);G.bank+=G.q.a[i].p;setBank();sfx.good();setLight(light+(G.rounds===Infinity?.008:.03));drawKey();await sleep(1150)}

async function round(n){
 G.q=pickQuestions(1,G.src,G.used)[0];G.open=new Set();G.bank=0;G.wrong=shuffle(G.q.w);const last=G.rounds-1;
 const alone=G.mode==='alone',endless=G.rounds===Infinity;
 G.mult=endless?(n%3===2?2:1):n===last&&G.rounds>3?3:(n===last||(n===last-1&&G.rounds>3))?2:1;
 const other=t=>1-t,T=G.time;
 setStrikes(0);setBank();active(-1);$('#question').textContent=`Round ${n+1}`;drawBoard(G.q);drawKey();dock(say('Next stop…'));
 await train(`Round ${n+1}${G.mult>1?' • '+['','','Double','Triple'][G.mult]:''}`);
 let ctl=-1;
 if(alone){ctl=0;active(0,'Your turn');$('#question').textContent=`Round ${n+1}`;await choose(say('Ready for the next question?'),[{t:'Show the question',c:'main'}]);$('#question').textContent=G.q.q}
 else{
 $('#question').textContent=`Round ${n+1}: Face-off`;
 await choose(say(G.mode==='solo'?'Get ready to buzz in when the question goes up.':'Send one player from each team to the buzzers.'),[{t:'Show the question',c:'main'}]);
 $('#question').textContent=G.q.q;
 /* face-off */
 const first=await buzz();
 const g1=await guess(first,'What’s your answer?',T&&Math.min(T,20));
 if(g1.i>=0)await good(g1.i);else{sfx.horn();flash(1,1);await sleep(1100)}
 if(g1.i===0)ctl=first;
 else{const g2=await guess(other(first),g1.i>0?'Can you beat it?':'Your chance.',T&&Math.min(T,20));
  if(g2.i>=0)await good(g2.i);else{sfx.horn();flash(1,1);await sleep(1100)}
  if(g1.i>=0||g2.i>=0)ctl=g2.i>=0&&(g1.i<0||g2.i<g1.i)?other(first):first;
  for(let k=0,t=first;ctl<0;k++,t=other(t)){if(k===4){ctl=first;break}const g=await guess(t,'Still up for grabs.',T&&Math.min(T,20));
   if(g.i>=0){await good(g.i);ctl=t}else{sfx.horn();flash(1,1);await sleep(1100)}}}
 /* play or pass */
 active(ctl,'Won the face-off');
 if(G.mode==='solo'&&ctl===1){const p=Math.random()<.12;dock(say(`${nm(1)} won the face-off and will ${p?'pass':'play'}.`));await sleep(1900);if(p)ctl=0}
 else if(await choose(say(`${nm(ctl)} won the face-off. Play this one or pass it?`),[{t:'Play',c:ctl?'b':'main'},{t:'Pass'}]))ctl=other(ctl);
 }
 /* main play */
 let strikes=0,quit=false;const cpuLimit=G.free&&G.mode==='solo'&&ctl===1?[3,4,6][G.level]:Infinity;
 while(!quit&&(G.free||strikes<3)&&G.open.size<G.q.a.length){
  const g=await guess(ctl,['Give me a popular answer.','What else?','Keep it going.'][rnd(3)],T,G.free);
  if(g.quit)quit=true;
  else if(g.i>=0)await good(g.i);else{strikes++;setStrikes(strikes);sfx.horn();G.free?flash(1,1):flash(strikes);await sleep(1200);
   if(strikes>=cpuLimit){quit=true;dock(say(`${nm(1)} gives up.`));await sleep(1500)}}}
 const over=quit||(!G.free&&strikes===3);
 let win=ctl,msg;
 if(alone)msg=quit?'You keep the pot':over?'Three red lights, but you keep the pot':'You opened every shop';
 else if(over){const s=other(ctl);active(s,'Chance to steal');const g=await guess(s,'One guess to steal the pot.',T);
  if(g.i>=0){await good(g.i);win=s;msg=`${nm(s)} stole it`}else{sfx.horn();flash(1,1);await sleep(1100);msg=`No steal. ${nm(ctl)} kept the pot`}}
 else msg=`${nm(ctl)} opened every shop`;
 const pts=G.bank*G.mult;G.score[win]+=pts;if(alone&&G.score[0]>G.best){G.newBest=true;store.set('best',{...store.get('best',{}),[G.bestKey]:G.score[0]})}
 setScores();active(win,`+${pts} points`);sfx.win();
 for(let i=G.q.a.length-1;i>=0;i--)if(!G.open.has(i)){openShop(i,true);await sleep(420)}
 drawKey();
 return 1===await choose(say(`${msg}: ${pts} points${G.mult>1?` (${G.bank} × ${G.mult})`:''}.`),[{t:n===last?(alone?'See your score':'See who won'):'Next round',c:'main'},...(endless?[{t:'End game'}]:[])])}

/* ---------- Rush Hour ---------- */
const GOAL=150;
function drawRush(qs,A,o){// A[r][k]={t,p,shown}
 const cell=(r,k)=>{const x=A[r][k];if(!x)return'<div class="an"></div>';if(o.hide===r)return'<div class="an"><span>Hidden</span></div>';return`<div class="an ${x.shown?'lit':''}"><span>${esc(x.t||'No answer')}</span>${x.shown?`<b>${x.p}</b>`:''}</div>`};
 $('#rush').innerHTML=`<div class="rr hd"><div class="q">Question</div><div>First run</div><div>Second run</div></div>`+qs.map((q,k)=>`<div class="rr ${o.cur===k?'cur':''}"><div class="q">${o.seen>k?esc(q.q):'…'}</div>${cell(0,k)}${cell(1,k)}</div>`).join('')+`<div class="total">${A.flat().reduce((s,x)=>s+(x&&x.shown&&(o.hide===undefined)?x.p:0),0)} / ${GOAL}</div>`}
async function rushRun(r,qs,A,secs){
 let left=secs,queue=[0,1,2,3,4],seen=r?5:0,note='';
 const hide=r?0:undefined;
 while(queue.length&&left>0){const k=queue[0];seen=Math.max(seen,k+1);$('#question').textContent=qs[k].q;drawRush(qs,A,{cur:k,seen,hide});
  dock(say(note||`Question ${k+1} of 5`)+`<form><input type="text" maxlength="40" aria-label="Your answer" placeholder="Type fast" autocomplete="off" spellcheck="false"><button class="btn main">Answer</button><button type="button" class="btn" id="skip">Skip</button><div class="clock">${left}</div></form>`);note='';
  const v=await wait(ok=>{const f=$('#dock form');f.querySelector('input').focus({preventScroll:true});f.onsubmit=e=>{e.preventDefault();ok(f.querySelector('input').value.trim())};$('#skip').onclick=()=>ok('');return clock(()=>left,x=>left=x,1,()=>ok(null))});
  if(v===null)break;
  if(!v){queue.push(queue.shift());continue}
  const i=match(qs[k],v),x=A[0][k];
  if(r&&x&&x.t&&((i>=0&&i===x.i)||toks(v).join('')===toks(x.t).join(''))){sfx.horn();note='That one was used in the first run. Try another.';continue}
  sfx.tick();A[r][k]={t:v,i,p:i>=0?qs[k].a[i].p:0};queue.shift()}
 for(let k=0;k<5;k++)A[r][k]=A[r][k]||{t:'',i:-1,p:0}}
async function rush(t){
 const qs=pickQuestions(5,G.src,G.used),A=[[],[]],solo=G.mode==='solo'||G.mode==='alone';
 $('#board').hidden=true;$('#rush').hidden=false;setStrikes(0);$('#question').textContent='Rush Hour';active(t,'Rush Hour');G.q=null;if(keyWin&&!keyWin.closed)keyWin.close();
 $('.mid').hidden=true;$('.score').classList.add('duo');$$('.paper').forEach(p=>p.remove());drawRush(qs,A,{seen:0});dock('');await train('Rush Hour');
 await choose(say(`${nm(t)}, answer five questions as fast as you can. Two runs, ${GOAL} points to win.`)+`<p class="hint">${solo?'You run both times, but you can’t repeat an answer.':'Pick two runners. The second one should look away now.'}</p>`,[{t:'Start the clock',c:'main'}]);
 const reveal=async r=>{for(let k=0;k<5;k++){$('#question').textContent=qs[k].q;A[r][k].shown=true;drawRush(qs,A,{cur:k,seen:5});A[r][k].p?sfx.good():sfx.low();if(A[r][k].p)setLight(light+.03);await sleep(1150)}};
 await rushRun(0,qs,A,40);dock(say('Time! Let’s see how that did.'));await reveal(0);
 const sum=()=>A.flat().reduce((s,x)=>s+x.p,0);
 $('#question').textContent='Rush Hour';
 if(sum()<GOAL){await choose(say(`${sum()} points so far. ${GOAL-sum()} to go.`),[{t:solo?'Start the second run':'Bring in the second runner',c:'main'}]);
  if(!solo){drawRush(qs,A,{seen:5,hide:0});await choose(say('First answers are hidden. Ready?'),[{t:'Start the clock',c:'main'}])}
  await rushRun(1,qs,A,45);dock(say('Time! Adding it up.'));await reveal(1)}
 return sum()}

/* ---------- a whole game ---------- */
function ticker(){for(let i=0;i<90;i++){const p=document.createElement('div');p.className='paper';p.style.cssText=`left:${Math.random()*100}%;background:${['#ffc21a','#5cc4ff','#fff','#2fcf83','#ff4a36'][i%5]};animation-duration:${3+Math.random()*3}s;animation-delay:${Math.random()*2}s`;document.body.append(p);setTimeout(()=>p.remove(),8500)}}
async function playGame(cfg){
 run++;pending?.reject();
 G={...cfg,score:[0,0],bank:0,mult:1,open:new Set(),used:new Set(),bestKey:cfg.rounds+(cfg.free?'-free':''),best:store.get('best',{})[cfg.rounds+(cfg.free?'-free':'')]||0,newBest:false};
 show('game');$('#board').hidden=false;$('#rush').hidden=true;$('.mid').hidden=false;$('.score').classList.remove('duo');
 [0,1].forEach(i=>{$(`.t${i} .nm`).textContent=G.names[i];$(`.t${i} .dot`).textContent=[...G.names[i]][0].toUpperCase()});setScores();setLight(.16);
 try{
  for(let n=0;n<G.rounds;n++)if(await round(n))break;
  const alone=G.mode==='alone';
  const w=alone?0:G.score[0]===G.score[1]?-1:+(G.score[1]>G.score[0]);let end;
  active(w,w<0?'':'Winner');
  if(w<0){$('#question').textContent='It’s a tie!';end=`Both teams finished on ${G.score[0]}.`;sfx.win()}
  else{$('#question').textContent=`${G.names[w]} win${G.mode==='solo'&&w===0&&/^(me|you|i)$/i.test(G.names[0])?'':'s'}!`;sfx.win();end=`Final score: ${G.score[w]} to ${G.score[1-w]}.`;
   if(alone){$('#question').textContent=G.newBest?'New best score!':'Nice run!';active(0,'Final score');end=`You scored ${G.score[0]} points.${G.newBest?'':` Your best is ${G.best}.`}`}
   if(!(G.mode==='solo'&&w===1)){ticker();
    if(!await choose(say(end+' Ready for the bonus round?'),[{t:'Play Rush Hour',c:'main'},{t:'Skip it'}])){
     const s=await rush(w);
     if(s>=GOAL){$('#question').textContent='You lit up the whole city!';setLight(1);ticker();sfx.win();end=`Rush Hour cleared with ${s} points.`}
     else{$('#question').textContent='So close!';sfx.low();end=`${s} points in Rush Hour. You needed ${GOAL}.`}}}
   else end+=' Ask for a rematch.'}
  if(await choose(say(end),[{t:'Play again',c:'main'},{t:'Main menu'}]))home();else setTimeout(()=>playGame(cfg))
 }catch(e){if(!(e instanceof Quit))throw e}}
function home(){run++;pending?.reject();G=null;if(keyWin&&!keyWin.closed)keyWin.close();$('#train').classList.remove('go');$('#flash').innerHTML='';show('menu');setLight(.35)}

/* ---------- menus ---------- */
const HINT={alone:'Just you against the board. No opponent, no steals, and your best score is saved.',solo:'You type your answers. The computer runs the other team.',type:'Share one keyboard or screen. Whoever’s turn it is types.',host:'Teams answer out loud. The host opens the shutters and gets an answer key in a separate window. Best on a TV.'};
function syncSetup(){const m=setupForm.elements.mode.value;$('#modeHint').textContent=HINT[m];$('#levelBox').hidden=m!=='solo';$('#n1box').hidden=m==='alone';$('#roundHint').hidden=setupForm.elements.rounds.value!=='0';$('#n0l').textContent=m==='alone'?'Your name':m==='solo'?'Your team':'Left team';
 $('#srcHint').textContent=mine.length?`You have ${mine.length} of your own.`:'You haven’t added any of your own yet.'}
const setupForm=$('#setupForm');setupForm.onchange=syncSetup;
$('#toSetup').onclick=()=>{show('setup');syncSetup()};
setupForm.onsubmit=e=>{e.preventDefault();const f=setupForm.elements,a=$('#n0').value.trim()||'Uptown',b=f.mode.value==='alone'?'Best score':$('#n1').value.trim()||'Downtown';
 playGame({mode:f.mode.value,names:[a,b],rounds:+f.rounds.value||Infinity,time:+f.time.value,level:+f.level.value,free:f.tries.value==='0',src:f.src.value})};
$$('[data-home]').forEach(b=>b.onclick=home);
$('#helpBtn').onclick=()=>$('#help').showModal();
$$('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('#quit').onclick=()=>$('#quitDlg').showModal();$('#quitYes').onclick=()=>{$('#quitDlg').close();home()};
const muteLabel=()=>$('#mute').textContent='Sound: '+(muted?'off':'on');$('#mute').onclick=()=>{muted=!muted;store.set('mute',muted);muteLabel()};muteLabel();
const musicLabel=()=>$('#music').textContent='Music: '+(musicOn?'on':'off');$('#music').onclick=()=>{musicOn=!musicOn;store.set('music',musicOn);musicLabel();musicOn?startMusic():stopMusic()};musicLabel();

/* ---------- question editor ---------- */
let editing=-1;
$('#qAns').innerHTML=[...Array(8)].map((_,i)=>`<div class="ans"><input type="text" maxlength="120" aria-label="Answer ${i+1}" placeholder="Answer ${i+1}"><input type="number" min="1" max="100" aria-label="Points for answer ${i+1}" placeholder="Points"></div>`).join('');
function fillForm(x){$('#qText').value=x?x.q:'';$$('#qAns .ans').forEach((r,i)=>{r.children[0].value=x?.a[i]?.t||'';r.children[1].value=x?.a[i]?.p||''});$('#qSave').textContent=x?'Save changes':'Save question';$('#qErr').textContent=''}
function saveMine(){if(!store.set('mine',mine))$('#qErr').textContent='This browser won’t save questions. They’ll last until you close the game, so export a copy.'}
function drawList(){$('#qList').innerHTML=mine.length?mine.map((x,i)=>`<div class="item"><p>${esc(x.q)}</p><button class="btn small" data-e="${i}">Edit</button><button class="btn small" data-d="${i}">Delete</button></div>`).join(''):'<p>No questions yet. Add your first one below.</p>';
 $$('[data-e]').forEach(b=>b.onclick=()=>{editing=+b.dataset.e;fillForm(mine[editing]);$('#qText').focus()});
 $$('[data-d]').forEach(b=>b.onclick=()=>{if(b.textContent==='Delete'){b.textContent='Really delete?';return}mine.splice(+b.dataset.d,1);editing=-1;fillForm();saveMine();drawList()})}
$('#toEdit').onclick=()=>{editing=-1;fillForm();drawList();show('edit')};
$('#qForm').onsubmit=e=>{e.preventDefault();const err=t=>$('#qErr').textContent=t,q=$('#qText').value.trim();if(!q)return err('Write a question first.');
 const a=[];for(const r of $$('#qAns .ans')){const t=r.children[0].value.trim(),p=+r.children[1].value;if(!t)continue;if(!(p>=1&&p<=100))return err(`Give “${t}” between 1 and 100 points.`);a.push({t,p})}
 if(a.length<3)return err('Add at least 3 answers.');const c=cleanMine([{q,a}]);if(!c.length)return err('One of the answers is blank before the slash.');
 if(editing>=0)mine[editing]=c[0];else mine.push(c[0]);editing=-1;fillForm();saveMine();drawList()};
$('#qExport').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(mine,null,1)],{type:'application/json'}));a.download='popular-answer-questions.json';a.click()};
$('#qImport').onclick=()=>$('#qFile').click();
$('#qFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const add=cleanMine(JSON.parse(await f.text()));if(!add.length)throw 0;const have=new Set(mine.map(x=>x.q));mine.push(...add.filter(x=>!have.has(x.q)));saveMine();drawList()}catch{$('#qErr').textContent='That file doesn’t have any questions in it. Use a file exported from this game.'}};

lightNow=light=.35;drawCity();
