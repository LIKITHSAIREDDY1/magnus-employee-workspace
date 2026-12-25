'use strict';
// The portable edition stores its data in this browser on this device.
const offlineKey='magnus-portable-data-v1';
const authKey='magnus-portable-session-v1';
function readStore(){
 try{return JSON.parse(localStorage.getItem(offlineKey)||'{"employees":[],"images":[],"nextEmployee":1,"nextImage":1}')}
 catch{throw Error('Browser storage is unavailable or damaged')}
}
function writeStore(db){
 try{localStorage.setItem(offlineKey,JSON.stringify(db))}
 catch{throw Error('Browser storage is full or unavailable. Remove an image and try again.')}
}
function signedIn(){return sessionStorage.getItem(authKey)==='yes'||localStorage.getItem(authKey)==='yes'}
window.magnusImageUrl=id=>{
 let v=readStore().images.find(x=>x.id===Number(id));
 return v?'data:'+v.mime+';base64,'+v.data:'';
};
window.magnusOffline=async (path,method='GET',data)=>{
 const [route,query='']=path.split('?'), q=new URLSearchParams(query);
 if(route==='login'&&method==='POST'){
  if(data.email!=='training@jalaacademy.com'||data.password!=='jobprogram')throw Error('Invalid credentials');
  sessionStorage.setItem(authKey,'yes');if(data.remember)localStorage.setItem(authKey,'yes');return {ok:true};
 }
 if(!signedIn())throw Error('Please sign in');
 if(route==='logout'&&method==='POST'){sessionStorage.removeItem(authKey);localStorage.removeItem(authKey);return {ok:true}}
 if(route==='meta')return window.magnusMeta;
 const db=readStore();
 if(route==='suggestions'){
  let term=(q.get('q')||'').toLowerCase();
  let all=[...window.magnusMeta.skills,...Object.keys(window.magnusMeta.cities),...db.employees.map(e=>e.firstName+' '+e.lastName)];
  return {items:[...new Set(all)].sort().filter(x=>x.toLowerCase().includes(term)).slice(0,12)};
 }
 function validated(d,id){
  let v={};for(let k of ['firstName','lastName','email','mobile','dob','gender','address','country','city'])v[k]=String(d[k]||'').trim();
  if(!v.firstName||!v.lastName||!v.email||!v.mobile)throw Error('Name, email and mobile are required');
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email))throw Error('Invalid email');
  if(!/^[+0-9 ()-]{7,25}$/.test(v.mobile))throw Error('Invalid mobile number');
  if(v.dob && (Number.isNaN(Date.parse(v.dob))||v.dob>new Date().toISOString().slice(0,10)))throw Error('Invalid birth date');
  if(v.country&&!window.magnusMeta.cities[v.country])throw Error('Invalid country');
  if(v.city&&!v.country)throw Error('Select a country first');
  if(db.employees.some(e=>e.id!==id&&e.email.toLowerCase()===v.email.toLowerCase()))throw Error('Email already exists');
  v.skills=Array.isArray(d.skills)?d.skills.filter(x=>window.magnusMeta.skills.includes(x)):[];
  return v;
 }
 if(route==='employees'){
  if(method==='GET'){
   let name=(q.get('name')||'').toLowerCase(),mobile=q.get('mobile')||'';
   let items=db.employees.filter(e=>(e.firstName+' '+e.lastName).toLowerCase().includes(name)&&e.mobile.includes(mobile)).sort((a,b)=>b.id-a.id);
   let total=items.length,pages=Math.max(1,Math.ceil(total/10)),page=Math.min(pages,Math.max(1,Number(q.get('page'))||1));
   return {items:items.slice((page-1)*10,page*10),total,page,pages};
  }
  if(method==='POST'){let v={id:db.nextEmployee++,...validated(data)};db.employees.push(v);writeStore(db);return v}
 }
 let m=route.match(/^employees\/(\d+)$/);
 if(m){
  let id=Number(m[1]),i=db.employees.findIndex(e=>e.id===id);
  if(i<0)throw Error('Employee not found');
  if(method==='GET')return db.employees[i];
  if(method==='PUT'){let v={id,...validated(data,id)};db.employees[i]=v;writeStore(db);return v}
  if(method==='DELETE'){db.employees.splice(i,1);writeStore(db);return {ok:true}}
 }
 if(route==='images'){
  if(method==='GET')return {items:db.images.slice().reverse().map(({data,...v})=>v)};
  if(method==='POST'){
   let name=String(data.name||'').trim(),raw=String(data.data||''),head;
   try{head=atob(raw.slice(0,24))}catch{throw Error('Invalid image data')}
   let mime=head.startsWith('\x89PNG\r\n\x1a\n')?'image/png':head.startsWith('\xff\xd8\xff')?'image/jpeg':/^GIF8[79]a/.test(head)?'image/gif':'';
   let size=raw.length*3/4-(raw.endsWith('==')?2:raw.endsWith('=')?1:0);
   if(!name||name.length>150||!mime||size>2000000)throw Error('Use PNG, JPEG or GIF up to 2 MB');
   let id=db.nextImage++;db.images.push({id,name,mime,size,data:raw});writeStore(db);return {id};
  }
 }
 m=route.match(/^images\/(\d+)$/);
 if(m){
  let i=db.images.findIndex(e=>e.id===Number(m[1]));if(i<0)throw Error('Image not found');
  if(method==='PUT'){let name=String(data.name||'').trim();if(!name||name.length>150)throw Error('Invalid image name');db.images[i].name=name;writeStore(db);return {ok:true}}
  if(method==='DELETE'){db.images.splice(i,1);writeStore(db);return {ok:true}}
 }
 throw Error('Operation not found');
};
