
'use strict';
(()=>{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],clamp=(v,a,b)=>v<a?a:v>b?b:v;
const APPROX=['#17151b','#3c3744','#6f6675','#a69daa','#d7d1d8','#fffaf5','#4a1e2b','#7f3044','#b84c64','#e37c94','#f4b6c4','#542a18','#88502d','#bc7b45','#e1aa72','#f2d2a5','#63501a','#9a8127','#cdb84a','#ede188','#193b2a','#276346','#419267','#74bd89','#b3dfbd','#17324d','#27577d','#3b83ad','#72b4d4','#b7dded','#38224f','#604080','#8d66af','#ba92d0','#e1c3ed','#5a2f62','#98477f','#ce6aa4','#eca5cc','#f6d4e7'];
const PRESETS={'16:9':[[30,18],[50,28],[100,56]],'4:3':[[30,24],[50,38],[100,76]],'1:1':[[30,30],[50,50],[100,100]],'3:4':[[24,30],[38,50],[76,100]],'9:16':[[18,30],[28,50],[56,100]]};
const LV=['Simple','Balanced','Detailed'];
const S={img:null,w:30,h:30,idx:null,pal:[],counts:[],done:new Set(),iso:-1,locks:new Set(),view:'guide',busy:false,
  crop:{z:1,x:0,y:0},tool:'off',drawCol:0,fp:'',hist:[],future:[]};
let worker;try{worker=new Worker('/assets/worker.js?v=recovery1')}catch(e){worker=null}
const reportedEvents = new Map([
 ['image_added', 'image_selected'],
 ['processing_completed', 'guide_generated'],
 ['processing_error', 'generation_failed']
]);
function report(path, params){
 if(!navigator.onLine || location.hostname!=='www.heartopiaarttool.publicvm.com')return;
 fetch(path+'?'+new URLSearchParams(params), {
  method:'POST', credentials:'omit', referrerPolicy:'no-referrer', keepalive:true
 }).catch(()=>{});
}
function track(name, data){
 (window.gmEvents=window.gmEvents||[]).push({n:name,d:data,t:Date.now()});
 const event=reportedEvents.get(name);
 if(event)report('/api/event',{event});
}

/* ---- image load + EXIF orientation ---- */
let imageRequest = 0;
async function readFile(file){
 if(!file)return;
 const request = ++imageRequest;
 if(!/^image\/(png|jpe?g|webp|gif|bmp)$/.test(file.type))return toast('Please choose a PNG, JPG, WebP, GIF or BMP image.');
 if(file.size>30*1024*1024)return toast('Image is larger than 30 MB. Try a smaller file.');
 let image;
 try {
  image=await createImageBitmap(file,{imageOrientation:'from-image'});
 } catch {
  const url=URL.createObjectURL(file);
  try {
   image=new Image();
   image.src=url;
   await image.decode();
  } catch {
   if(request===imageRequest)toast('That image could not be read.');
   return;
  } finally {
   URL.revokeObjectURL(url);
  }
 }
 if(request===imageRequest)setImg(image);
 else image.close?.();
}
function setImg(bm){$('[data-view=source]').disabled=false;S.img?.close?.();S.img=bm;S.crop={z:1,x:0,y:0};S.hist=[];S.future=[];track('image_added');smartStart();drawCrop();process()}
function demo(){
 const request=++imageRequest;
 const image=new Image();
 image.onload=()=>{
  if(request!==imageRequest)return;
  setImg(image);
  if(!$('#itemGrid').value){
   $('#preset').value='custom';
   $('#gw').value=32;
   $('#gh').value=24;
   $('#preset').dispatchEvent(new Event('change'));
  }
 };
 image.onerror=()=>{if(request===imageRequest)toast('The demo image could not be loaded.')};
 image.src='/assets/examples/sunset-source.png';
}

/* ---- crop stage ---- */
function iw(){return S.img.width||S.img.naturalWidth}
function ih(){return S.img.height||S.img.naturalHeight}
function dims(){const p=$('#preset').value;if(p==='custom')return[clamp(Math.round(+$('#gw').value)||30,8,150),clamp(Math.round(+$('#gh').value)||30,8,150)];const[r,l]=p.split('|');return PRESETS[r][+l]}
function drawCrop(){if(!S.img)return;const c=$('#cropCanvas'),x=c.getContext('2d'),W=360,[gw,gh]=dims(),H=Math.round(W*gh/gw);c.width=W;c.height=H;x.fillStyle='#faf6f2';x.fillRect(0,0,W,H);const fit=$('#fit').value;const base=fit==='cover'?Math.max(W/iw(),H/ih()):Math.min(W/iw(),H/ih());const sc=base*S.crop.z,dw=iw()*sc,dh=ih()*sc,dx=(W-dw)/2+S.crop.x,dy=(H-dh)/2+S.crop.y;x.imageSmoothingQuality='high';x.drawImage(S.img,dx,dy,dw,dh);x.strokeStyle='#b03f8655';x.lineWidth=1;for(let i=1;i<3;i++){x.beginPath();x.moveTo(W*i/3,0);x.lineTo(W*i/3,H);x.stroke();x.beginPath();x.moveTo(0,H*i/3);x.lineTo(W,H*i/3);x.stroke()}x.strokeStyle='#b03f86';x.lineWidth=2;x.strokeRect(1,1,W-2,H-2)}
function sampleGrid(){const[w,h]=dims();const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingEnabled=$('#smooth').checked;x.imageSmoothingQuality='high';x.fillStyle='#ffffff';x.fillRect(0,0,w,h);const fit=$('#fit').value;const base=fit==='cover'?Math.max(w/iw(),h/ih()):Math.min(w/iw(),h/ih());const sc=base*S.crop.z,dw=iw()*sc,dh=ih()*sc,sx=w/360,dx=(w-dw)/2+S.crop.x*sx,dy=(h-dh)/2+S.crop.y*(h/Math.round(360*h/w));x.drawImage(S.img,dx,dy,dw,dh);const d=x.getImageData(0,0,w,h),a=d.data,bri=+$('#brightness').value,con=+$('#contrast').value,sat=+$('#saturation').value/100,cf=259*(con+255)/(255*(259-con));for(let i=0;i<a.length;i+=4){let r=cf*(a[i]-128)+128+bri,g=cf*(a[i+1]-128)+128+bri,b=cf*(a[i+2]-128)+128+bri;const l=.299*r+.587*g+.114*b;r=l+(r-l)*(1+sat);g=l+(g-l)*(1+sat);b=l+(b-l)*(1+sat);a[i]=clamp(r,0,255);a[i+1]=clamp(g,0,255);a[i+2]=clamp(b,0,255)}return{data:a,w,h}}
function palette(){return $('#palette').value.split(/[\s,;]+/).map(h=>{h=h.trim().replace('#','');if(h.length===3)h=[...h].map(c=>c+c).join('');return /^[0-9a-f]{6}$/i.test(h)?[parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4),16)]:null}).filter(Boolean)}
let pend=false,timer;
function process(){if(!S.img)return;clearTimeout(timer);timer=setTimeout(run,110)}
function run(){if(!S.img||S.busy){pend=true;return}S.busy=true;spin(true);const[w,h]=dims();const{data}=sampleGrid();const fixed=palette(),snap=$('#snap').checked;
 const done=res=>{
  try {
   if(!res || res.error || !res.idx || !res.pal?.length) {
    toast('Processing failed. Try fewer colours or a smaller grid.');
    track('processing_error');
   } else applyResult(res);
  } finally {
   S.busy=false;spin(false);
   if(pend){pend=false;run()}
  }
 };
 const input={data,w,h,colors:+$('#colors').value,fixed,snap,dither:$('#dither').checked};
 const fallback=()=>{
  setTimeout(()=>{
   let result;
   try { result=convertGrid(input); }
   catch { result={error:true}; }
   done(result);
  },10);
 };
 if(!worker || !navigator.onLine){fallback();return}
 const recover=()=>{
  clearTimeout(deadline);
  worker.terminate();
  worker=null;
  fallback();
 };
 const deadline=setTimeout(recover,4000);
 worker.onmessage=e=>{
  clearTimeout(deadline);
  done(e.data);
 };
 worker.onerror=recover;
 worker.onmessageerror=recover;
 try { worker.postMessage(input); }
 catch { recover(); }
}
function resultKey(r){
 let hash=2166136261;
 const add=value=>{hash=Math.imul(hash^value,16777619)};
 for(const color of r.pal)color.forEach(add);
 for(const index of r.idx)add(index);
 return r.w+'x'+r.h+'-'+(hash>>>0).toString(16);
}
function applyResult(r, project){S.w=r.w;S.h=r.h;S.hist=[];S.future=[];S.locks.clear();S.drawCol=0;S.idx=r.idx;S.pal=r.pal;S.counts=r.counts;S.iso=-1;S.fp=resultKey(r);try{S.done=new Set(JSON.parse(localStorage.getItem('gm:'+S.fp)||'[]'))}catch(e){S.done=new Set()}if(project){
 S.done=new Set(project.done);
 S.locks=new Set(project.locks);
 S.iso=project.iso;
 }
 const firstResult=!$('#empty').classList.contains('hidden');
 if(firstResult)$('#viewWrap').classList.add('first-result');$('#empty').classList.add('hidden');$('.stage-bar').classList.remove('hidden');$('#settingsButton').hidden=false;$('#paintDeck').classList.remove('hidden');$('#studioActions').classList.remove('hidden');$$('.export').forEach(b=>b.disabled=false);pushHist();drawAll();swatches();show(S.view);if(firstResult && $('#startPaint').getBoundingClientRect().bottom>innerHeight)$('#tool').scrollIntoView({block:'start',behavior:'instant'});if(!project)track('processing_completed',{w:r.w,h:r.h,colors:r.pal.length})}

