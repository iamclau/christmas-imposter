/* Shared rooms with no server of our own.
   Every document (room, player, clue, vote) is a retained message on free public MQTT relays.
   All relays carry the same messages, so one being down does not stop a game.
   Some relays forget messages, so a phone that connects says hello and the others resend what it needs.
   Messages are encrypted with a key made from the room id in the QR code. Role cards and votes are encrypted again,
   per device, inside index.html. Messages expire after a day. */
{
"use strict";
const RELAYS = window.RELAYS || ["wss://broker.emqx.io:8084/mqtt","wss://broker.hivemq.com:8884/mqtt","wss://iot.coreflux.cloud:443/mqtt","wss://test.mosquitto.org:8081/mqtt"];
const te=new TextEncoder(), td=new TextDecoder(), me=Math.random().toString(36).slice(2,10), wait=ms=>new Promise(r=>setTimeout(r,ms));
const rooms={}; // code -> room
const freeze=o=>{ if(o&&typeof o==="object"&&!Object.isFrozen(o)){ Object.freeze(o); Object.values(o).forEach(freeze); } return o; };

async function secrets(code){ // topic name and key both come from the id
  const base=await crypto.subtle.importKey("raw",te.encode(code),"PBKDF2",false,["deriveBits"]);
  const bits=new Uint8Array(await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:te.encode("christmas-imposter-v1"),iterations:150000},base,384));
  return {topic:"xmasimp1/"+[...bits.slice(32)].map(b=>b.toString(16).padStart(2,"0")).join(""), key:await crypto.subtle.importKey("raw",bits.slice(0,32),"AES-GCM",false,["encrypt","decrypt"])};
}
function openRoom(code){ return rooms[code] ??= (async()=>{
  const s=await secrets(code), R={code,...s,docs:new Map(),subs:new Set(),links:[],settled:false};
  R.ready=new Promise(ok=>R.isReady=ok);
  try{ for(const [p,m] of JSON.parse(localStorage.getItem("cimp.room."+code)||"[]")) R.docs.set(p,{...m,d:freeze(m.d)}); }catch{}
  R.links=RELAYS.map(url=>({url,has:new Map(),up:false})); R.links.forEach(l=>dial(R,l));
  let hid=0; document.addEventListener("visibilitychange",()=>{ if(document.hidden) hid=Date.now(); else if(hid&&Date.now()-hid>3000) R.links.forEach(l=>dial(R,l)); }); // phones drop connections while asleep
  addEventListener("online",()=>R.links.forEach(l=>dial(R,l)));
  return R; })(); }
function dial(R,l){
  if(R.closed) return;
  const old=l.c; l.up=false; l.has=new Map(); l.heard=new Map(); if(old) try{ old.removeAllListeners(); old.on("error",()=>{}); old.end(true); }catch{}
  const c=l.c=mqtt.connect(l.url,{protocolVersion:5,clean:true,keepalive:20,reconnectPeriod:1500,connectTimeout:8000,clientId:"xi"+me+Math.random().toString(36).slice(2,8),queueQoSZero:false});
  c.on("error",()=>{});
  c.on("close",()=>{ l.up=false; });
  c.on("connect",()=>{ l.has=new Map(); c.subscribe(R.topic+"/#",{qos:1},async e=>{ if(e||l.c!==c) return;
    l.up=true; c.publish(R.topic+"/~hi",me,{qos:1}); await wait(1200); if(l.c!==c) return; R.settled=true; R.isReady(); tell(R);
    for(const [p,m] of R.docs) if((l.has.get(p)||0)<m.v&&l.up) push(R,l,p,m).catch(()=>{}); }); });   // fill in anything this relay missed
  c.on("message",async(t,buf)=>{ if(l.c!==c||!t.startsWith(R.topic+"/")) return; try{
    const p=t.slice(R.topic.length+1), b=new Uint8Array(buf); if(!b.length) return;
    if(p==="~hi"){ if(td.decode(b)===me) return; const at=Date.now(); await wait(50+Math.random()*450);
      for(const [q,m] of R.docs) if(l.up&&(l.heard.get(q)||0)<at) push(R,l,q,m).catch(()=>{}); return; }
    const m=JSON.parse(td.decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:b.slice(0,12),additionalData:te.encode(p)},R.key,b.slice(12))));
    l.has.set(p,Math.max(l.has.get(p)||0,m.v)); l.heard.set(p,Date.now()); take(R,p,m); }catch{} });
}
const newer=(a,b)=>!b||a.v>b.v||(a.v===b.v&&a.by>b.by);
function take(R,p,m){ if(!newer(m,R.docs.get(p))) return false; freeze(m.d); R.docs.set(p,m); if(R.settled) tell(R);
  clearTimeout(R.saving); R.saving=setTimeout(()=>{ try{ localStorage.setItem("cimp.room."+R.code,JSON.stringify([...R.docs])); }catch{} },200); return true; }
