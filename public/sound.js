/* 和×アーケードの効果音。音声ファイルは使わず、すべてその場で合成する */
window.NeoSound=ctx=>{'use strict';
const sr=ctx.sampleRate,out=ctx.createGain(),comp=ctx.createDynamicsCompressor(),wet=ctx.createGain(),rev=ctx.createConvolver();
comp.threshold.value=-16;comp.ratio.value=9;comp.attack.value=.003;comp.release.value=.18;
out.connect(comp);const trim=ctx.createGain();trim.gain.value=.72;comp.connect(trim);trim.connect(ctx.destination);wet.gain.value=.34;wet.connect(rev);rev.connect(out);
const rnd=(a,b)=>a+Math.random()*(b-a);
{const n=sr*1.9|0,b=ctx.createBuffer(2,n,sr);for(let c=0;c<2;c++){const d=b.getChannelData(c);let lp=0;for(let i=0;i<n;i++){const t=i/n;lp+=(Math.random()*2-1-lp)*(.75-.6*t);d[i]=lp*(1-t)**3.2}}rev.buffer=b}
const noiseBuf=(()=>{const b=ctx.createBuffer(1,sr*2,sr),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;return b})();
/* 出口: 音量の山、左右の位置、残響の量 */
function bus(t,vol,len,{pan=0,send=.3,att=.002}={}){const g=ctx.createGain(),p=ctx.createStereoPanner(),s=ctx.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+att);g.gain.exponentialRampToValueAtTime(.0001,t+len);p.pan.value=pan;s.gain.value=send;g.connect(p);p.connect(out);p.connect(s);s.connect(wet);return g}
function osc(f,t,len,to,type='sine'){const o=ctx.createOscillator();o.type=type;o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+Math.min(len,.12));o.start(t);o.stop(t+len+.02);return o}
function noise(t,len,vol,type,pts,q=.8,o={}){const s=ctx.createBufferSource(),f=ctx.createBiquadFilter();s.buffer=noiseBuf;s.loop=true;f.type=type;f.Q.value=q;f.frequency.setValueAtTime(pts[0],t);pts.slice(1).forEach((p,i)=>f.frequency.exponentialRampToValueAtTime(p,t+len*(i+1)/(pts.length-1)));s.connect(f);f.connect(bus(t,type==='bandpass'?vol*3:vol,len,o));s.start(t,rnd(0,1.5));s.stop(t+len+.02)}
/* 琴: 弦の振動モデル（Karplus-Strong）。弾く位置の櫛形と、減衰する低域通過で爪弾きの音色にする */
const strings={};
function string(f){const k=Math.round(f*10);if(strings[k])return strings[k];const n=sr*2.2|0,b=ctx.createBuffer(1,n,sr),d=b.getChannelData(0),N=sr/f-.5,L=Math.floor(N),fr=N-L,e=new Float32Array(L);let lp=0;for(let i=0;i<L;i++){lp+=(Math.random()*2-1-lp)*.62;e[i]=lp}const pick=Math.max(1,L*.13|0);
 const g=Math.pow(.001,1/(f*(f<300?2.3:1.7)));for(let i=0;i<n;i++){const x=i<L?e[i]-(i>=pick?e[i-pick]:0):0;const a=i>=L?d[i-L]:0,c=i>L?d[i-L-1]:0,h=i>L+1?d[i-L-2]:0;const y=a*(1-fr)+c*fr,z=c*(1-fr)+h*fr;d[i]=x+g*(.5*y+.5*z)}
 let m=0;for(const v of d)m=Math.max(m,Math.abs(v));for(let i=0;i<n;i++)d[i]/=m||1;return strings[k]=b}
