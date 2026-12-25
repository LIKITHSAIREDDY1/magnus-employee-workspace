'use strict';
const $=s=>document.querySelector(s);
const main=$('#main');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let meta, current='', tab=0, multi=[], expanded=new Set(), search={name:'',mobile:'',page:1};
const pages=[['tabs','Multiple Tabs'],['menu','Menu'],['autocomplete','Autocomplete'],['collapse','Collapsible Content'],['images','Images'],['slider','Slider'],['tooltips','Tooltips'],['popups','Popups'],['links','Links'],['css','CSS Properties'],['iframes','iFrames']];
let noticeTimer;
function notice(s){$('#notice').textContent=s;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('#notice').textContent='',4000)}
async function api(path,method='GET',data){
 if(window.magnusOffline)return window.magnusOffline(path,method,data);
 const r=await fetch('/api/'+path,{method,headers:data===undefined?{}:{'Content-Type':'application/json'},body:data===undefined?undefined:JSON.stringify(data)});
 const j=await r.json(); if(!r.ok){if(r.status===401 && current!=='login') login();throw Error(j.error||'Request failed')}return j;
}
function imageUrl(id){return window.magnusImageUrl?window.magnusImageUrl(id):'/api/images/'+id}
function run(f){return async e=>{try{await f(e)}catch(err){notice(err.message)}}}
function nav(){
 $('#session').innerHTML='<button id="logout">Sign out</button>';
 $('#logout').onclick=run(async()=>{await api('logout','POST');login()});
 $('#nav').innerHTML='<a href="#home">Home</a><details open><summary>Employee</summary><a href="#create">Create</a><a href="#search">Search</a></details><details open><summary>More</summary>'+pages.map(p=>'<a href="#'+p[0]+'">'+p[1]+'</a>').join('')+'</details>';
}
function login(){
 current='login';$('#nav').innerHTML='';$('#session').innerHTML='';
 main.innerHTML='<h1>Sign in</h1><form id="login" class="card"><label>Email<input name="email" type="email" required value="training@jalaacademy.com"></label><label>Password<input name="password" type="password" required></label><label><input type="checkbox" name="remember"> Remember me</label><button class="primary">Sign in</button><p class="muted">Local demo password: jobprogram</p></form>';
 $('#login').onsubmit=run(async e=>{e.preventDefault();let d=new FormData(e.target);await api('login','POST',{email:d.get('email'),password:d.get('password'),remember:d.has('remember')});meta=await api('meta');nav();go(location.hash.slice(1)||'home')});
}
function go(p){
 current=p;tab=0;multi=[];expanded.clear();
 document.querySelectorAll('#nav a').forEach(a=>a.classList.toggle('active',a.hash==='#'+p));
 if(p==='home') main.innerHTML='<h1>Welcome to Magnus</h1><section class="card"><h2>Employee workspace</h2><p>Manage employee records and explore the interactive demonstrations.</p><a class="button primary" href="#create">Create employee</a><a class="button" href="#search">Search employees</a></section>';
 else if(p==='create') formEmployee();
 else if(/^edit\/\d+$/.test(p)) formEmployee(p.split('/')[1]);
 else if(p==='search') listEmployees();
 else if(pages.some(x=>x[0]===p)) demo(p);
 else {location.hash='home';}
}
window.addEventListener('hashchange',()=>{if(current!=='login')go(location.hash.slice(1)||'home')});
function options(arr,selected,placeholder){return '<option value="">'+esc(placeholder)+'</option>'+arr.map(v=>'<option '+(v===selected?'selected':'')+' value="'+esc(v)+'">'+esc(v)+'</option>').join('')}
function field(label,name,val='',type='text',required=false){return '<label>'+label+'<input name="'+name+'" type="'+type+'" value="'+esc(val)+'" '+(required?'required':'')+'></label>'}
async function formEmployee(id){
 const d=id?await api('employees/'+id):{gender:'Male',skills:[]};
 main.innerHTML='<h1>'+(id?'Edit':'Create')+' Employee</h1><form id="employee" class="card"><h2>Employee Details</h2><div class="grid">'+field('First Name','firstName',d.firstName,'text',true)+field('Last Name','lastName',d.lastName,'text',true)+field('Email','email',d.email,'email',true)+field('Mobile Number','mobile',d.mobile,'tel',true)+field('Date of Birth','dob',d.dob,'date')+'</div><fieldset><legend>Gender</legend>'+['Male','Female','Other'].map(g=>'<label><input type="radio" name="gender" value="'+g+'" '+(d.gender===g?'checked':'')+'> '+g+'</label>').join('')+'</fieldset><label>Address<textarea name="address">'+esc(d.address)+'</textarea></label><div class="grid"><label>Country<select name="country">'+options(Object.keys(meta.cities),d.country,'--Select Country--')+'</select></label><label>City<select name="city"></select></label></div><label><input id="otherCity" type="checkbox"> Other City</label><label id="otherWrap" hidden>Enter city<input name="otherCity"></label><fieldset><legend>Skills</legend>'+meta.skills.map(s=>'<label><input type="checkbox" name="skills" value="'+esc(s)+'" '+((d.skills||[]).includes(s)?'checked':'')+'> '+esc(s)+'</label>').join('')+'</fieldset><button class="primary">Save</button> <a class="button" href="#search">Cancel</a></form>';
 const f=$('#employee'), country=f.elements.country, city=f.elements.city, other=$('#otherCity');
 function cities(initial=''){city.innerHTML=options(meta.cities[country.value]||[],initial,'--Select City--');}
 cities(d.city); if(d.city && !(meta.cities[d.country]||[]).includes(d.city)){other.checked=true;f.elements.otherCity.value=d.city;$('#otherWrap').hidden=false}
 country.onchange=()=>{cities();other.checked=false;$('#otherWrap').hidden=true;city.disabled=false};
 other.onchange=()=>{$('#otherWrap').hidden=!other.checked;city.disabled=other.checked};
 city.disabled=other.checked;
 f.onsubmit=run(async e=>{e.preventDefault();let fd=new FormData(f), v=Object.fromEntries(fd);v.skills=fd.getAll('skills');v.city=other.checked?fd.get('otherCity'):city.value;await api('employees'+(id?'/'+id:''),id?'PUT':'POST',v);notice('Employee saved');if(location.hash==='#search')go('search');else location.hash='search'});
}
async function listEmployees(){
 const d=await api('employees?'+new URLSearchParams(search));
 main.innerHTML='<h1>Employee Search</h1><section class="card"><a class="button primary" href="#create">Add Employee</a><form id="filter" class="grid">'+field('Name','name',search.name)+field('Mobile No','mobile',search.mobile)+'<div><button class="primary">Search</button><button type="button" id="clear">Clear</button></div></form></section><section class="card"><div class="scroll"><table><thead><tr>'+['First Name','Last Name','Mobile No','Email Id','Gender','Birth Date','Country','City','Action'].map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+d.items.map(v=>'<tr>'+['firstName','lastName','mobile','email','gender','dob','country','city'].map(k=>'<td>'+esc(v[k])+'</td>').join('')+'<td><button data-view="'+v.id+'">View</button><button data-edit="'+v.id+'">Edit</button><button class="danger" data-delete="'+v.id+'">Delete</button></td></tr>').join('')+'</tbody></table></div>'+(d.total?'':'<p>No employees found.</p>')+'<div class="inline"><button id="prev" '+(d.page===1?'disabled':'')+'>Previous</button> Page '+d.page+' of '+d.pages+' <button id="next" '+(d.page===d.pages?'disabled':'')+'>Next</button></div></section>';
 $('#filter').onsubmit=run(async e=>{e.preventDefault();search={...Object.fromEntries(new FormData(e.target)),page:1};await listEmployees()});
 $('#clear').onclick=run(async()=>{search={name:'',mobile:'',page:1};await listEmployees()});
 $('#prev').onclick=run(async()=>{search.page=d.page-1;await listEmployees()});
 $('#next').onclick=run(async()=>{search.page=d.page+1;await listEmployees()});
 main.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>{location.hash='edit/'+b.dataset.edit});
 main.querySelectorAll('[data-view]').forEach(b=>b.onclick=run(async()=>{let v=await api('employees/'+b.dataset.view);modal('Employee Details',Object.entries(v).filter(([k])=>k!=='id').map(([k,x])=>'<p><b>'+esc(k)+'</b> '+esc(Array.isArray(x)?x.join(', '):x)+'</p>').join(''))}));
 main.querySelectorAll('[data-delete]').forEach(b=>b.onclick=run(async()=>{if(confirm('Delete this employee permanently?')){await api('employees/'+b.dataset.delete,'DELETE');notice('Employee deleted');await listEmployees()}}));
}
function modal(title,html){
 const dlg=document.createElement('dialog');dlg.innerHTML='<h2>'+esc(title)+'</h2>'+html+'<form method="dialog"><button>Close</button></form>';document.body.append(dlg);dlg.onclose=()=>dlg.remove();dlg.showModal();return dlg;
}
function tabs(labels,body){
 main.innerHTML='<h1>'+esc(pages.find(x=>x[0]===current)[1])+'</h1><section class="card"><div class="tabs">'+labels.map((x,i)=>'<button data-tab="'+i+'" aria-selected="'+(i===tab)+'">'+esc(x)+'</button>').join('')+'</div><div id="pane">'+body+'</div></section>';
 main.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab=Number(b.dataset.tab);demo(current)});
}
const lessons=['Congratulations, You are in the best place to learn the technologies for JOB. Please strictly follow the plan for the first 45 days to see the unbelievable results.','You must UNLEARN to LEARN new things every day as technologies are changing faster than ever.','Learn how to use your knowledge and experience to get a job.'];
function demo(p){
 if(p==='tabs'){
  const key='magnus-tab-'+tab;
  tabs(['Plan to Succeed','UnLearning','Ways of Unlearning'],'<p>'+esc(lessons[tab])+'</p><label>Notes<textarea id="notes">'+esc(localStorage.getItem(key)||'')+'</textarea></label><button id="saveNotes">Save notes</button>');
  $('#saveNotes').onclick=()=>{localStorage.setItem(key,$('#notes').value);notice('Notes saved')};
 }else if(p==='menu'){
  let single=['Testing','Java','.Net','Data Base'], sub=[['Testing','Manual Testing','Automation Testing'],['Java','Core Java','Advanced Java'],['.Net','C#','ASP.NET'],['Data Base','SQL','NoSQL']];
  tabs(['Single Menus','Sub Menus'],'<div id="choices">'+(tab===0?single.map(x=>'<button data-choice="'+esc(x)+'">'+esc(x)+'</button>').join(''):sub.map(a=>'<details><summary>'+esc(a[0])+'</summary>'+a.slice(1).map(x=>'<button data-choice="'+esc(x)+'">'+esc(x)+'</button>').join('')+'</details>').join(''))+'</div><p id="choice"></p>');
  main.querySelectorAll('[data-choice]').forEach(b=>b.onclick=()=>$('#choice').textContent='Selected: '+b.dataset.choice);
 }else if(p==='autocomplete') autocomplete();
 else if(p==='collapse'){
  let titles=['Know your goals and Prioritize Wisely','Be focused and Eliminate Distractions','Choose the right mentor to Succeed in career'];
  tabs(['Single Collapse','Multiple Collapse'],titles.map((x,i)=>'<details data-acc="'+i+'" '+(i===0?'open':'')+'><summary>'+esc(x)+'</summary><p>'+esc(lessons[i])+'</p></details>').join(''));
  main.querySelectorAll('[data-acc]').forEach(b=>b.ontoggle=()=>{if(b.open && tab===0)main.querySelectorAll('[data-acc]').forEach(o=>{if(o!==b)o.open=false})});
 }else if(p==='images') images();
 else if(p==='slider'){
  tabs(['Slider'],'<label>Value <input id="range" type="range" min="0" max="10" step="1" value="'+esc(localStorage.getItem('magnus-slider')||'3')+'"></label><p>Current Slider Value: <output id="value"></output></p>');
  $('#value').textContent=$('#range').value;$('#range').oninput=()=>{$('#value').textContent=$('#range').value;localStorage.setItem('magnus-slider',$('#range').value)};
 }else if(p==='tooltips'){
  tabs(['Tooltips'],'<button title="This tooltip appears on hover" id="tip">Check the Tooltip Before You Click.</button><p id="tipResult"></p>');
  $('#tip').onclick=()=>$('#tipResult').textContent='Button clicked.';
 }else if(p==='popups') popups();
 else if(p==='links') links();
 else if(p==='css') cssDemo();
 else if(p==='iframes'){
  tabs(['iFrames'],'<label>Frame source<select id="frameChoice"><option value="/frame.html">Embedded content</option><option value="/frame.html#second">Second frame view</option></select></label><iframe title="Embedded content" src="/frame.html"></iframe><button id="readFrame">Read frame input</button><p id="frameResult"></p>');
  const setFrame=()=>{if(window.magnusOffline){$('iframe').removeAttribute('src');$('iframe').srcdoc=window.magnusFrame} else $('iframe').src=$('#frameChoice').value};
  if(window.magnusOffline)setFrame();$('#frameChoice').onchange=setFrame;$('#readFrame').onclick=()=>$('#frameResult').textContent=$('iframe').contentDocument.querySelector('input').value;
 }
}
function autocomplete(){
 tabs(['Single Values','Multiple Values'],'<label>Tags :<input id="tagInput" autocomplete="off" placeholder="Type a skill, country or employee"></label><div id="suggestions"></div><div id="chips"></div>');
 let input=$('#tagInput'), seq=0;
 function chips(){ $('#chips').innerHTML=multi.map((s,i)=>'<span class="chip">'+esc(s)+' <button data-remove="'+i+'" aria-label="Remove">×</button></span>').join('');main.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{multi.splice(Number(b.dataset.remove),1);chips()})}
 chips();
 input.oninput=run(async()=>{let n=++seq,v=input.value;if(!v){$('#suggestions').innerHTML='';return}let r=await api('suggestions?q='+encodeURIComponent(v));if(n!==seq || !$('#suggestions'))return;$('#suggestions').innerHTML=r.items.map(s=>'<button class="suggest" data-s="'+esc(s)+'">'+esc(s)+'</button>').join('');main.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{let s=b.dataset.s;if(tab===0)input.value=s;else {if(!multi.includes(s))multi.push(s);input.value='';chips()}$('#suggestions').innerHTML='';input.focus()})});
}
async function images(){
 main.innerHTML='<h1>Uploading / Downloading Images</h1><section class="card"><form id="upload"><label>Select File<input name="file" type="file" accept="image/png,image/jpeg,image/gif" required></label>'+field('File Name','name','','text',true)+'<button class="primary">Upload</button></form></section><section class="card"><h2>List of Images</h2><div id="imageList"></div></section>';
 $('#upload').onsubmit=run(async e=>{
  e.preventDefault();let f=e.target, file=f.elements.file.files[0];if(!file)return;if(file.size>2000000)throw Error('Maximum image size is 2 MB');
  let data=await new Promise((resolve,reject)=>{let r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=reject;r.readAsDataURL(file)});
  await api('images','POST',{name:f.elements.name.value,data});f.reset();notice('Image uploaded');await imageList();
 });
 $('#upload').elements.file.onchange=e=>{let f=e.target.files[0];if(f&&!$('#upload').elements.name.value)$('#upload').elements.name.value=f.name};
 await imageList();
}
async function imageList(){
 let r=await api('images');if(!$('#imageList'))return;
 $('#imageList').innerHTML=r.items.length?r.items.map(v=>'<div class="inline demo"><img class="thumb" src="'+esc(imageUrl(v.id))+'" alt="'+esc(v.name)+'"><span>'+esc(v.name)+' ('+v.size+' bytes)</span><a class="button" href="'+esc(imageUrl(v.id))+'" download="'+esc(v.name)+'">Download</a><button data-rename="'+v.id+'">Rename</button><button class="danger" data-imgdel="'+v.id+'">Delete</button></div>').join(''):'<p>No images uploaded.</p>';
 main.querySelectorAll('[data-rename]').forEach(b=>b.onclick=run(async()=>{let name=prompt('New image name');if(name){await api('images/'+b.dataset.rename,'PUT',{name});await imageList()}}));
 main.querySelectorAll('[data-imgdel]').forEach(b=>b.onclick=run(async()=>{if(confirm('Delete this image permanently?')){await api('images/'+b.dataset.imgdel,'DELETE');await imageList()}}));
}
function popups(){
 tabs(['Popups'],'<div class="inline">'+['Popup One','Popup Two','Popup Three','Popup Duplicate','Duplicate Tab','In Window Popup','Alert Box','Confirm Box','Prompt Box'].map((x,i)=>'<button data-pop="'+i+'">'+x+'</button>').join('')+'</div><p id="popResult"></p>');
 main.querySelectorAll('[data-pop]').forEach(b=>b.onclick=()=>{
  let n=Number(b.dataset.pop), out=$('#popResult');
  if(n<4){let w=window.open(window.magnusOffline?'about:blank':'/frame.html?popup='+(n+1),'magnusPopup'+(n+1),'width=620,height=400');if(w&&window.magnusOffline){w.document.open();w.document.write(window.magnusFrame);w.document.close()}out.textContent=w?'Popup opened':'Popup blocked by browser'}
  else if(n===4){window.open(location.href.split('#')[0]+'#popups','_blank');out.textContent='Duplicate tab opened'}
  else if(n===5){let dlg=modal('In Window Popup','<iframe title="Popup content" src="/frame.html"></iframe>');if(window.magnusOffline){let f=dlg.querySelector('iframe');f.removeAttribute('src');f.srcdoc=window.magnusFrame}}
  else if(n===6){alert('Alert Box');out.textContent='Alert dismissed'}
  else if(n===7)out.textContent=confirm('Confirm this action?')?'Confirmed':'Cancelled';
  else {let v=prompt('Enter a value');out.textContent=v===null?'Cancelled':'Entered: '+v}
 });
}
function links(){
 let labels=['Working Links','Broken Links','Image Links','Status Codes'];
 let paths=[['/demo/status/200','/demo/status/201'],['/demo/status/404','/demo/status/500'],['/demo/image.svg','/demo/missing.png'],['/demo/status/200','/demo/status/301','/demo/status/404','/demo/status/500']];
 tabs(labels,'<p>Local demonstration endpoints</p>'+paths[tab].map((p,i)=>'<div class="inline"><a class="button" href="'+p+'" target="_blank" rel="noopener">Link '+(i+1)+'</a><code>'+p+'</code></div>').join('')+'<button id="checkLinks">Check status codes</button><div id="linkResult"></div>');
 if(window.magnusOffline){main.querySelectorAll('#pane a').forEach(a=>a.onclick=e=>{e.preventDefault();modal('Link preview','<p>'+esc(a.getAttribute('href'))+'</p>')});$('#checkLinks').onclick=()=>{$('#linkResult').innerHTML=paths[tab].map(p=>'<p>'+esc(p)+' — '+esc(p.split('/').pop())+'</p>').join('')};return}
 $('#checkLinks').onclick=run(async()=>{let results=await Promise.all(paths[tab].map(async p=>{let r=await fetch(p,{redirect:'manual'});return p+' — '+(r.type==='opaqueredirect'?'Redirect':r.status)}));$('#linkResult').innerHTML=results.map(x=>'<p>'+esc(x)+'</p>').join('')});
}
function cssDemo(){
 let props=[['color','Text color','#203044'],['backgroundColor','Background color','#eef4f8'],['fontSize','Font size',18],['padding','Padding',16],['borderRadius','Border radius',6],['opacity','Opacity',1]];
 tabs(['CSS Properties'],'<div class="grid">'+props.map(([k,l,v])=>'<label>'+l+'<input data-css="'+k+'" type="'+(k.toLowerCase().includes('color')?'color':'range')+'" value="'+v+'" min="'+(k==='opacity'?0:0)+'" max="'+(k==='opacity'?1:60)+'" step="'+(k==='opacity'?0.1:1)+'"></label>').join('')+'</div><div id="preview" class="demo">CSS preview</div><button id="resetCss">Reset</button><pre id="cssCode"></pre>');
 function update(){let code=[];main.querySelectorAll('[data-css]').forEach(i=>{let k=i.dataset.css,v=i.value+(i.type==='range'&&k!=='opacity'?'px':'');$('#preview').style[k]=v;code.push(k.replace(/[A-Z]/g,c=>'-'+c.toLowerCase())+': '+v)});$('#cssCode').textContent=code.join('\n')}
 main.querySelectorAll('[data-css]').forEach(i=>i.oninput=update);
 $('#resetCss').onclick=()=>{main.querySelectorAll('[data-css]').forEach(i=>i.value=i.defaultValue);update()};update();
}
(async()=>{try{meta=await api('meta');nav();go(location.hash.slice(1)||'home')}catch{login()}})();

