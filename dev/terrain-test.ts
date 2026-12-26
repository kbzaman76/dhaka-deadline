import { getMap } from '../shared/map';
let t=performance.now(); const m=getMap(); console.log('map ms',(performance.now()-t).toFixed(0));
const T=m.terrain; for(const [x,z] of [[0,0],[124,78],[104,-92],[-92,-108],[6,-98],[190,0],[50,50]]) console.log(x,z,T.height(x,z).toFixed(2));
t=performance.now(); let h=0; for(let i=0;i<20000;i++){const a=i; const r=m.col.raycast(Math.sin(a)*100,30,Math.cos(a)*100,Math.cos(i*1.3)*0.99,-0.14,Math.sin(i*1.3)*0.99,150); if(r)h++;} console.log('20k rays ms',(performance.now()-t).toFixed(0),h);
// ascii map
for(let z=-200;z<=200;z+=12){let s='';for(let x=-200;x<=200;x+=6){const q=T.height(x,z);s+=T.roadDist(x,z)<3?'#':q<0?'~':q<2?'.':q<6?':':q<12?'o':q<20?'O':'@';}console.log(s);}
