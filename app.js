'use strict';
const $=(s,r=document)=>r.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const qs=new URLSearchParams(location.search);
const MID=+qs.get('mid')||new Date(2027,0,1).getTime(),DEMO=!!+qs.get('mid');
const LS={get(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const seedRng=s=>{let h=1779033703^s.length;for(let i=0;i<s.length;i++){h=Math.imul(h^s.charCodeAt(i),3432918353);h=h<<13|h>>>19}return()=>{h|=0;h=h+0x6D2B79F5|0;let t=Math.imul(h^h>>>15,1|h);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
const shuffle=(a,r)=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const ABC='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const newCode=()=>[...crypto.getRandomValues(new Uint8Array(8))].map(x=>ABC[x%ABC.length]).join('');
const cleanCode=s=>String(s).toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,8);
const after=()=>Date.now()>=MID,CUT=MID+(DEMO?60000:600000),closed=()=>Date.now()>=CUT;

/* ---------- ข้อมูลห้อง ---------- */
let R=null,net=null,tab='room',peek=-1,deck=[],onAt={},answered=null,joining=false,swing=false;
const me=()=>R&&R.docs[R.id];
const people=()=>Object.values(R.docs).filter(d=>!d.gone).sort((a,b)=>a.t-b.t||(a.id<b.id?-1:1));
const isOn=id=>id===R.id||Date.now()-(onAt[id]||0)<35000;
const save=()=>LS.set('mf:'+R.code,R);
const obj=o=>o&&typeof o==='object'&&!Array.isArray(o)?o:{};
function cleanDoc(d){
  if(!d||!/^[a-z0-9]{6,20}$/.test(d.id)||typeof d.name!=='string'||!d.name.trim()||!Number.isFinite(d.v))return null;
  return{id:d.id,name:[...d.name].slice(0,16).join(''),c:(d.c|0)&7,v:d.v,t:+d.t||0,votes:obj(d.votes),sw:d.sw|0,gone:!!d.gone,f:Number.isInteger(d.f)?d.f:-1,rs:obj(d.rs),cf:obj(d.cf),
    ms:(Array.isArray(d.ms)?d.ms:[]).slice(0,300).filter(m=>m&&M[m.k]).map(m=>({k:m.k,to:String(m.to||''),s:m.s|0,w:String(m.w||''),tr:m.tr|0})),
    acc:(Array.isArray(d.acc)?d.acc:[]).slice(0,200).filter(a=>a&&a.id&&a.to).map(a=>({id:String(a.id),to:String(a.to)}))}}
const cleanS=s=>s&&Number.isInteger(s.n)&&s.n>=0?{n:s.n,st:s.st?1:0,cu:Object.fromEntries(Object.entries(obj(s.cu)).map(([k,v])=>[k,[...String(v)].slice(0,90).join('')]))}:null;
const cmpS=(a,b)=>a.n-b.n||(x=>x[0]===x[1]?0:x[0]>x[1]?1:-1)([a.cu[a.n]||'',b.cu[b.n]||''])||a.st-b.st;
let healT;
const heal=()=>{clearTimeout(healT);healT=setTimeout(()=>{if(me())net.send('p/'+R.id,me(),true)},900)};
function takeDoc(d){
  d=cleanDoc(d);if(!d)return;const cur=R.docs[d.id];
  if(cur&&cur.v>=d.v){if(cur.v>d.v&&d.id===R.id)heal();return}
  R.docs[d.id]=d;if(d.id===R.id&&d.gone){d.gone=false;d.v++;heal()}
  changed()}
function takeS(s){s=cleanS(s);if(!s)return;if(cmpS(s,R.s)>0){const old=R.s;R.s=s;if(s.n!==old.n)buzz(40);changed()}}
function upd(fn){const d=me();if(!d)return;fn(d);d.v++;net.send('p/'+d.id,d,true);changed()}
function setS(s){if(cmpS(s,R.s)<=0)return;R.s=s;net.send('s',s,true);changed()}
let saveT;
function changed(){clearTimeout(saveT);saveT=setTimeout(save,150);queue()}
let q=false;function queue(){if(q)return;q=true;requestAnimationFrame(()=>{q=false;render()});}
const beat=()=>{if(me()&&net.up&&document.visibilityState==='visible')net.send('h/'+R.id,{t:1},false)};
let lastHi=0,lastQ=0;
const handlers={
  change(){queue()},
  up(l){beat();net.send('q',{t:1},false,l);setTimeout(()=>{if(!l.up)return;
    for(const d of Object.values(R.docs))if((l.seen[d.id]||0)<d.v)net.send('p/'+d.id,d,true,l);
    if(R.s.n&&(!l.s||cmpS(R.s,l.s)>0))net.send('s',R.s,true,l)},2500)},
  msg(l,path,o){
    if(path==='q'){if(me()&&Date.now()-lastQ>8000){lastQ=Date.now();setTimeout(()=>{net.send('p/'+R.id,me(),true);if(R.s.n)net.send('s',R.s,true)},200+Math.random()*900)}}
    else if(path==='s'){const s=cleanS(o);if(s){l.s=s;takeS(s)}}
    else if(path[0]==='p'){if(o&&path==='p/'+o.id){l.seen[o.id]=Math.max(l.seen[o.id]||0,+o.v||0);takeDoc(o)}}
    else if(path[0]==='h'){const id=path.slice(2),was=isOn(id);onAt[id]=Date.now();if(!was){if(Date.now()-lastHi>2500){lastHi=Date.now();beat()}queue()}}}};

/* ---------- กติกา ---------- */
const qText=n=>R.s.cu[n]||Q[deck[(n-1)%deck.length]];
const shown=()=>R.s.n-(R.s.st?0:1);
function tally(n){const c={};for(const d of people()){const to=d.votes[n];if(to&&R.docs[to]&&!R.docs[to].gone)c[to]=(c[to]||0)+1}return Object.entries(c).sort((a,b)=>b[1]-a[1])}
const winners=n=>{const t=tally(n);return t.length?t.filter(x=>x[1]===t[0][1]).map(x=>x[0]):[]};
function titles(){const o={};for(let n=1;n<=shown();n++)for(const w of winners(n))(o[w]=o[w]||[]).push(n);return o}
const verdict=(d,i)=>{const m=d.ms[i];return m.s===1?1:m.s===4?((R.docs[m.w]||{cf:{}}).cf||{})[d.id+':'+i]:undefined};
const okMs=d=>d.ms.map((m,i)=>({m,i})).filter(x=>verdict(d,x.i)===1);
const waitMs=d=>d.ms.map((m,i)=>({m,i})).filter(x=>x.m.s===4&&verdict(d,x.i)!==1);
const catches=d=>d.acc.filter(a=>(R.docs[a.to]||{rs:{}}).rs[a.id]===1).length;
function score(d){let s=okMs(d).reduce((a,x)=>a+M[x.m.k][1],0);for(const a of d.acc){const r=(R.docs[a.to]||{rs:{}}).rs[a.id];if(r===1)s+=2;else if(r===0)s-=1}return s}
/* แต้มเท่ากัน: จำนวนภารกิจ > จำนวนจับโป๊ะ > ชนะโหวต > จับสลากจากรหัสห้อง ทุกเครื่องได้ผลเดียวกัน */
const TIE=['จำนวนภารกิจที่สำเร็จ','จำนวนครั้งที่จับโป๊ะได้','จำนวนครั้งที่ชนะโหวต','การจับสลากของระบบ'];
function ranking(){const tt=titles();return people().map(d=>{const p=score(d);return{d,p,k:[p,okMs(d).length,catches(d),(tt[d.id]||[]).length,seedRng(R.code+d.id)()]}}).sort((a,b)=>{for(let i=0;i<5;i++)if(a.k[i]!==b.k[i])return b.k[i]-a.k[i];return a.d.id<b.d.id?-1:1})}
const pending=()=>closed()?0:people().reduce((a,d)=>a+d.ms.filter((m,i)=>m.s===4&&verdict(d,i)===undefined).length,0);
const mText=m=>M[m.k][0].replace('{x}',(R.docs[m.to]||{name:'เพื่อนคนไหนก็ได้'}).name);
function draw(d){
  const others=people().filter(x=>x.id!==d.id),used=new Set(d.ms.map(m=>m.k));
  let pool=M.map((_,k)=>k).filter(k=>!used.has(k)&&(others.length||!M[k][0].includes('{x}')));if(!pool.length)pool=M.map((_,k)=>k).filter(k=>others.length||!M[k][0].includes('{x}'));
  const k=pool[Math.floor(Math.random()*pool.length)],x=M[k][0].includes('{x}');
  d.ms.push({k,to:x?others[Math.floor(Math.random()*others.length)].id:'',s:0})}
const openMs=d=>d.ms.map((m,i)=>({m,i})).filter(x=>x.m.s===0);
const deal=d=>{while(openMs(d).length<3)draw(d)};
function fortune(f){const r=seedRng(R.code+'/'+f);return{h:F.h[f%F.h.length],w:F.w[Math.floor(r()*F.w.length)],m:F.m[Math.floor(r()*F.m.length)],l:F.l[Math.floor(r()*F.l.length)],d:F.d[Math.floor(r()*F.d.length)]}}
let revT=null;
function autoReveal(){
  if(!R.s.n||R.s.st||!me()){clearTimeout(revT);revT=null;return}
  const on=people().filter(d=>isOn(d.id)),ok=on.length>1&&on.every(d=>d.votes[R.s.n]);
  if(ok&&!revT){const n=R.s.n;revT=setTimeout(()=>{revT=null;if(R.s.n===n&&!R.s.st&&people().filter(d=>isOn(d.id)).every(d=>d.votes[n]))setS({...R.s,st:1})},1600)}
  if(!ok){clearTimeout(revT);revT=null}}
let knownAcc=null,knownCf=null;
function watchAcc(){
  const d=me();if(!d)return;
  const now={};for(const a of d.acc){const r=(R.docs[a.to]||{rs:{}}).rs[a.id];if(r!==undefined)now[a.id]=r}
  if(knownAcc)for(const a of d.acc)if(now[a.id]!==undefined&&knownAcc[a.id]===undefined)toast(now[a.id]?`จับโป๊ะ${R.docs[a.to].name}ได้ รับไป 2 แต้ม`:`ทาย${R.docs[a.to].name}ผิด หัก 1 แต้ม`);
  knownAcc=now;
  const cf={};d.ms.forEach((m,i)=>{if(m.s===4)cf[i+m.w]=verdict(d,i)});
  if(knownCf)d.ms.forEach((m,i)=>{const k=i+m.w;if(m.s===4&&cf[k]!==undefined&&knownCf[k]===undefined)toast(cf[k]?`${R.docs[m.w].name}ยืนยันแล้ว ได้ ${M[m.k][1]} แต้ม`:`${R.docs[m.w].name}ไม่ยืนยัน ขอพยานคนอื่นได้ในหน้าภารกิจ`)});
  knownCf=cf;
  if(closed()||$('#sheet').open||!$('#ov').hidden)return;
  for(const p of people())if(p.id!==d.id)for(let i=0;i<p.ms.length;i++)if(p.ms[i].s===4&&p.ms[i].w===d.id&&d.cf[p.id+':'+i]===undefined){buzz([60,60,60]);return sheetWitness(p,i)}
  if(after())return;
  for(const p of people())for(const a of p.acc)if(a.to===d.id&&d.rs[a.id]===undefined){buzz([60,60,60]);return sheetAccused(p,a)}}

/* ---------- ชิ้นส่วนหน้าจอ ---------- */
const hue=d=>Object.values(R.docs).sort((a,b)=>a.t-b.t||(a.id<b.id?-1:1)).indexOf(R.docs[d.id])%8;
const initial=n=>(n.match(/[ก-ฮA-Za-z0-9]/)||[[...n][0]])[0].toUpperCase();
const face=(d,x='')=>`<span class="face ${x}" style="--pc:var(--c${hue(d)})" aria-hidden="true">${esc(initial(d.name))}</span>`;
const link=()=>location.origin+location.pathname+location.search+'#'+R.code;
const buzz=p=>{try{navigator.vibrate&&navigator.vibrate(p)}catch(e){}};
function toast(t,act){const e=document.createElement('div');e.innerHTML=`<span>${esc(t)}</span>`;if(act){const b=document.createElement('button');b.textContent=act[0];b.onclick=()=>{act[1]();e.remove()};e.append(b)}$('#toast').append(e);setTimeout(()=>e.remove(),act?7000:4200)}
function paint(el,html){if(el._h===html)return;const a=document.activeElement,key=a&&el.contains(a)&&a.dataset.a?[a.dataset.a,a.dataset.v||'']:null;el._h=html;el.innerHTML=html;
  const ph=-(Date.now()/1000%80)+'s';el.querySelectorAll('.spin,.cab>span').forEach(e=>e.style.animationDelay=ph);
  if(key){const b=[...el.querySelectorAll('[data-a]')].find(x=>x.dataset.a===key[0]&&(x.dataset.v||'')===key[1]);if(b)b.focus({preventScroll:true})}}
function clockHtml(ms){const s=Math.max(0,Math.ceil(ms/1000)),f=[s/3600|0,(s/60|0)%60,s%60].map(x=>String(x).padStart(2,'0'));return f.map(x=>[...x].map(c=>`<b>${c}</b>`).join('')).join('<i>:</i>')}
function renderTop(){
  const n=people().filter(d=>isOn(d.id)).length,st=net&&net.up?`อยู่ในห้อง ${n} คน`:'กำลังต่อห้องกลาง';
  paint($('#top'),`<div class="bulbs"><div class="sign">${after()?`<div class="clock">สวัสดีปีใหม่</div>`:`<div class="clock" role="timer" aria-label="เวลาถึงเที่ยงคืน">${clockHtml(MID-Date.now())}</div>`}<div class="side">${after()?'2027 แล้วนะ':DEMO?'ห้องลองเล่น':'ถึงเที่ยงคืน'}<br>${st}</div></div></div>`)}
function renderTabs(){
  const nv=R.s.n&&!R.s.st&&!me().votes[R.s.n],T=[['room','ห้องกลาง'],['vote','โหวตลับ',nv?'ใหม่':''],['ms','ภารกิจ'],['ft','เซียมซี',after()&&me().f<0?'เขย่า':'']];
  paint($('#tabs'),'<div>'+T.map(t=>`<button data-a="tab" data-v="${t[0]}"${tab===t[0]?' aria-current="page"':''}>${t[1]}${t[2]?`<span class="new">${t[2]}</span>`:''}</button>`).join('')+'</div>')}
function wheel(){
  const p=people(),n=Math.max(8,p.length);let spokes='';for(let i=0;i<n;i++){const a=i/n*Math.PI*2;spokes+=`M50 50L${(50+41*Math.sin(a)).toFixed(2)} ${(50-41*Math.cos(a)).toFixed(2)}`}
  return `<div class="wheel"><div class="spin"><svg viewBox="0 0 100 100" aria-hidden="true"><g fill="none" stroke="var(--line)"><path d="${spokes}" stroke-width=".8"/><circle cx="50" cy="50" r="41" stroke="var(--gold)" stroke-width="1.6"/><circle cx="50" cy="50" r="34" stroke-width=".8"/></g></svg>${Array.from({length:n},(_,i)=>`<div class="seat" style="--a:${(i*360/n).toFixed(2)}deg"><div class="cab"><span><em>${p[i]?face(p[i],isOn(p[i].id)?'':'off'):'<span class="empty" style="display:block"></span>'}</em></span></div></div>`).join('')}</div><div class="hub"><strong>${p.length}</strong>คนในวง</div></div>`}
function vRoom(){
  const rk=ranking(),tt=titles(),dn=d=>okMs(d).length;
  if(after())return vResult(rk,tt);
  return `<div class="stack big">${wheel()}<button class="btn wide" data-a="invite">ชวนเพื่อนเข้าห้อง</button>
  <section><h2>คะแนนตอนนี้</h2><ol class="list">${rk.map(({d,p})=>`<li>${face(d,'s'+(isOn(d.id)?'':' off'))}<span class="nm">${esc(d.name)}${d.id===R.id?' (คุณ)':''}<small>ทำภารกิจแล้ว ${dn(d)} ข้อ${(tt[d.id]||[]).length?` ชนะโหวต ${tt[d.id].length} ครั้ง`:''}</small></span><span class="pts">${p}</span></li>`).join('')}</ol></section>
  <section><h2>กติกาหาแชมป์</h2><ul class="rules"><li>แชมป์มีคนเดียว คือคนที่แต้มสูงสุดตอนเที่ยงคืน</li><li>ภารกิจได้แต้มเมื่อเพื่อนที่เห็นกดยืนยันให้</li><li>จับโป๊ะถูกได้ 2 แต้ม ผิดหัก 1 ส่วนโหวตลับไม่คิดแต้ม</li><li>แต้มเท่ากันดูจำนวนภารกิจ แล้วจำนวนจับโป๊ะ แล้วจำนวนชนะโหวต ถ้ายังเท่ากันระบบจับสลาก</li><li>พยานกดยืนยันข้อที่ค้างได้ถึง 00:10 น. หลังจากนั้นผลถือว่าจบ</li></ul></section>
  <p class="soft small">เปิดหน้านี้ไว้ก่อนเที่ยงคืนสัก 1 นาที ทุกเครื่องจะนับถอยหลังพร้อมกัน</p>
  <button class="btn line slim" data-a="more">ตั้งค่าห้อง</button></div>`}
const canKick=d=>score(d)===0&&!d.ms.some(m=>m.s===4)&&!isOn(d.id);
const asTitle=t=>t.startsWith('ใคร')?'คนที่'+t.slice(3):t;
function vResult(rk,tt){
  const top=rk.length&&rk[0].p>0?rk[0]:null,wait=pending(),tie=top&&rk[1]&&rk[1].p===top.p?TIE[[1,2,3,4].find(i=>top.k[i]!==rk[1].k[i])-1]:'';
  return `<div class="stack big"><section class="win"><h1>${!top?'ปิดงานวัด':wait?'นำอยู่ตอนนี้':'แชมป์ปี 2026'}</h1>${top?`${face(top.d)}<h2>${esc(top.d.name)}</h2><p>${top.p} แต้ม</p>${tie?`<p class="soft">แต้มเท่ากับ${esc(rk[1].d.name)} ตัดสินด้วย${tie}</p>`:''}`:'<p>ไม่มีใครได้แต้ม ปีนี้จึงไม่มีแชมป์</p>'}${wait?`<p>รอพยานยืนยันอีก ${wait} ข้อ ผลจะนิ่งไม่เกิน ${DEMO?'1 นาทีหลังเที่ยงคืน':'00:10 น.'}</p>`:''}</section>
  <button class="btn wide" data-a="tab" data-v="ft">${me().f<0?'ไปเขย่าเซียมซีปี 2027':'ดูใบเซียมซีของฉัน'}</button>
  ${Object.keys(tt).length?`<section><h2>ตำแหน่งประจำปีของวง</h2><ul class="list">${people().filter(d=>tt[d.id]).map(d=>`<li>${face(d,'s')}<span class="nm">${esc(d.name)}${tt[d.id].slice(-4).map(n=>`<small>${esc(asTitle(qText(n)))}</small>`).join('')}</span></li>`).join('')}</ul></section>`:''}
  <section><h2>เปิดโปงภารกิจลับ</h2><ul class="list">${rk.map(({d,p})=>{const a=d.ms.map((m,i)=>({m,i})).filter(({m})=>m.s!==3);return `<li>${face(d,'s')}<span class="nm">${esc(d.name)}${a.sort((x,y)=>(verdict(d,y.i)===1)-(verdict(d,x.i)===1)).map(({m,i})=>`<small>${verdict(d,i)===1?'สำเร็จ':m.s===2?'โดนจับได้':m.s===4?(verdict(d,i)===0?'พยานไม่ยืนยัน':'รอพยาน'):'ยังไม่ได้ทำ'}: ${esc(mText(m))}${m.s===4&&R.docs[m.w]?` (พยาน ${esc(R.docs[m.w].name)})`:''}</small>`).join('')}</span><span class="pts">${p}</span></li>`}).join('')}</ul></section>
  <button class="btn line slim" data-a="again">ดูพลุอีกรอบ</button>${DEMO?'<button class="btn line slim" data-a="leave">จบการลอง กลับหน้าแรก</button>':''}</div>`}
function vVote(){
  const s=R.s,p=people();
  if(!s.n)return `<div class="stack big"><div class="booth"><h2>โหวตลับ<br>ใครในวงนี้กันแน่</h2></div><p>คำถามขึ้นทุกเครื่องพร้อมกัน แอบโหวตคนละเสียง พอครบทุกคนระบบเฉลยให้เอง บอกแค่ว่าใครโดนกี่เสียง ไม่บอกว่าใครโหวต ข้อนี้เล่นขำ ๆ ไม่คิดแต้ม</p><button class="btn wide" data-a="next">เริ่มข้อแรก</button>${p.length<3?'<p class="soft small">สนุกขึ้นเมื่อมี 3 คนขึ้นไป</p>':''}</div>`;
  const booth=`<div class="booth"><p>ข้อที่ ${s.n}</p><h2>${esc(qText(s.n))}</h2></div>`;
  if(!s.st){const mine=me().votes[s.n],v=p.filter(d=>d.votes[s.n]).length;
    return `<div class="stack big">${booth}<div class="pick">${p.map(d=>`<button data-a="pick" data-v="${d.id}" aria-pressed="${mine===d.id}">${face(d,'s')}<span>${esc(d.name)}</span></button>`).join('')}</div>
    <div class="row" style="justify-content:space-between"><span>โหวตแล้ว ${v} จาก ${p.length} คน</span>${v?`<button class="btn line slim" data-a="reveal">เฉลยเลย</button>`:`<button class="btn line slim" data-a="next">ข้ามข้อนี้</button>`}</div>${mine?'<p class="soft small">เปลี่ยนใจได้จนกว่าจะเฉลย</p>':''}</div>`}
  const t=tally(s.n),sum=t.reduce((a,b)=>a+b[1],0),w=winners(s.n).map(i=>R.docs[i]);
  return `<div class="stack big">${booth}${w.length?`<div class="win"><div class="row" style="justify-content:center">${w.map(d=>face(d)).join('')}</div><h2>${w.map(d=>esc(d.name)).join(' กับ ')}</h2></div><div class="stack" style="gap:8px">${t.map(([i,c])=>`<div class="bar" style="--p:${(c/sum).toFixed(3)};--pc:var(--c${hue(R.docs[i])})"><span>${esc(R.docs[i].name)}</span><span>${c} เสียง</span></div>`).join('')}</div>`:'<p>ข้อนี้ไม่มีใครโหวต</p>'}
  <button class="btn wide" data-a="next">ข้อต่อไป</button><button class="btn line wide" data-a="ask">ตั้งคำถามเอง</button></div>`}
function vMs(){
  const d=me();
  if(after())return `<div class="stack big"><h1>หมดเวลาแอบ</h1><p>ภารกิจทั้งหมดถูกเปิดโปงแล้ว ไปดูว่าใครทำอะไรไว้บ้าง</p><button class="btn wide" data-a="tab" data-v="room">ดูผลประกาศ</button></div>`;
  const o=openMs(d),others=people().filter(x=>x.id!==d.id);
  return `<div class="stack big"><div class="stack"><h1>ภารกิจลับ</h1><p>มีแค่คุณที่เห็น ทำสำเร็จแล้วเลือกเพื่อนที่เห็นเป็นพยาน แตะตั๋วเพื่อแอบดู มันจะพับกลับเองใน 12 วินาที</p></div>
  <div class="stack">${o.map(({m,i},j)=>{const pt=M[m.k][1];return peek===i?`<div class="tk"><div class="hd"><b>ตั๋วใบที่ ${j+1}</b><span>${pt} แต้ม</span></div><p class="tx">${esc(mText(m))}</p><div class="ft"><button class="btn slim" data-a="done" data-v="${i}">ทำสำเร็จแล้ว</button>${d.sw>0?`<button class="btn slim oncream" data-a="swap" data-v="${i}">เปลี่ยน (เหลือ ${d.sw})</button>`:''}</div></div>`:`<button class="tk" data-a="peek" data-v="${i}"><span class="hd"><b>ตั๋วใบที่ ${j+1}</b><span>${pt} แต้ม</span></span>แตะเพื่อแอบดู</button>`}).join('')}</div>
  ${waitMs(d).length?`<section><h2>รอพยาน</h2><ul class="list">${waitMs(d).map(({m,i})=>`<li><span class="nm">${esc(mText(m))}<small>${verdict(d,i)===0?esc(R.docs[m.w].name)+'ไม่ยืนยัน':'รอ'+esc((R.docs[m.w]||{name:'พยาน'}).name)+'กดยืนยัน'}</small></span>${m.tr<3&&witnesses(d,i).length?`<button class="btn line slim" data-a="done" data-v="${i}">เปลี่ยนพยาน</button>`:''}</li>`).join('')}</ul></section>`:''}
  <section class="stack"><h2>จับโป๊ะเพื่อน</h2><p>สงสัยว่าใครกำลังทำภารกิจอยู่ เลือกชื่อเลย ทายถูกได้ 2 แต้ม ทายผิดโดนหัก 1</p>${others.length?`<div class="pick">${others.map(x=>`<button data-a="acc" data-v="${x.id}">${face(x,'s')}<span>${esc(x.name)}</span></button>`).join('')}</div>`:'<p class="soft">ยังไม่มีเพื่อนในห้อง</p>'}</section></div>`}
function vFt(){
  const d=me(),cup=`<div class="cup" id="cup" aria-hidden="true">${[[28,-14],[46,-6],[64,1],[82,8],[104,15]].map(([l,r])=>`<i style="left:${l}px;transform:rotate(${r}deg)"></i>`).join('')}</div>`;
  if(!after())return `<div class="stack big" style="text-align:center"><h1>เซียมซี 2027</h1>${cup}<p>กระบอกยังไม่เปิดให้เขย่า รอเที่ยงคืนตรง แล้วกลับมาเขย่ารับใบทำนายปี 2027 ของตัวเอง</p></div>`;
  if(d.f<0)return `<div class="stack big" style="text-align:center"><h1>เซียมซี 2027</h1>${cup}<button class="btn wide" data-a="shake">เขย่าเลย</button><p class="soft small">เขย่ามือถือแรง ๆ ก็ได้ เครื่องไหนไม่ติดให้กดปุ่ม</p></div>`;
  const f=fortune(d.f),rest=people().filter(x=>x.id!==d.id&&x.f>=0);
  return `<div class="stack big"><div class="tk"><div class="hd"><b>เซียมซีของ${esc(d.name)}</b><span>ใบที่ ${d.f%F.h.length+1}</span></div><h1 style="margin-top:10px">${esc(f.h)}</h1><div class="ft4"><p><b>การงาน</b>${esc(f.w)}</p><p><b>การเงิน</b>${esc(f.m)}</p><p><b>ความรัก</b>${esc(f.l)}</p><p><b>ข้อห้ามปีนี้</b>${esc(f.d)}</p></div></div>
  <button class="btn wide" data-a="card">ทำเป็นรูปไว้ลงสตอรี</button>${rest.length?`<section><h2>ใบของเพื่อน</h2><ul class="list">${rest.map(x=>`<li>${face(x,'s')}<span class="nm">${esc(x.name)}<small>${esc(fortune(x.f).h)}</small></span></li>`).join('')}</ul></section>`:''}</div>`}
function render(){
  if(!R)return;
  if(!me()||joining){renderJoinList();return}
  document.body.classList.remove('bare');$('#top').hidden=$('#tabs').hidden=false;
  autoReveal();renderTop();renderTabs();
  if(!swing)paint($('#main'),{room:vRoom,vote:vVote,ms:vMs,ft:vFt}[tab]());
  watchAcc()}

/* ---------- เข้าห้อง ---------- */
function landing(){
  document.body.classList.add('bare');const last=LS.get('mf:last');
  $('#main').innerHTML=`<div class="stack big" style="padding-top:7vh"><h1>งานวัด<br>เที่ยงคืน</h1><p>เกมคืนสิ้นปีของวงเพื่อน ทุกคนเล่นจากมือถือตัวเอง โหวตกันลับ ๆ แอบทำภารกิจ แล้วนับถอยหลังเข้า 2027 พร้อมกัน</p><button class="btn wide" data-a="create">เปิดห้องใหม่</button>${last?`<button class="btn line wide" data-a="goto" data-v="${esc(last)}">กลับห้องเดิม ${esc(last)}</button>`:''}
  <form id="codef" class="stack"><div><label for="codei">มีรหัสห้องแล้ว</label><input id="codei" autocomplete="off" autocapitalize="characters" maxlength="9" placeholder="รหัส 8 ตัว"></div><button class="btn line">เข้าห้องนี้</button></form>
  <button class="btn line slim" data-a="demo">ลองดูตอนเที่ยงคืนก่อน (ห้องทดลอง 1 นาที)</button></div>`;
  $('#codef').onsubmit=e=>{e.preventDefault();const c=cleanCode($('#codei').value);if(c.length===8)go(c);else toast('รหัสห้องต้องมี 8 ตัว')}}
const go=(c,mid)=>{location.href=location.pathname+(mid?'?mid='+mid:'')+'#'+c;if(!mid&&!location.search)location.reload()};
function joinScreen(){
  joining=true;document.body.classList.add('bare');$('#top').hidden=$('#tabs').hidden=true;
  $('#main')._h=null;$('#main').innerHTML=`<div class="stack big" style="padding-top:5vh"><h1>งานวัด<br>เที่ยงคืน</h1><form id="joinf" class="stack"><div><label for="namei">ชื่อเล่นของคุณ</label><input id="namei" maxlength="16" autocomplete="off" placeholder="ชื่อที่เพื่อนเรียก" required></div><button class="btn wide">เข้าห้อง</button></form><div id="who"></div><p class="soft small">ห้อง ${esc(R.code)} ชื่อที่ใส่เห็นเฉพาะคนที่มีลิงก์ห้องนี้</p></div>`;
  $('#joinf').onsubmit=e=>{e.preventDefault();const name=$('#namei').value.trim().replace(/\s+/g,' ');if(!name)return;
    if(people().some(d=>d.name===name)){toast('มีคนใช้ชื่อนี้แล้ว ถ้าเป็นคุณให้แตะชื่อด้านล่าง');return}
    const used=people().map(d=>d.c),free=[0,1,2,3,4,5,6,7].filter(c=>!used.includes(c)),pool=free.length?free:[0,1,2,3,4,5,6,7];
    const d={id:rid(10),name:[...name].slice(0,16).join(''),c:pool[Math.floor(Math.random()*pool.length)],v:1,t:Date.now(),votes:{},ms:[],sw:5,acc:[],rs:{},cf:{},f:-1,gone:false};
    R.id=d.id;R.docs[d.id]=d;deal(d);enter()};
  renderJoinList()}
function renderJoinList(){const w=$('#who');if(w)paint(w,people().length?`<p style="margin-bottom:8px">เคยเข้าห้องนี้แล้ว แตะชื่อตัวเองเพื่อกลับเข้ามา</p><div class="pick">${people().map(d=>`<button data-a="iam" data-v="${d.id}">${face(d,'s')}<span>${esc(d.name)}</span></button>`).join('')}</div>`:`<p class="soft small">${net&&net.up?'ยังไม่มีใครในห้อง คุณมาคนแรก':'กำลังต่อห้องกลาง'}</p>`)}
function enter(){joining=false;tab='room';$('#main')._h=null;const d=me();if(d.ms.length<3)deal(d);d.v++;save();net.send('p/'+d.id,d,true);beat();if(!DEMO)LS.set('mf:last',R.code);render();scrollTo(0,0);tick()}

/* ---------- แผ่นเด้ง ---------- */
const sheet=$('#sheet');
function show(html,lock){sheet.innerHTML=html;sheet._lock=!!lock;if(!sheet.open)sheet.showModal()}
sheet.addEventListener('cancel',e=>{if(sheet._lock)e.preventDefault()});
sheet.addEventListener('click',e=>{if(e.target===sheet&&!sheet._lock)sheet.close()});
sheet.addEventListener('close',()=>{sheet.innerHTML='';queue()});
const closeBtn='<button class="btn line wide" data-a="close">ปิด</button>';
function sheetInvite(){show(`<div class="stack"><h2>ให้เพื่อนสแกน</h2><div class="qr" style="color:var(--ink)">${qrSvg(link())}</div><p class="code">${esc(R.code)}</p><button class="btn wide" data-a="share">ส่งลิงก์ให้เพื่อน</button><button class="btn line wide" data-a="copy">คัดลอกลิงก์</button>${closeBtn}</div>`)}
function sheetAccused(p,a,open){const d=me();if(!open)return show(`<div class="stack"><h2>${esc(p.name)} จับโป๊ะคุณ</h2><p>ให้${esc(p.name)}พูดออกมาก่อนว่าคิดว่าคุณแอบทำอะไรอยู่ แล้วหันจอหนีก่อนเปิดดูตั๋วของตัวเอง</p><button class="btn wide" data-a="ready" data-v="${esc(p.id)}" data-w="${esc(a.id)}">เปิดตั๋วของฉัน</button></div>`,true);
  show(`<div class="stack"><h2>ทายถูกไหม</h2><p>ถ้าตรงกับตั๋วใบไหน แตะใบนั้นตามจริง</p>${openMs(d).map(({m,i})=>`<button class="tk" data-a="caught" data-v="${i}" data-w="${esc(a.id)}">${esc(mText(m))}</button>`).join('')}<button class="btn wide" data-a="wrong" data-w="${esc(a.id)}">ทายผิด รอดตัว</button></div>`,true)}
/* พยาน: ห้ามใช้คนเดิมติดกันถ้ามีเพื่อนคนอื่นให้เลือก และคนที่เคยตอบข้อนั้นไปแล้วเลือกซ้ำไม่ได้ */
function witnesses(d,i){const o=people().filter(x=>x.id!==d.id&&x.id!==d.ms[i].w&&(x.cf||{})[d.id+':'+i]===undefined);if(d.ms[i].s!==0)return o;const last=[...d.ms].reverse().find(m=>m.s===4);const f=o.filter(x=>!last||x.id!==last.w);return f.length?f:o}
function sheetPick(i){const d=me(),w=witnesses(d,i);show(`<div class="stack"><h2>ใครเห็นบ้าง</h2><p>${esc(mText(d.ms[i]))}</p>${w.length?`<p>เลือกเพื่อน 1 คนที่เห็นคุณทำสำเร็จ เขาจะเห็นภารกิจนี้แล้วกดยืนยันให้</p><div class="pick">${w.map(x=>`<button data-a="wit" data-v="${x.id}" data-w="${i}" style="background:var(--night3)">${face(x,'s')}<span>${esc(x.name)}</span></button>`).join('')}</div>`:'<p>ต้องมีเพื่อนในห้องเป็นพยานก่อน</p>'}${closeBtn}</div>`)}
function sheetWitness(p,i){show(`<div class="stack"><h2>${esc(p.name)} ขอให้คุณเป็นพยาน</h2><div class="tk"><p class="tx" style="margin:0">${esc(mText(p.ms[i]))}</p></div><p>คุณเห็น${esc(p.name)}ทำสำเร็จจริงไหม ตอบตามจริงนะ ตอนเที่ยงคืนทุกคนจะเห็นชื่อพยาน</p><button class="btn wide" data-a="vouch" data-v="${esc(p.id)}" data-w="${i}">จริง ให้แต้มเลย</button><button class="btn line wide" data-a="deny" data-v="${esc(p.id)}" data-w="${i}">ไม่จริง</button></div>`,true)}
function sheetMore(){const off=people().filter(d=>d.id!==R.id&&canKick(d));show(`<div class="stack"><h2>ตั้งค่าห้อง</h2><p class="soft">ห้อง ${esc(R.code)}</p>${off.length?`<p>เอาชื่อที่เข้าซ้ำหรือไม่ได้มาออก คนที่มีแต้มแล้วเอาออกไม่ได้</p><ul class="list">${off.map(d=>`<li>${face(d,'s')}<span class="nm">${esc(d.name)}</span><button class="btn line slim" data-a="kick" data-v="${d.id}">เอาออก</button></li>`).join('')}</ul>`:''}<button class="btn line wide" data-a="leave">ออกจากห้องนี้</button>${closeBtn}</div>`)}

/* ---------- ปุ่ม ---------- */
const A={
  create(){go(newCode())},goto(v){go(cleanCode(v))},demo(){go(newCode(),Date.now()+75000)},
  iam(v){R.id=v;enter()},
  tab(v){tab=v;peek=-1;render();scrollTo(0,0)},
  close(){sheet.close()},invite(){sheetInvite()},more(){sheetMore()},
  async share(){const u=link();if(navigator.share)try{await navigator.share({title:'งานวัดเที่ยงคืน 2027',text:'เข้าห้องเล่นเกมสิ้นปีด้วยกัน',url:u})}catch(e){if(e.name!=='AbortError')A.copy()}else A.copy()},
  async copy(){const u=link();try{await navigator.clipboard.writeText(u);toast('คัดลอกลิงก์แล้ว วางในแชตได้เลย')}catch(e){prompt('คัดลอกลิงก์นี้',u)}},
  next(){if(R.s.n&&!R.s.st&&people().some(d=>d.votes[R.s.n]))return;setS({n:R.s.n+1,st:0,cu:{...R.s.cu}})},
  pick(v){if(R.s.st)return;const n=R.s.n;upd(d=>{d.votes[n]=v});buzz(20)},
  reveal(){if(R.s.n)setS({...R.s,st:1})},
  ask(){show(`<form id="askf" class="stack"><h2>ตั้งคำถามเอง</h2><div><label for="aski">คำถามที่ตอบเป็นชื่อคนในวง</label><input id="aski" maxlength="80" autocomplete="off" value="ใคร"></div><button class="btn wide">ถามทั้งวง</button>${closeBtn.replace('data-a','type="button" data-a')}</form>`);const i=$('#aski');i.focus();i.setSelectionRange(3,3);
    $('#askf').onsubmit=e=>{e.preventDefault();const t=i.value.trim();if(t.length<6)return toast('พิมพ์คำถามให้ยาวกว่านี้อีกนิด');if(!R.s.st)return sheet.close();setS({n:R.s.n+1,st:0,cu:{...R.s.cu,[R.s.n+1]:t}});sheet.close()}},
  peek(v){peek=+v;render();clearTimeout(A._p);A._p=setTimeout(()=>{peek=-1;render()},12000)},
  done(v){const i=+v,m=me().ms[i];if(!m||(m.s!==0&&m.s!==4)||after())return;sheetPick(i)},
  wit(v,w){const i=+w,m=me().ms[i];if(!m||(m.s!==0&&m.s!==4)||after()||!witnesses(me(),i).some(x=>x.id===v))return;peek=-1;upd(d=>{const m=d.ms[i],first=m.s===0;m.s=4;m.w=v;m.tr=(m.tr|0)+1;if(first)draw(d)});sheet.close();buzz(30);toast(`ส่งให้${R.docs[v].name}ยืนยันแล้ว`)},
  vouch(v,w){upd(d=>{d.cf[v+':'+w]=1});sheet.close()},
  deny(v,w){upd(d=>{d.cf[v+':'+w]=0});sheet.close()},
  swap(v){const i=+v,d=me();if(!d.ms[i]||d.ms[i].s||d.sw<1)return;upd(d=>{d.ms[i].s=3;d.sw--;draw(d)});peek=me().ms.length-1;render()},
  acc(v){const x=R.docs[v];if(!x)return;if(me().acc.some(a=>a.to===v&&x.rs[a.id]===undefined))return toast(`รอ${x.name}ตอบครั้งก่อนอยู่`);
    show(`<div class="stack"><h2>จับโป๊ะ${esc(x.name)}</h2><p>กดส่ง แล้วหันไปบอก${esc(x.name)}เลยว่าคิดว่าแอบทำภารกิจอะไรอยู่ คำถามจะเด้งบนเครื่องของ${esc(x.name)}</p><button class="btn wide" data-a="accgo" data-v="${esc(v)}">ส่งคำจับโป๊ะ</button>${closeBtn}</div>`)},
  accgo(v){upd(d=>d.acc.push({id:rid(8),to:v}));sheet.close();toast('ส่งแล้ว รอเจ้าตัวตอบตามจริง')},
  ready(v,w){const p=R.docs[v];if(p)sheetAccused(p,{id:w},true)},
  caught(v,w){upd(d=>{const i=+v;if(d.ms[i]&&!d.ms[i].s){d.ms[i].s=2;draw(d)}d.rs[w]=1});sheet.close();toast('โดนจับได้ ได้ตั๋วใบใหม่แทนแล้ว')},
  wrong(v,w){upd(d=>{d.rs[w]=0});sheet.close()},
  kick(v){const d=R.docs[v];if(!d||!canKick(d))return;d.gone=true;d.v++;net.send('p/'+v,d,true);changed();sheetMore()},
  leave(){upd(d=>{d.gone=true});R.id=null;save();if(LS.get('mf:last')===R.code)LS.set('mf:last',null);sheet.close();setTimeout(()=>{location.href=location.pathname},600)},
  shake(){askMotion();doShake()},card(){makeCard()},again(){newYear(true)},ovgo(){closeOv();tab='room';render();scrollTo(0,0)}};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b&&A[b.dataset.a]){A[b.dataset.a](b.dataset.v,b.dataset.w)}});