/* ---- history ---- */
function pushHist(){S.hist.push({idx:S.idx.slice(),pal:S.pal.map(c=>c.slice()),counts:S.counts.slice(),locks:[...S.locks],done:[...S.done],drawCol:S.drawCol});if(S.hist.length>30)S.hist.shift();S.future=[];updUndo()}
function undo(){if(S.hist.length<2)return;S.future.push(S.hist.pop());const s=S.hist[S.hist.length-1];restore(s);updUndo()}
function redo(){if(!S.future.length)return;const s=S.future.pop();S.hist.push(s);restore(s);updUndo()}
function restore(s){S.locks=new Set(s.locks);S.done=new Set(s.done);S.drawCol=s.drawCol;S.idx=s.idx.slice();S.pal=s.pal.map(c=>c.slice());S.counts=s.counts.slice();drawAll();swatches()}
function updUndo(){$('#undo').disabled=S.hist.length<2;$('#redo').disabled=!S.future.length}

/* ---- rendering ---- */
function cellSize(){return clamp(Math.floor(1080/Math.max(S.w,S.h)),12,34)}
function guide(){const{w,h,idx,pal,iso}=S,cell=cellSize(),r=26,legCols=Math.min(8,Math.max(1,Math.floor((r+w*cell)/118))),legRows=Math.ceil(pal.length/legCols),leg=legRows*30+20,c=$('#guide'),x=c.getContext('2d');c.width=r+w*cell+2;c.height=r+h*cell+leg;x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.textAlign='center';x.textBaseline='middle';x.font='800 '+Math.max(7,cell*.42)+'px Outfit, Arial';
 for(let y=0;y<h;y++)for(let q=0;q<w;q++){const n=idx[y*w+q],col=pal[n],mut=iso>=0&&iso!==n,X=r+q*cell,Y=r+y*cell;x.fillStyle=mut?'#f0ece7':'rgb('+col[0]+','+col[1]+','+col[2]+')';x.fillRect(X,Y,cell,cell);if(!mut&&cell>=13){x.fillStyle=(.299*col[0]+.587*col[1]+.114*col[2])>140?'#241d29':'#fff';x.fillText(n+1,X+cell/2,Y+cell/2+.5)}}
 x.strokeStyle='#0000001f';x.lineWidth=1;for(let q=0;q<=w;q++){x.beginPath();x.moveTo(r+q*cell+.5,r);x.lineTo(r+q*cell+.5,r+h*cell);x.stroke()}for(let y=0;y<=h;y++){x.beginPath();x.moveTo(r,r+y*cell+.5);x.lineTo(r+w*cell,r+y*cell+.5);x.stroke()}
 x.strokeStyle='#00000066';x.lineWidth=1.8;for(let q=0;q<=w;q+=5){x.beginPath();x.moveTo(r+q*cell,r);x.lineTo(r+q*cell,r+h*cell);x.stroke()}for(let y=0;y<=h;y+=5){x.beginPath();x.moveTo(r,r+y*cell);x.lineTo(r+w*cell,r+y*cell);x.stroke()}
 x.fillStyle='#6a6072';x.font='600 9px Outfit, Arial';for(let q=0;q<w;q+=5)x.fillText(q+1,r+q*cell+cell/2,13);for(let y=0;y<h;y+=5)x.fillText(y+1,13,r+y*cell+cell/2);
 const sy=r+h*cell+13,cw=(w*cell)/legCols;pal.forEach((col,i)=>{const X=r+(i%legCols)*cw,Y=sy+Math.floor(i/legCols)*30;x.fillStyle='rgb('+col[0]+','+col[1]+','+col[2]+')';x.fillRect(X,Y,19,19);x.strokeStyle='#0003';x.lineWidth=1;x.strokeRect(X,Y,19,19);x.fillStyle=S.done.has(i)?'#9a90a5':'#241d29';x.textAlign='left';x.font='600 10px Outfit, Arial';x.fillText((i+1)+'  '+S.counts[i],X+24,Y+10)});x.textAlign='center'}
