
'use strict';
function lab(r,g,b){const f=c=>{c/=255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4};let R=f(r),G=f(g),B=f(b),x=(R*.4124+G*.3576+B*.1805)/.95047,y=R*.2126+G*.7152+B*.0722,z=(R*.0193+G*.1192+B*.9505)/1.08883,q=t=>t>.008856?Math.cbrt(t):7.787*t+.137931;x=q(x);y=q(y);z=q(z);return[116*y-16,500*(x-y),200*(y-z)]}
function dist(a,b){const d0=a[0]-b[0],d1=a[1]-b[1],d2=a[2]-b[2];return d0*d0+d1*d1+d2*d2}
function medianCut(px,n){let boxes=[px.slice()];while(boxes.length<n){let bi=-1,best=-1,ch=0;for(let i=0;i<boxes.length;i++){const b=boxes[i];if(b.length<2)continue;let mn=[255,255,255],mx=[0,0,0];for(const p of b)for(let k=0;k<3;k++){if(p[k]<mn[k])mn[k]=p[k];if(p[k]>mx[k])mx[k]=p[k]}const rg=[mx[0]-mn[0],mx[1]-mn[1],mx[2]-mn[2]],c=rg[0]>=rg[1]&&rg[0]>=rg[2]?0:rg[1]>=rg[2]?1:2,s=rg[c]*Math.log(b.length+1);if(s>best){best=s;bi=i;ch=c}}if(bi<0)break;const b=boxes[bi];b.sort((a,z)=>a[ch]-z[ch]);const m=b.length>>1;boxes.splice(bi,1,b.slice(0,m),b.slice(m))}
return boxes.filter(b=>b.length).map(b=>{let s=[0,0,0];for(const p of b)for(let k=0;k<3;k++)s[k]+=p[k];return[s[0]/b.length,s[1]/b.length,s[2]/b.length]})}
self.onmessage=e=>{
 const{data,w,h,colors,fixed,snap}=e.data;
 const px=new Array(w*h);
 for(let i=0,j=0;i<data.length;i+=4,j++)px[j]=[data[i],data[i+1],data[i+2]];
 let pal=medianCut(px,colors);
 if(snap&&fixed&&fixed.length){const fl=fixed.map(c=>lab(c[0],c[1],c[2]));
  pal=pal.map(c=>{const L=lab(c[0],c[1],c[2]);let k=0,d=1e9;for(let i=0;i<fl.length;i++){const n=dist(L,fl[i]);if(n<d){d=n;k=i}}return fixed[k]});
  const seen={},uniq=[];for(const c of pal){const key=c.join();if(!seen[key]){seen[key]=1;uniq.push(c)}}pal=uniq}
 const pl=pal.map(c=>lab(c[0],c[1],c[2]));
 const idx=new Int16Array(w*h),counts=new Array(pal.length).fill(0);
 for(let i=0;i<px.length;i++){const L=lab(px[i][0],px[i][1],px[i][2]);let k=0,d=1e9;for(let j=0;j<pl.length;j++){const n=dist(L,pl[j]);if(n<d){d=n;k=j}}idx[i]=k;counts[k]++}
 const order=pal.map((_,i)=>i).filter(i=>counts[i]).sort((a,b)=>counts[b]-counts[a]);
 const remap=new Int16Array(pal.length);order.forEach((o,n)=>remap[o]=n);
 const fidx=new Int16Array(w*h);for(let i=0;i<idx.length;i++)fidx[i]=remap[idx[i]];
 self.postMessage({idx:fidx,pal:order.map(i=>pal[i].map(Math.round)),counts:order.map(i=>counts[i]),w,h},[fidx.buffer]);
};