/* ---------- เซียมซี ---------- */
function doShake(){
  const d=me();if(!d||d.f>=0||!after()||swing)return;swing=true;const c=$('#cup');c&&c.classList.add('go');buzz([80,40,80,40,80,40,120]);
  setTimeout(()=>{swing=false;const L=F.h.length,used=new Set(people().filter(x=>x.f>=0).map(x=>x.f%L));let p=[...Array(L).keys()].filter(i=>!used.has(i));if(!p.length)p=[...Array(L).keys()];
    upd(d=>{d.f=p[Math.floor(Math.random()*p.length)]+L*Math.floor(Math.random()*500)});scrollTo(0,0)},1700)}
let motion=false;
function onMotion(e){const a=e.acceleration&&e.acceleration.x!=null?e.acceleration:null;if(!a||tab!=='ft')return;if(Math.hypot(a.x,a.y,a.z)>14)doShake()}
function askMotion(){if(motion)return;motion=true;addEventListener('devicemotion',onMotion)}
if(typeof DeviceMotionEvent!=='undefined'&&typeof DeviceMotionEvent.requestPermission!=='function')askMotion();
function wrap(x,t,w){const seg=window.Intl&&Intl.Segmenter?[...new Intl.Segmenter('th',{granularity:'word'}).segment(t)].map(s=>s.segment):[...t];const o=[];let l='';for(const s of seg){if(l&&x.measureText(l+s).width>w){o.push(l.trimEnd());l=s.trimStart()}else l+=s}if(l)o.push(l);return o}
async function makeCard(){
  const d=me(),f=fortune(d.f);try{await Promise.all([document.fonts.load('100px Pattaya','เซียมซี'),document.fonts.load('700 40px Anuphan','การ'),document.fonts.load('400 40px Anuphan','การ')])}catch(e){}
  const c=document.createElement('canvas');c.width=1080;c.height=1920;const x=c.getContext('2d'),g=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  x.fillStyle=g('--night');x.fillRect(0,0,1080,1920);x.fillStyle=g('--red');x.beginPath();x.roundRect(70,250,940,1420,44);x.fill();
  x.fillStyle=g('--gold');for(let i=0;i<=22;i++)for(const y of [277,1643]){x.beginPath();x.arc(97+i*40.3,y,7,0,7);x.fill()}for(let i=1;i<34;i++)for(const px of [97,983]){x.beginPath();x.arc(px,277+i*40.2,7,0,7);x.fill()}
  x.fillStyle=g('--cream');x.beginPath();x.roundRect(125,305,830,1310,26);x.fill();
  x.textAlign='center';x.fillStyle=g('--red');x.font='700 40px Anuphan';x.fillText('เซียมซีปี 2027 ของ'+d.name,540,395);
  x.fillStyle=g('--ink');let fs=128;x.font=fs+'px Pattaya';while(x.measureText(f.h).width>740&&fs>70)x.font=(fs-=4)+'px Pattaya';x.fillText(f.h,540,560);
  let y=700;const rows=[];x.textAlign='left';for(const [h,t] of [['การงาน',f.w],['การเงิน',f.m],['ความรัก',f.l],['ข้อห้ามปีนี้',f.d]])rows.push([h,t]);
  let z=60,L;for(;;z-=2){x.font=`400 ${z}px Anuphan`;L=rows.map(r=>wrap(x,r[1],710));const n=L.flat().length;if(z<=42||n*z*1.36+4*z*1.9<=900)break}
  const lh=z*1.36,used=L.flat().length*lh+4*z*1.25,gap=Math.min(90,(900-used)/4);
  rows.forEach(([h],i)=>{x.fillStyle=g('--red');x.font=`700 ${Math.round(z*.84)}px Anuphan`;x.fillText(h,185,y);y+=z*1.25;x.fillStyle=g('--ink');x.font=`400 ${z}px Anuphan`;for(const l of L[i]){x.fillText(l,185,y);y+=lh}y+=gap});
  const u=c.toDataURL('image/png');show(`<div class="stack"><h2>แตะค้างที่รูปเพื่อบันทึก</h2><img alt="ใบเซียมซีของคุณ" src="${u}">${navigator.canShare?'<button class="btn wide" id="imgshare">แชร์รูปนี้</button>':''}${closeBtn}</div>`);
  const b=$('#imgshare');if(b)b.onclick=()=>c.toBlob(async bl=>{const fl=new File([bl],'siamsi-2027.png',{type:'image/png'});if(navigator.canShare({files:[fl]}))try{await navigator.share({files:[fl]})}catch(e){}else toast('เครื่องนี้แชร์รูปตรง ๆ ไม่ได้ แตะค้างที่รูปแทน')})}