function hx(c){return'#'+c.map(v=>clamp(Math.round(v),0,255).toString(16).padStart(2,'0')).join('')}
function preview(){
 const{w,h,idx,pal}=S,s=clamp(Math.floor(820/Math.max(w,h)),4,18),c=$('#preview'),x=c.getContext('2d');
 c.width=w*s;c.height=h*s;
 for(let y=0;y<h;y++)for(let q=0;q<w;q++){const col=pal[idx[y*w+q]];x.fillStyle='rgb('+col[0]+','+col[1]+','+col[2]+')';x.fillRect(q*s,y*s,s,s)}
 const toggle=$('#gridPreview');
 if(!toggle||toggle.checked){
  x.strokeStyle='rgba(0,0,0,.18)';x.lineWidth=1;
  for(let q=0;q<=w;q++){x.beginPath();x.moveTo(q*s+.5,0);x.lineTo(q*s+.5,h*s);x.stroke()}
  for(let y=0;y<=h;y++){x.beginPath();x.moveTo(0,y*s+.5);x.lineTo(w*s,y*s+.5);x.stroke()}
  x.strokeStyle='rgba(0,0,0,.52)';x.lineWidth=1.5;
  for(let q=0;q<=w;q+=5){x.beginPath();x.moveTo(q*s,0);x.lineTo(q*s,h*s);x.stroke()}
  for(let y=0;y<=h;y+=5){x.beginPath();x.moveTo(0,y*s);x.lineTo(w*s,y*s);x.stroke()}
 }
}
function editView(){const{w,h,idx,pal}=S,s=clamp(Math.floor(620/Math.max(w,h)),6,22),c=$('#editCanvas'),x=c.getContext('2d');c.width=w*s;c.height=h*s;c._s=s;for(let y=0;y<h;y++)for(let q=0;q<w;q++){const col=pal[idx[y*w+q]];x.fillStyle='rgb('+col[0]+','+col[1]+','+col[2]+')';x.fillRect(q*s,y*s,s,s)}x.strokeStyle='#0001';for(let q=0;q<=w;q++){x.beginPath();x.moveTo(q*s,0);x.lineTo(q*s,h*s);x.stroke()}for(let y=0;y<=h;y++){x.beginPath();x.moveTo(0,y*s);x.lineTo(w*s,y*s);x.stroke()}}
function drawAll(){guide();preview();if(S.view==='edit')editView();src()}
function src(){if(!S.img)return;const c=$('#source'),x=c.getContext('2d'),s=Math.min(1,700/Math.max(iw(),ih()));c.width=iw()*s;c.height=ih()*s;x.drawImage(S.img,0,0,c.width,c.height)}
function show(v){if(v!=='guide')$('#canvasInner').querySelector('.guide-fade')?.remove();S.view=v;$('#viewWrap').classList.toggle('is-editing',v==='edit');if(S.idx)updProg();['guide','preview','edit','source'].forEach(k=>{const el=$(k==='edit'?'#editCanvas':'#'+k);if(el)el.classList.toggle('hidden',k!==v)});$('#editTools').classList.toggle('hidden',v!=='edit');$$('[data-view]').forEach(b=>b.classList.toggle('on',b.dataset.view===v));if(v==='edit')editView()}

