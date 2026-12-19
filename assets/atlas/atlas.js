
(function(){
'use strict';

const root=document.documentElement;
if(window.parent!==window)root.setAttribute('data-embed','1');

const API='/api/dsh-an-persona';

const LAZY_SCRIPTS=['views.js','world.js','settings.js','db_browser.js'];
let lazyLoading=null;
let lazyReady=false;
let pendingTab='';
function ensureSettingsScripts(){
  if(lazyReady)return Promise.resolve();
  
  
  if(typeof document.createElement!=='function'||!document.head){lazyReady=true;return Promise.resolve();}
  if(lazyLoading)return lazyLoading;
  lazyLoading=new Promise((resolve)=>{
    
    
    
    
    
    let left=LAZY_SCRIPTS.length;
    const finish=()=>{left-=1;if(left<=0)resolve();};
    LAZY_SCRIPTS.forEach((rel)=>{
      const tag=document.createElement('script');
      tag.src=`${API}/atlas/${rel}`;
      tag.async=false;
      tag.onload=finish;
      
      
      tag.onerror=finish;
      document.head.appendChild(tag);
    });
  }).then(()=>{lazyReady=true;})
    .catch(()=>{lazyReady=true;lazyLoading=null;});
  return lazyLoading;
}
function scheduleIdle(fn){
  if(typeof window.requestIdleCallback==='function')window.requestIdleCallback(fn,{timeout:1200});
  else setTimeout(fn,1200);
}

const TAU=Math.PI*2;
const $=(s)=>document.querySelector(s);
const $$=(s)=>Array.from(document.querySelectorAll(s));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const fmt=(n)=>Number(n||0).toLocaleString('zh-CN');
const esc=(s)=>String(s).replace(/[&<>"]/g,(c)=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const rgba=(hex,a)=>{
  const h=String(hex||'#FFFFFF').replace('#','');
  const full=h.length===3?h.split('').map((x)=>x+x).join(''):h;
  const n=parseInt(full,16);
  return `rgba(${(n>>16)&255},${(n>>8)&255},${n&255},${a})`;
};

const FONT_MIN=0.7,FONT_MAX=1.6;
const SPIN_SPEED={off:0,slow:0.00035,normal:0.00075};
const MAP_ZOOMS=[1.16,1.44,1.72];
const MAP_SPINS=['off','slow','normal'];
const MAP_DENSITIES=['auto','light','full'];
const ZOOM_MIN=.62,ZOOM_MAX=5.2,ZOOM_STEP=1.45,ZOOM_WHEEL_STEP=1.18;
const DEFAULTS={theme:'paper',fontScale:1.1,tab:'map',auto:true,mapZoom:1.44,mapMotion:true,mapSpin:'slow',mapDensity:'auto'};
const THEME_META={void:{name:'深空'},dusk:{name:'薄暮'},paper:{name:'素纸'}};
const DOMAIN_COLORS={人格:'#F2C56B',记忆:'#62E3D1',念头:'#FF9B84',关系:'#9DBDFF',学问:'#C3A0FF'};
const DOMAIN_META={人格:'PERSONA',记忆:'MEMORY',念头:'MIND',关系:'RELATION',学问:'KNOWLEDGE'};
const MIX_META=[
  ['chat','对话','var(--star-cyan)'],['objective','客观','var(--link)'],['subjective','主观','var(--star-violet)'],
  ['reasoning','思维链','var(--star-gold)'],['event','事件','var(--accent)'],['knowledge','学问','var(--ok)'],
  ['mind','念头','var(--danger)'],['impressions','印象','var(--star-violet)'],['todos','待办','var(--warn)'],
  ['diary','日记','var(--text-3)'],['files','附件','var(--text-3)'],['growth','成长','var(--star-gold)'],
  ['versions','版本','var(--text-3)'],['terms','称呼','var(--link)'],['drafts','草稿','var(--text-3)'],
];
const DOMAIN_BLURB={
  人格:'如何定义自己，以及愿意怎样站在你面前。',
  记忆:'发生过的事、说过的话，以及它们留下的温度。',
  念头:'还没说出口的、自己也会反复看的那一层。',
  关系:'两个人之间正在发生的东西：印象、称呼、距离与待办。',
  学问:'读过、想过、认为以后用得上的东西；来源仍然可追。',
};
const PLANET_BLURB={
  '人格/档案':'名字、身份与不可让渡的偏好；这一层通常处于锁定区。',
  '人格/宪法·立场':'不随对话漂移的规则。它们决定如何靠近，也决定何时停下。',
  '人格/此刻':'会回落、会反复的当前倾向；不是永久人格。',
  '人格/版本':'每一次人格变更都留下理由与当时的包版本。',
  '人格/成长':'从反复发生的事里长出来的新东西。',
  '记忆/事件':'有开始、有结束的具体事情；人物、地点与结果都收在这里。',
  '记忆/状态':'身体与情绪的切片；会覆盖，也会被之后的状态替代。',
  '记忆/对话':'一来一回的现场。它保留语气，也保留没有说完的部分。',
  '记忆/行动':'真正做了什么，而不只是想了什么。',
  '记忆/思维链':'一段思考的全文只留在库里；只有主动回看时才进入上下文。',
  '记忆/附件':'文件、图片与录音；名称之外还有当时说过的第一句话。',
  '记忆/日记':'每日成篇的记录，保留当天真正落下来的那件事。',
  '念头/念头':'私人日记。多数轮次是空白，写下来也不自动回注。',
  '念头/线索':'从反复出现的词与行为里抽出的观察。',
  '念头/看法':'对关系、对人对事的判断；可以被之后的事修正。',
  '念头/联想':'一个词牵出的另一个世界；它们不总是准确，但很真实。',
  '关系/印象':'对对方的判断，不是对方的自我介绍。',
  '关系/称呼':'叫法会变，取消过的不再复活；次数也在这里累计。',
  '关系/关系':'不是标签，是一段需要持续维护的距离。',
  '关系/待办':'对方托付的事，以及答应过的事。',
  '学问/搜索':'蒸馏后的标题、内容、心得、想法与用法；来源指针仍在。',
};
const FALLBACK_COLORS=['#F2C56B','#62E3D1','#FF9B84','#9DBDFF','#C3A0FF','#9BE38E'];
const VISIBLE_PER_CAT=10;
const CROSS_NAMES=[
  ['此刻','印象'],['对话','念头'],['事件','线索'],
  ['称呼','对话'],['搜索','思维链'],['日记','念头'],
];
const TAB_META={
  stars:{title:'星域总览',group:'星图'},map:{title:'星图',group:'星图'},
  general:{title:'通用',group:'设置'},persona:{title:'人格',group:'设置'},
  memory:{title:'记忆',group:'设置'},life:{title:'生活',group:'设置'},people:{title:'人物',group:'设置'},factaudit:{title:'审计',group:'设置'},learn:{title:'学问',group:'设置'},files:{title:'附件',group:'设置'},
  backup:{title:'备份',group:'设置'},plugins:{title:'插件',group:'设置'},debug:{title:'调试',group:'设置'},
  about:{title:'关于',group:'设置'},
};
const TAB_ORDER=['stars','map','general','persona','memory','life','people','factaudit','learn','files','backup','plugins','debug','about'];

const state={
  tab:DEFAULTS.tab,theme:DEFAULTS.theme,fontScale:DEFAULTS.fontScale,auto:DEFAULTS.auto,reduced:false,
  mapZoom:DEFAULTS.mapZoom,mapMotion:DEFAULTS.mapMotion,mapSpin:DEFAULTS.mapSpin,mapDensity:DEFAULTS.mapDensity,spinSpeed:SPIN_SPEED[DEFAULTS.mapSpin],
  time:0,rotY:-0.14,rotX:-0.10,zoom:DEFAULTS.mapZoom,panX:0,panY:0,
  hover:null,selection:null,focusDomain:null,search:'',matches:[],
  drag:null,pointer:null,nextComet:60,comet:null,frameMs:33,renderCost:8,
  data:null,generatedAt:'',error:'',loadedAt:0,
  W:0,H:0,DPR:1,CX:0,CY:0,R:220,
};

let DATA=[],ALL_CATS=[],ALL_STARS=[],CAT_BY_KEY=Object.create(null),STAR_BY_ID=Object.create(null),CROSS=[],TOTAL=0;
let spriteCache=Object.create(null),bgCanvas=null,ctx=null,hits={stars:[],cats:[],domains:[]};
let raf=null,lastFrame=0,lastDraw=0,loadingLook=false,toastTimer=null;


function colorFor(name,index){return DOMAIN_COLORS[name]||FALLBACK_COLORS[index%FALLBACK_COLORS.length];}
function domainId(raw,index){return String(raw||`g-${index}`).replace(/^g-/,'');}
function makeStar(raw,domain,cat,si){
  const at=String(raw.at||'');
  return {
    id:String(raw.id||`${cat.key}:${si}`),
    title:String(raw.name||'（空）'),
    name:String(raw.name||'（空）'),
    source:String(raw.source||'—'),
    date:String(raw.date||'—'),
    at,
    weight:Number.isFinite(+raw.weight)?clamp(+raw.weight,0,1):0.5,
    rank:Number.isFinite(+raw.rank)?+raw.rank:si,
    theme:String(raw.theme||''),
    bucket:String(raw.bucket||''),
    note:String(raw.note||''),
    moons:(raw.moons||[]).map(String).filter(Boolean).slice(0,8),
    links:(raw.links||[]).map(String),
    cat,domain,
    visible:si<VISIBLE_PER_CAT,
    search:[raw.name,raw.source,raw.theme,raw.bucket,raw.note,...(raw.moons||[])].join(' ').toLowerCase(),
    baseA:0,orbit:0,speed:0,wobble:1,
  };
}
function prepareData(atlas){
  DATA=[];ALL_CATS=[];ALL_STARS=[];CAT_BY_KEY=Object.create(null);STAR_BY_ID=Object.create(null);CROSS=[];
  TOTAL=Number(atlas&&atlas.totals&&atlas.totals.records)||0;
  const galaxies=(atlas&&atlas.galaxies)||[];
  galaxies.forEach((g,gi)=>{
    const name=String(g.name||`域 ${gi+1}`);
    const d={
      id:domainId(g.id,gi),name,en:DOMAIN_META[name]||'DOMAIN',color:colorFor(name,gi),
      angle:-Math.PI/2+gi*TAU/Math.max(1,galaxies.length),blurb:DOMAIN_BLURB[name]||'',
      index:gi,categories:[],
    };
    d.categories=(g.planets||[]).map((p,pi)=>{
      const stars=(p.stars||[]).map((s,si)=>{
        const star=makeStar(s,d,null,si);
        ALL_STARS.push(star);
        STAR_BY_ID[star.id]=star;
        return star;
      });
      const c={
        id:String(p.id||`p-${gi}-${pi}`),key:`${d.id}:${p.id||pi}`,name:String(p.name||`大类 ${pi+1}`),
        count:Number(p.total||stars.length),desc:PLANET_BLURB[`${name}/${p.name}`]||`${name}里的一类记录。`,
        moon:[],domain:d,index:pi,stars,matchCount:0,
      };
      stars.forEach((s)=>s.cat=c);
      c.moon=Array.from(new Set(stars.flatMap((s)=>s.moons).filter(Boolean))).slice(0,2);
      ALL_CATS.push(c);CAT_BY_KEY[c.key]=c;
      return c;
    });
    DATA.push(d);
  });
  const byName=(n)=>ALL_CATS.find((c)=>c.name===n);
  CROSS=CROSS_NAMES.map(([a,b])=>[byName(a),byName(b)]).filter(([a,b])=>a&&b);
  if(!TOTAL)TOTAL=ALL_STARS.length;
}
function stats(){
  const records=TOTAL;
  const planets=DATA.reduce((n,d)=>n+d.categories.length,0);
  const stars=ALL_STARS.length;
  const diary=Number(state.data&&state.data.totals&&state.data.totals.diary)||0;
  const knowledge=Number(state.data&&state.data.totals&&state.data.totals.knowledge)||0;
  return {domains:DATA.length,planets,stars,records,diary,knowledge};
}


function visibleCap(){
  if(state.mapDensity==='light')return 5;
  if(state.mapDensity==='full')return VISIBLE_PER_CAT;
  return state.W<520?5:(state.W<700?7:VISIBLE_PER_CAT);
}
function computeLayout(){
  
  state.CX=state.W*.5;
  state.CY=state.H*.52+(state.W<760?4:0);
  let R=Math.min(278,state.H*.30,state.W*(state.W<520?.29:.34));
  R=Math.max(state.W<520?96:140,R);
  state.R=R;
  
  const cap=visibleCap();
  ALL_STARS.forEach((s)=>{s.visible=s.rank<cap;});
  DATA.forEach((d,i)=>{
    const a=d.angle;
    d.center={x:Math.cos(a)*R,y:Math.sin(a)*R*.73,z:(i%2?1:-1)*R*.14+Math.sin(i*1.8)*12};
    d.auraR=R*(d.categories.length>5?.40:.42);
    d.dust=Array.from({length:34},(_,k)=>{
      const da=(k/34)*TAU+i*.8;
      const rr=d.auraR*(.24+(k%7)*.105);
      return {x:d.center.x+Math.cos(da)*rr,y:d.center.y+Math.sin(da)*rr*.7,z:d.center.z+Math.sin(da*1.7)*rr*.28,s:.45+(k%4)*.18};
    });
    d.labelPos={
      x:d.center.x+Math.cos(a)*(d.auraR*.82+32),
      y:d.center.y+Math.sin(a)*.86*(d.auraR*.82+28),
      z:d.center.z,
    };
    d.categories.forEach((c,ci)=>{
      const count=Math.max(1,d.categories.length);
      const ring=R*(count>5?.225:.24);
      const ca=i*.32+(ci/count)*TAU+.42;
      c.center={x:d.center.x+Math.cos(ca)*ring,y:d.center.y+Math.sin(ca)*ring*.74,z:d.center.z+Math.sin(ci*1.7+i)*R*.10};
      c.sunR=R*.018;
      c.motes=Array.from({length:9},(_,k)=>{
        const ma=(k/9)*TAU+ci*.78+i*.31;
        const mr=R*(.044+(k%3)*.013);
        return {x:Math.cos(ma)*mr,y:Math.sin(ma)*mr*.76,z:Math.sin(ma*1.4)*mr*.35,s:.55+(k%3)*.2,phase:ma};
      });
      c.stars.forEach((s,si)=>{
        s.baseA=(si/Math.max(1,c.stars.length))*TAU+ci*.67+i*.25;
        s.orbit=R*.125+(si%3)*R*.008;
        s.speed=.00035+(si%4)*.00006;
        s.wobble=.7+(si%3)*.15;
      });
    });
  });
}
function project(p){
  const cy=Math.cos(state.rotY),sy=Math.sin(state.rotY);
  const x1=p.x*cy+p.z*sy,z1=-p.x*sy+p.z*cy;
  const cx=Math.cos(state.rotX),sx=Math.sin(state.rotX);
  const y1=p.y*cx-z1*sx,z2=p.y*sx+z1*cx;
  const focal=1450;
  const s=focal/(focal+z2)*state.zoom;
  return {x:state.CX+state.panX+x1*s,y:state.CY+state.panY+y1*s,s,d:clamp((z2+260)/520,0,1)};
}
function starWorld(star,cat){
  const a=star.baseA+state.time*star.speed;
  return {
    x:cat.center.x+Math.cos(a)*star.orbit,
    y:cat.center.y+Math.sin(a)*star.orbit*.78,
    z:cat.center.z+Math.sin(a*1.3+star.baseA)*star.orbit*.36,
  };
}
function domainAlpha(d){
  if(state.search)return d.matchCount?.92:.22;
  if(state.focusDomain)return state.focusDomain===d.id?1:.33;
  return 1;
}
function catAlpha(c){
  if(state.search)return c.matchCount?1:.28;
  return domainAlpha(c.domain);
}
function starAlpha(s){
  let a=domainAlpha(s.domain);
  if(state.search&&!s.matched)a*=.20;
  if(state.selection?.type==='star'&&state.selection.star!==s)a*=.78;
  return a;
}
function isActiveCat(c){
  return (state.selection?.type==='cat'&&state.selection.cat===c)||
    (state.selection?.type==='star'&&state.selection.star.cat===c)||
    (state.hover?.type==='cat'&&state.hover.cat===c)||
    (state.hover?.type==='star'&&state.hover.star.cat===c);
}


function makeSprite(hex,aura){
  const c=document.createElement('canvas');c.width=128;c.height=128;
  const g=c.getContext('2d');if(!g)return null;
  const rg=g.createRadialGradient(64,64,0,64,64,64);
  if(aura){
    rg.addColorStop(0,rgba(hex,.40));rg.addColorStop(.28,rgba(hex,.27));
    rg.addColorStop(.62,rgba(hex,.08));rg.addColorStop(1,rgba(hex,0));
  }else{
    rg.addColorStop(0,'rgba(255,255,255,.98)');rg.addColorStop(.12,rgba(hex,.92));
    rg.addColorStop(.32,rgba(hex,.46));rg.addColorStop(.68,rgba(hex,.10));rg.addColorStop(1,rgba(hex,0));
  }
  g.fillStyle=rg;g.fillRect(0,0,128,128);return c;
}
function buildSprites(){
  spriteCache=Object.create(null);
  DATA.forEach((d)=>{
    spriteCache[`${d.id}:aura`]=makeSprite(d.color,true);
    spriteCache[`${d.id}:glow`]=makeSprite(d.color,false);
  });
  spriteCache.white=makeSprite('#F7F3E8',false);
  spriteCache.gold=makeSprite('#F2C56B',false);
}
function drawSprite(key,x,y,r,alpha){
  const s=spriteCache[key];if(!s||r<=0)return;
  ctx.globalAlpha=clamp(alpha,0,1);
  ctx.drawImage(s,x-r,y-r,r*2,r*2);
  ctx.globalAlpha=1;
}
function mulberry32(a){
  return function(){
    a|=0;a=a+0x6D2B79F5|0;
    let t=Math.imul(a^a>>>15,1|a);
    t=t+Math.imul(t^t>>>7,61|t)^t;
    return((t^t>>>14)>>>0)/4294967296;
  };
}
function makeBackground(){
  if(!state.W||!state.H)return;
  bgCanvas=document.createElement('canvas');
  bgCanvas.width=Math.max(1,Math.round(state.W*state.DPR));
  bgCanvas.height=Math.max(1,Math.round(state.H*state.DPR));
  const g=bgCanvas.getContext('2d');if(!g)return;
  g.setTransform(state.DPR,0,0,state.DPR,0,0);
  g.fillStyle='#05080f';g.fillRect(0,0,state.W,state.H);
  let rg=g.createRadialGradient(state.W*.54,state.H*.42,0,state.W*.54,state.H*.42,Math.max(state.W,state.H)*.70);
  rg.addColorStop(0,'rgba(31,61,99,.20)');rg.addColorStop(.35,'rgba(17,32,58,.10)');rg.addColorStop(1,'rgba(3,6,12,0)');
  g.fillStyle=rg;g.fillRect(0,0,state.W,state.H);
  rg=g.createRadialGradient(state.W*.18,state.H*.78,0,state.W*.18,state.H*.78,Math.max(state.W,state.H)*.52);
  rg.addColorStop(0,'rgba(87,62,32,.12)');rg.addColorStop(1,'rgba(5,8,15,0)');
  g.fillStyle=rg;g.fillRect(0,0,state.W,state.H);
  g.save();g.translate(state.W*.5,state.H*.48);g.rotate(-.30);g.scale(1,.32);
  rg=g.createRadialGradient(0,0,0,0,0,Math.max(state.W*.54,300));
  rg.addColorStop(0,'rgba(113,151,197,.07)');rg.addColorStop(.44,'rgba(63,95,137,.045)');rg.addColorStop(1,'rgba(4,8,15,0)');
  g.fillStyle=rg;g.beginPath();g.arc(0,0,Math.max(state.W*.54,300),0,TAU);g.fill();g.restore();
  const rnd=mulberry32(20261122);
  for(let i=0;i<520;i++){
    const x=rnd()*state.W,y=rnd()*state.H,a=.16+rnd()*.58,s=.35+rnd()*1.15;
    g.fillStyle=`rgba(${190+Math.floor(rnd()*40)},${205+Math.floor(rnd()*35)},255,${a})`;
    g.fillRect(x,y,s,s);
  }
  for(let y=0;y<state.H;y+=4){
    g.fillStyle=`rgba(126,160,205,${.012+.006*Math.abs(Math.sin(y*.08))})`;
    g.fillRect(0,y,state.W,1);
  }
}


function render(){
  const canvas=$('#atlasCanvas');
  if(!canvas)return;
  if(!ctx)ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx)return;
  ctx.setTransform(state.DPR,0,0,state.DPR,0,0);
  ctx.imageSmoothingEnabled=true;
  ctx.clearRect(0,0,state.W,state.H);
  if(bgCanvas)ctx.drawImage(bgCanvas,0,0,state.W,state.H);
  hits={stars:[],cats:[],domains:[]};
  drawOrbitRings();
  drawDomainAuras();
  drawDomainLinks();
  drawCategoryLinks();
  drawCategories();
  drawStars();
  if(state.W>=480)drawCategoryLabels();
  drawSatellites();
  drawCenter();
  drawFlows();
  drawComet();
  if(state.W>=320)drawDomainLabels();
  drawHover();
}
function drawOrbitRings(){
  const c={x:state.CX+state.panX,y:state.CY+state.panY};
  const scale=state.R*state.zoom;
  ctx.save();ctx.translate(c.x,c.y);ctx.rotate(-.18+state.time*.00012);
  [.48,.66,.84].forEach((f,i)=>{
    ctx.beginPath();
    ctx.ellipse(0,0,scale*f*1.32,scale*f*.44,0,0,TAU);
    ctx.strokeStyle=rgba(i===1?'#f2c56b':'#9dbdff',.075);
    ctx.lineWidth=.8;
    ctx.setLineDash(i===1?[2,8]:[]);
    ctx.stroke();
  });
  ctx.setLineDash([]);ctx.restore();
}
function drawDomainAuras(){
  DATA.forEach((d)=>{
    const q=project(d.center);if(q.d>1.2)return;
    const dim=domainAlpha(d);
    const breathe=1+.018*Math.sin(state.time*.018+d.index*1.7);
    const ra=d.auraR*q.s*breathe;
    drawSprite(`${d.id}:aura`,q.x,q.y,ra*1.62,.52*dim);
    ctx.beginPath();ctx.arc(q.x,q.y,ra*.96,0,TAU);
    ctx.strokeStyle=rgba(d.color,.20*dim);ctx.lineWidth=.8;ctx.setLineDash([2,9]);ctx.stroke();ctx.setLineDash([]);
    if(d.dust){
      ctx.fillStyle=rgba(d.color,.30*dim);
      d.dust.forEach((p)=>{
        const qp=project(p);
        ctx.globalAlpha=(.55+.45*Math.sin(state.time*.01+p.s*9))*.45*dim;
        ctx.beginPath();ctx.arc(qp.x,qp.y,p.s*qp.s,0,TAU);ctx.fill();
      });
      ctx.globalAlpha=1;
    }
    for(let k=0;k<2;k++){
      const rr=ra*(.72+k*.16);
      const start=state.time*.0004+d.index*1.2+k*2.1;
      ctx.beginPath();ctx.arc(q.x,q.y,rr,start,start+1.15);
      ctx.strokeStyle=rgba(d.color,(.34-k*.1)*dim);ctx.lineWidth=k?.65:1;ctx.stroke();
    }
    hits.domains.push({type:'domain',domain:d,x:q.x,y:q.y,r:Math.max(18,ra*.90),w:Math.max(54,d.name.length*15+30),h:30});
  });
}
function drawDomainLinks(){
  const c={x:state.CX+state.panX,y:state.CY+state.panY};
  DATA.forEach((d)=>{
    const q=project(d.center);
    let alpha=.11*domainAlpha(d);
    if(state.focusDomain===d.id)alpha=.28;
    ctx.beginPath();ctx.moveTo(c.x,c.y);
    const mx=(c.x+q.x)/2+(q.y-c.y)*.16,my=(c.y+q.y)/2-(q.x-c.x)*.16;
    ctx.quadraticCurveTo(mx,my,q.x,q.y);
    ctx.strokeStyle=rgba(d.color,alpha);ctx.lineWidth=1;ctx.stroke();
  });
  CROSS.forEach(([ca,cb])=>{
    const pa=project(ca.center),pb=project(cb.center);
    const active=isActiveCat(ca)||isActiveCat(cb);
    ctx.beginPath();ctx.moveTo(pa.x,pa.y);
    const mx=(pa.x+pb.x)/2+(pb.y-pa.y)*.16,my=(pa.y+pb.y)/2-(pb.x-pa.x)*.16;
    ctx.quadraticCurveTo(mx,my,pb.x,pb.y);
    ctx.strokeStyle=rgba(active?'#f7f3e8':(ca.domain.color||'#9dbdff'),active?.56:.10);
    ctx.lineWidth=active?1.1:.8;ctx.stroke();
  });
}
function drawCategoryLinks(){
  DATA.forEach((d)=>{
    const dim=domainAlpha(d);
    ctx.beginPath();
    d.categories.forEach((c,i)=>{
      const q=project(c.center);
      if(i===0)ctx.moveTo(q.x,q.y);else ctx.lineTo(q.x,q.y);
    });
    ctx.closePath();ctx.strokeStyle=rgba(d.color,.15*dim);ctx.lineWidth=.8;ctx.stroke();
    if(d.categories.length>3){
      const dc=project(d.center);
      ctx.beginPath();
      d.categories.forEach((c)=>{
        const q=project(c.center);
        ctx.moveTo(dc.x,dc.y);ctx.lineTo(q.x,q.y);
      });
      ctx.strokeStyle=rgba(d.color,.055*dim);ctx.lineWidth=.65;ctx.stroke();
    }
  });
}
function drawCategories(){
  DATA.forEach((d)=>{
    d.categories.forEach((c,i)=>{
      const q=project(c.center);
      const alpha=catAlpha(c),active=isActiveCat(c);
      const pulse=1+.035*Math.sin(state.time*.024+i*1.9);
      const halo=state.R*.105*q.s*pulse;
      drawSprite(`${d.id}:glow`,q.x,q.y,halo*(active?1.55:1.18),alpha*(active?.95:.78));
      if(c.motes){
        ctx.fillStyle=rgba(d.color,alpha*.52);
        c.motes.forEach((m)=>{
          const ma=m.phase+state.time*.0009;
          const x=q.x+Math.cos(ma)*m.x*q.s*2.1;
          const y=q.y+Math.sin(ma)*m.y*q.s*1.55;
          ctx.globalAlpha=alpha*(.24+.26*Math.abs(Math.sin(ma*1.7)));
          ctx.beginPath();ctx.arc(x,y,Math.max(.45,m.s*q.s*.8),0,TAU);ctx.fill();
        });
        ctx.globalAlpha=1;
      }
      ctx.beginPath();ctx.arc(q.x,q.y,state.R*.078*q.s,0,TAU);
      ctx.strokeStyle=rgba(d.color,alpha*(active?.58:.24));ctx.lineWidth=active?1.2:.8;
      ctx.setLineDash([1,5]);ctx.stroke();ctx.setLineDash([]);
      ctx.beginPath();ctx.arc(q.x,q.y,Math.max(4,state.R*.030*q.s),0,TAU);
      ctx.strokeStyle=rgba(d.color,alpha*(active?.95:.62));ctx.lineWidth=active?1.5:1;ctx.stroke();
      ctx.beginPath();ctx.arc(q.x,q.y,Math.max(1.4,c.sunR*q.s*.68),0,TAU);
      ctx.fillStyle=active?'#FFF7E0':rgba('#f7f3e8',alpha*.9);ctx.fill();
      if(active){
        ctx.beginPath();ctx.arc(q.x,q.y,state.R*.078*q.s+4,0,TAU);
        ctx.strokeStyle=rgba(d.color,.7);ctx.lineWidth=1;ctx.stroke();
      }
      const dc=project(d.center);
      let vx=q.x-dc.x,vy=q.y-dc.y;const len=Math.hypot(vx,vy)||1;vx/=len;vy/=len;
      const lx=q.x+vx*38,ly=q.y+vy*31+9;
      hits.cats.push({type:'cat',cat:c,x:q.x,y:q.y,r:Math.max(12,state.R*.06*q.s),ax:lx,ay:ly,aw:Math.max(30,c.name.length*12),s:q.s});
    });
  });
}
function drawCategoryLabels(){
  hits.cats.forEach((h)=>{
    const c=h.cat,d=c.domain,alpha=catAlpha(c);
    if(alpha<.16)return;
    const active=isActiveCat(c);
    if(c.name===d.name&&!active&&!state.search)return;
    ctx.font=`500 ${Math.max(9.2,Math.min(12.8,10.4*(h.s||1)))}px "Avenir Next","PingFang SC","Microsoft YaHei","Noto Sans SC",system-ui,sans-serif`;
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=2.6;
    ctx.strokeStyle='rgba(5,8,15,.82)';ctx.strokeText(c.name,h.ax,h.ay);
    ctx.fillStyle=rgba(active?'#FFF7E0':d.color,alpha*(active?1:.82));ctx.fillText(c.name,h.ax,h.ay);
  });
}
function drawStars(){
  DATA.forEach((d)=>{
    d.categories.forEach((c)=>{
      c.stars.forEach((s)=>{
        const selected=state.selection?.type==='star'&&state.selection.star===s;
        const hovered=state.hover?.type==='star'&&state.hover.star===s;
        const searching=state.search&&s.matched;
        if(!s.visible&&!selected&&!hovered&&!searching)return;
        if(state.search&&!s.matched)return;
        const wp=starWorld(s,c),q=project(wp),alpha=starAlpha(s);
        if(alpha<=.08)return;
        const cp=project(c.center);
        ctx.beginPath();ctx.moveTo(cp.x,cp.y);
        const mx=(cp.x+q.x)/2+(q.y-cp.y)*.08,my=(cp.y+q.y)/2-(q.x-cp.x)*.08;
        ctx.quadraticCurveTo(mx,my,q.x,q.y);
        ctx.strokeStyle=rgba(d.color,.10*alpha);ctx.lineWidth=.55;ctx.stroke();
        const tw=.78+.22*Math.sin(state.time*.03+s.baseA*2.1+c.index);
        const glowR=Math.max(7,state.R*.044*q.s)*(selected||hovered?1.7:1);
        drawSprite(`${d.id}:glow`,q.x,q.y,glowR,alpha*tw*.94);
        ctx.globalAlpha=alpha*(.86+.14*tw);
        ctx.fillStyle=selected||hovered?'#FFF7E0':d.color;
        ctx.beginPath();ctx.arc(q.x,q.y,Math.max(1.5,2.5*q.s),0,TAU);ctx.fill();
        ctx.globalAlpha=alpha*(.62+.20*tw);ctx.fillStyle='#F7F3E8';
        ctx.beginPath();ctx.arc(q.x,q.y,Math.max(.7,1.0*q.s),0,TAU);ctx.fill();
        ctx.globalAlpha=1;
        if(selected||hovered){
          ctx.beginPath();ctx.arc(q.x,q.y,7*q.s+4,0,TAU);
          ctx.strokeStyle=rgba(d.color,.8);ctx.lineWidth=.9;ctx.stroke();
          ctx.beginPath();ctx.moveTo(q.x-9,q.y);ctx.lineTo(q.x+9,q.y);ctx.moveTo(q.x,q.y-9);ctx.lineTo(q.x,q.y+9);
          ctx.strokeStyle=rgba('#fff7e0',.55);ctx.lineWidth=.65;ctx.stroke();
        }
        if(state.search&&s.matched&&state.matches.length<=10&&state.W>=480){
          ctx.font=`400 ${Math.max(8,9*q.s)}px "Avenir Next","PingFang SC","Microsoft YaHei","Noto Sans SC",system-ui,sans-serif`;
          ctx.textAlign='center';ctx.textBaseline='top';ctx.fillStyle=rgba(d.color,.9);
          ctx.fillText(s.title,q.x,q.y+10);
        }
        hits.stars.push({type:'star',star:s,x:q.x,y:q.y,r:Math.max(7,state.R*.055*q.s)});
      });
    });
  });
}
function drawSatellites(){
  const target=state.hover?.type==='star'?state.hover.star:state.selection?.type==='star'?state.selection.star:null;
  if(!target)return;
  const q=project(starWorld(target,target.cat));
  const d=target.domain,count=Math.min(8,target.moons.length);
  if(!count)return;
  const base=q.s*14;
  for(let i=0;i<count;i++){
    const a=state.time*.025+i*TAU/count+target.baseA;
    const spread=base*(1+(i%3)*.22);
    const x=q.x+Math.cos(a)*spread,y=q.y+Math.sin(a)*spread*.62;
    ctx.beginPath();ctx.arc(x,y,1.2*q.s+.7,0,TAU);
    ctx.fillStyle=i%2?rgba(d.color,.85):'rgba(255,247,224,.85)';ctx.fill();
  }
}
function drawCenter(){
  const c={x:state.CX+state.panX,y:state.CY+state.panY};
  const breathe=1+.035*Math.sin(state.time*.021);
  drawSprite('white',c.x,c.y,(state.R*.30)*state.zoom*breathe,.20);
  drawSprite('gold',c.x,c.y,(state.R*.46)*state.zoom*breathe,.22);
  ctx.beginPath();ctx.arc(c.x,c.y,state.R*.115*state.zoom,0,TAU);
  ctx.strokeStyle='rgba(242,197,107,.22)';ctx.lineWidth=.9;ctx.stroke();
  ctx.beginPath();ctx.arc(c.x,c.y,state.R*.155*state.zoom,0,TAU);
  ctx.strokeStyle='rgba(157,189,255,.10)';ctx.setLineDash([1,7]);ctx.stroke();ctx.setLineDash([]);
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle='rgba(255,247,224,.88)';
  ctx.font=`500 ${Math.max(14,state.R*.082)}px "Iowan Old Style","Palatino Linotype","Noto Serif SC","Songti SC",Georgia,serif`;
  ctx.fillText(fmt(TOTAL),c.x,c.y-3);
  ctx.fillStyle='rgba(145,160,187,.8)';
  ctx.font=`400 ${Math.max(7,state.R*.032)}px "SFMono-Regular","Cascadia Code","JetBrains Mono",Consolas,monospace`;
  ctx.fillText('LOCAL MEMORY',c.x,c.y+17);
  ctx.save();ctx.translate(c.x,c.y);ctx.rotate(state.time*.0016);
  for(let i=0;i<8;i++){
    const a=i/8*TAU,r0=state.R*.18*state.zoom,r1=state.R*(i%2?.205:.225)*state.zoom;
    ctx.beginPath();ctx.moveTo(Math.cos(a)*r0,Math.sin(a)*r0);ctx.lineTo(Math.cos(a)*r1,Math.sin(a)*r1);
    ctx.strokeStyle='rgba(242,197,107,.18)';ctx.lineWidth=.65;ctx.stroke();
  }
  ctx.restore();
  const pulse=(state.time%360)/360;
  if(pulse<.72){
    const k=pulse/.72;
    ctx.beginPath();ctx.arc(c.x,c.y,state.R*(.20+.36*k)*state.zoom,0,TAU);
    ctx.strokeStyle=`rgba(242,197,107,${(1-k)*.12})`;ctx.lineWidth=.8;ctx.stroke();
  }
}
function drawDomainLabels(){
  DATA.forEach((d)=>{
    const q=project(d.labelPos),alpha=domainAlpha(d),focused=state.focusDomain===d.id;
    const labelX=clamp(q.x,36,state.W-36);
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font=`500 ${Math.max(13,14.2*q.s)}px "Avenir Next","PingFang SC","Microsoft YaHei","Noto Sans SC",system-ui,sans-serif`;
    ctx.lineWidth=3;ctx.strokeStyle='rgba(5,8,15,.7)';ctx.strokeText(d.name,labelX,q.y);
    ctx.fillStyle=rgba(focused?'#FFF7E0':d.color,alpha*.98);ctx.fillText(d.name,labelX,q.y);
    ctx.font=`400 ${Math.max(6.5,7*q.s)}px "SFMono-Regular","Cascadia Code","JetBrains Mono",Consolas,monospace`;
    ctx.fillStyle=rgba(d.color,alpha*.52);ctx.fillText(d.en,labelX,q.y+15*q.s);
    const tw=Math.max(58,d.name.length*15+40);
    hits.domains.push({type:'domain',domain:d,x:labelX,y:q.y+4,w:tw,h:30});
  });
}
function drawFlows(){
  const targetCat=state.hover?.type==='cat'?state.hover.cat:
    state.selection?.type==='cat'?state.selection.cat:
      state.selection?.type==='star'?state.selection.star.cat:null;
  const c={x:state.CX+state.panX,y:state.CY+state.panY};
  if(!targetCat){
    DATA.forEach((d)=>{
      const q=project(d.center);
      for(let j=0;j<2;j++){
        const k=(state.time*.0055+d.index*.23+j*.5)%1;
        const x=lerp(c.x,q.x,k)+Math.sin(k*Math.PI)*(q.y-c.y)*.12;
        const y=lerp(c.y,q.y,k)-Math.sin(k*Math.PI)*(q.x-c.x)*.12;
        ctx.beginPath();ctx.arc(x,y,1.45,0,TAU);
        ctx.fillStyle=rgba(d.color,Math.sin(k*Math.PI)*.56);ctx.fill();
      }
    });
    return;
  }
  const d=targetCat.domain,q=project(targetCat.center);
  const t=(state.time*.014)%1;
  for(let i=0;i<2;i++){
    const k=(t+i*.5)%1;
    const x=lerp(c.x,q.x,k)+Math.sin(k*Math.PI)*(q.y-c.y)*.08;
    const y=lerp(c.y,q.y,k)-Math.sin(k*Math.PI)*(q.x-c.x)*.08;
    ctx.beginPath();ctx.arc(x,y,1.2,0,TAU);
    ctx.fillStyle=rgba(d.color,Math.sin(k*Math.PI)*.9);ctx.fill();
  }
}
function drawComet(){
  if(!state.mapMotion||!state.comet)return;
  const k=(state.time-state.comet.at)/state.comet.dur;
  if(k<0||k>1)return;
  const x=lerp(state.W*.66,state.W*.24,k),y=lerp(state.H*.06,state.H*.70,k);
  const ang=Math.atan2(state.H*.64,-state.W*.42);
  ctx.save();ctx.translate(x,y);ctx.rotate(ang);
  ctx.beginPath();ctx.moveTo(-116,0);ctx.lineTo(14,0);
  ctx.strokeStyle=`rgba(210,228,255,${Math.sin(k*Math.PI)*.72})`;ctx.lineWidth=1.25;ctx.stroke();
  ctx.beginPath();ctx.arc(14,0,3.0,0,TAU);
  ctx.fillStyle=`rgba(255,247,224,${Math.sin(k*Math.PI)*.98})`;ctx.fill();ctx.restore();
  drawSprite('white',x,y,26,.22*Math.sin(k*Math.PI));
}
function drawHover(){
  const hit=state.hover;if(!hit)return;
  if(hit.type==='cat'){
    const q=project(hit.cat.center);
    ctx.beginPath();ctx.arc(q.x,q.y,state.R*.083*q.s+8,0,TAU);
    ctx.strokeStyle=rgba(hit.cat.domain.color,.5);ctx.lineWidth=1;ctx.setLineDash([2,4]);ctx.stroke();ctx.setLineDash([]);
  }
}


function hitAt(x,y){
  let best=null,dist=Infinity;
  for(const h of hits.stars){
    const d=Math.hypot(x-h.x,y-h.y)/h.r;
    if(d<1&&d<dist){best=h;dist=d;}
  }
  if(!best){
    for(const h of hits.cats){
      const d=Math.hypot(x-h.x,y-h.y)/h.r;
      const labelHit=Math.abs(x-h.ax)<h.aw/2&&Math.abs(y-h.ay)<11;
      if((d<1||labelHit)&&d<dist){best=h;dist=d;}
    }
  }
  if(!best){
    for(const h of hits.domains){
      const circle=Math.hypot(x-h.x,y-h.y)/h.r;
      const label=Math.abs(x-h.x)<h.w/2&&Math.abs(y-h.y)<h.h/2;
      if(circle<1||label){best=h;break;}
    }
  }
  return best;
}
function hoverKey(hit){
  if(!hit)return '';
  return `${hit.type}:${hit.star?.id||hit.cat?.key||hit.domain?.id||''}`;
}
function setHover(hit){
  if(hoverKey(state.hover)===hoverKey(hit)){
    if(hit)positionChip();
    return;
  }
  state.hover=hit;
  if(!hit)hideChip();else showChip(hit);
  render();
}
function positionChip(){
  if(!state.hover)return;
  const chip=$('#hoverChip');if(!chip)return;
  const {clientX,clientY}=state.pointer||{clientX:state.W/2,clientY:state.H/2};
  chip.style.left=`${clamp(clientX+16,12,window.innerWidth-266)}px`;
  chip.style.top=`${clamp(clientY+18,12,window.innerHeight-90)}px`;
}
function showChip(hit){
  const chip=$('#hoverChip');if(!chip)return;
  if(hit.type==='star')chip.innerHTML=`<b>${esc(hit.star.title)}</b><span>${esc(hit.star.domain.name)} · ${esc(hit.star.cat.name)} · ${esc(hit.star.date)}</span>`;
  else if(hit.type==='cat')chip.innerHTML=`<b>${esc(hit.cat.name)}</b><span>${esc(hit.cat.domain.name)} · ${fmt(hit.cat.count)} 条记录 · 点击查看</span>`;
  else chip.innerHTML=`<b>${esc(hit.domain.name)}</b><span>${hit.domain.categories.length} 类 · 点击聚焦星域</span>`;
  chip.classList.add('show');positionChip();
}
function hideChip(){const chip=$('#hoverChip');if(chip)chip.classList.remove('show');}
function ensureSelectionVisible(){
  const sel=state.selection;if(!sel)return;
  const hit=sel.type==='star'?hits.stars.find((h)=>h.star===sel.star):
    sel.type==='cat'?hits.cats.find((h)=>h.cat===sel.cat):null;
  if(!hit)return;
  const safeL=24,safeR=24;
  const safeT=120,safeB=state.H-88;
  let dx=0,dy=0;
  if(hit.x<safeL)dx=safeL-hit.x;else if(hit.x>state.W-safeR)dx=state.W-safeR-hit.x;
  if(hit.y<safeT)dy=safeT-hit.y;else if(hit.y>safeB)dy=safeB-hit.y;
  if(dx||dy){state.panX+=dx;state.panY+=dy;render();}
}
function selectStar(star){
  if(!star)return;
  star.visible=true;
  state.selection={type:'star',star};
  state.focusDomain=star.domain.id;state.hover=null;hideChip();
  renderDetail();renderRail();syncMotion();ensureSelectionVisible();
}
function selectCategory(cat){
  if(!cat)return;
  state.selection={type:'cat',cat};
  state.focusDomain=cat.domain.id;state.hover=null;hideChip();
  renderDetail();renderRail();syncMotion();ensureSelectionVisible();
}
function selectDomain(domain){
  if(!domain)return;
  state.selection={type:'domain',domain};
  state.focusDomain=domain.id;state.hover=null;hideChip();
  renderDetail();renderRail();syncMotion();
}
function clearSelection(){
  state.selection=null;state.focusDomain=null;state.hover=null;hideChip();
  renderDetail();renderRail();syncMotion();
}


function detailKicker(html){const el=$('#detailKicker');if(el)el.innerHTML=html;}
function detailTitle(text){const el=$('#detailTitle');if(el)el.textContent=text;}
function detailMeta(html){const el=$('#detailMeta');if(el)el.innerHTML=html;}
function detailBody(html){const el=$('#detailBody');if(el)el.innerHTML=html;}
function domainDot(d){return `<i style="--d:${d.color};background:${d.color}"></i>`;}
function statLine(v,label){return `<div class="detail-stat"><b>${esc(String(v))}</b><span>${esc(label)}</span></div>`;}
function satCell(label,value){return `<div class="sat-cell"><span>${esc(label)}</span><b>${esc(value)}</b></div>`;}
function satelliteCells(s){
  return [['来源',s.source],['日期',s.date],['主题',s.theme],['时段',s.bucket],['关联',s.links.length?`${s.links.length} 条`:'']]
    .filter(([,v])=>v&&String(v).trim());
}
function domainRows(){
  return DATA.map((d)=>`<button class="detail-row" data-domain="${esc(d.id)}"><i style="--d:${d.color};background:${d.color}"></i><span>${esc(d.name)}</span><em>${d.categories.length} 类</em></button>`).join('');
}
function starRows(cat,limit){
  const shown=cat.stars.filter((s)=>s.visible).slice(0,limit||12);
  return shown.map((s)=>`<button class="detail-row" data-star="${esc(s.id)}"><span>${esc(s.title)}</span><em>${esc((s.date||s.source).slice(5))}</em></button>`).join('')||'<p class="detail-empty">这一类暂时没有可展开的记录。</p>';
}
function starBody(s){
  if(s.note)return s.note;
  const bits=[];
  if(s.theme)bits.push(`主题 · ${s.theme}`);
  if(s.bucket)bits.push(`时间 · ${s.bucket}`);
  if(bits.length)return bits.join('；');
  return '这条记录只保留了标题与元信息；全文仍在 persona.db 里。';
}
function renderDetail(){
  const sel=state.selection;
  if(sel?.type==='star'){
    const s=sel.star,c=s.cat,d=s.domain;
    detailKicker(`${domainDot(d)}${esc(d.name)} · ${esc(c.name)}`);
    detailTitle(s.title);
    detailMeta(`<b>${esc(s.id)}</b><span>${esc(s.date)}</span><span>${esc(s.source)}</span><span>${s.moons.length} 项细节</span>`);
    const related=c.stars.filter((x)=>x!==s).slice(0,4);
    detailBody(`
      <div class="detail-quote" style="--d:${d.color}">${esc(starBody(s))}</div>
      <div class="detail-rule"></div>
      <div class="detail-label">卫星 · 细节 <em>${s.moons.length} 项</em></div>
      <div class="sat-grid">${satelliteCells(s).map(([label,value])=>satCell(label,value)).join('')}</div>
      <div class="chips">${s.moons.length?s.moons.map((m)=>`<span class="chip">${esc(m)}</span>`).join(''):'<span class="chip">没有额外细节</span>'}</div>
      <div class="weight-row">重量<span class="weight" style="--w:${s.weight.toFixed(2)};--d:${d.color}"><i></i></span><em>${Math.round(s.weight*100)}%</em></div>
      <div class="detail-rule"></div>
      <div class="detail-label">同一条线索之上</div>
      <div class="detail-list">${related.map((x)=>`<button class="detail-row" data-star="${esc(x.id)}"><span>${esc(x.title)}</span><em>${esc((x.date||x.source).slice(5))}</em></button>`).join('')}</div>
      <button class="detail-back" data-cat="${esc(c.key)}">← 返回 ${esc(c.name)}</button>`);
    return;
  }
  if(sel?.type==='cat'){
    const c=sel.cat,d=c.domain;
    detailKicker(`${domainDot(d)}${esc(d.name)} · 大类`);
    detailTitle(c.name);
    detailMeta(`<b>${fmt(c.count)} 条</b><span>可见 ${c.stars.filter((s)=>s.visible).length} 颗</span>`);
    const shown=c.stars.filter((s)=>s.visible).length;
    const rest=Math.max(0,c.stars.length-shown);
    detailBody(`
      <div class="detail-quote" style="--d:${d.color}">${esc(c.desc)}</div>
      <div class="detail-rule"></div>
      <div class="detail-label">围绕它的星球</div>
      <div class="detail-list">${starRows(c,14)}</div>
      ${rest?`<p class="detail-hint">还有 ${rest} 颗已折叠在索引里；搜索或打开目录可继续看。</p>`:''}
      <button class="detail-back" data-domain="${esc(d.id)}">← 返回 ${esc(d.name)}</button>`);
    return;
  }
  if(sel?.type==='domain'){
    const d=sel.domain;
    detailKicker(`${domainDot(d)}数据域`);
    detailTitle(d.name);
    detailMeta(`<b>${d.categories.length} 类</b><span>${esc(d.en)}</span>`);
    detailBody(`
      <div class="detail-quote" style="--d:${d.color}">${esc(d.blurb)}</div>
      <div class="detail-rule"></div>
      <div class="detail-label">这一域里的恒星</div>
      <div class="detail-list">${d.categories.map((c)=>`<button class="detail-row" data-cat="${esc(c.key)}"><i style="--d:${d.color};background:${d.color}"></i><span>${esc(c.name)}</span><em>${fmt(c.count)}</em></button>`).join('')}</div>`);
    return;
  }
  if(state.search){
    detailKicker('检索 · QUERY');
    detailTitle(`搜索 · ${state.matches.length} 条`);
    detailMeta(`<span>${esc(state.search)}</span><span>按名称、来源与细节查找</span>`);
    if(!state.matches.length){detailBody('<p class="detail-empty">没有匹配的记录。换一个词，或清空搜索回到星域。</p>');return;}
    detailBody(`<div class="detail-list">${state.matches.slice(0,30).map((s)=>`<button class="detail-row" data-star="${esc(s.id)}"><span>${esc(s.title)}</span><em>${esc(s.domain.name)} / ${esc(s.cat.name)}</em></button>`).join('')}</div>${state.matches.length>30?`<p class="detail-hint">还有 ${state.matches.length-30} 条，目录里可继续看。</p>`:''}`);
    return;
  }
  const st=stats();
  detailKicker('LOCAL LIBRARY · 只读');
  detailTitle('记忆总量');
  detailMeta(`<span>${st.domains} 个数据域</span><span>${st.planets} 个大类</span>`);
  detailBody(`
    <div class="detail-stats">${statLine(st.records.toLocaleString('zh-CN'),'记录')}${statLine(st.stars,'星点')}</div>
    <p class="detail-copy">每颗小星是一条具体内容。悬停会亮起线索，点击展开它的来源、日期、重量与卫星。</p>
    <div class="detail-list">${domainRows()}</div>
    <div class="idle-legend"><span><i></i>星系 = 数据域</span><span><i></i>恒星 = 大类</span><span><i></i>星球 = 内容</span><span><i></i>卫星 = 细节</span></div>`);
}


function renderRail(){
  const list=$('#railList');if(!list)return;
  list.innerHTML=DATA.map((d)=>{
    const active=state.focusDomain===d.id;
    return `<button class="domain-row${active?' active':''}" data-domain="${esc(d.id)}" aria-pressed="${active?'true':'false'}" style="--d:${d.color}"><i class="dot"></i><span class="name"><b>${esc(d.name)}</b><small>${esc(d.en)}</small></span><span class="count">${d.categories.length}类</span></button>`;
  }).join('')||'<p class="rail-empty">还没有数据域</p>';
  const all=$('#railAll');
  if(all){all.classList.toggle('active',!state.focusDomain);all.setAttribute('aria-pressed',String(!state.focusDomain));}
  const count=$('#domainCount');if(count)count.textContent=`${String(DATA.length).padStart(2,'0')} DOMAINS`;
  const hud=$('#mapHud');
  if(hud){
    const st=stats();
    if(state.error)hud.textContent='读取失败';
    else if(state.search)hud.textContent=`搜索 ${state.matches.length} 条`;
    else hud.textContent=`${st.records.toLocaleString('zh-CN')} 条 · ${st.domains} 域 · ${st.planets} 类`;
  }
  const rs=$('#renderState');
  if(rs)rs.textContent=state.error?'本地库读取失败':`persona.db · ${state.data?stats().records.toLocaleString('zh-CN')+' 条':'等待取数'}`;
}
function renderOverview(){
  const wrap=$('#overviewStats');
  if(wrap){
    const st=stats();
    wrap.innerHTML=[
      ['记录总数',st.records.toLocaleString('zh-CN'),'persona.db 只读'],
      ['数据域',st.domains,'人格 / 记忆 / 念头 / 关系 / 学问'],
      ['大类',st.planets,'细环亮心的恒星'],
      ['内容星点',st.stars,'参与绘制的记录'],
      ['日记',st.diary,'每日成篇'],
      ['学问',st.knowledge,'蒸馏后的理解'],
    ].map(([k,v,d])=>`<div class="stat-card"><div class="k">${esc(k)}</div><div class="v${k==='记录总数'?' hot':''}">${esc(String(v))}</div><div class="d">${esc(d)}</div></div>`).join('');
  }
  const st=stats();
  const totals=(state.data&&state.data.totals)||{};
  const mix=$('#overviewMix');
  if(mix){
    let rows=MIX_META.map(([key,label,token])=>({label,count:Number(totals[key])||0,token})).filter((row)=>row.count>0);
    if(!rows.length){
      rows=DATA.map((d)=>({label:d.name,count:d.categories.reduce((m,p)=>m+(Number(p.count)||p.stars.length),0),token:d.color}));
    }
    rows=rows.slice().sort((a,b)=>b.count-a.count);
    const top=rows.slice(0,7);
    const rest=rows.slice(7).reduce((m,row)=>m+row.count,0);
    if(rest>0)top.push({label:'其他',count:rest,token:'var(--text-3)'});
    const mixTotal=top.reduce((n,row)=>n+row.count,0);
    const max=Math.max(1,...top.map((row)=>row.count));
    mix.innerHTML=`<div class="ov-head"><h3>内容构成</h3><span class="ov-sub">${fmt(mixTotal)} 条 · 按来源</span></div><div class="ov-mix-list">${
      top.length?top.map((row)=>`<div class="ov-mix-row"><i class="ov-mix-dot" style="background:${row.token}"></i><span class="ov-mix-name">${esc(row.label)}</span><span class="ov-mix-bar"><i style="width:${Math.max(2,Math.round(row.count/max*100))}%;background:${row.token}"></i></span><em class="ov-mix-count">${fmt(row.count)}</em></div>`).join('')
        :'<p class="detail-empty">本地库还没有可统计的记录。</p>'
    }</div>`;
  }
  const health=$('#overviewHealth');
  if(health){
    const snapshot=formatStamp(state.generatedAt);
    health.innerHTML=`<div class="ov-head"><h3>读取状态</h3><span class="ov-sub">READ ONLY</span></div><div class="ov-health-list">
      <div class="ov-health-row"><span>快照</span><em>${esc(snapshot)}</em></div>
      <div class="ov-health-row"><span>数据源</span><em>persona.db · 只读</em></div>
      <div class="ov-health-row"><span>覆盖</span><em>${st.domains} 域 · ${st.planets} 类</em></div>
      <div class="ov-health-row"><span>画布星点</span><em>${fmt(st.stars)} 颗</em></div>
      <div class="ov-health-row"><span>全库记录</span><em>${fmt(st.records)} 条</em></div>
      <div class="ov-health-row"><span>状态</span><em class="ov-health-state${state.error?' bad':''}"><i></i>${state.error?'读取失败':'读取正常'}</em></div>
    </div>`;
  }
  const domains=$('#overviewDomains');
  if(domains){
    const domainSum=DATA.reduce((n,d)=>n+d.categories.reduce((m,p)=>m+(Number(p.count)||p.stars.length),0),0);
    domains.innerHTML=DATA.map((d)=>{
      const total=d.categories.reduce((m,p)=>m+(Number(p.count)||p.stars.length),0);
      const top=d.categories.slice().sort((a,b)=>(Number(b.count)||b.stars.length)-(Number(a.count)||a.stars.length)).slice(0,3);
      const max=Math.max(1,...top.map((c)=>Number(c.count)||c.stars.length));
      const share=domainSum?Math.round(total/domainSum*1000)/10:0;
      return `<button class="overview-domain" data-overview-domain="${esc(d.id)}"><div class="ov-domain-head"><i style="background:${d.color}"></i><b>${esc(d.name)}</b><em style="color:${d.color}">${fmt(total)} 条</em></div><div class="ov-domain-meta">${d.categories.length} 大类 · 占域统计 ${share}%</div><div class="ov-domain-cats">${top.map((c)=>{const n=Number(c.count)||c.stars.length;return `<div class="ov-domain-cat"><span>${esc(c.name)}</span><u><i style="width:${Math.max(2,Math.round(n/max*100))}%;background:${d.color}"></i></u><em>${fmt(n)}</em></div>`;}).join('')}</div></button>`;
    }).join('')||'<p class="detail-empty">本地库还没有可画的数据域。</p>';
  }
  const recent=$('#overviewRecent');
  if(recent){
    const rows=ALL_STARS.slice().sort((a,b)=>(b.at||'').localeCompare(a.at||'')).slice(0,8);
    recent.innerHTML=`<div class="ov-head"><h3>最近记录</h3><span class="ov-sub">${rows.length} 条 · 倒序</span></div>${rows.length?`<div class="recent-list">${rows.map((s)=>`<button class="detail-row star-row" data-overview-star="${esc(s.id)}"><span>${esc(s.title)}</span><em>${esc(s.domain.name)} · ${esc(s.date||s.source)}</em></button>`).join('')}</div>`:'<p class="detail-empty">还没有记录。</p>'}`;
  }
  const empty=$('#emptyState');
  if(empty)empty.classList.toggle('show',!DATA.length);
  const hint=$('#emptyHint');
  if(hint)hint.textContent=state.error?'本地库读取失败，稍后再试。':'固定记忆、事件、日记、念头、学问出现后，会在这里长成星域；空域不会占位。';
}
function formatStamp(raw){
  const d=new Date(raw);
  if(!Number.isFinite(d.getTime()))return '—';
  return `${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
}
function renderIndex(){
  const body=$('#indexBody');if(!body)return;
  const q=state.search.toLowerCase();
  const rows=[];
  DATA.forEach((d)=>{
    const cats=d.categories;
    if(!cats.length)return;
    const opened=q?cats.filter((c)=>c.matchCount).length:cats.length;
    rows.push(`<section class="index-group" style="--d:${d.color}"><div class="index-group-head"><i></i>${esc(d.name)} / ${esc(d.en)}${q?`<small>${opened} 类命中</small>`:''}</div>${
      cats.map((c)=>{
        const hitStars=q?c.stars.filter((s)=>s.matched):[];
        return `<button class="index-cat${q&&c.matchCount?' matched':''}" data-cat="${esc(c.key)}" style="--d:${d.color}"><b>${esc(c.name)}</b><span><small>${fmt(c.count)}</small> <em>→</em></span></button>`+
          (hitStars.length?hitStars.slice(0,2).map((s)=>`<button class="index-star" data-star="${esc(s.id)}"><span>${esc(s.title)}</span><em>${esc((s.date||s.source).slice(5))}</em></button>`).join(''):'');
      }).join('')}</section>`);
  });
  body.innerHTML=rows.length?rows.join(''):'<div class="index-empty">没有可索引的数据。</div>';
}
function openIndex(){
  const drawer=$('#indexDrawer');if(!drawer)return;
  renderIndex();drawer.classList.add('open');drawer.setAttribute('aria-hidden','false');
  const scrim=$('#atlasScrim');if(scrim)scrim.classList.add('open');
}
function closeIndex(){
  const drawer=$('#indexDrawer');if(!drawer)return;
  drawer.classList.remove('open');drawer.setAttribute('aria-hidden','true');
  const scrim=$('#atlasScrim');if(scrim)scrim.classList.remove('open');
}


function setSearch(value){
  state.search=String(value||'').trim();
  const needle=state.search.toLowerCase();
  if(state.search&&state.selection){state.selection=null;state.focusDomain=null;state.hover=null;hideChip();}
  state.matches=needle?ALL_STARS.filter((s)=>s.search.includes(needle)):[];
  ALL_STARS.forEach((s)=>{s.matched=!needle||s.search.includes(needle);});
  DATA.forEach((d)=>{d.matchCount=needle?state.matches.filter((s)=>s.domain===d).length:0;});
  ALL_CATS.forEach((c)=>{c.matchCount=needle?c.stars.filter((s)=>s.matched).length:0;});
  const count=$('#searchCount');
  if(count){count.textContent=needle?String(state.matches.length):'';count.classList.toggle('show',!!needle);}
  renderDetail();renderRail();syncMotion();
}


function shouldAnimate(){
  return state.mapMotion&&state.auto&&!state.reduced&&state.tab==='map'&&!document.hidden&&DATA.length>0;
}
function tick(ts){
  if(!shouldAnimate()){raf=null;return;}
  raf=requestAnimationFrame(tick);
  if(!lastFrame)lastFrame=ts;
  const dt=clamp((ts-lastFrame)/16.667,.4,2.2);lastFrame=ts;
  state.time+=dt;state.rotY+=state.spinSpeed*dt;
  if(state.time>state.nextComet){
    state.comet={at:state.time,dur:110};state.nextComet=state.time+120+Math.random()*80;
  }
  if(!lastDraw)lastDraw=ts;
  if(ts-lastDraw>=state.frameMs){
    lastDraw=ts;
    const started=performance.now();render();
    const cost=performance.now()-started;
    state.renderCost=state.renderCost*.78+cost*.22;
    state.frameMs=state.renderCost>14?50:state.renderCost>9.5?42:33;
  }
}
function syncMotion(){
  if(state.tab==='map'&&state.W){
    computeLayout();
    render();
  }
  if(shouldAnimate()){
    if(raf===null){lastFrame=0;lastDraw=0;raf=requestAnimationFrame(tick);}
  }else if(raf!==null){cancelAnimationFrame(raf);raf=null;}
  const auto=$('#autoToggle');
  if(auto){auto.classList.toggle('on',state.auto);auto.setAttribute('aria-pressed',String(state.auto));auto.title=state.auto?'自动漫游：悬停或选中时仍保持低速呼吸':'自动漫游已暂停';}
  const mode=$('#modeText');
  if(mode){
    if(!state.mapMotion)mode.textContent='MOTION OFF';
    else if(!state.auto)mode.textContent='STATIC';
    else if(state.search)mode.textContent='SEARCH';
    else if(state.reduced)mode.textContent='REDUCED';
    else mode.textContent='AUTO · ≤30 FPS';
  }
  const live=$('#liveText');
  if(live)live.textContent=document.hidden?'HIDDEN':(shouldAnimate()?'LIVE':'HOLD');
}


function applyZoom(z,px,py){
  const old=state.zoom||1,next=clamp(z,ZOOM_MIN,ZOOM_MAX);
  if(Number.isFinite(px)&&Number.isFinite(py)){
    state.panX=px-state.CX-(px-state.CX-state.panX)*next/old;
    state.panY=py-state.CY-(py-state.CY-state.panY)*next/old;
  }
  state.zoom=next;
  const label=$('#zoomText');if(label)label.textContent=`${Math.round(next*100)}%`;
  syncMotion();
}
function resetView(){
  state.zoom=state.mapZoom;state.panX=0;state.panY=0;state.rotY=-.14;state.rotX=-.10;
  const label=$('#zoomText');if(label)label.textContent=`${Math.round(state.zoom*100)}%`;
  syncMotion();
}
function canvasPoint(e){
  const canvas=$('#atlasCanvas');
  const r=canvas&&canvas.getBoundingClientRect?canvas.getBoundingClientRect():{left:0,top:0};
  return {x:e.clientX-(r.left||0),y:e.clientY-(r.top||0)};
}
function resizeCanvas(){
  
  
  const canvas=$('#atlasCanvas');
  const host=$('#sky');
  const rect=canvas&&canvas.getBoundingClientRect?canvas.getBoundingClientRect():
    (host&&host.getBoundingClientRect?host.getBoundingClientRect():{width:900,height:600});
  state.W=Math.max(320,Math.round(rect.width||900));
  state.H=Math.max(320,Math.round(rect.height||600));
  state.DPR=Math.min(1.5,window.devicePixelRatio||1);
  if(canvas){
    canvas.width=Math.max(1,Math.round(state.W*state.DPR));
    canvas.height=Math.max(1,Math.round(state.H*state.DPR));
    ctx=canvas.getContext('2d',{alpha:false});
    if(ctx)ctx.setTransform(state.DPR,0,0,state.DPR,0,0);
  }
  const label=$('#zoomText');if(label)label.textContent=`${Math.round(state.zoom*100)}%`;
  computeLayout();makeBackground();buildSprites();render();
}


async function loadAtlasData(){
  const hud=$('#mapHud');if(hud)hud.textContent='读取本地库…';
  try{
    const res=await fetch(API+'/atlas/data',{credentials:'same-origin'});
    const raw=await res.json();
    const atlas=raw&&raw.atlas?raw.atlas:raw;
    
    
    
    if((raw&&raw.warming)||(atlas&&atlas.warming)){
      state.warmTries=(state.warmTries||0)+1;
      if(hud)hud.textContent='正在整理本地库…';
      if(state.warmTries<=3){
        const wait=Number(raw&&raw.retryAfterMs)||600;
        setTimeout(()=>{void loadAtlasData();},state.warmTries===1?wait:wait*2);
      }
      return;
    }
    state.warmTries=0;
    if(!atlas||!Array.isArray(atlas.galaxies))throw new Error('atlas payload missing galaxies');
    state.data=atlas;state.generatedAt=String(atlas.generatedAt||'');
    prepareData(atlas);
    state.error='';state.loadedAt=Date.now();
    state.selection=null;state.focusDomain=null;state.hover=null;state.matches=[];
    const search=$('#searchInput');if(search)search.value='';
    const count=$('#searchCount');if(count){count.textContent='';count.classList.remove('show');}
    renderOverview();renderRail();renderDetail();
    state.time=0;
    if(!state.reduced){state.comet={at:0,dur:110};state.nextComet=130;}
    resizeCanvas();syncMotion();
  }catch(err){
    state.data=null;state.error=err&&err.message?err.message:'load failed';
    DATA=[];ALL_CATS=[];ALL_STARS=[];CAT_BY_KEY=Object.create(null);STAR_BY_ID=Object.create(null);TOTAL=0;
    state.selection=null;state.focusDomain=null;state.hover=null;state.matches=[];
    renderOverview();renderRail();renderDetail();
    const empty=$('#emptyState');if(empty)empty.classList.add('show');
    const hint=$('#emptyHint');if(hint)hint.textContent='本地库读取失败，稍后再试。';
    computeLayout();makeBackground();buildSprites();render();syncMotion();
  }
}


function saveLook(){
  if(loadingLook||typeof fetch!=='function')return;
  try{
    fetch(API+'/atlas/look',{method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({theme:state.theme,fontScale:state.fontScale,mapZoom:state.mapZoom,mapMotion:state.mapMotion,mapSpin:state.mapSpin,mapDensity:state.mapDensity}),credentials:'same-origin'}).catch(function(){});
  }catch(err){}
}
function notifyLook(){
  if(window.parent===window)return;
  try{window.parent.postMessage({type:'dsh-persona:atlas-look',theme:state.theme,fontScale:state.fontScale},window.location.origin);}catch(err){}
}
function applyTheme(name){
  if(!THEME_META[name])name=DEFAULTS.theme;
  state.theme=name;root.setAttribute('data-theme',name);
  const label=$('#themeName');if(label)label.textContent=THEME_META[name].name;
  $$('[data-theme-value]').forEach((b)=>b.setAttribute('aria-pressed',String(b.dataset.themeValue===name)));
  saveLook();notifyLook();
}
function applyFontScale(raw){
  let n=Number(raw);if(!Number.isFinite(n))n=DEFAULTS.fontScale;
  n=clamp(Math.round(n*100)/100,FONT_MIN,FONT_MAX);
  state.fontScale=n;root.style.setProperty('--ui-font-scale',String(n));root.setAttribute('data-font-scale',String(n));
  const pct=Math.round(n/DEFAULTS.fontScale*100);
  const input=$('#fontCustom');if(input)input.value=String(pct);
  const value=$('#fontValue');if(value)value.textContent=pct+'%';
  $$('[data-act="font"]').forEach((b)=>b.setAttribute('aria-pressed',String(b.dataset.val===String(n))));
  saveLook();notifyLook();
  if(state.tab==='map'&&state.W){computeLayout();render();}
}
function syncMapControls(){
  $$('[data-map-zoom]').forEach((b)=>b.setAttribute('aria-pressed',String(Number(b.dataset.mapZoom)===state.mapZoom)));
  $$('[data-map-spin]').forEach((b)=>b.setAttribute('aria-pressed',String(b.dataset.mapSpin===state.mapSpin)));
  $$('[data-map-density]').forEach((b)=>b.setAttribute('aria-pressed',String(b.dataset.mapDensity===state.mapDensity)));
  const sw=$('#mapMotionSwitch');
  if(sw){
    sw.setAttribute('aria-checked',String(state.mapMotion));
    const sr=typeof sw.querySelector==='function'?sw.querySelector('.sr-only'):null;if(sr)sr.textContent=state.mapMotion?'开':'关';
  }
}
function applyMapZoom(raw){
  const n=Number(raw);
  state.mapZoom=MAP_ZOOMS.includes(n)?n:DEFAULTS.mapZoom;
  state.zoom=state.mapZoom;state.panX=0;state.panY=0;
  const label=$('#zoomText');if(label)label.textContent=`${Math.round(state.zoom*100)}%`;
  syncMapControls();syncMotion();saveLook();
}
function applyMapMotion(on){
  state.mapMotion=Boolean(on);
  if(!state.mapMotion)state.comet=null;
  syncMapControls();syncMotion();saveLook();
}
function applyMapSpin(raw){
  state.mapSpin=MAP_SPINS.includes(raw)?raw:DEFAULTS.mapSpin;
  state.spinSpeed=SPIN_SPEED[state.mapSpin];
  syncMapControls();syncMotion();saveLook();
}
function applyMapDensity(raw){
  state.mapDensity=MAP_DENSITIES.includes(raw)?raw:DEFAULTS.mapDensity;
  syncMapControls();syncMotion();saveLook();
}


function setDrawer(open){
  const panel=$('#settingsPanel'),scrim=$('#scrim'),toggle=$('#settingsToggle');
  if(panel)panel.classList.toggle('open',open);
  if(scrim)scrim.classList.toggle('show',open);
  if(toggle)toggle.setAttribute('aria-expanded',String(open));
}

function showPaneSkeleton(k){
  if(lazyReady)return;
  const pane=$('#pane-'+k);
  if(!pane||pane.childElementCount>0||pane.getAttribute('data-skeleton')==='1')return;
  pane.setAttribute('data-skeleton','1');
  const meta=TAB_META[k];
  pane.innerHTML='<div class="pane-skeleton"><i></i>正在装配「'+esc(meta?meta.title:k)+'」…</div>';
}
function clearPaneSkeletons(){
  $$('.pane-skeleton').forEach((dot)=>{
    const pane=dot.parentNode;
    if(!pane)return;
    pane.removeAttribute('data-skeleton');
    dot.remove();
  });
}
function emitTab(k){
  
  
  if(!lazyReady){
    if(k!=='map'&&k!=='stars')pendingTab=k;
    return;
  }
  try{document.dispatchEvent(new CustomEvent('atlas:tab',{detail:{tab:k}}));}catch(err){}
}
function switchTab(k){
  if(!TAB_META[k])return;
  state.tab=k;
  root.setAttribute('data-view',k==='map'?'map':'app');
  $$('.tabpane').forEach((p)=>{
    const on=p.id===(k==='stars'?'overview':k==='map'?'sky':'pane-'+k);
    p.classList.toggle('on',on);p.setAttribute('aria-hidden',String(!on));
  });
  $$('.nav-item').forEach((b)=>{
    const on=b.dataset.tab===k;b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;
  });
  const topbar=$('#topbar');if(topbar)topbar.setAttribute('data-tab',k);
  const meta=TAB_META[k];
  const title=$('#pageTitle');if(title)title.textContent=meta.title;
  const crumb=$('#pageCrumb');
  if(crumb)crumb.innerHTML=meta.group===meta.title?`鲸梦&nbsp; / &nbsp;${meta.title}`:`鲸梦&nbsp; / &nbsp;${meta.group}&nbsp; / &nbsp;${meta.title}`;
  if(k!=='map'){setDrawer(false);closeIndex();}
  if(k==='map'){
    resizeCanvas();syncMotion();
    if(state.data&&Date.now()-state.loadedAt>60000)loadAtlasData();
  }else if(raf!==null){cancelAnimationFrame(raf);raf=null;}
  if(k!=='map'&&k!=='stars'){
    showPaneSkeleton(k);
    ensureSettingsScripts().then(()=>{
      if(pendingTab==='')return;
      const t=pendingTab;pendingTab='';
      clearPaneSkeletons();
      emitTab(t);
    });
  }
}
function closestData(node,key){
  let el=node;
  while(el&&el.dataset){
    if(key?el.dataset[key]!==undefined:(el.dataset.star||el.dataset.cat||el.dataset.domain))return el;
    el=el.parentNode;
  }
  return null;
}


function bind(){
  const canvas=$('#atlasCanvas');
  $$('.nav-item').forEach((b)=>{
    const name=b.dataset.nav||'';
    if(name&&!b.title)b.title=name;
    if(name&&!b.getAttribute('aria-label'))b.setAttribute('aria-label',name);
  });
  if(canvas){
    canvas.addEventListener('pointerdown',(e)=>{
      if(e.button!==undefined&&e.button!==0)return;
      const p=canvasPoint(e),hit=hitAt(p.x,p.y);
      state.pointer={clientX:e.clientX,clientY:e.clientY};
      state.drag={x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,moved:false,hit};
      state.hover=null;hideChip();canvas.classList.add('dragging');
      if(canvas.setPointerCapture){try{canvas.setPointerCapture(e.pointerId);}catch(err){}}
      syncMotion();
    });
    canvas.addEventListener('pointermove',(e)=>{
      state.pointer={clientX:e.clientX,clientY:e.clientY};
      if(state.drag)return;
      const p=canvasPoint(e),hit=hitAt(p.x,p.y);
      canvas.style.cursor=hit?'pointer':'grab';
      if(hoverKey(hit)!==hoverKey(state.hover))setHover(hit);
      else if(hit)positionChip();
    });
    canvas.addEventListener('pointerleave',()=>{
      if(state.drag)return;
      if(state.hover){state.hover=null;hideChip();canvas.style.cursor='grab';render();}
    });
  }
  window.addEventListener('pointermove',(e)=>{
    if(!state.drag)return;
    const dx=e.clientX-state.drag.x,dy=e.clientY-state.drag.y;
    if(!state.drag.moved&&Math.abs(e.clientX-state.drag.sx)+Math.abs(e.clientY-state.drag.sy)>4)state.drag.moved=true;
    if(state.drag.moved){
      state.panX+=dx;state.panY+=dy;state.drag.x=e.clientX;state.drag.y=e.clientY;
      computeLayout();render();
    }
  });
  const endDrag=(e)=>{
    if(!state.drag)return;
    const drag=state.drag;state.drag=null;
    if(canvas){canvas.classList.remove('dragging');if(canvas.releasePointerCapture){try{canvas.releasePointerCapture(e.pointerId);}catch(err){}}}
    if(!drag.moved){
      if(drag.hit?.type==='star')selectStar(drag.hit.star);
      else if(drag.hit?.type==='cat')selectCategory(drag.hit.cat);
      else if(drag.hit?.type==='domain')selectDomain(drag.hit.domain);
      else clearSelection();
    }
    syncMotion();
  };
  window.addEventListener('pointerup',endDrag);
  window.addEventListener('pointercancel',endDrag);
  window.addEventListener('wheel',(e)=>{
    if(state.tab!=='map')return;
    const host=$('#sky');
    if(!host||!host.contains||!host.contains(e.target))return;
    if(e.target&&e.target.closest&&e.target.closest('.atlas-topbar,.atlas-rail,.atlas-detail,.atlas-drawer,.atlas-tools,.settings'))return;
    e.preventDefault();
    const p=canvasPoint(e);
    applyZoom(state.zoom*(e.deltaY<0?ZOOM_WHEEL_STEP:1/ZOOM_WHEEL_STEP),p.x,p.y);
  },{passive:false});
  window.addEventListener('resize',()=>{if(state.tab==='map')resizeCanvas();});
  document.addEventListener('visibilitychange',()=>syncMotion());
  document.addEventListener('keydown',(e)=>{
    if(e.key==='Escape'){
      const panel=$('#settingsPanel');
      if(panel&&panel.classList.contains('open')){setDrawer(false);return;}
      const drawer=$('#indexDrawer');
      if(drawer&&drawer.classList.contains('open')){closeIndex();return;}
      if(state.selection||state.search){
        clearSelection();const input=$('#searchInput');if(input)input.value='';setSearch('');
        return;
      }
      if(window.parent!==window)window.parent.postMessage({type:'dsh-persona:atlas-close'},location.origin);
    }
    if(e.key==='/'&&document.activeElement!==$('#searchInput')){
      const input=$('#searchInput');
      if(input&&state.tab==='map'){e.preventDefault();input.focus();}
    }
    if((e.key==='f'||e.key==='F')&&!e.ctrlKey&&!e.metaKey&&document.activeElement!==$('#searchInput')&&state.tab==='map'){
      e.preventDefault();resetView();
    }
  });
  const search=$('#searchInput');
  if(search){
    search.addEventListener('input',(e)=>setSearch(e.target.value));
    search.addEventListener('keydown',(e)=>{
      if(e.key==='Escape'){e.target.value='';setSearch('');e.target.blur();}
      else if(e.key==='Enter'&&state.matches.length){e.preventDefault();selectStar(state.matches[0]);}
    });
  }
  const settingsToggle=$('#settingsToggle');
  if(settingsToggle)settingsToggle.addEventListener('click',()=>setDrawer(!$('#settingsPanel').classList.contains('open')));
  const settingsFull=$('#settingsFull');
  if(settingsFull)settingsFull.addEventListener('click',()=>{setDrawer(false);switchTab('general');emitTab('general');});
  const scrim=$('#scrim');if(scrim)scrim.addEventListener('click',()=>setDrawer(false));
  const close=$('#drawerClose');if(close)close.addEventListener('click',()=>setDrawer(false));
  const reset=$('#resetBtn');
  if(reset)reset.addEventListener('click',()=>{
    loadingLook=true;
    applyTheme(DEFAULTS.theme);applyFontScale(DEFAULTS.fontScale);
    applyMapZoom(DEFAULTS.mapZoom);applyMapMotion(DEFAULTS.mapMotion);
    applyMapSpin(DEFAULTS.mapSpin);applyMapDensity(DEFAULTS.mapDensity);
    loadingLook=false;saveLook();
    toast('已恢复默认外观');
  });
  $$('[data-theme-value]').forEach((b)=>b.addEventListener('click',()=>{applyTheme(b.dataset.themeValue);toast('已切换至'+THEME_META[b.dataset.themeValue].name+'主题');}));
  $$('[data-act="font"]').forEach((b)=>b.addEventListener('click',()=>{applyFontScale(b.dataset.val);toast('字号 '+Math.round(state.fontScale/DEFAULTS.fontScale*100)+'%');}));
  $$('[data-map-zoom]').forEach((b)=>b.addEventListener('click',()=>{applyMapZoom(b.dataset.mapZoom);toast('星图默认大小：'+b.textContent);}));
  $$('[data-map-spin]').forEach((b)=>b.addEventListener('click',()=>{applyMapSpin(b.dataset.mapSpin);toast('漫游速度：'+b.textContent);}));
  $$('[data-map-density]').forEach((b)=>b.addEventListener('click',()=>{applyMapDensity(b.dataset.mapDensity);toast('星点密度：'+b.textContent);}));
  const mapMotionSwitch=$('#mapMotionSwitch');
  if(mapMotionSwitch)mapMotionSwitch.addEventListener('click',()=>{applyMapMotion(!state.mapMotion);toast(state.mapMotion?'动态效果已开启':'动态效果已关闭');});
  const fontCustom=$('#fontCustom');
  if(fontCustom){
    const commit=()=>{
      const n=Number(String(fontCustom.value).trim());
      applyFontScale(Number.isFinite(n)?DEFAULTS.fontScale*n/100:state.fontScale);
    };
    fontCustom.addEventListener('blur',commit);
    fontCustom.addEventListener('keydown',(e)=>{if(e.key==='Enter'){e.preventDefault();fontCustom.blur();}});
  }
  const railAll=$('#railAll');if(railAll)railAll.addEventListener('click',clearSelection);
  const rail=$('#railList');
  if(rail)rail.addEventListener('click',(e)=>{
    const b=closestData(e.target,'domain');
    if(b)selectDomain(DATA.find((d)=>d.id===b.dataset.domain));
  });
  const detail=$('#detailBody');
  if(detail)detail.addEventListener('click',(e)=>{
    const star=closestData(e.target,'star');
    if(star){const s=STAR_BY_ID[star.dataset.star];if(s){selectStar(s);return;}}
    const cat=closestData(e.target,'cat');
    if(cat){const c=CAT_BY_KEY[cat.dataset.cat];if(c){selectCategory(c);return;}}
    const domain=closestData(e.target,'domain');
    if(domain){const d=DATA.find((x)=>x.id===domain.dataset.domain);if(d)selectDomain(d);}
  });
  const overview=$('#overviewDomains');
  if(overview)overview.addEventListener('click',(e)=>{
    const b=closestData(e.target,'overviewDomain');if(!b)return;
    switchTab('map');selectDomain(DATA.find((d)=>d.id===b.dataset.overviewDomain));
  });
  const recent=$('#overviewRecent');
  if(recent)recent.addEventListener('click',(e)=>{
    const b=closestData(e.target,'overviewStar');if(!b)return;
    const s=STAR_BY_ID[b.dataset.overviewStar];if(!s)return;
    switchTab('map');selectStar(s);
  });
  const go=$('#overviewGo');if(go)go.addEventListener('click',()=>switchTab('map'));
  const indexBtn=$('#indexBtn');if(indexBtn)indexBtn.addEventListener('click',openIndex);
  const indexClose=$('#indexClose');if(indexClose)indexClose.addEventListener('click',closeIndex);
  const atlasScrim=$('#atlasScrim');if(atlasScrim)atlasScrim.addEventListener('click',closeIndex);
  const indexBody=$('#indexBody');
  if(indexBody)indexBody.addEventListener('click',(e)=>{
    const cat=closestData(e.target,'cat');
    if(cat){const c=CAT_BY_KEY[cat.dataset.cat];if(c){closeIndex();selectCategory(c);}return;}
    const star=closestData(e.target,'star');
    if(star){const s=STAR_BY_ID[star.dataset.star];if(s){closeIndex();selectStar(s);}}
  });
  const auto=$('#autoToggle');
  if(auto)auto.addEventListener('click',()=>{state.auto=!state.auto;syncMotion();toast(state.auto?'自动漫游已开启':'自动漫游已暂停');});
  const zoomIn=$('#zoomIn');if(zoomIn)zoomIn.addEventListener('click',()=>applyZoom(state.zoom*ZOOM_STEP));
  const zoomOut=$('#zoomOut');if(zoomOut)zoomOut.addEventListener('click',()=>applyZoom(state.zoom/ZOOM_STEP));
  const zoomReset=$('#zoomReset');if(zoomReset)zoomReset.addEventListener('click',resetView);
  $$('.nav-item').forEach((b)=>b.addEventListener('click',()=>{switchTab(b.dataset.tab);emitTab(b.dataset.tab);}));
  
  
  document.addEventListener('atlas:switch-tab',(event)=>{
    const tab=event&&event.detail&&event.detail.tab;
    if(!tab||!TAB_META[tab])return;
    switchTab(tab);
  });
}


function initLook(){
  loadingLook=true;
  applyFontScale(DEFAULTS.fontScale);applyTheme(DEFAULTS.theme);syncMapControls();
  if(typeof fetch!=='function'){loadingLook=false;return;}
  fetch(API+'/atlas/look',{credentials:'same-origin'})
    .then((r)=>r.json())
    .then((data)=>{
      const look=data&&data.look;
      if(look&&typeof look==='object'){
        if(THEME_META[look.theme])applyTheme(look.theme);
        if(typeof look.fontScale==='number'&&Number.isFinite(look.fontScale))applyFontScale(look.fontScale);
        if(typeof look.mapZoom==='number'&&MAP_ZOOMS.includes(look.mapZoom))applyMapZoom(look.mapZoom);
        if(typeof look.mapMotion==='boolean')applyMapMotion(look.mapMotion);
        if(MAP_SPINS.includes(look.mapSpin))applyMapSpin(look.mapSpin);
        if(MAP_DENSITIES.includes(look.mapDensity))applyMapDensity(look.mapDensity);
      }
    }).catch(()=>{}).then(()=>{loadingLook=false;});
}
function toast(msg){
  const t=$('#toast');if(!t)return;
  t.textContent=msg;t.classList.add('show');
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),1800);
}

bind();
initLook();
state.reduced=Boolean(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
switchTab(DEFAULTS.tab);
renderOverview();renderRail();renderDetail();
loadAtlasData();

scheduleIdle(()=>{void ensureSettingsScripts();});
})();