/* ---------- เที่ยงคืน ---------- */
let ovMode='',fwStop=null,lastN=0;
function closeOv(){$('#ov').hidden=true;ovMode='';if(fwStop)fwStop()}
function newYear(force){
  if(!force&&R.seen)return;R.seen=true;save();ovMode='ny';if(sheet.open){sheet._lock=false;sheet.close()}$('#ov').hidden=false;
  $('#ovt').innerHTML=`<div class="hny">สวัสดีปีใหม่</div><div class="yr">2027</div><p>จากวงนี้ทั้ง ${people().length} คน</p><button class="btn" data-a="ovgo">ดูผลประกาศ</button>`;buzz([200,80,200,80,400]);fwStop=fireworks()}
function fireworks(){
  if(matchMedia('(prefers-reduced-motion:reduce)').matches)return()=>{};
  const c=$('#fw'),x=c.getContext('2d'),k=Math.min(devicePixelRatio||1,2),st=getComputedStyle(document.documentElement),col=[0,1,2,3,4,5].map(i=>st.getPropertyValue('--c'+i).trim());
  const W=c.width=innerWidth*k,H=c.height=innerHeight*k;let P=[],S=[],run=true,next=0,t0=performance.now(),last=t0;
  const boom=(px,py)=>{const cl=col[Math.random()*6|0],n=60+Math.random()*30|0,sp=(2.2+Math.random()*2)*k;for(let i=0;i<n;i++){const a=i/n*Math.PI*2,v=sp*(.55+Math.random()*.5);P.push({x:px,y:py,vx:Math.cos(a)*v,vy:Math.sin(a)*v,l:1,c:cl})}};
  const f=t=>{if(!run)return;const dt=Math.min((t-last)/16.7,3);last=t;x.globalCompositeOperation='destination-out';x.fillStyle='rgba(0,0,0,.16)';x.fillRect(0,0,W,H);x.globalCompositeOperation='lighter';
    if(t>next&&t-t0<45000){next=t+260+Math.random()*520;S.push({x:W*(.12+Math.random()*.76),y:H,ty:H*(.1+Math.random()*.42),v:(9+Math.random()*4)*k*H/(900*k)})}
    S=S.filter(s=>{s.y-=s.v*dt;x.fillStyle=col[0];x.fillRect(s.x-k,s.y,2*k,9*k);if(s.y<=s.ty){boom(s.x,s.y);return false}return true});
    P=P.filter(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=.045*k*dt;p.vx*=.985;p.vy*=.985;p.l-=.013*dt;if(p.l<=0)return false;x.globalAlpha=p.l;x.fillStyle=p.c;x.beginPath();x.arc(p.x,p.y,1.9*k,0,7);x.fill();return true});x.globalAlpha=1;requestAnimationFrame(f)};
  requestAnimationFrame(f);return()=>{run=false;x.clearRect(0,0,W,H)}}