/* ---- swatches / palette editor ---- */
function key(){return'gm:'+S.fp}
function swatches(){const box=$('#sws');box.innerHTML='';S.pal.forEach((c,i)=>{const d=document.createElement('div');d.className='sw'+(S.done.has(i)?' done':'')+(S.iso===i?' active':'');d.innerHTML='<span class="n">'+(i+1)+'</span><span class="dot" style="background:'+hx(c)+'"></span><span class="hex">'+hx(c)+'</span><span class="cnt">'+S.counts[i]+' · '+Math.round(S.counts[i]/S.counts.reduce((a,b)=>a+b,0)*100)+'%</span><span class="lock'+(S.locks.has(i)?' on':'')+'" title="Lock colour">🔒</span>';
  d.querySelector('.lock').onclick=e=>{e.stopPropagation();S.locks.has(i)?S.locks.delete(i):S.locks.add(i);swatches()};
  const dot=d.querySelector('.dot');
  dot.title='Change colour '+(i+1);
  const number=d.querySelector('.n');
  number.title='Highlight this colour';
  number.onclick=event=>{
    if(S.view==='edit')return;
    event.stopPropagation();
    showPaintStep(i,0);
  };
  const picker=document.createElement('input');
  picker.type='color';
  picker.value=hx(c);
  picker.setAttribute('aria-label','Change colour '+(i+1));
  picker.onclick=event=>event.stopPropagation();
  picker.ondblclick=event=>event.stopPropagation();
  picker.onchange=()=>{
    const value=picker.value;
    S.pal[i]=[1,3,5].map(offset=>parseInt(value.slice(offset,offset+2),16));
    pushHist();
    drawAll();
    swatches();
  };
  dot.append(picker);
  d.onclick=()=>{if(S.view==='edit'&&S.tool!=='off'){S.drawCol=i;$$('.sw').forEach(s=>s.classList.remove('active'));d.classList.add('active');return}S.done.has(i)?S.done.delete(i):S.done.add(i);try{localStorage.setItem(key(),JSON.stringify([...S.done]))}catch{toast('Progress is available until you close this tab.');}d.classList.toggle('done',S.done.has(i));
  d.setAttribute('aria-pressed',String(S.done.has(i)));
  if(S.done.has(i)){navigator.vibrate?.(12);if(S.done.size===S.pal.length)toast('Guide complete. Nice work.')}
  guide();updProg()};
  d.tabIndex=0;
  d.setAttribute('role','button');
  d.setAttribute('aria-pressed',String(S.done.has(i)));
  d.onkeydown=event=>{if(event.target!==d)return;if(event.key==='Enter'||event.key===' '){event.preventDefault();d.click()}};
  d.ondblclick=()=>{S.iso=S.iso===i?-1:i;guide();swatches()};
  box.appendChild(d)});
 const activeSwatch=box.children[S.iso];
 if(activeSwatch && box.scrollWidth>box.clientWidth){
  const offset=activeSwatch.getBoundingClientRect().left-box.getBoundingClientRect().left;
  if(offset<0 || offset+activeSwatch.offsetWidth>box.clientWidth)box.scrollLeft+=offset;
 }
 updProg()}
function updProg(){
 const inStep=S.view==='guide'&&S.iso>=0;
 const complete=$('#completeColour');
 complete.classList.toggle('hidden',!inStep);
 complete.textContent=S.done.has(S.iso)?'Mark colour unfinished':'Mark colour done';
 $('#startPaint').classList.toggle('hidden',inStep);
 $('#previousColour').classList.toggle('hidden',!inStep);
 $('#nextColour').classList.toggle('hidden',!inStep);
 $('#previousColour').disabled=S.iso<=0;
 $('#nextColour').disabled=S.iso>=S.pal.length-1;
 const total=S.counts.reduce((a,b)=>a+b,0),done=[...S.done].reduce((a,i)=>a+(S.counts[i]||0),0),pct=total?Math.round(done/total*100):0;const bar=$('#pbar');bar.style.setProperty('--progress',pct/100);bar.parentElement.setAttribute('aria-valuenow',pct);$('#ptext').textContent=S.done.size+' / '+S.pal.length+' colours · '+pct+'% of cells';if(pct===100&&S.pal.length)track('paint_progress_completed');else if(S.done.size===1)track('paint_progress_started')}
function mergeNearest(){if(S.pal.length<3)return;let bi=0,bj=1,bd=1e9;for(let i=0;i<S.pal.length;i++)for(let j=i+1;j<S.pal.length;j++){if(S.locks.has(i)||S.locks.has(j))continue;const d=(S.pal[i][0]-S.pal[j][0])**2+(S.pal[i][1]-S.pal[j][1])**2+(S.pal[i][2]-S.pal[j][2])**2;if(d<bd){bd=d;bi=i;bj=j}}if(bd===1e9)return toast('Unlock two colours to merge them.');const keep=S.counts[bi]>=S.counts[bj]?bi:bj,drop=keep===bi?bj:bi;for(let k=0;k<S.idx.length;k++)if(S.idx[k]===drop)S.idx[k]=keep;rebuild();toast('Merged the two closest colours.')}
function rebuild(){const used=[...new Set(S.idx)].sort((a,b)=>a-b),map={};const np=[],nc=[];used.forEach((u,n)=>{map[u]=n;np.push(S.pal[u]);nc.push(0)});for(let k=0;k<S.idx.length;k++){S.idx[k]=map[S.idx[k]];nc[S.idx[k]]++}const ord=np.map((_,i)=>i).sort((a,b)=>nc[b]-nc[a]),rm={};ord.forEach((o,n)=>rm[o]=n);for(let k=0;k<S.idx.length;k++)S.idx[k]=rm[S.idx[k]];const remap=i=>rm[map[i]];
 S.locks=new Set([...S.locks].filter(i=>map[i]!==undefined).map(remap));
 S.done=new Set([...S.done].filter(i=>map[i]!==undefined).map(remap));
 S.drawCol=remap(S.drawCol)??0;
 S.pal=ord.map(i=>np[i]);S.counts=ord.map(i=>nc[i]);S.iso=-1;pushHist();drawAll();swatches()}

