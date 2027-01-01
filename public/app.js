(async()=>{'use strict';
const $=s=>document.querySelector(s),body=document.body;
const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t,TAU=Math.PI*2;
const outC=t=>1-(1-t)**3,io=t=>t<.5?4*t*t*t:1-(-2*t+2)**3/2;
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const store={get(k,d){try{return JSON.parse(localStorage.getItem('neo27-'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('neo27-'+k,JSON.stringify(v))}catch{}}};
const A=p=>window.__ASSETS?.[p]??p;
const DB=window.__CARDS??await(await fetch('cards.json')).json();
const CARDS=DB.cards.map(c=>({...c,r:DB.rarities[c.rarity]}));
const qs=new URLSearchParams(location.search),testId=qs.get('test');
/* 言語。既定は日本語で、切り替えた人だけ英語になる */
let lang=['ja','en'].includes(qs.get('lang'))?qs.get('lang'):store.get('lang','ja');
const L=(ja,en)=>lang==='en'?en:ja,tr=(o,k)=>lang==='en'&&o[k+'En']||o[k];
const EN={'図鑑':'Cards','設定':'Settings','ラッキーアイテム':'Lucky item','もう1回引く':'Draw again','Xに投稿':'Post on X','画像を保存':'Save image','カード図鑑':'Card Collection','閉じる':'Close','コンプリートのお礼を見る':'See the thank-you message','言語':'Language','操作':'Controls','パックの開け方':'Open packs by','なぞる':'Swipe','タップ':'Tap','カードを自動でめくる':'Flip cards automatically','スマホの傾きで光らせる':'Tilt phone to shine','振動':'Vibration','対応する端末のみ':'On supported devices','音':'Sound','効果音':'Sound effects','音量':'Volume','表示':'Display','演出を短くする':'Shorter animations','続けて引くときに':'For drawing many in a row','動き':'Motion','画質':'Quality','自動':'Auto','きれい':'High','軽い':'Light','データ':'Data','集めたカード':'Collected cards','クレジット':'Credits','企画・デザイン・制作':'Concept, design & development','X（Twitter）をフォロー':'Follow on X (Twitter)','GitHubを見る':'View GitHub','このサイトのコード':'Source code','フォント: DotGothic16（SIL Open Font License）':'Font: DotGothic16 (SIL Open Font License)','コンプリート！':'Complete!','遊んでくれて':'Thank you','ありがとう！':'for playing!','2027年が、作るのが楽しい1年になりますように。':'May 2027 be a year full of joy in making things.','Xで報告する':'Share on X','作者をフォロー':'Follow the creator','もっと引く':'Keep drawing'};
const fixed=[];{const w=document.createTreeWalker(body,NodeFilter.SHOW_TEXT);while(w.nextNode()){const n=w.currentNode,k=n.data.trim();if(EN[k])fixed.push([n,n.data,n.data.replace(k,EN[k])])}}

/* レア度ごとの光。a/b=背景の光線、p=紙吹雪 */
const LOOK=[
 {a:'#3c3d47',b:'#2c2d37',p:['#a9a7b5','#77758a','#ffe04a'],css:'#c9c8d4'},
 {a:'#0b4fa8',b:'#083a82',p:['#38c8ff','#c8ff2e','#ffffff'],css:'#5fd0ff'},
 {a:'#5a1fa0',b:'#43157e',p:['#c56bff','#ffd21a','#ffffff'],css:'#d79bff'},
 {a:'#9a6500',b:'#784c00',p:['#ffd21a','#fff3a8','#25e0ff'],css:'#ffd21a'},
 {a:'#a3176b',b:'#7c0f55',p:['#ff5fc0','#ffd21a','#25e0ff','#ffffff'],css:'#ff8fd4'},
 {a:'#2b2a9c',b:'#1c1b74',p:['#ff5fc0','#ffd21a','#25e0ff','#8dff6a','#ffffff'],css:'#fff3a8'}];
const DAY={a:'#ffd21a',b:'#ffc400'},NIGHT={a:'#0e1233',b:'#070919'};

/* ---------- 設定 ---------- */
const mq=matchMedia('(prefers-reduced-motion: reduce)');
const DEF={sound:true,vol:70,tearBy:'swipe',autoFlip:false,quick:false,vib:true,gyro:false,motion:null,quality:'auto'};
const cfg={...DEF,...store.get('cfg2',{})};
let motion=cfg.motion??!mq.matches,own=store.get('own',{}),sound=cfg.sound;
mq.addEventListener('change',()=>{if(cfg.motion===null){motion=!mq.matches;tools();wake()}});
const buzz=p=>{if(cfg.vib)navigator.vibrate?.(p)};

/* ---------- 音（sound.js） ---------- */
/* ブラウザは最初に触れるまで音を出せないので、最初の操作で起こす */
let ac,snd;
const audio=()=>{if(!sound)return;try{if(!ac){ac=new AudioContext;snd=NeoSound(ac);snd.volume(cfg.vol)}if(ac.state!=='running')ac.resume()}catch(e){console.error(e)}};
const play=(k,...a)=>{if(sound&&snd&&!document.hidden)snd[k](...a)};
for(const e of['pointerdown','pointerup','keydown','touchend'])addEventListener(e,audio,{capture:true,passive:true});
document.addEventListener('visibilitychange',()=>{if(ac)document.hidden?ac.suspend():sound&&ac.resume()});

/* ---------- WebGL ---------- */
const cv=$('#gl'),gl=cv.getContext('webgl2',{antialias:(devicePixelRatio||1)<1.5,alpha:false,powerPreference:'high-performance'});
const COMMON=`#version 300 es
precision highp float;precision highp int;
const float TAU=6.2831853;
float h1(vec2 p){p=fract(p*vec2(.3183,.3679)+.1);p*=17.;return fract(p.x*p.y*(p.x+p.y));}
float bayer(vec2 c){ivec2 i=ivec2(mod(c,4.));int v=i.x^i.y;return (float(((v&1)<<3)|((i.y&1)<<2)|(v&2)|((i.y&2)>>1))+.5)/16.;}
vec3 spectrum(float x){x=fract(x)*3.;vec3 c=vec3(.15,.88,1.),m=vec3(1.,.32,.78),y=vec3(1.,.85,.2);return x<1.?mix(c,m,x):x<2.?mix(m,y,x-1.):mix(y,c,x-2.);}
`;
/* 背景: 大きなドットで描く初日の出。カードの裏から漏れる光もここで描く */
const BG_V=`#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;
const BG_F=COMMON+`uniform vec2 uRes,uC,uHalf;uniform float uCell,uT,uGlow,uRing,uRain,uSun;uniform vec3 uA,uB,uG;out vec4 o;
void main(){vec2 c=floor(gl_FragCoord.xy),q=(c+.5)*uCell-uC;float dz=bayer(c);
 float a=atan(q.y,q.x)/TAU,L=length(q),R=length(uRes)*.5;
 float ray=step(.5,fract(a*16.+uT*.03));vec3 col=mix(uB,uA,ray);
 if(uRain>.01){vec3 s=spectrum(floor(a*16.+uT*.03)/8.+uT*.02);col=mix(col,s*(ray*.24+.2),uRain*.85);}
 col=mix(col,uB*.72,step(dz,(L/R-.45)*1.1)*(1.-uSun));
 if(uSun>.01)col=mix(col,vec3(1.,.93,.55),step(dz,1.6-L/(uHalf.y*.82))*uSun);
 vec2 d=max(abs(q)-uHalf,0.);float g=1.-length(d)/(uHalf.x*(.1+.95*uGlow));
 vec3 gc=mix(uG,spectrum(a*2.+uT*.25),uRain);
 col=mix(col,gc,step(dz,g*1.15)*step(.01,uGlow));col=mix(col,vec3(1.),step(dz,g*2.2-1.25)*step(.01,uGlow));
 float w=abs(L-uRing*R*1.3);if(uRing>0.&&uRing<1.)col=mix(col,vec3(1.),step(dz,(1.-w/(uCell*7.))*(1.-uRing)*1.4));
 o=vec4(col,1.);}`;
const UP_F=`#version 300 es
precision highp float;uniform sampler2D uTex;uniform float uCell;out vec4 o;void main(){o=texelFetch(uTex,ivec2(gl_FragCoord.xy/uCell),0);}`;
const OBJ_V=`#version 300 es
precision highp float;layout(location=0)in vec2 p;
uniform vec3 uView,uPos;uniform mat3 uR;uniform vec2 uSize;uniform float uZ,uS,uTear,uDir,uBulge;uniform int uMode;
out vec2 v;out vec3 n;
void main(){v=p+.5;vec3 q=vec3(p*uSize,uZ);n=vec3(0.,0.,1.);
 if(uMode>=3){vec2 e=1.-4.*p*p;float sy=smoothstep(0.,.45,e.y);float b=sqrt(max(e.x,0.))*sy;float s=uMode==5?-1.:1.;q.z+=s*uBulge*b;n=normalize(vec3(p.x*.75*sy,p.y*.12,1.));
  if(uMode==4){float x=uDir>0.?v.x:1.-v.x;float d=max(uTear-x,0.);q.y+=uSize.x*d*d*.42;q.z+=uSize.x*d*.28;n=normalize(n+vec3(-uDir*d,.5*d,0.));}}
 vec3 w=uR*(q*uS)+uPos;n=uR*n;float D=uView.z,z=D-w.z,N=D*.3,F=D*3.;
 gl_Position=vec4(w.xy*2./uView.xy*D,((F+N)*z-2.*F*N)/(F-N),z);}`;
const OBJ_F=COMMON+`in vec2 v;in vec3 n;uniform sampler2D uTex;uniform int uMode,uRank;uniform vec2 uTilt;uniform float uT,uTear,uDir,uFlash,uFoil;out vec4 o;
/* uMode 0:表 1:裏 2:厚み 3:パック前面 4:切れ端 5:パック背面 */
const vec2 PX=vec2(128.,192.);
void main(){vec2 c=floor(v*PX),cu=(c+.5)/PX;vec3 L=normalize(vec3(-.35+uTilt.x*.8,.5-uTilt.y*.8,1.));
 if(uMode<3){vec2 e=min(c,PX-1.-c);if(e.x+e.y<3.)discard;}
 if(uMode==2){o=vec4(vec3(1.,.82,.25)*(.55+.45*v.y),1.);return;}
 float k=dot(cu-.5,vec2(1.,1.35))+uTilt.x*1.5-uTilt.y*1.3;
 if(uMode==0||uMode==1){
  if((uMode==0)!=gl_FrontFacing)discard;
  vec2 u=uMode==1?vec2(1.-v.x,v.y):v;vec3 t=texture(uTex,u).rgb;float lum=dot(t,vec3(.3,.59,.11));
  /* 絵の明暗を彫りとして扱い、傾けたときに縁へ光を当てる */
  vec2 s=vec2(5./1024.,5./1536.);const vec3 Y=vec3(.3,.59,.11);
  float gx=dot(textureLod(uTex,u+vec2(s.x,0.),2.).rgb-textureLod(uTex,u-vec2(s.x,0.),2.).rgb,Y),gy=dot(textureLod(uTex,u+vec2(0.,s.y),2.).rgb-textureLod(uTex,u-vec2(0.,s.y),2.).rgb,Y);
  vec3 N=normalize(vec3(-gx,-gy,1.6));float em=dot(N,L)-L.z;
  vec3 col=t*(1.+em*.55);float m=smoothstep(.06,.5,lum);vec3 f=vec3(0.);
  vec2 fr=min(cu,1.-cu)*vec2(1.,1.5);float frame=1.-smoothstep(.05,.09,min(fr.x,fr.y));frame=max(frame,1.-smoothstep(.2,.23,cu.y));
  float h=h1(c),h4=h1(floor(c/4.));
  if(uMode==1){float b=step(abs(fract(k*.7+.4)-.5),.07);f=vec3(1.,.85,.35)*b*.55;m=smoothstep(.3,.6,lum);}
  else if(uRank==0){f=vec3(.75,.78,.85)*(exp(-pow(k*2.4,2.))*.2+step(.985,h)*exp(-pow(k*2.,2.))*.6);}
  else if(uRank==1){float x=fract(k*.55+.5)-.5;f=vec3(.55,.92,1.)*(step(abs(x),.055)*.4+step(abs(x-.1),.014)*.4);}
  else if(uRank==2){float w=pow(.5+.5*sin(TAU*(k*1.2+h4)),5.);f=mix(vec3(.75,.35,1.),vec3(.2,.9,1.),h4)*w*(.34+.3*frame);}
  else if(uRank==3){vec2 q=cu-vec2(.52,.3);float a=atan(q.y,q.x)/TAU;float w=pow(.5+.5*sin(TAU*(a*11.+k*1.3)),4.);f=vec3(1.,.8,.25)*w*(.34+.3*frame)+vec3(1.,.95,.7)*step(abs(fract(k*.5+.5)-.5),.03)*.45;}
  else if(uRank==4){float x=floor((k*1.5+cu.y*.2)*14.)/14.;f=spectrum(x)*(.2+.38*frame)*(.55+.45*sin(TAU*k*1.1+h4*2.));}
  else{vec2 q=cu-vec2(.5,.6);float a=atan(q.y,q.x)/TAU;float x=a*2.+length(q)*1.6-k*1.1+uT*.04;x=floor(x*18.)/18.;f=spectrum(x)*(.24+.46*frame)*(.6+.4*sin(TAU*(k*1.4+h4)));}
  col=1.-(1.-min(col,1.))*(1.-clamp(f*m*uFoil,0.,.9));
  if(uRank>=3&&uMode==0){vec2 g=floor(c/16.),l=c-g*16.-7.;float r=h1(g+3.7);if(r>.8){float fl=pow(max(0.,sin(r*90.+k*9.+uT*1.3)),8.)*uFoil;float len=floor(fl*6.);bool x=(l.x==0.&&abs(l.y)<=len)||(l.y==0.&&abs(l.x)<=len);if(x&&len>0.)col=mix(col,vec3(1.,1.,.92),.92);}}
  o=vec4(mix(col,vec3(1.),uFlash),1.);return;}
 /* パック。切れ目もドットの段差で刻む */
 float line=.9145+(floor(h1(vec2(floor(c.x/2.),3.))*3.)-1.)/192.;float x=uDir>0.?v.x:1.-v.x;bool torn=x<uTear;
 if(uMode==4&&v.y<line)discard;if(uMode==3&&v.y>=line)discard;
 if(uMode==5&&v.y>line)discard;
 vec3 N=normalize(n);
 if(uMode==5){o=vec4(vec3(.16,.13,.1)*(.5+.6*v.y),1.);return;}
 vec3 t=texture(uTex,vec2(mix(.0095,.9905,v.x),mix(.005,.995,v.y))).rgb;
 float cr=sin(cu.x*38.+sin(cu.y*19.)*2.)*sin(cu.y*23.+cu.x*9.);
 float sp=pow(max(dot(normalize(N+vec3(cr*.05,cr*.04,0.)),normalize(L+vec3(0.,0.,1.))),0.),38.);
 vec3 col=t*(.72+.38*max(dot(N,L),0.));
 float b=step(abs(fract(k*.42+.5+cr*.02)-.5),.045);
 col+=vec3(.5,.62,.85)*floor(sp*5.)/5.*.2+vec3(1.,.9,.6)*b*(.08+.35*smoothstep(.3,.7,dot(t,vec3(.33))));
 float dl=abs(v.y-line)*192.;
 if(torn&&dl<1.6)col=vec3(1.,.97,.85);
 else if(!torn&&dl<1.&&uTear<.999){float dash=step(.45,fract(c.x/8.-uDir*uT*.9));col=mix(col,vec3(.15,.95,1.),dash);}
 if(!torn&&uTear>0.&&uTear<1.&&abs(x-uTear)<.018&&dl<5.)col=vec3(1.);
 o=vec4(col,1.);}`;
const PT_V=`#version 300 es
layout(location=0)in vec4 p;layout(location=1)in vec3 c;uniform vec3 uView;uniform float uDpr;out vec3 vc;
void main(){float D=uView.z,z=D-p.z;gl_Position=vec4(p.xy*2./uView.xy*D,0.,z);gl_PointSize=p.w*uDpr*D/z;vc=c;}`;
const PT_F=`#version 300 es
precision mediump float;in vec3 vc;out vec4 o;void main(){o=vec4(vc,1.);}`;
let bgFb,bgTex,bgW=0,bgH=0;
let P={},tex={},ready={},grid,nIdx,ptBuf,vaoG,vaoP,vaoE,ok=!!gl;
function prog(vs,fs){const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)&&!gl.isContextLost())throw Error(gl.getShaderInfoLog(h));gl.attachShader(p,h)}gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS)&&!gl.isContextLost())throw Error(gl.getProgramInfoLog(p));const u={};const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS)||0;for(let i=0;i<n;i++){const a=gl.getActiveUniform(p,i);u[a.name]=gl.getUniformLocation(p,a.name)}return{p,u}}
const imgs={};
const loadImg=k=>imgs[k]??=new Promise((y,n)=>{const i=new Image;i.onload=()=>(i.decode?.()??Promise.resolve()).catch(()=>{}).then(()=>y(i));i.onerror=()=>{delete imgs[k];n(Error('image '+k))};i.src=A(`img/${k}.webp`)});
async function loadTex(k){const im=await loadImg(k);if(!ok||tex[k]){ready[k]=true;return}const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB8,gl.RGB,gl.UNSIGNED_BYTE,im);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);for(const w of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,w,gl.CLAMP_TO_EDGE);const an=gl.getExtension('EXT_texture_filter_anisotropic');if(an)gl.texParameteri(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,8);tex[k]=t;ready[k]=true;const old=Object.keys(tex).filter(n=>!['pack','back',k,card?.id].includes(n));if(old.length>7){gl.deleteTexture(tex[old[0]]);delete tex[old[0]];ready[old[0]]=false}wake()}
/* 背景は「1ドット=1ピクセル」の小さな画面に描き、最近傍で引き伸ばす。見た目は同じで計算量は数十分の一 */
function bgTarget(w,h){if(w===bgW&&h===bgH)return;bgW=w;bgH=h;gl.deleteTexture(bgTex);bgTex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,bgTex);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,w,h);for(const k of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);bgFb??=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,bgFb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,bgTex,0)}
function initGL(){bgFb=bgTex=null;bgW=bgH=0;P={bg:prog(BG_V,BG_F),up:prog(BG_V,UP_F),ob:prog(OBJ_V,OBJ_F),pt:prog(PT_V,PT_F)};
 const nx=36,ny=48,v=[],ix=[];for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++)v.push(x/nx-.5,y/ny-.5);for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const a=y*(nx+1)+x,b=a+nx+1;ix.push(a,a+1,b,b,a+1,b+1)}nIdx=ix.length;
 vaoE=gl.createVertexArray();vaoG=gl.createVertexArray();gl.bindVertexArray(vaoG);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(ix),gl.STATIC_DRAW);
 vaoP=gl.createVertexArray();gl.bindVertexArray(vaoP);ptBuf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,ptBuf);gl.bufferData(gl.ARRAY_BUFFER,MAXP*28,gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,28,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,28,16);gl.bindVertexArray(null)}
const MAXP=420,parts=[],ptData=new Float32Array(MAXP*7);
function burst(n,pal,o={}){if(!motion)return;n=Math.ceil(n*pMul());const{x=S.x,y=S.y,w=S.h*.5,h=S.h*.75,v=1}=o;for(let i=0;i<n&&parts.length<MAXP;i++){const a=Math.random()*TAU,s=(260+Math.random()*620)*v*(S.h/520);parts.push({x:x+Math.cos(a)*w*.5,y:y+Math.sin(a)*h*.5,z:Math.random()*160-40,vx:Math.cos(a)*s,vy:Math.sin(a)*s+120,sz:[4,6,8,12][Math.random()*4|0],l:0,m:.7+Math.random()*1.1,c:hex(pal[Math.random()*pal.length|0])})}}

/* ---------- 状態 ---------- */
let W=1,H=1,dpr=1,T=0,rest=0,amp=1,phase='intro',t=0,card=null,msg=0,lucky=0,tear=0,dir=1,auto=false,level=-1,ring=0,shake=0,flash=0,glow=0,rain=0,sun=1,viewing=false,foil=1.35;
const S={x:0,y:0,h:400,vx:0,vy:0,vh:0},tilt={x:0,y:0,vx:0,vy:0},ptr={x:0,y:0,on:false},pop={v:0,s:0};
let ca=hex(DAY.a),cb=hex(DAY.b),cg=[1,1,1];
const slots={};
function measure(){for(const id of['slotPlay','slotResult']){const el=$('#'+id),sec=el.parentElement,hid=sec.hidden;if(hid){sec.style.visibility='hidden';sec.hidden=false}const r=el.getBoundingClientRect();if(hid){sec.hidden=true;sec.style.visibility=''}
  const pad=id==='slotPlay'?.86:.92;slots[id]={x:r.left+r.width/2-W/2,y:H/2-(r.top+r.height/2),h:Math.max(120,Math.min(r.height*pad,r.width*.84*1.5,760))}}}
/* 自動画質: 実測が遅ければ解像度と紙吹雪を1段ずつ下げる */
let auto_q=0;const qMax=()=>cfg.quality==='high'?2:cfg.quality==='low'?1:[2,1.5,1][auto_q],pMul=()=>cfg.quality==='low'?.4:cfg.quality==='high'?1:[1,.7,.4][auto_q];
let slow=0,seen=0;function gauge(ms){if(cfg.quality!=='auto'||auto_q>1||ms>200)return;seen++;if(ms>24)slow++;if(seen>=50){if(slow>20){auto_q++;resize()}seen=slow=0}}
function resize(){W=innerWidth;H=innerHeight;dpr=Math.min(devicePixelRatio||1,qMax(),Math.sqrt(3.2e6/(W*H)));if(ok){cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr)}measure();wake()}
const target=()=>slots[phase==='result'?'slotResult':'slotPlay'];
function snap(){const g=target();Object.assign(S,g,{vx:0,vy:0,vh:0})}
function draw(){const pool=CARDS.map(c=>({c,w:c.r.weight/CARDS.filter(d=>d.rarity===c.rarity).length}));let n=Math.random()*pool.reduce((s,p)=>s+p.w,0);return(pool.find(p=>(n-=p.w)<0)??pool[0]).c}
function pick(c){card=c;const ml=c.messages.length,lm=store.get('last',{})[c.id];const m=lm==null||ml<2?Math.random()*ml|0:(lm+1+(Math.random()*(ml-1)|0))%ml;msg=m;lucky=Math.random()*c.lucky.length|0;store.set('last',{...store.get('last',{}),[c.id]:m});loadTex(c.id).catch(()=>{})}
function ui(){body.dataset.phase=phase;const night=phase!=='intro'&&phase!=='idle';body.classList.toggle('night',night);body.classList.toggle('still',!motion);$('meta[name=theme-color]').content=night?'#070919':'#ffd21a';
 $('#play').hidden=phase==='result';$('#result').hidden=phase!=='result';const b=$('#mainBtn');b.disabled=!(phase==='idle'&&!auto||phase==='ready');b.textContent=phase==='ready'?L('カードをめくる','Flip the card'):L('パックを開ける','Open the pack');
 $('#hint').textContent=phase==='idle'&&!auto?(tear>0?L('そのまま端まで','Keep going to the edge'):cfg.tearBy==='tap'?L('パックをタップ','Tap the pack'):L('水色の破線を横になぞる','Swipe along the blue dashes')):'';
 if(!ok)document.documentElement.style.setProperty('--img',`url("${A(`img/${phase==='result'?card.id:phase==='ready'?'back':'pack'}.webp`)}")`)}
function go(p){rest=0;amp=motion?1:0;phase=p;t=0;ui();wake()}
function start(){clearTimeout(thxT);viewing=false;pick(testId&&CARDS.find(c=>c.id===testId)||draw());tear=0;auto=false;level=-1;parts.length=0;glow=0;ptr.on=false;drag=null;go('intro');snap();play('intro')}
function opened(){play('open',spd());buzz(20);burst(26,['#ffd21a','#fff3a8','#ffffff'],{y:S.y+S.h*.42,h:4,v:.6});go('open')}
function charge(){if(phase!=='ready')return;level=-1;go('charge')}
function toFlip(){play('flip',card.r.rank);go('flip')}
function impact(){const r=card.r.rank;play('hit',r);buzz(r>2?[30,40,60]:15);if(motion){ring=.001;shake=[5,3,5,9,12,16][r];pop.v=[2,2.5,3,4,5,6][r]}
 if(!viewing&&!testId){own[card.id]=(own[card.id]||0)+1;store.set('own',own)}show();burst([14,50,90,150,230,380][r],LOOK[r].p,{v:.8+r*.12});if(!viewing)maybeThanks()}
function fill(){const c=card,r=c.r;document.documentElement.style.setProperty('--rar',LOOK[r.rank].css);$('#rRar').textContent=c.rarity;$('#rRarName').textContent=tr(r,'name');$('#rFortune').textContent=tr(r,'fortune');$('#rTitle').textContent=c.title;$('#rJa').textContent=L(c.ja,'');$('#rMsg').textContent=tr(c,'messages')[msg];$('#rLucky').textContent=tr(c,'lucky')[lucky]}
function setLang(l){lang=l;store.set('lang',l);document.documentElement.lang=l;document.title=L("NEO'S 2027 AIおみくじ","NEO'S 2027 AI Fortune Cards");for(const[n,ja,en]of fixed)n.data=l==='en'?en:ja;$('#langBtn i').textContent=L('EN','あ');$('#langBtn span').textContent=L('English','日本語');$('#langBtn').setAttribute('aria-label',L('Switch to English','日本語に切り替える'));$('#langBtn').lang=L('en','ja');unsure();ui();if(card&&phase==='result')fill();if(slots.slotPlay){measure();wake()}}
function show(){fill();go('result');tools();measure();if(!motion)snap();$('#againBtn').focus({preventScroll:true})}

/* ---------- 袋からカードが抜ける動き ----------
   カードは袋の内側（切り口の下、底の圧着の上）に収まる大きさで入っている。
   抜けきるまで袋とカードは同じ向きのまま、袋の軸に沿ってだけずれる。回転と拡大は抜けたあと。 */
const IN=.82,SEAT=-.006,CUT=.4145,CLEAR=CUT+IN/2-SEAT+.012,HOLD=.12,GRAV=2*CLEAR/.5**2,spd=()=>cfg.quick?1.7:1;
function pull(){const u=motion?Math.max(0,t*spd()-HOLD):9,slide=.5*GRAV*u*u,free=Math.max(0,u-.5),k=io(clamp(free/.34));
 return{slide,free,sc:mix(IN,1,k),y:mix(SEAT,0,k)+Math.sin(clamp(u/.84)*Math.PI)*.05}}

/* ---------- 毎フレーム ---------- */
function spring(o,k,v,to,w,z,dt){const a=w*w*(to-o[k])-2*z*w*o[v];o[v]+=a*dt;o[k]+=o[v]*dt}
function step(dt){t+=dt;if(motion)T+=dt*amp;const r=card?.r.rank??0;
 if(phase==='intro'&&t>=(motion?.5:.01))go('idle');
 if(phase==='idle'&&auto){tear=clamp(tear+dt/(motion?.42:.01));if(Math.random()<.5)play('rip',tear);if(tear>=1){auto=false;opened()}}
 if(phase==='open'&&t>=(motion?1/spd():.01)){go('ready');if(cfg.autoFlip)charge()}
 if(phase==='charge'){const st=cfg.quick?.1:.36,l=motion?Math.min(r,Math.floor(t/st)):r;if(l>level){level=l;if(motion){play('level',l);if(l===r&&!cfg.quick)play('tension',r,[.3,.34,.38,.5,.6,.8][r]);if(!cfg.quick&&l>0)ring=.001;pop.v+=1.6+l*.35;burst(8+l*8,LOOK[l].p,{v:.5+l*.08});shake=2+l}}
  if(ready[card.id]&&t>=(motion?r*st+(cfg.quick?.12:[.3,.34,.38,.5,.6,.8][r]):.01))toFlip()}
 if(phase==='flip'&&t>=(motion?(r>2?.72:.44):.01))impact();
 rest+=dt;const awake=motion&&rest<14;amp=mix(amp,awake?1:0,1-Math.exp(-dt*1.6));if(!awake&&amp<.004)amp=0;
 const g=target(),n=4,h=dt/n;for(let i=0;i<n;i++){spring(S,'x','vx',g.x,13,.86,h);spring(S,'y','vy',g.y,13,.86,h);spring(S,'h','vh',g.h,13,.86,h);spring(pop,'s','v',0,20,.45,h);
  const idle=motion&&!ptr.on,tx=ptr.on?ptr.x*.42:idle?Math.sin(T*.9)*.16*amp:0,ty=ptr.on?ptr.y*.3:idle?Math.sin(T*1.23)*.09*amp:0;spring(tilt,'x','vx',tx,11,.7,h);spring(tilt,'y','vy',ty,11,.7,h)}
 if(ring>0){ring+=dt*1.7;if(ring>=1)ring=0}shake*=Math.exp(-dt*9);if(shake<.05)shake=0;
 let C=NIGHT;if(phase==='intro'||phase==='idle')C=DAY;else if(phase==='charge'||phase==='flip')C=level>=0?{a:LOOK[level].b,b:NIGHT.b}:NIGHT;else if(phase==='result')C=LOOK[r];
 const e=motion?1-Math.exp(-dt*(phase==='result'?14:8)):1,A1=hex(C.a),B1=hex(C.b);for(let i=0;i<3;i++){ca[i]=mix(ca[i],A1[i],e);cb[i]=mix(cb[i],B1[i],e)}
 const lv=Math.max(level,0),G=hex(LOOK[lv].css);for(let i=0;i<3;i++)cg[i]=mix(cg[i],G[i],e);
 glow=mix(glow,phase==='charge'||phase==='flip'?.35+lv*.17:phase==='result'?.05+r*.022:phase==='ready'?.12:0,e);if(glow<.012)glow=0;
 rain=mix(rain,r===5&&(phase==='result'||(phase==='charge'||phase==='flip')&&level===5)?1:0,e);sun=mix(sun,C===DAY?1:0,e);
 for(let i=parts.length;i--;){const p=parts[i];p.l+=dt;if(p.l>p.m){parts.splice(i,1);continue}const d=Math.exp(-dt*1.9);p.vx*=d;p.vy=p.vy*d-620*dt;p.x+=p.vx*dt;p.y+=p.vy*dt}}
/* 傾いた袋の軸に沿った移動 */
const along=d=>[d*Math.sin(tilt.x)*Math.sin(-tilt.y),d*Math.cos(tilt.y),d*Math.cos(tilt.x)*Math.sin(-tilt.y)];
const bobNow=()=>motion?Math.round(Math.sin(T*2)*2*amp)*2:0;
function rot(x,y,z){const a=Math.cos(x),b=Math.sin(x),c=Math.cos(y),d=Math.sin(y),e=Math.cos(z),f=Math.sin(z);/* Ry*Rx*Rz を列優先で */return[c*e+d*b*f,a*f,-d*e+c*b*f,-c*f+d*b*e,a*e,d*f+c*b*e,d*a,-b,c*a]}
function obj(u,m){gl.uniform1i(u.uMode,m.mode);gl.uniform1f(u.uZ,m.z??0);if(m.tex&&tex[m.tex])gl.bindTexture(gl.TEXTURE_2D,tex[m.tex]);gl.drawElements(gl.TRIANGLES,nIdx,gl.UNSIGNED_SHORT,0)}
function render(){if(!ok||gl.isContextLost())return;const sx=shake?(Math.random()-.5)*shake*2:0,sy=shake?(Math.random()-.5)*shake*2:0,r=card?.r.rank??0;
 const cell=Math.max(2,Math.round(Math.max(4,Math.round(slots.slotPlay.h/90))*dpr));bgTarget(Math.ceil(cv.width/cell),Math.ceil(cv.height/cell));gl.bindFramebuffer(gl.FRAMEBUFFER,bgFb);gl.viewport(0,0,bgW,bgH);gl.disable(gl.DEPTH_TEST);let u=P.bg.u;gl.useProgram(P.bg.p);gl.bindVertexArray(vaoE);
 const k=S.h*(1+pop.s*.5);gl.uniform2f(u.uRes,cv.width,cv.height);gl.uniform2f(u.uC,(W/2+S.x)*dpr,(H/2+S.y)*dpr);gl.uniform2f(u.uHalf,k/3*dpr,k/2*dpr);gl.uniform1f(u.uCell,cell);gl.uniform1f(u.uT,T);gl.uniform1f(u.uGlow,glow);gl.uniform1f(u.uRing,ring);gl.uniform1f(u.uRain,rain);gl.uniform1f(u.uSun,sun);gl.uniform3fv(u.uA,ca);gl.uniform3fv(u.uB,cb);gl.uniform3fv(u.uG,cg);gl.drawArrays(gl.TRIANGLES,0,3);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,cv.width,cv.height);gl.useProgram(P.up.p);gl.bindTexture(gl.TEXTURE_2D,bgTex);gl.uniform1f(P.up.u.uCell,cell);gl.drawArrays(gl.TRIANGLES,0,3);
 gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);u=P.ob.u;gl.useProgram(P.ob.p);gl.bindVertexArray(vaoG);gl.uniform3f(u.uView,W,H,Math.max(1400,S.h*3.2));gl.uniform1f(u.uT,T);gl.uniform1i(u.uRank,r);gl.uniform1f(u.uFlash,flash);gl.uniform1f(u.uFoil,foil);
 const px=phase==='open'?pull():{slide:0,free:0,sc:IN,y:SEAT};
 const showCard=phase!=='intro'&&(phase!=='idle'||tear>0),showPack=['intro','idle','open'].includes(phase);
 if(showCard){let ry=Math.PI,lift=0,sc=1;
  if(phase==='open'||phase==='idle'){sc=px.sc;lift=px.y*S.h*(1+pop.s*.5)}
  if(phase==='flip'){const q=motion?clamp(t/(r>2?.72:.44)):1;ry=Math.PI+(r>2?3:1)*Math.PI*(r>2?1-(1-q)**2.4:io(q));lift=Math.sin(q*Math.PI)*S.h*.06;sc+=Math.sin(q*Math.PI)*.12}
  if(phase==='result')ry=0;
  const rx=-tilt.y*Math.cos(ry),yy=ry+tilt.x,/* 裏向きのときは上下の傾きを反転し、袋と同じ面にそろえる */ h=S.h*sc,th=h*.011;gl.uniform2f(u.uSize,h/1.5,h);gl.uniform1f(u.uS,1+pop.s*.5);const bobY=phase==='idle'?bobNow():0,ax=phase==='open'||phase==='idle';const v=ax?along(lift):[0,lift,0];gl.uniform3f(u.uPos,S.x+sx+v[0],S.y+sy+bobY+v[1],v[2]);gl.uniformMatrix3fv(u.uR,false,rot(rx,yy,0));gl.uniform2f(u.uTilt,Math.sin(yy)*Math.sign(Math.cos(yy)||1),-tilt.y);
  const front=Math.cos(yy)>0,sg=front?1:-1,edge=Math.abs(Math.sin(yy))+Math.abs(Math.sin(rx));
  /* 真横に近いときは遠近で両面が見えうるので両方描く */
  if(front||Math.abs(Math.cos(yy))<.3)obj(u,{mode:0,z:th/2+.4,tex:ready[card.id]?card.id:'back'});if(!front||Math.abs(Math.cos(yy))<.3)obj(u,{mode:1,z:-th/2-.4,tex:'back'});
  const n=edge>.5?7:4;for(let i=0;i<n;i++)obj(u,{mode:2,z:sg*(.5-i/(n-1))*th})}
 if(showPack&&tex.pack){const h=S.h,w=h/1.5;let y=0,rz=0,pz=0,rx=-tilt.y,bob=phase==='idle'?bobNow():0;
  if(phase==='intro'&&motion){const q=t/.5;y=(1-outC(q))*H*1.05;rz=(1-outC(q))*.35}
  if(phase==='open'){const q=px.free;y=(px.y-SEAT-px.slide)*h*(1+pop.s*.5);rz=-dir*(q*q*3);pz=h*.9*q}
  gl.uniform2f(u.uSize,w,h);gl.uniform1f(u.uS,1+pop.s*.5);gl.uniform1f(u.uBulge,w*.045);gl.uniform1f(u.uTear,tear);gl.uniform1f(u.uDir,dir);gl.uniform2f(u.uTilt,tilt.x,tilt.y);
  const sl=phase==='open';const v=sl?along(y):[0,y,0];gl.uniform3f(u.uPos,S.x+sx+v[0],S.y+sy+v[1]+bob,pz+v[2]);gl.uniformMatrix3fv(u.uR,false,rot(rx,tilt.x,rz));obj(u,{mode:3,z:h*.012,tex:'pack'});if(tear>0)obj(u,{mode:5,z:-h*.012});
  if(phase==='open'){const q=motion?t:9;gl.uniform3f(u.uPos,S.x+dir*w*1.5*q,S.y+h*(1.5*q-1.7*q*q),h*.3*q);gl.uniformMatrix3fv(u.uR,false,rot(rx-q*2,tilt.x,-dir*q*3.2))}
  obj(u,{mode:4,z:h*.012,tex:'pack'})}
 if(parts.length){gl.disable(gl.DEPTH_TEST);parts.forEach((p,i)=>{const s=p.sz*(p.l>p.m*.75?.5:1);ptData.set([p.x,p.y,p.z,s,...p.c],i*7)});gl.useProgram(P.pt.p);gl.bindVertexArray(vaoP);gl.bindBuffer(gl.ARRAY_BUFFER,ptBuf);gl.bufferSubData(gl.ARRAY_BUFFER,0,ptData,0,parts.length*7);gl.uniform3f(P.pt.u.uView,W,H,Math.max(1400,S.h*3.2));gl.uniform1f(P.pt.u.uDpr,dpr);gl.drawArrays(gl.POINTS,0,parts.length)}}
/* 動きOFFで落ち着いたら描画を止める。隠れたタブでも止まる */
let raf=0,last=0,calm=0,acc=0;
function wake(user){calm=0;if(user===true)rest=0;if(!raf&&!window.__manual){last=0;raf=requestAnimationFrame(frame)}}
/* 演出中は最大60fps、眺めているだけのときは30fps。14秒さわらなければ揺れが収まり描画も止まる */
function frame(now){raf=0;const blocked=document.hidden||document.querySelector('dialog[open]');const busy=auto||!['idle','ready','result'].includes(phase)||drag||ptr.on||parts.length||ring>0||Math.abs(S.vx)+Math.abs(S.vy)+Math.abs(S.vh)>1;
 const gap=last?now-last:16;if(last&&gap<(busy?14:30)){raf=requestAnimationFrame(frame);return}last=now;const dt=Math.min(.05,gap/1e3);if(busy)gauge(gap);step(dt);render();
 const moving=busy&&!(ptr.on&&!drag&&rest>14)||amp>0||Math.abs(tilt.vx)+Math.abs(tilt.vy)>.002;calm=moving?0:calm+1;if(calm<20&&!blocked)raf=requestAnimationFrame(frame);else last=0}
document.addEventListener('visibilitychange',()=>document.hidden||wake());

/* ---------- 操作 ---------- */
let drag=null;
const point=e=>{ptr.x=clamp((e.clientX-W/2-S.x)/(S.h/2.4),-1,1);ptr.y=clamp(-(H/2-e.clientY-S.y)/(S.h/1.7),-1,1);ptr.on=true;wake(true)};
cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY,lx:e.clientX,far:0};point(e)};
cv.onpointermove=e=>{if(phase==='result'||e.pointerType==='mouse'&&!drag)point(e);if(!drag||e.pointerId!==drag.id)return;const dx=e.clientX-drag.lx;drag.lx=e.clientX;drag.far=Math.max(drag.far,Math.hypot(e.clientX-drag.x,e.clientY-drag.y));
 if(phase==='idle'&&!auto&&dx){const w=S.h/1.5,u=(e.clientX-W/2-S.x)/w+.5,line=H/2-S.y-S.h*.4145;
  if(cfg.tearBy==='swipe'&&!tear&&drag.far>6)dir=dx>0?1:-1;
  if(cfg.tearBy==='swipe'&&drag.far>6&&dx*dir>0){const pos=dir>0?u:1-u,near=Math.abs(e.clientY-line)<S.h*.12;const was=tear;tear=clamp(near&&pos>tear&&pos-tear<.4?pos:tear+Math.abs(dx)/w);if((tear*24|0)!==(was*24|0)){play('rip',tear);burst(2,['#ffd21a','#ffffff'],{x:S.x+(dir>0?tear-.5:.5-tear)*w,y:S.y+S.h*.41,w:4,h:4,v:.35})}if(!was)ui();if(tear>.8)auto=true,ui()}wake()}};
const up=e=>{if(!drag)return;const tap=drag.far<8;drag=null;if(e.pointerType!=='mouse'){ptr.on=false}if(tap&&e.type==='pointerup'){if(phase==='ready')charge();else if(phase==='charge'&&ready[card.id]&&t>.15){level=card.r.rank;toFlip()}else if(phase==='idle'&&!auto){if(cfg.tearBy==='tap'){auto=true;ui()}else pop.v+=1.5}}wake(true)};
cv.onpointerup=up;cv.onpointercancel=up;cv.onpointerleave=e=>{if(e.pointerType==='mouse'&&!drag)ptr.on=false};
$('#mainBtn').onclick=()=>{if(phase==='idle'){auto=true;ui();wake()}else charge()};
$('#againBtn').onclick=()=>start();
addEventListener('resize',()=>{resize();if(!motion)snap()});
/* スマホの傾き。iPhoneは許可が要るので、設定でONにした操作の中で確認を出す */
let gz=null;const onGyro=e=>{if(e.gamma==null||!motion||drag)return;gz??={g:e.gamma,b:e.beta,x:0,y:0};gz.g=mix(gz.g,e.gamma,.01);gz.b=mix(gz.b,e.beta,.01);const x=clamp((e.gamma-gz.g)/22,-1,1),y=clamp((e.beta-gz.b)/22,-1,1);if(Math.hypot(x-gz.x,y-gz.y)<.04)return;gz.x=x;gz.y=y;ptr.x=x;ptr.y=y;ptr.on=true;wake(true)};
async function gyro(on){removeEventListener('deviceorientation',onGyro);gz=null;ptr.on=false;if(!on)return true;const D=window.DeviceOrientationEvent;if(!D)return false;if(D.requestPermission){try{if(await D.requestPermission()!=='granted')return false}catch{return false}}addEventListener('deviceorientation',onGyro);return true}

/* ---------- 図鑑・設定 ---------- */
const have=()=>CARDS.filter(c=>own[c.id]).length;
function tools(){const b=$('#bookN'),v=`${have()}/${CARDS.length}`;if(b.textContent!==v){const up=have()>parseInt(b.textContent);b.textContent=v;b.classList.remove('pop');if(up&&phase==='result'){void b.offsetWidth;b.classList.add('pop')}}body.classList.toggle('still',!motion)}
const setD=$('#settings'),val=k=>k==='motion'?motion:cfg[k];
function syncSet(){setD.querySelectorAll('[data-sw]').forEach(b=>{const v=!!val(b.dataset.sw);b.setAttribute('aria-checked',v);b.textContent=v?'ON':'OFF'});setD.querySelectorAll('input[type=radio]').forEach(i=>i.checked=cfg[i.name]===i.value);$('#vol').value=cfg.vol;$('#vol').disabled=!cfg.sound}
const saveCfg=()=>{store.set('cfg2',cfg);syncSet()};
setD.addEventListener('click',async e=>{const b=e.target.closest('[data-sw]');if(!b)return;const k=b.dataset.sw,v=!val(k);cfg[k]=v;
 if(k==='sound'){sound=v;if(v){audio();play('level',1)}}
 if(k==='motion'){motion=v;if(!v)parts.length=0,shake=0,ring=0;tools();wake(true)}
 if(k==='vib'&&v)buzz(20);
 if(k==='gyro'&&!await gyro(v)){cfg.gyro=false;toast(L('この端末では傾きを使えません','Tilt is not available on this device'))}
 saveCfg()});
setD.addEventListener('change',e=>{const i=e.target;if(i.type==='radio'){cfg[i.name]=i.value;if(i.name==='quality'){auto_q=0;resize()}else ui()}else if(i.id==='vol'){cfg.vol=+i.value;snd?.volume(cfg.vol);play('level',1)}saveCfg()});
let sure=false;const wipe=$('#wipe'),unsure=()=>{sure=false;wipe.textContent=L('図鑑をリセット','Reset collection')};
$('#langBtn').onclick=()=>{play('tick');setLang(L('en','ja'))};
wipe.onclick=()=>{if(!sure){sure=true;wipe.textContent=L('本当に消す','Really erase?');return}own={};store.set('own',own);store.set('done',false);unsure();tools();toast(L('図鑑をリセットしました','Collection reset'))};
$('#setBtn').onclick=()=>{play('tick');unsure();syncSet();setD.showModal()};
const book=$('#book');
$('#bookBtn').onclick=()=>{play('tick');$('#bookThx').hidden=have()<CARDS.length;const all=CARDS.reduce((s,c)=>s+(own[c.id]||0),0);$('#bookLead').textContent=have()===CARDS.length?L(`全${CARDS.length}種類コンプリート！ これまでに${all}枚引きました。`,`All ${CARDS.length} cards collected! ${all} drawn so far.`):L(`${CARDS.length}種類のうち${have()}種類。％は出る確率です。`,`${have()} of ${CARDS.length} collected. % is the chance of each card.`);
 $('#grid').replaceChildren(...CARDS.map(c=>{const li=document.createElement('li'),b=document.createElement('button'),n=own[c.id]||0,im=new Image,rr=document.createElement('b'),s=document.createElement('small');b.type='button';b.disabled=!n;im.src=A(`img/${n?c.id+'-s':'back'}.webp`);im.alt=n?c.title:L('まだ引いていないカード','Not drawn yet');rr.textContent=c.rarity;rr.style.color=LOOK[c.r.rank].css;s.textContent=`${c.r.weight/CARDS.filter(d=>d.rarity===c.rarity).length}%`+(n?L(`・${n}枚`,` / x${n}`):'');b.append(im,rr,s);b.onclick=()=>{book.close();viewing=true;level=c.r.rank;pick(c);parts.length=0;show()};li.append(b);return li}));book.showModal()};
/* 全種類そろった最初の1回だけ、お礼を出す。図鑑からいつでも見返せる */
const thx=$('#thanks');let thxT;
function thanks(){const all=CARDS.reduce((s,c)=>s+(own[c.id]||0),0);$('#thxCards').replaceChildren(...CARDS.map(c=>{const i=new Image;i.src=A(`img/${c.id}-s.webp`);i.alt=c.title;return i}));$('#thxN').textContent=all?L(`${all}枚引いて、全${CARDS.length}種類がそろいました。`,`You drew ${all} cards and collected all ${CARDS.length}.`):L(`全${CARDS.length}種類がそろいました。`,`You collected all ${CARDS.length} cards.`);play('thanks');if(!thx.open)thx.showModal()}
function maybeThanks(){clearTimeout(thxT);if(testId==='thanks'||!testId&&have()===CARDS.length&&!store.get('done',false))thxT=setTimeout(()=>{if(phase!=='result'||document.querySelector('dialog[open]'))return maybeThanks();store.set('done',true);thanks()},motion?2400:1200)}
$('#thxX').onclick=()=>tweet(L(`NEO'S 2027 AIおみくじ、全${CARDS.length}種類コンプリート！\n\n#${DB.hashtag}\n`,`I collected all ${CARDS.length} of NEO'S 2027 AI Fortune Cards!\n\n#${DB.hashtagEn}\n`),L('/','/?lang=en'));
$('#thxAgain').onclick=()=>{thx.close();start()};$('#bookThx').onclick=()=>{book.close();thanks()};
for(const d of[book,setD,thx]){d.addEventListener('click',e=>{if(e.target===d||e.target.closest('[data-close]'))d.close()});d.addEventListener('close',()=>wake(true))}

/* ---------- 共有 ---------- */
let tt;const toast=s=>{const e=$('#toast');e.textContent=s;e.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>e.classList.remove('on'),2600)};
const tweet=(text,path)=>{const q=new URLSearchParams({text});if(/^https?:$/.test(location.protocol)&&!window.__ASSETS)q.set('url',location.origin+path);window.open('https://x.com/intent/post?'+q.toString().replaceAll('+','%20'),'_blank','noopener')};
$('#xBtn').onclick=()=>{const c=card;tweet(L(`2027年のAI運勢は【${c.r.fortune}】\n${c.rarity}「${c.title}」\n\n${c.messages[msg]}\n\n#${DB.hashtag}\n`,`My 2027 AI fortune: ${c.r.fortuneEn}\n${c.rarity} "${c.title}"\n\n${c.messagesEn[msg]}\n\n#${DB.hashtagEn}\n`),`/c/${c.id}`+L('','?lang=en'))};
async function poster(){const c=card,im=await loadImg(c.id),w=1080,h=1350,k=document.createElement('canvas');k.width=w;k.height=h;const g=k.getContext('2d'),L=LOOK[c.r.rank],cx=w/2,cy=500;await document.fonts.ready;
 g.fillStyle=L.b;g.fillRect(0,0,w,h);g.fillStyle=L.a;for(let i=0;i<16;i++){g.beginPath();g.moveTo(cx,cy);g.arc(cx,cy,1500,i/16*TAU,(i+.5)/16*TAU);g.fill()}
 g.fillStyle='#070919';g.fillRect(cx-316,cy-466,632,932);g.drawImage(im,cx-300,cy-450,600,900);
 g.fillStyle='#070919';g.fillRect(0,1000,w,350);g.textAlign='center';g.fillStyle=L.css;g.font='88px Dot,sans-serif';g.fillText(tr(c.r,'fortune'),cx,1104);g.fillStyle='#fff';g.font='36px Dot,sans-serif';
 let lines=[''];for(const ch of L([...c.messages[msg]],c.messagesEn[msg].split(/(?<= )/))){if(g.measureText(lines.at(-1)+ch).width>940&&!'。、！'.includes(ch))lines.push('');lines[lines.length-1]+=ch}lines.forEach((l,i)=>g.fillText(l.trim(),cx,1172+i*50));
 g.fillStyle='#ffd21a';g.font='28px Dot,sans-serif';g.fillText("NEO'S 2027  AI FORTUNE CARDS",cx,1312);return new Promise(y=>k.toBlob(y,'image/png'))}
$('#saveBtn').onclick=async()=>{try{const b=await poster(),name=`neo2027-${card.id}.png`,f=new File([b],name,{type:'image/png'});if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[f]})){await navigator.share({files:[f]}).catch(e=>{if(e.name!=='AbortError')throw e});return}const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5e3);toast(L('画像を保存しました','Image saved'))}catch(e){console.error(e);toast(L('保存できませんでした。もう一度お試しください','Could not save. Please try again'))}};

/* ---------- 起動 ---------- */
if(ok){try{initGL()}catch(e){console.error(e);ok=false}cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>{initGL();const k=Object.keys(tex);tex={};k.forEach(loadTex);wake()})}
if(!ok){body.classList.add('nogl');motion=false}
if(cfg.gyro&&!window.DeviceOrientationEvent?.requestPermission)gyro(true);else if(cfg.gyro)addEventListener('pointerup',()=>gyro(true),{once:true});
if(testId)window.__neo={step:(s,n=1/60)=>{for(let i=0;i<s/n-.001;i++)step(n);render()},get phase(){return phase},set tear(v){tear=v},tilt(x,y){ptr.x=x;ptr.y=y;ptr.on=true},poster};
tools();setLang(lang);resize();
try{await Promise.all([loadTex('pack'),loadTex('back')])}catch(e){console.error(e);$('#hint').textContent=L('画像を読み込めませんでした。ページを再読み込みしてください','Images failed to load. Please reload the page')}
start();
})();