let was=null,lock=null;
function tick(){
  if(!R||!me()||joining)return;const left=MID-Date.now(),a=left<=0;
  renderTop();
  if(!a&&left<=10500){const n=Math.ceil(left/1000);if(n<=10&&n!==lastN){lastN=n;ovMode='cd';if(sheet.open){sheet._lock=false;sheet.close()}$('#ov').hidden=false;$('#ovt').innerHTML=`<div class="n">${n}</div>`;buzz(50)}}
  if(a&&was!==true){if(ovMode==='cd')closeOv();newYear();render()}
  was=a;
  if(!a&&left<600000&&!lock&&navigator.wakeLock&&document.visibilityState==='visible'){lock=1;navigator.wakeLock.request('screen').then(l=>{lock=l;l.addEventListener('release',()=>{lock=null})}).catch(()=>{setTimeout(()=>{lock=null},30000)})}}
setInterval(tick,200);setInterval(beat,12000);setInterval(queue,9000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){beat();tick()}});

/* ---------- เริ่ม ---------- */
async function boot(){
  const code=cleanCode(decodeURIComponent(location.hash.slice(1)));if(code.length!==8)return landing();
  const old=LS.get('mf:'+code)||{};R={code,id:old.id||null,docs:{},s:cleanS(old.s)||{n:0,st:0,cu:{}},seen:!!old.seen};
  for(const d of Object.values(obj(old.docs))){const k=cleanDoc(d);if(k)R.docs[k.id]=k}
  deck=shuffle(Q.keys(),seedRng(code));net=new Net(code,handlers);
  if(!window.crypto||!crypto.subtle){$('#main').innerHTML='<p>เบราว์เซอร์นี้เล่นไม่ได้ ลองเปิดด้วย Chrome หรือ Safari</p>';return}
  if(me()&&!me().gone){joining=false;render();tick()}else{R.id=null;joinScreen()}
  await net.start()}
addEventListener('hashchange',()=>location.reload());
boot();
