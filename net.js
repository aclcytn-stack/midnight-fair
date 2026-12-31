'use strict';
/* ห้องกลาง: ส่งข้อความเข้ารหัสผ่านตัวกลาง MQTT สาธารณะสองเจ้าพร้อมกัน เจ้าหนึ่งล่มอีกเจ้ายังทำงาน */
const RELAYS=['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt'];
const enc=new TextEncoder(),dec=new TextDecoder();
const rid=n=>{const a='abcdefghijkmnpqrstuvwxyz23456789',b=crypto.getRandomValues(new Uint8Array(n));return [...b].map(x=>a[x%32]).join('')};
const lp=s=>{const b=enc.encode(s);return [b.length>>8,b.length&255,...b]};
function packet(h,body){const l=[];let n=body.length;do{let d=n%128;n=n>>7;if(n)d|=128;l.push(d)}while(n);const o=new Uint8Array(1+l.length+body.length);o[0]=h;o.set(l,1);o.set(body,1+l.length);return o}
class Link{
  constructor(url,net){this.url=url;this.net=net;this.up=false;this.wait=1000;this.seen={}}
  open(){
    clearTimeout(this.rt);if(this.ws)return;
    this.buf=new Uint8Array(0);this.seen={};this.rx=Date.now();
    let ws;try{ws=new WebSocket(this.url,'mqtt')}catch(e){return this.retry()}
    this.ws=ws;ws.binaryType='arraybuffer';
    ws.onopen=()=>{if(this.ws===ws)ws.send(packet(0x10,[...lp('MQTT'),4,2,0,60,...lp('mf'+rid(12))]))};
    ws.onmessage=e=>{if(this.ws===ws)this.feed(new Uint8Array(e.data))};
    ws.onclose=ws.onerror=()=>{if(this.ws===ws)this.drop()};
    clearTimeout(this.ot);this.ot=setTimeout(()=>{if(this.ws===ws&&!this.up)this.drop()},12000);
  }
  drop(){const w=this.ws;this.ws=null;if(this.up){this.up=false;this.net.change()}try{w&&w.close()}catch(e){}this.retry()}
  retry(){clearTimeout(this.rt);this.rt=setTimeout(()=>this.open(),this.wait+Math.random()*500);this.wait=Math.min(this.wait*1.7,15000)}
  beat(){if(!this.ws)return;if(Date.now()-this.rx>45000)return this.drop();if(this.up)this.raw(new Uint8Array([0xC0,0]))}
  raw(b){try{if(this.ws&&this.ws.readyState===1){this.ws.send(b);return true}}catch(e){}return false}
  pub(topic,payload,retain){return this.up&&this.raw(packet(retain?0x31:0x30,[...lp(topic),...payload]))}
  feed(chunk){
    this.rx=Date.now();const b=new Uint8Array(this.buf.length+chunk.length);b.set(this.buf);b.set(chunk,this.buf.length);let p=0;
    for(;;){
      let q=p+1,len=0,mul=1,d;if(q>=b.length)break;
      do{if(q>=b.length){d=-1;break}d=b[q++];len+=(d&127)*mul;mul*=128}while(d&128);
      if(d===-1||q+len>b.length)break;
      this.got(b[p],b.subarray(q,q+len));p=q+len;
      if(!this.ws)return}
    this.buf=b.slice(p)}
  got(h,b){
    const t=h&0xF0;
    if(t===0x20){if(b[1]!==0)return this.drop();this.raw(packet(0x82,[0,1,...lp(this.net.T+'/#'),0]))}
    else if(t===0x90){this.up=true;this.wait=1000;this.net.linkUp(this)}
    else if(t===0x30){const n=b[0]<<8|b[1],topic=dec.decode(b.subarray(2,2+n)),s=2+n+((h>>1&3)?2:0);this.net.incoming(this,topic.slice(this.net.T.length+1),b.slice(s))}}
}
class Net{
  constructor(code,on){this.code=code;this.on=on;this.links=RELAYS.map(u=>new Link(u,this))}
  async start(){
    const h=new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode('mf27|'+this.code)));
    this.T='mf27/'+[...h].slice(0,12).map(x=>x.toString(16).padStart(2,'0')).join('');
    const k=await crypto.subtle.importKey('raw',enc.encode(this.code),'PBKDF2',false,['deriveKey']);
    this.key=await crypto.subtle.deriveKey({name:'PBKDF2',salt:enc.encode('midnight-fair-2027'),iterations:120000,hash:'SHA-256'},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
    this.links.forEach(l=>l.open());
    setInterval(()=>this.links.forEach(l=>l.beat()),20000);
    const wake=()=>{if(document.visibilityState==='visible')this.links.forEach(l=>{if(!l.ws){l.wait=1000;l.open()}else if(Date.now()-l.rx>30000)l.drop()})};
    document.addEventListener('visibilitychange',wake);addEventListener('online',wake);addEventListener('pageshow',wake)}
  get up(){return this.links.some(l=>l.up)}
  change(){this.on.change()}
  linkUp(l){this.on.change();this.on.up(l)}
  async seal(o){const iv=crypto.getRandomValues(new Uint8Array(12)),c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},this.key,enc.encode(JSON.stringify(o)))),r=new Uint8Array(12+c.length);r.set(iv);r.set(c,12);return r}
  async incoming(l,path,p){if(p.length<13)return;try{const o=JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:p.slice(0,12)},this.key,p.slice(12))));this.on.msg(l,path,o)}catch(e){}}
  /* กุญแจยังไม่พร้อมก็ข้ามไป: ตอนต่อห้องกลางติด handlers.up จะส่งข้อมูลล่าสุดของทุกคนให้ครบเอง */
  async send(path,o,retain,only){if(!this.key)return;const p=await this.seal(o);for(const l of only?[only]:this.links)l.pub(this.T+'/'+path,p,retain)}
}