/* ---- manual edit ---- */
function setTool(t){S.tool=S.tool===t?'off':t;$$('[data-tool]').forEach(b=>b.classList.toggle('on',b.dataset.tool===S.tool&&S.tool!=='off'))}
function editAt(ev){if(S.view!=='edit'||S.tool==='off')return;const c=$('#editCanvas'),rect=c.getBoundingClientRect(),s=c._s,sx=c.width/rect.width,p=ev.touches?ev.touches[0]:ev,q=Math.floor((p.clientX-rect.left)*sx/s),y=Math.floor((p.clientY-rect.top)*sx/s);if(q<0||y<0||q>=S.w||y>=S.h)return;const i=y*S.w+q;if(S.tool==='pick'){S.drawCol=S.idx[i];$$('.sw').forEach((s,n)=>s.classList.toggle('active',n===S.drawCol));return}if(S.tool==='fill'){flood(q,y,S.idx[i],S.drawCol)}else{S.idx[i]=S.drawCol}recount();editView();guide();preview()}
function flood(q,y,from,to){if(from===to)return;const st=[[q,y]];while(st.length){const[a,b]=st.pop();if(a<0||b<0||a>=S.w||b>=S.h)continue;const i=b*S.w+a;if(S.idx[i]!==from)continue;S.idx[i]=to;st.push([a+1,b],[a-1,b],[a,b+1],[a,b-1])}}
function recount(){S.counts=S.pal.map(()=>0);for(const v of S.idx)S.counts[v]++}
let drawing=false;

/* ---- exports ---- */
function dl(canvas,name,kind){canvas.toBlob(b=>{if(!b)return toast('Export failed.');const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();a.remove();
 report('/api/export',{kind});
 setTimeout(()=>URL.revokeObjectURL(a.href),2000)},'image/png')}
function saveProject(){
 if(!S.idx || S.busy)return;
 const project={
  version:1,w:S.w,h:S.h,pal:S.pal,idx:[...S.idx],
  done:[...S.done],locks:[...S.locks],iso:S.iso
 };
 const blob=new Blob([JSON.stringify(project)],{type:'application/json'});
 const link=document.createElement('a');
 link.href=URL.createObjectURL(blob);
 link.download='heartopia-'+S.w+'x'+S.h+'.json';
 document.body.append(link);
 link.click();
 link.remove();
 setTimeout(()=>URL.revokeObjectURL(link.href),2000);
}

function validProject(project){
 if(!project || project.version!==1)return false;
 const {w,h,pal,idx,done,locks,iso}=project;
 const integer=(value,min,max)=>Number.isInteger(value)&&value>=min&&value<=max;
 if(!integer(w,8,150)||!integer(h,8,150)||!Array.isArray(pal)||!integer(pal.length,1,48))return false;
 const paletteIndex=value=>integer(value,0,pal.length-1);
 return pal.every(colour=>Array.isArray(colour)&&colour.length===3&&colour.every(channel=>integer(channel,0,255)))
  && Array.isArray(idx)&&idx.length===w*h&&idx.every(paletteIndex)
  && [done,locks].every(list=>Array.isArray(list)&&list.length<=48&&list.every(paletteIndex))
  && integer(iso,-1,pal.length-1);
}

async function openProject(file){
 if(!file)return;
 let project;
 try{
  if(file.size>256*1024)throw Error('Invalid project size');
  project=JSON.parse(await file.text());
  if(!validProject(project))throw Error('Invalid project data');
 }catch{
  toast('Could not open this painting project.');
  return;
 }
 if(S.busy){toast('Wait for the current guide to finish, then try again.');return}
 ++imageRequest;
 clearTimeout(timer);
 pend=false;
 S.img?.close?.();
 S.img=null;
 $('#cropCanvas').getContext('2d').clearRect(0,0,$('#cropCanvas').width,$('#cropCanvas').height);
 $('[data-view=source]').disabled=true;
 S.view='guide';
 const counts=project.pal.map(()=>0);
 for(const index of project.idx)counts[index]++;
 applyResult({...project,idx:Int16Array.from(project.idx),counts},project);
}

$('#saveProject').onclick=saveProject;
$('#openProject').onclick=()=>$('#projectFile').click();
$('#projectFile').onchange=event=>{
 openProject(event.target.files[0]);
 event.target.value='';
};

function shareCard(){const p=$('#preview'),c=document.createElement('canvas');c.width=1080;c.height=1350;const x=c.getContext('2d'),g=x.createLinearGradient(0,0,1080,1350);g.addColorStop(0,'#fff6fb');g.addColorStop(1,'#efe7fb');x.fillStyle=g;x.fillRect(0,0,1080,1350);const box=820,s=Math.min(box/p.width,box/p.height);x.imageSmoothingEnabled=false;x.save();x.shadowColor='rgba(40,24,47,.18)';x.shadowBlur=40;x.shadowOffsetY=16;x.drawImage(p,(1080-p.width*s)/2,135,p.width*s,p.height*s);x.restore();x.fillStyle='#1d1626';x.textAlign='center';x.font='800 56px Outfit, Arial';x.fillText(window.gridMoriTranslate('My Heartopia design guide'),540,1055);x.fillStyle='#746a7d';x.font='500 30px Outfit, Arial';x.fillText(S.w+' × '+S.h+' '+window.gridMoriTranslate('grid')+' · '+S.pal.length+' '+window.gridMoriTranslate('colours'),540,1110);x.fillStyle='#b03f86';x.font='900 40px Outfit, Arial';x.fillText(window.gridMoriTranslate('Made with Heartopia Art Tool'),540,1205);x.fillStyle='#6a3fa6';x.font='500 26px Outfit, Arial';x.fillText('www.heartopiaarttool.publicvm.com',540,1255);const dialog = $('#shareDialog');
 const image = dialog.querySelector('img');
 image.src = c.toDataURL('image/png');
 $('#saveShare').onclick = () => {
  dl(c,'heartopia-art-tool-share-card.png','share');
  track('share_card_downloaded');
  dialog.close();
 };
 dialog.addEventListener('close', () => {image.removeAttribute('src');$('#saveShare').onclick=null}, {once:true});
 dialog.showModal()}

