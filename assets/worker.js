'use strict';
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
function lin(c){c/=255;return c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4)}
// sRGB to CIELAB, relative to the D65 reference white.
function cielab(r,g,b){
 r=lin(r); g=lin(g); b=lin(b);
 const pivot=v=>v>216/24389 ? Math.cbrt(v) : (24389/27*v+16)/116;
 const x=pivot((.4124564*r+.3575761*g+.1804375*b)/.95047);
 const y=pivot(.2126729*r+.7151522*g+.072175*b);
 const z=pivot((.0193339*r+.119192*g+.9503041*b)/1.08883);
 return [116*y-16,500*(x-y),200*(y-z)];
}
function distance(a,b){return (a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2}
function histogram(data){
 const map=new Map();
 for(let i=0;i<data.length;i+=4){
  const alpha=data[i+3];
  let r=data[i],g=data[i+1],b=data[i+2];
  if(alpha<12){r=g=b=255}
  else if(alpha<250){
   r=Math.round((r*alpha+255*(255-alpha))/255);
   g=Math.round((g*alpha+255*(255-alpha))/255);
   b=Math.round((b*alpha+255*(255-alpha))/255)
  }
  const key=((r>>3)<<10)|((g>>3)<<5)|(b>>3);
  const old=map.get(key);
  if(old){old.r+=r;old.g+=g;old.b+=b;old.weight++}
  else map.set(key,{r,g,b,weight:1})
 }
 return[...map.values()].map(p=>{
  const r=p.r/p.weight,g=p.g/p.weight,b=p.b/p.weight;
  return{r,g,b,weight:p.weight,lab:cielab(r,g,b)}
 })
}
function average(box){
 let r=0,g=0,b=0,total=0;
 for(const p of box){r+=p.r*p.weight;g+=p.g*p.weight;b+=p.b*p.weight;total+=p.weight}
 return[Math.round(r/total),Math.round(g/total),Math.round(b/total)]
}
function medianCut(points,target){
 let boxes=[points.slice()];
 while(boxes.length<target){
  let chosen=-1,axis=0,best=-1;
  for(let i=0;i<boxes.length;i++){
   const box=boxes[i];if(box.length<2)continue;
   const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
   let weight=0;
   for(const p of box){
    weight+=p.weight;
    for(let c=0;c<3;c++){min[c]=Math.min(min[c],p.lab[c]);max[c]=Math.max(max[c],p.lab[c])}
   }
   const range=max.map((v,c)=>v-min[c]);
   const channel=range[0]>=range[1]&&range[0]>=range[2]?0:range[1]>=range[2]?1:2;
   const score=range[channel]*Math.log(weight+1);
   if(score>best){best=score;chosen=i;axis=channel}
  }
  if(chosen<0)break;
  const box=boxes[chosen].sort((a,b)=>a.lab[axis]-b.lab[axis]);
  const total=box.reduce((sum,p)=>sum+p.weight,0);
  let acc=0,cut=1;
  for(let i=0;i<box.length;i++){acc+=box[i].weight;if(acc>=total/2){cut=clamp(i+1,1,box.length-1);break}}
  boxes.splice(chosen,1,box.slice(0,cut),box.slice(cut))
 }
 return boxes.filter(box=>box.length).map(average)
}
function uniquePalette(palette){
 const result=[];
 for(const colour of palette){
  if(!result.some(saved=>{
   const dr=colour[0]-saved[0],dg=colour[1]-saved[1],db=colour[2]-saved[2];
   return dr*dr+dg*dg+db*db<30
  }))result.push(colour)
 }
 return result.length?result:[[255,255,255]]
}
function closest(rgb,labs){
 const source=cielab(rgb[0],rgb[1],rgb[2]);
 let best=0,score=Infinity;
 for(let i=0;i<labs.length;i++){const d=distance(source,labs[i]);if(d<score){score=d;best=i}}
 return best
}
function snapPalette(palette,fixed){
 if(!fixed||!fixed.length)return palette;
 const fixedLabs=fixed.map(c=>cielab(c[0],c[1],c[2]));
 return uniquePalette(palette.map(colour=>fixed[closest(colour,fixedLabs)]))
}
function convertGrid(input){
  const {job,w,h,colors,fixed,snap,dither}=input;
  const data=new Uint8ClampedArray(input.data);
  let palette=uniquePalette(medianCut(histogram(data),clamp(colors||18,2,48)));
  if(snap)palette=snapPalette(palette,fixed);
  const labs=palette.map(c=>cielab(c[0],c[1],c[2]));
  const index=new Int16Array(w*h);
  const counts=palette.map(()=>0);
  if(dither){
   const buffer=[];
   for(let i=0;i<data.length;i+=4)buffer.push(data[i+3]<12?[255,255,255]:[data[i],data[i+1],data[i+2]]);
   const spread=[[1,0,7/16],[-1,1,3/16],[0,1,5/16],[1,1,1/16]];
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const pos=y*w+x,current=buffer[pos],pick=closest(current,labs),chosen=palette[pick];
    index[pos]=pick;counts[pick]++;
    const error=[current[0]-chosen[0],current[1]-chosen[1],current[2]-chosen[2]];
    for(const [dx,dy,weight] of spread){
     const nx=x+dx,ny=y+dy;
     if(nx>=0&&nx<w&&ny<h){
      const target=buffer[ny*w+nx];
      for(let channel=0;channel<3;channel++)target[channel]=clamp(target[channel]+error[channel]*weight,0,255)
     }
    }
   }
  }else{
   for(let i=0,p=0;i<data.length;i+=4,p++){
    const rgb=data[i+3]<12?[255,255,255]:[data[i],data[i+1],data[i+2]];
    const pick=closest(rgb,labs);index[p]=pick;counts[pick]++
   }
  }
  const order=palette.map((_,i)=>i).filter(i=>counts[i]).sort((a,b)=>counts[b]-counts[a]);
  const remap=new Int16Array(palette.length);
  order.forEach((old,next)=>remap[old]=next);
  const finalIndex=new Int16Array(w*h);
  for(let i=0;i<index.length;i++)finalIndex[i]=remap[index[i]];
  return {job,w,h,idx:finalIndex,pal:order.map(i=>palette[i]),counts:order.map(i=>counts[i])};
}

if(typeof document==='undefined'){
 self.onmessage=event=>{
  try{
   const result=convertGrid(event.data);
   self.postMessage(result,[result.idx.buffer]);
  }catch(error){
   self.postMessage({job:event.data?.job,error:String(error?.message||error)});
  }
 };
}
