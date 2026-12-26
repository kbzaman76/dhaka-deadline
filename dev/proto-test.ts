import { spreadDir, encodeInput, decodeInput, encodeShot, decodeShot, SnapWriter, decodeSnap } from '../shared/protocol';
let worst=0, best=9, mean=0; const o=[0,0,0]; const N=20000;
for(let i=0;i<N;i++){const y=Math.random()*6.28,p=(Math.random()-.5)*2.4;const d=[-Math.sin(y)*Math.cos(p),Math.sin(p),-Math.cos(y)*Math.cos(p)];spreadDir(d[0],d[1],d[2],0.05,Math.random(),1,o);const a=Math.acos(Math.min(1,o[0]*d[0]+o[1]*d[1]+o[2]*d[2]));worst=Math.max(worst,a);best=Math.min(best,a);mean+=a/N;}
console.log('cone edge should be 0.05 everywhere: min',best.toFixed(4),'max',worst.toFixed(4));
console.log(decodeInput(encodeInput({seq:7,x:1.5,y:2.25,z:-190.1,yaw:-1,pitch:.4,flags:33})));
console.log(decodeShot(encodeShot({seq:9,w:4,time:123.456,ox:1,oy:2,oz:3,dx:0,dy:0.6,dz:-0.8})));
const w=new SnapWriter();w.begin(1234.5,20,299.5);w.ent(3,4,F0(),1,2,3,1,-.2,400);w.shot(3,4,true,2,9,8,7);console.log(JSON.stringify(decodeSnap(w.end())));function F0(){return 0x1234}