/* ---- toast ---- */
let tt;function toast(m){let el=$('#toast');if(!el){el=document.createElement('div');el.id='toast';el.setAttribute('role','status');el.style.cssText='position:fixed;left:50%;bottom:22px;transform:translateX(-50%);background:#241d29;color:#fff;padding:11px 18px;border-radius:11px;font-size:13.5px;z-index:999;box-shadow:0 10px 30px rgba(0,0,0,.25);max-width:90%;text-align:center';document.body.appendChild(el)}el.textContent=m;el.style.opacity='1';clearTimeout(tt);tt=setTimeout(()=>el.style.opacity='0',3200)}
let loadingTimer;
function spin(on){
 clearTimeout(loadingTimer);
 const stage = $('#viewWrap');
 const status = $('#spin');
 stage.setAttribute('aria-busy', String(on));
 if (!on) {
  status.classList.remove('on');
  return;
 }
 loadingTimer = setTimeout(() => {
  const [width, height] = dims();
  status.style.setProperty('--ratio', width / height);
  status.classList.add('on');
 }, 220);
}

/* ---- crop interaction ---- */
(function cropDrag(){const c=$('#cropCanvas');let dr=false,lx,ly,pdist=0;
 const down=e=>{if(!S.img)return;dr=true;const p=e.touches?e.touches[0]:e;lx=p.clientX;ly=p.clientY;if(e.touches&&e.touches.length===2)pdist=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY)};
 const move=e=>{if(!dr||!S.img)return;e.preventDefault();if(e.touches&&e.touches.length===2){const d=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);if(pdist)S.crop.z=clamp(S.crop.z*d/pdist,.5,4);pdist=d;drawCrop();process();return}const p=e.touches?e.touches[0]:e;S.crop.x+=p.clientX-lx;S.crop.y+=p.clientY-ly;lx=p.clientX;ly=p.clientY;drawCrop()};
 const up=()=>{if(dr){dr=false;pdist=0;process()}};
 c.addEventListener('mousedown',down);window.addEventListener('mousemove',move);window.addEventListener('mouseup',up);
 c.addEventListener('touchstart',down,{passive:false});c.addEventListener('touchmove',move,{passive:false});c.addEventListener('touchend',up);
 c.addEventListener('wheel',e=>{if(!S.img)return;e.preventDefault();S.crop.z=clamp(S.crop.z*(e.deltaY<0?1.08:.92),.5,4);drawCrop();process()},{passive:false});
})();

/* ---- edit interaction ---- */
(function(){const c=$('#editCanvas');const d=e=>{drawing=true;editAt(e)};const m=e=>{if(drawing)editAt(e)};const u=()=>{if(drawing){drawing=false;recount();swatches();pushHist()}};c.addEventListener('mousedown',d);c.addEventListener('mousemove',m);window.addEventListener('mouseup',u);c.addEventListener('touchstart',e=>{e.preventDefault();d(e)},{passive:false});c.addEventListener('touchmove',e=>{e.preventDefault();m(e)},{passive:false});c.addEventListener('touchend',u)})();

/* ---- wire up ---- */
function buildPresets(){const sel=$('#preset');Object.keys(PRESETS).forEach(r=>PRESETS[r].forEach((d,l)=>{const o=document.createElement('option');o.value=r+'|'+l;o.textContent=r+' · '+LV[l]+' · '+d[0]+'×'+d[1];if(r==='4:3'&&l===1)o.selected=true;sel.appendChild(o)}));const o=document.createElement('option');o.value='custom';o.textContent='Custom size…';sel.appendChild(o)}
buildPresets();
$('#drop').onclick=()=>$('#file').click();
$('#file').onchange=e=>readFile(e.target.files[0]);
['dragover','dragenter'].forEach(k=>$('#drop').addEventListener(k,e=>{e.preventDefault();$('#drop').classList.add('drag')}));
['dragleave','drop'].forEach(k=>$('#drop').addEventListener(k,e=>{e.preventDefault();$('#drop').classList.remove('drag')}));
$('#drop').addEventListener('drop',e=>readFile(e.dataTransfer.files[0]));
window.addEventListener('paste',e=>{const it=[...(e.clipboardData||{}).items||[]].find(i=>i.type.startsWith('image'));if(it)readFile(it.getAsFile())});
$('#demo').onclick=demo;
const panelButtons=$$('[data-panel]');
panelButtons.forEach((button,index)=>button.onclick=()=>{
 const previous=panelButtons.findIndex(item=>item.classList.contains('on'));
 if(previous===index)return;
 panelButtons.forEach(item=>item.classList.toggle('on',item===button));
 $$('.panel').forEach(panel=>{
  panel.style.setProperty('--panel-offset',index>previous?'8px':'-8px');
  panel.classList.toggle('on',panel.id===button.dataset.panel);
 });
 const b=button;
 if(b.dataset.panel!=='itemPanel'&&b.dataset.panel!=='basicPanel')track('advanced_control_used')});
