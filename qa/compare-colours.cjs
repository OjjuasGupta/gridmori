const { readFileSync } = require('node:fs');
const { performance } = require('node:perf_hooks');
const vm = require('node:vm');

const source = readFileSync(new URL('../assets/worker.js', 'file://' + __filename), 'utf8');
function engine(code) {
  const self = {};
  return vm.runInNewContext(code + `
    (input) => {
      let result;
      self.postMessage = value => { result = value; };
      self.onmessage({data:input});
      if(result.error) throw Error(result.error);
      let squaredError = 0;
      for(let i=0;i<result.idx.length;i++){
        const offset = i*4;
        const original = [...input.data.slice(offset, offset+3)];
        const output = result.pal[result.idx[i]];
        const a = measure(...original), b = measure(...output);
        squaredError += a.reduce((sum,value,c)=>sum+(value-b[c])**2,0);
      }
      return {error:Math.sqrt(squaredError/result.idx.length), colours:result.pal.length};
    }
  `, {self});
}

const measurement = source.slice(source.indexOf('function lin('), source.indexOf('function distance('))
  .replace('function cielab(', 'function measure(');
const lab = engine(source + '\n' + measurement);
const rgb = engine(source.replace('function cielab(r,g,b)', 'function labUnused(r,g,b)') +
  '\nconst cielab = (r,g,b) => [r,g,b];\n' + measurement);
const width = 40, height = 40;

function fixture(index) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y=0; y<height; y++) {
    for (let x=0; x<width; x++) {
      const dx=x-20, dy=y-20;
      const motif = index % 5;
      const region = motif === 0 ? (dx*dx+dy*dy<165 ? 1 : 0)
        : motif === 1 ? ((x>>3)^(y>>3)) & 1
        : motif === 2 ? (x<y ? 1 : 0)
        : motif === 3 ? (Math.sin(x*.4)+Math.cos(y*.4)>0 ? 1 : 0)
        : (Math.abs(dx)+Math.abs(dy)<16 ? 1 : 0);
      const slope = Math.floor(index / 5) * 8;
      const texture = (x*13+y*17+index*11)%17;
      data.set([30+index*6+region*65+slope*x/12,40+y*2+region*105,200-region*95+slope*y/20+texture,255],(y*width+x)*4);
    }
  }
  return data;
}
const results=[];
console.log('Fixture | Dither | CIELAB RMS ΔE76 | RGB RMS ΔE76 | Lab colours | RGB colours | Lab ms | RGB ms');
for(let index=0;index<20;index++){
 const data=fixture(index);
 for(const dither of [false,true]){
  const input={w:width,h:height,colors:8,data,dither};
  const start=performance.now(), a=lab(input), middle=performance.now(), b=rgb(input), end=performance.now();
  results.push({index,dither,lab:a.error,rgb:b.error});
  console.log([index+1,dither?'on':'off',a.error.toFixed(2),b.error.toFixed(2),a.colours,b.colours,(middle-start).toFixed(2),(end-middle).toFixed(2)].join(' | '));
 }
}
for(const dither of [false,true]){
 const subset=results.filter(row=>row.dither===dither);
 console.log('CIELAB equal or lower RMS ΔE76, dithering '+(dither?'on':'off')+': '+subset.filter(row=>row.lab<=row.rgb).length+'/20');
}