function koto(f,t,vol=.3,pan=0){vol*=1.9;const s=ctx.createBufferSource(),g=bus(t,vol,2.1,{pan,send:.42});s.buffer=string(f);s.playbackRate.setValueAtTime(1.012,t);s.playbackRate.exponentialRampToValueAtTime(1,t+.07);s.connect(g);s.start(t);s.stop(t+2.15)}
/* 太鼓: 皮の2つの振動と、ばちの当たる音 */
function taiko(t,vol=.7,f=68,len=.62){vol*=.72;osc(f*2.1,t,len,f).connect(bus(t,vol,len,{send:.22}));osc(f*3.1,t,len*.4,f*1.6).connect(bus(t,vol*.4,len*.4,{send:.15}));noise(t,.055,vol*.42,'bandpass',[1500,380],.6,{send:.25});osc(f*5.4,t,.09,f*3).connect(bus(t,vol*.3,.1,{send:.2}))}
function rim(t,vol=.2){osc(820,t,.05,640,'triangle').connect(bus(t,vol,.06,{send:.2}));noise(t,.03,vol*.6,'bandpass',[2600,1800],1.5)}
/* 拍子木 */
function clap(t,vol=.25,f=1480){osc(f,t,.09).connect(bus(t,vol,.11,{send:.5,att:.001}));osc(f*1.62,t,.06).connect(bus(t,vol*.55,.07,{send:.5,att:.001}));noise(t,.012,vol*.8,'highpass',[2500,2500],.7)}
/* 鐘と鈴: 整数倍でない倍音 */
function bell(f,t,vol=.14,len=2.6,pan=0){[[1,1,1],[2.01,.5,.75],[2.76,.42,.55],[4.07,.2,.36],[5.43,.16,.25]].forEach(([r,a,l])=>{if(f*r<16000)osc(f*r*rnd(.9985,1.0015),t,len*l).connect(bus(t,vol*a,len*l,{pan,send:.55}))})}
function suzu(t,vol=.05,n=9,len=.45){for(let i=0;i<n;i++){const a=t+len*(i/n)**1.25+rnd(0,.018),f=rnd(3100,5200);osc(f,a,.16).connect(bus(a,vol*rnd(.5,1),.17,{pan:rnd(-.5,.5),send:.5}));osc(f*1.47,a,.09).connect(bus(a,vol*.4,.1,{send:.4}))}}
/* 余韻を支える柔らかい和音 */
function pad(fs,t,len,vol=.05){fs.forEach((f,i)=>{const lp=ctx.createBiquadFilter(),g=ctx.createGain(),s=ctx.createGain();lp.type='lowpass';lp.Q.value=.5;lp.frequency.setValueAtTime(500,t);lp.frequency.linearRampToValueAtTime(2300,t+len*.25);lp.frequency.linearRampToValueAtTime(420,t+len);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+len*.14);g.gain.linearRampToValueAtTime(vol*.6,t+len*.55);g.gain.linearRampToValueAtTime(0,t+len);s.gain.value=.5;[-5,5].forEach(c=>{const o=osc(f,t,len,0,'sawtooth');o.detune.value=c;o.connect(lp)});lp.connect(g);g.connect(out);g.connect(s);s.connect(wet)})}
/* ゲーム機らしさは、角を丸めた矩形波をうっすら重ねるだけにする */
function chip(f,t,vol=.03,len=.16){const lp=ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=2400;osc(f,t,len,0,'square').connect(lp);lp.connect(bus(t,vol,len,{send:.35}))}
/* 陽音階（レ・ミ・ファ#・ラ・シ） */
const D=[146.83,164.81,184.99,220,246.94],note=i=>D[((i%5)+5)%5]*2**Math.floor(i/5);
const gliss=(from,n,t,gap,vol)=>{for(let i=0;i<n;i++)koto(note(from+i),t+i*gap*(1-.25*i/n),vol*(.65+.35*i/n),-.5+i/n)};
const now=()=>ctx.currentTime+.012;let lastRip=-1;
return{
 volume(v){out.gain.setTargetAtTime(v<=0?0:(v/100)**1.6*2.1,ctx.currentTime,.02)},
 /* 花火: 遠くで開く低い音と火の粉だけ */
 firework(i=0){const t=now();taiko(t,.3,54+i*5,.5);noise(t,.5,.07,'lowpass',[1400,600,300],.7,{send:.5});noise(t+.12,.5,.018,'highpass',[5200,6000,7000],.7,{send:.4})},
 /* 5連の「パッ」。1枚ごとに琴が1段ずつ上がる */
 pa(i,r=0){const t=now();taiko(t,.34+r*.05,92-i*3,.2);clap(t,.13+r*.015,1180+i*130);koto(note(5+i*2),t+.005,.26,-.4+i*.2);koto(note(8+i*2),t+.03,.15,.4-i*.2);if(r>1)bell(note(13+r),t,.03+.012*r,1.1);if(r>2)suzu(t+.02,.035,9,.4)},
 /* コンプリート: 無音のあとの大太鼓と駆け上がり */
 finale(){const t=now();taiko(t,.95,52,1.3);taiko(t+.02,.6,74,.7);noise(t,.9,.16,'lowpass',[2600,700,180],.6,{send:.6});gliss(3,16,t+.06,.036,.25);bell(note(5),t,.16,4);suzu(t+.1,.05,26,1.3);taiko(t+1.12,.5,86,.3);clap(t+1.14,.22,1300);[[15,1.45],[17,1.65],[18,1.85],[20,2.15]].forEach(([n,a],i)=>{koto(note(n),t+a,.27,i%2?.25:-.25);koto(note(n-5),t+a+.02,.13)});taiko(t+2.15,.7,58,1);pad([note(0),note(3),note(5),note(7)],t,2.2,.028);pad([note(0),note(3),note(5),note(8),note(10)],t+2.1,3.6,.03)},
 tick(){clap(now(),.09,1180)},
 intro(){const t=now();noise(t,.42,.12,'bandpass',[500,1900,700],.7,{att:.1});suzu(t+.34,.075,7,.28);taiko(t+.36,.16,90,.16)},
 /* 箔が裂ける音。短い粒を重ね、進むほど明るくする */
 rip(p=0){const t=now();if(t-lastRip<.03)return;lastRip=t;for(let i=0;i<3;i++){const a=t+rnd(0,.035);noise(a,rnd(.012,.04),rnd(.2,.42),'bandpass',[rnd(2200,4200)+p*2600,rnd(1500,3000)+p*1500],rnd(1,3.5),{pan:(p-.5)*.7,send:.1})}},
 open(k=1){const t=now();noise(t,.2,.24,'bandpass',[5200,1700,900],.8,{send:.2});clap(t+.02,.2,1560);/* カードが袋の中を滑る */noise(t+.14/k,.44/k,.11,'bandpass',[900,2600,4200],1.1,{att:.12,send:.15});noise(t+.56/k,.3,.06,'lowpass',[900,220],.6);suzu(t+.72/k,.032,8,.35)},
 level(n){const t=now();taiko(t,.5+n*.06,64+n*3);rim(t+.17,.07+n*.01);koto(note(5+n*2),t+.01,.22,-.2);koto(note(8+n*2),t+.045,.16,.25);if(n>2)bell(note(15+n),t,.03+.01*n,1)},
 /* めくる直前のため。太鼓が細かくなっていく */
 tension(r,len){const t=now();if(r<3)return;let a=.1,g=.13;while(a<len-.03){taiko(t+a,.14+.3*a/len,92,.2);a+=g;g=Math.max(.045,g*.84)}noise(t+.05,len,.05+.015*r,'bandpass',[400,1400,5200],1.2,{att:len*.85,send:.3})},
 flip(r=0){const t=now();noise(t,r>2?.5:.3,.16,'bandpass',[500,2800,800],.9,{att:.08});noise(t+(r>2?.1:.2),.03,.1,'highpass',[3200,2500],.7);if(r>2)noise(t+.26,.3,.13,'bandpass',[700,3400,900],.9,{att:.07})},
 hit(r){const t=now();
  if(r===0){taiko(t,.42,82,.26);clap(t+.16,.16,900);clap(t+.3,.13,680);koto(note(3),t+.02,.2);koto(note(0),t+.32,.22);return}
  taiko(t,.55+r*.07,70-r*2,.6+r*.08);
  if(r===1){[5,7,8,10].forEach((n,i)=>koto(note(n),t+.03+i*.085,.25,-.3+i*.2));clap(t+.38,.1);return}
  if(r===2){gliss(5,8,t+.03,.06,.24);bell(note(10),t+.45,.08,1.8);pad([note(0),note(3),note(5)],t,1.8,.022);return}
  bell(note(5),t,.13,3);bell(note(8),t+.02,.07,2.4,.3);suzu(t+.1,.035+.006*r,12+r*2,.9);
  if(r===3){gliss(5,11,t+.05,.055,.26);koto(note(15),t+.74,.28);koto(note(13),t+.76,.2);pad([note(0),note(3),note(5),note(7)],t,2.6,.026);taiko(t+.72,.5,66);return}
  /* UR・LR: 二段の駆け上がりと、締めの大太鼓 */
  gliss(3,12,t+.05,.05,.25);gliss(8,r===5?15:11,t+.66,.046,.25);taiko(t+.3,.32,80,.3);taiko(t+.45,.36,80,.3);taiko(t+.6,.62,62,.9);
  const e=t+(r===5?1.34:1.18);taiko(e,.85,56,1.2);bell(note(10),e,.12,3.4,-.2);bell(note(13),e+.03,.08,3,.25);[10,13,15,18].forEach((n,i)=>koto(note(n),e+i*.018,.2,-.3+i*.2));
  pad([note(0),note(3),note(5),note(7)],t,1.6,.026);pad([note(-5),note(3),note(5),note(7),note(10)],e-.1,r===5?4.2:3,.03);
  if(r===5){bell(73.4,t,.26,5);bell(73.4,e,.24,5.5);suzu(e,.055,26,1.5);[15,17,18,20,18,20,22,23].forEach((n,i)=>chip(note(n),e+.12+i*.095,.022));noise(e,1.6,.07,'highpass',[3500,7500],.5,{send:.6})}},
 thanks(){const t=now();[[10,0],[12,.2],[13,.4],[15,.7],[13,.95],[15,1.15],[17,1.35],[20,1.65]].forEach(([n,a],i)=>{koto(note(n),t+a,.27,i%2?.25:-.25);koto(note(n-5),t+a+.02,.13)});taiko(t,.5);taiko(t+.7,.5);taiko(t+1.65,.75,58,1);suzu(t+1.65,.05,22,1.2);pad([note(0),note(3),note(5),note(7)],t,2,.022);pad([note(0),note(3),note(5),note(8),note(10)],t+1.6,3.4,.028);bell(note(10),t+1.65,.1,3)}
}};