$$('[data-view]').forEach(b=>b.onclick=()=>show(b.dataset.view));
$('#preset').onchange=()=>{$('#customWrap').classList.toggle('hidden',$('#preset').value!=='custom');drawCrop();process()};
['gw','gh','fit','smooth','snap','bgw','dither'].forEach(id=>{const el=$('#'+id);if(el)el.onchange=()=>{drawCrop();process()}});
['colors','brightness','contrast','saturation'].forEach(id=>$('#'+id).oninput=e=>{$('[data-o="'+id+'"]').textContent=e.target.value;process()});
$('#palette').oninput=()=>{$('#palCount').textContent=palette().length;if($('#snap').checked)process()};
$('#loadPal').onclick=()=>{$('#palette').value=APPROX.join('\n');$('#palCount').textContent=APPROX.length;$('#snap').checked=true;process()};
$('#undo').onclick=undo;$('#redo').onclick=redo;$('#merge').onclick=mergeNearest;
$$('[data-tool]').forEach(b=>b.onclick=()=>setTool(b.dataset.tool));
$('#dlGuide').onclick=()=>{dl($('#guide'),'heartopia-guide-'+S.w+'x'+S.h+'.png','guide');track('guide_downloaded')};
$('#dlPrev').onclick=()=>{dl($('#preview'),'heartopia-preview-'+S.w+'x'+S.h+'.png','preview');track('preview_downloaded')};
$('#share').onclick=shareCard;
const printSheet = document.createElement('canvas');
printSheet.id = 'printSheet';
document.body.append(printSheet);
window.addEventListener('beforeprint', () => {
 if (!S.pal.length) return;
 const canvas = $('#guide');
 printSheet.width = canvas.width;
 printSheet.height = canvas.height;
 printSheet.getContext('2d').drawImage(canvas, 0, 0);
 document.body.classList.add('printing-guide');
});
window.addEventListener('afterprint', () => document.body.classList.remove('printing-guide'));
$('#print').onclick = () => window.print();
$('#settingsButton').onclick=()=>$('#settingsDialog').showModal();
$('#exportOptions').onclick=()=>$('#exportDialog').showModal();
$('#completeColour').onclick=()=>$('#sws').children[S.iso]?.click();
$('#resetP').onclick=()=>{S.done.clear();S.iso=-1;try{localStorage.removeItem(key())}catch{}guide();swatches()};

window.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='z'){e.preventDefault();undo()}if((e.ctrlKey||e.metaKey)&&(e.key==='y'||(e.shiftKey&&e.key==='z'))){e.preventDefault();redo()}});
updUndo();

