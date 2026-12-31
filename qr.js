'use strict';
/* ตัวสร้าง QR แบบเล็ก: โหมดไบต์ ระดับแก้ผิด M รุ่น 1-6 */
function qrMatrix(text,forceMask){
  const data=[...new TextEncoder().encode(text)];
  const T=[0,26,44,70,100,134,172],E=[0,10,16,26,18,24,16],B=[0,1,1,1,2,2,4];
  let v=1;while(v<=6&&data.length+2>T[v]-E[v]*B[v])v++;
  if(v>6)throw new Error('ยาวเกิน');
  const cap=T[v]-E[v]*B[v],bits=[];
  const put=(x,n)=>{for(let i=n-1;i>=0;i--)bits.push(x>>i&1)};
  put(4,4);put(data.length,8);data.forEach(b=>put(b,8));
  put(0,Math.min(4,cap*8-bits.length));while(bits.length%8)bits.push(0);
  const cw=[];for(let i=0;i<bits.length;i+=8)cw.push(parseInt(bits.slice(i,i+8).join(''),2));
  for(let p=0xEC;cw.length<cap;p^=0xEC^0x11)cw.push(p);
  const mul=(x,y)=>{let z=0;for(let i=7;i>=0;i--){z=(z<<1)^((z>>>7)*0x11D);z^=((y>>>i)&1)*x}return z};
  const gen=new Array(E[v]).fill(0);gen[E[v]-1]=1;let root=1;
  for(let i=0;i<E[v];i++){for(let j=0;j<E[v];j++){gen[j]=mul(gen[j],root);if(j+1<E[v])gen[j]^=gen[j+1]}root=mul(root,2)}
  const rs=d=>{const r=new Array(E[v]).fill(0);for(const b of d){const f=b^r.shift();r.push(0);gen.forEach((c,i)=>r[i]^=mul(c,f))}return r};
  const len=cap/B[v],bl=[],ec=[];
  for(let i=0;i<B[v];i++){bl.push(cw.slice(i*len,(i+1)*len));ec.push(rs(bl[i]))}
  const all=[];for(let i=0;i<len;i++)bl.forEach(b=>all.push(b[i]));for(let i=0;i<E[v];i++)ec.forEach(b=>all.push(b[i]));
  const n=17+4*v,base=Array.from({length:n},()=>new Array(n).fill(0)),fn=Array.from({length:n},()=>new Array(n).fill(false));
  const set=(x,y,d,m=base)=>{if(x>=0&&y>=0&&x<n&&y<n){m[y][x]=d?1:0;fn[y][x]=true}};
  for(let i=0;i<n;i++){set(6,i,i%2===0);set(i,6,i%2===0)}
  for(const [cx,cy] of [[3,3],[n-4,3],[3,n-4]])for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const d=Math.max(Math.abs(dx),Math.abs(dy));set(cx+dx,cy+dy,d!==2&&d!==4)}
  if(v>1){const c=n-7;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)set(c+dx,c+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1)}
  const fmt=(m,k)=>{let r=k;for(let i=0;i<10;i++)r=(r<<1)^((r>>>9)*0x537);const b=((k<<10)|r)^0x5412,g=i=>b>>>i&1;
    for(let i=0;i<=5;i++)set(8,i,g(i),m);set(8,7,g(6),m);set(8,8,g(7),m);set(7,8,g(8),m);for(let i=9;i<15;i++)set(14-i,8,g(i),m);
    for(let i=0;i<8;i++)set(n-1-i,8,g(i),m);for(let i=8;i<15;i++)set(8,n-15+i,g(i),m);set(8,n-8,1,m)};
  fmt(base,0);
  let k=0;for(let r=n-1;r>=1;r-=2){if(r===6)r=5;for(let t=0;t<n;t++)for(let j=0;j<2;j++){const x=r-j,up=((r+1)&2)===0,y=up?n-1-t:t;if(!fn[y][x]&&k<all.length*8){base[y][x]=all[k>>>3]>>>(7-(k&7))&1;k++}}}
  const F8=[(x,y)=>(x+y)%2,(x,y)=>y%2,(x,y)=>x%3,(x,y)=>(x+y)%3,(x,y)=>(Math.floor(x/3)+Math.floor(y/2))%2,(x,y)=>x*y%2+x*y%3,(x,y)=>(x*y%2+x*y%3)%2,(x,y)=>((x+y)%2+x*y%3)%2];
  const pen=m=>{let s=0,dark=0;const line=g=>{let run=0,prev=-1,str='';for(let i=0;i<n;i++){const c=g(i);str+=c;if(c===prev){run++;if(run===5)s+=3;else if(run>5)s++}else{run=1;prev=c}}for(const p of ['10111010000','00001011101'])for(let i=str.indexOf(p);i>=0;i=str.indexOf(p,i+1))s+=40};
    for(let i=0;i<n;i++){line(j=>m[i][j]);line(j=>m[j][i])}
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){dark+=m[y][x];if(x<n-1&&y<n-1){const c=m[y][x];if(c===m[y][x+1]&&c===m[y+1][x]&&c===m[y+1][x+1])s+=3}}
    return s+Math.floor(Math.abs(dark*20-n*n*10)/(n*n))*10};
  let best=null,bs=1e9;
  for(let q=0;q<8;q++){if(forceMask!=null&&q!==forceMask)continue;const m=base.map((row,y)=>row.map((c,x)=>fn[y][x]?c:c^(F8[q](x,y)===0?1:0)));fmt(m,q);const s=pen(m);if(s<bs){bs=s;best=m}}
  return best}
function qrSvg(text){const m=qrMatrix(text),n=m.length;let d='';m.forEach((r,y)=>r.forEach((c,x)=>{if(c)d+=`M${x+4} ${y+4}h1v1h-1z`}));
  return `<svg viewBox="0 0 ${n+8} ${n+8}" shape-rendering="crispEdges" role="img" aria-label="คิวอาร์เข้าห้อง"><path fill="currentColor" d="${d}"/></svg>`}
if(typeof module!=='undefined')module.exports={qrMatrix};