function tell(R){ for(const f of [...R.subs]) f(); }
async function push(R,l,p,m){
  const iv=crypto.getRandomValues(new Uint8Array(12)), ct=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:te.encode(p)},R.key,te.encode(JSON.stringify(m)))), b=new Uint8Array(12+ct.length); b.set(iv); b.set(ct,12);
  await new Promise((ok,no)=>l.c.publish(R.topic+"/"+p,mqtt.Buffer?mqtt.Buffer.from(b):b,{qos:1,retain:true,properties:{messageExpiryInterval:86400}},e=>e?no(e):ok())); l.has.set(p,m.v);
}
async function write(R,p,d){
  const m={v:Math.max(Date.now(),(R.docs.get(p)?.v||0)+1),by:me,d}; take(R,p,m);
  for(let i=0;i<40&&!R.links.some(l=>l.up);i++) await wait(250);
  const up=R.links.filter(l=>l.up); if(!up.length) throw {code:"unavailable"};
  await Promise.race([Promise.any(up.map(l=>push(R,l,p,m))).catch(()=>{ throw {code:"unavailable"}; }),wait(10000).then(()=>{ throw {code:"unavailable"}; })]);
}
/* The same small set of calls the game page uses for storage. */
const split=path=>{ const s=path.split("/"); return [s[1],s.slice(2).join("/")||"room"]; };
const meta=R=>({fromCache:!R.settled,hasPendingWrites:false}), snap=(R,id,m)=>({id,exists:!!m?.d,data:()=>m?.d||undefined,metadata:meta(R)});
const settle=async R=>{ await Promise.race([R.ready,wait(12000).then(()=>{ throw {code:"unavailable"}; })]); };
function watch(code,read,sig,next){ let on=true, last, R; const f=()=>{ const k=sig(R); if(on&&k!==last){ last=k; next(read(R)); } }; openRoom(code).then(r=>{ R=r; if(on){ R.subs.add(f); if(R.settled) f(); } }); return ()=>{ on=false; R?.subs.delete(f); }; }
function doc(path){ const [code,p]=split(path), id=path.split("/").pop();
  return {id,path,
    async get(quick){ const R=await openRoom(code); await settle(R); if(!quick&&p==="room"&&!R.docs.get(p)){ for(let i=0;i<28&&!R.docs.get(p);i++) await wait(250); await wait(700); } return snap(R,id,R.docs.get(p)); },
    async set(d){ await write(await openRoom(code),p,JSON.parse(JSON.stringify(d))); },
    async delete(){ await write(await openRoom(code),p,null); },
    onSnapshot(next){ return watch(code,R=>snap(R,id,R.docs.get(p)),R=>(R.docs.get(p)?.v||0)+(R.docs.get(p)?.by||""),next); } }; }
function collection(path,w){ const [code,p]=split(path), list=R=>[...R.docs].filter(([k,m])=>k.startsWith(p+"/")&&m.d&&(!w||m.d[w[0]]===w[1])).sort((a,b)=>a[0]<b[0]?-1:1);
  const q=R=>({docs:list(R).map(([k,m])=>snap(R,k.split("/").pop(),m)),metadata:meta(R)});
  return {where:(f,o,v)=>collection(path,[f,v]), async get(){ const R=await openRoom(code); await settle(R); return q(R); },
    onSnapshot(next){ return watch(code,q,R=>list(R).map(([k,m])=>k+m.v+m.by).join(),next); } }; }
const close=async code=>{ const R=await rooms[code]; delete rooms[code]; R?.links.forEach(l=>{ l.up=false; const c=l.c; l.c=null; try{ c.end(true); }catch{} }); R.closed=true; };
window.claude={use:async n=>n==="db"?{doc,collection:p=>collection(p),close}:null};
window.QR=text=>{ const q=qrcode(0,"M"); q.addData(text); q.make(); const n=q.getModuleCount(); let d=""; for(let y=0;y<n;y++) for(let x=0;x<n;x++) if(q.isDark(y,x)) d+=`M${x} ${y}h1v1h-1z`; return `<svg class="qr" viewBox="-3 -3 ${n+6} ${n+6}" role="img" aria-label="QR code"><path d="M-3-3h${n+6}v${n+6}h-${n+6}z" fill="#fff"/><path d="${d}" fill="#000"/></svg>`; };
}