/* Heartopia Art Tool final production extension */
const GM_I18N={
 en:{
  start:'Start painting',prev:'Previous colour',next:'Next colour',
  saved:'Progress saves automatically on this device. Close the tab and continue later.',
  best:'Best settings for this image',defaultRec:'Balanced detail and 12–18 colours usually give the clearest manual guide.',
  mobile:'Mobile, no install',upload:'Drop, paste or tap to choose',
  numbered:'Download numbered painting guide',clean:'Download clean preview',share:'Create share card',print:'Print guide'
 },
};
let gmScale=1,gmPan={x:0,y:0};
function gmText(key){return GM_I18N.en[key] || key}
function gmSetPreset(value){
 const select=$('#preset');
 if(select&&[...select.options].some(option=>option.value===value))select.value=value
}
const itemPresets = {painting:'16:9|1',shirt:'1:1|0',dress:'3:4|1',book:'3:4|0'};
const itemGrid = document.querySelector('#itemGrid');
const requestedItem = new URLSearchParams(location.search).get('item');
if (Object.hasOwn(itemPresets, requestedItem)) {
  itemGrid.value = requestedItem;
  gmSetPreset(itemPresets[requestedItem]);
}
itemGrid.addEventListener('change', () => {
  if (itemGrid.value) gmSetPreset(itemPresets[itemGrid.value]);
  else if (S.img) smartStart();
  $('#preset').dispatchEvent(new Event('change'));
});
function smartStart(){
 if(itemGrid.value){gmSetPreset(itemPresets[itemGrid.value]);return}
 if(!S.img)return;
 const ratio=iw()/ih();
 let value='1:1|1',message='Square image detected. 1:1 Balanced selected.';
 if(ratio>=1.6){value='16:9|1';message='Wide image detected. 16:9 Balanced selected.'}
 else if(ratio>=1.18){value='4:3|1';message='Landscape image detected. 4:3 Balanced selected.'}
 else if(ratio<=.62){value='9:16|1';message='Tall image detected. 9:16 Balanced selected.'}
 else if(ratio<=.85){value='3:4|1';message='Portrait image detected. 3:4 Balanced selected.'}
 gmSetPreset(value);
 updateRecommendation(message)
}
function updateRecommendation(message){
 const box=$('#recBox');if(!box)return;
 const size=dims(),colours=+$('#colors').value;
 const warning=Math.max(size[0],size[1])<38&&colours>18?' Try fewer colours if the guide feels slow to paint.':'';
 box.className='rec-box'+(warning?' alert':'');
 box.innerHTML='<b></b><span></span>';
 box.querySelector('b').textContent=gmText('best');
 box.querySelector('span').textContent=(message||gmText('defaultRec'))+warning
}
function showPaintStep(index, direction){
 const canvas = $('#guide');
 const stage = $('#canvasInner');
 stage.querySelector('.guide-fade')?.remove();
 const animate = !matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(animate && S.view==='guide'){
  const frame = document.createElement('canvas');
  frame.width=canvas.width;
  frame.height=canvas.height;
  frame.getContext('2d').drawImage(canvas,0,0);
  frame.className='guide-fade';
  frame.setAttribute('aria-hidden','true');
  frame.addEventListener('animationend',()=>frame.remove(),{once:true});
  stage.append(frame);
 }
 S.iso=index;
 show('guide');guide();swatches();
 if(animate && direction)$('#ptext').animate(
  [{opacity:0,transform:'translateX('+direction*10+'px)'},{opacity:1,transform:'none'}],
  {duration:160,easing:'ease-out'}
 );
}
function gmStep(delta){
 if(!S.pal.length)return;
 const index=clamp((S.iso<0?0:S.iso)+delta,0,S.pal.length-1);
 if(index!==S.iso)showPaintStep(index,delta);
}
function gmStartPainting(){
 if(!S.pal.length)return toast('Add an image first.');
 showPaintStep(0,1);
}
function gmApplyZoom(){
 const inner=$('#canvasInner');if(!inner)return;
 $('#viewWrap').classList.toggle('is-zoomed',gmScale>1);
 inner.style.transform='translate('+gmPan.x+'px,'+gmPan.y+'px) scale('+gmScale+')';
 inner.style.transformOrigin='center center';
 const reset=$('#zoomReset');if(reset)reset.textContent=Math.round(gmScale*100)+'%'
}
function gmZoom(change){gmScale=clamp(gmScale+change,.5,5);gmApplyZoom()}
function gmBindFinalUX(){
 $$('#quickPresets button').forEach(button=>button.addEventListener('click',()=>{
  gmSetPreset(button.dataset.preset);
  drawCrop();process();updateRecommendation('Preset selected. Adjust colours after checking the guide.')
 }));
 const start=$('#startPaint'),previous=$('#previousColour'),next=$('#nextColour');
 if(start)start.addEventListener('click',gmStartPainting);
 if(previous)previous.addEventListener('click',()=>gmStep(-1));
 if(next)next.addEventListener('click',()=>gmStep(1));
 const grid=$('#gridPreview');
 if(grid)grid.addEventListener('change',()=>{if(S.idx)preview()});
 const zin=$('#zoomIn'),zout=$('#zoomOut'),zreset=$('#zoomReset');
 if(zin)zin.addEventListener('click',()=>gmZoom(.2));
 if(zout)zout.addEventListener('click',()=>gmZoom(-.2));
 function resetZoom(){gmScale=1;gmPan={x:0,y:0};gmApplyZoom()}
 if(zreset)zreset.addEventListener('click',resetZoom);
 const stage=$('#viewWrap');let active={},lastDistance=0,lastPoint=null;
 if(stage){
  stage.addEventListener('keydown', event => {
   if (event.target !== stage || !S.idx || event.altKey || event.ctrlKey || event.metaKey) return;
   const actions = {'+':()=>gmZoom(.2),'=':()=>gmZoom(.2),'-':()=>gmZoom(-.2),'0':resetZoom};
   if (S.iso >= 0) {
    actions.ArrowLeft=()=>gmStep(-1);
    actions.ArrowRight=()=>gmStep(1);
   }
   if (!Object.hasOwn(actions,event.key)) return;
   event.preventDefault();
   actions[event.key]();
  });
  stage.addEventListener('dblclick', () => {if(S.view!=='edit')resetZoom()});
  stage.addEventListener('wheel',event=>{
   if(S.view==='edit'||!event.ctrlKey)return;
   event.preventDefault();gmZoom(event.deltaY<0?.13:-.13)
  },{passive:false});
  stage.addEventListener('pointerdown',event=>{
   if(S.view==='edit')return;
   active[event.pointerId]={x:event.clientX,y:event.clientY};
   lastPoint={x:event.clientX,y:event.clientY};
   stage.classList.add('is-gesturing');
   stage.setPointerCapture(event.pointerId)
  });
  stage.addEventListener('pointermove',event=>{
   if(!active[event.pointerId]||S.view==='edit')return;
   active[event.pointerId]={x:event.clientX,y:event.clientY};
   const points=Object.values(active);
   if(points.length>=2){
    const distance=Math.hypot(points[0].x-points[1].x,points[0].y-points[1].y);
    if(lastDistance)gmScale=clamp(gmScale*(distance/lastDistance),.5,5);
    lastDistance=distance;gmApplyZoom()
   }else if(gmScale>1&&lastPoint){
    gmPan.x+=event.clientX-lastPoint.x;gmPan.y+=event.clientY-lastPoint.y;
    lastPoint={x:event.clientX,y:event.clientY};gmApplyZoom()
   }
  });
  ['pointerup','pointercancel','pointerleave'].forEach(type=>stage.addEventListener(type,event=>{
   delete active[event.pointerId];lastDistance=0;lastPoint=null;
   if (!Object.keys(active).length) stage.classList.remove('is-gesturing')
  }))
 }
 updateRecommendation();
 document.body.classList.add('design-ready');
 $$('.hero-grid i').forEach((cell,i)=>cell.style.setProperty('--delay',(260+((i%16)+Math.floor(i/16))*5)+'ms'));
 $$('input[type=range]').forEach(slider=>{
  const update=()=>slider.style.setProperty('--fill',100*(slider.valueAsNumber-Number(slider.min))/(Number(slider.max||100)-Number(slider.min))+'%');
  slider.addEventListener('input',update);
  update();
 });
 $$('.tabs').forEach(tabs=>{
  const indicator=document.createElement('span');
  indicator.className='tabs-ind';
  indicator.setAttribute('aria-hidden','true');
  tabs.prepend(indicator);
  function update(){
   const selected=tabs.querySelector('button.on');
   indicator.hidden=!selected;
   if(!selected)return;
   indicator.style.width=selected.offsetWidth+'px';
   indicator.style.transform='translateX('+selected.offsetLeft+'px)';
   tabs.querySelectorAll('button').forEach(button=>button.setAttribute('aria-pressed',String(button===selected)));
  }
  new ResizeObserver(update).observe(tabs);
  new MutationObserver(update).observe(tabs,{subtree:true,attributes:true,attributeFilter:['class']});
  update();
 });
}
setTimeout(gmBindFinalUX,0);

})();
