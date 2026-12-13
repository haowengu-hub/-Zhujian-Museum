const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const periods=[['全时期',-4500,1911],['新石器',-4500,-1800],['先秦秦汉',-1800,220],['魏晋隋唐',220,960],['宋元',960,1368],['明',1368,1644],['清',1644,1911]];
let profiles=[],items=[],geo=null,period=0,kind='全部',year=null,selected='后石家河文化';
let detailSignature='',yearFrame=0;
try{const v=JSON.parse(sessionStorage.getItem('zj-culture-view')||'null');if(v){period=Math.max(0,Math.min(periods.length-1,+v.period||0));kind=['全部','考古文化','窑口','艺术群体','同一原址','墓葬'].includes(v.kind)?v.kind:'全部';year=Number.isFinite(v.year)?v.year:null;selected=String(v.selected||selected)}}catch{}
const yearText=y=>y===0?'公元前后':y<0?'公元前'+Math.abs(y)+'年':'公元'+y+'年';
const shortYear=y=>y===0?'公元前后':y<0?'前 '+Math.abs(y):String(y);
const matches=(o,p)=>(o.culture||'').split(/[、，,;；|]/).some(t=>[p.name,...p.aliases].includes(t.trim()));
function inWindow(p){const [,a,b]=periods[period];return p.start<=b&&p.end>=a&&(year===null||p.start<=year&&p.end>=year)&&(kind==='全部'||p.kind===kind)}
function currentProfiles(){return profiles.filter(inWindow)}
function choose(name){selected=name;render()}
function regionDecoration(p){return p.areas.map(([x,y,rx,ry])=>{const lx=x>760?x-88:x+34,ly=y-30;return `<ellipse cx="${x}" cy="${y}" rx="${rx*1.6}" ry="${ry*1.6}" fill="url(#cultureCore)"/><path class="leader" d="M${x} ${y} L${x+(lx>x?13:-13)} ${ly+6} H${lx}"/><text class="region-label" x="${lx}" y="${ly}">${esc(p.name)}</text>`}).join('')}
function regionMarkup(p){
 return p.areas.map(([x,y,rx,ry])=>{
  const active=p.name===selected;
  const lx=x>760?x-88:x+34,ly=y-30;
  // A soft core indicates an approximate region, without drawing a false boundary.
  const area=active?`<ellipse cx="${x}" cy="${y}" rx="${rx*1.6}" ry="${ry*1.6}" fill="url(#cultureCore)"/>`:'';
  const label=active?`<path class="leader" d="M${x} ${y} L${x+(lx>x?13:-13)} ${ly+6} H${lx}"/><text class="region-label" x="${lx}" y="${ly}">${esc(p.name)}</text>`:'';
  return `<g class="region${active?' selected':''}" data-name="${esc(p.name)}" role="button" tabindex="0" aria-label="${esc(p.name+'，'+p.region)}"><title>${esc(p.name+' · '+p.region)}</title><circle class="hit" cx="${x}" cy="${y}" r="12"/><circle class="lamp-halo" cx="${x}" cy="${y}" r="${active?12:7}" fill="url(#cultureLamp)"/><circle class="core" cx="${x}" cy="${y}" r="${active?1.8:1.2}"/></g>`;
 }).join('');
}
function renderDetail(p,visible){
 if(!p){$('#detail').innerHTML='<div class="empty">这个时段暂无可展示的文脉。<button data-reset="1">查看整段年代</button></div>';return}
 const related=items.filter(o=>matches(o,p)),rep=related.find(o=>o.image&&o.key===p.rep)||related.find(o=>o.image);
 const signature=p.name+'|'+related.map(o=>o.key+o.name+o.image).join('|');if(detailSignature===signature&&$('#detail h2'))return;detailSignature=signature;
 const keepOpen=new Set([...document.querySelectorAll('#detail details[open]')].map(d=>d.id));
 const photo=rep?`<figure class="specimen"><button data-key="${esc(rep.key)}" aria-label="查看${esc(rep.name)}"><img src="${esc(rep.image)}" alt="${esc(rep.name)}"></button><figcaption><span class="object-name">${esc(rep.name)}</span><span class="object-museum">${esc(rep.mus)}</span></figcaption></figure>`:'';
 const thumbs=related.filter(o=>o.image&&o!==rep).slice(0,5);
 const works=related.length?`<section class="works"><div class="works-head"><span>相关作品</span><b>${related.length}</b></div>${thumbs.length?`<div class="thumbs">${thumbs.map(o=>`<button data-key="${esc(o.key)}" title="${esc(o.name)}" aria-label="查看${esc(o.name)}"><img src="${esc(o.image)}" alt="" loading="lazy"></button>`).join('')}</div>`:''}${related.length>1?`<details id="relatedWorks" ${keepOpen.has('relatedWorks')?'open':''}><summary>全部作品名录</summary><div id="works" class="related-list">${related.map(o=>`<button data-key="${esc(o.key)}"><span>${esc(o.name)}</span><small>${esc(o.mus||'')}</small></button>`).join('')}</div></details>`:''}</section>`:'';
 $('#detail').innerHTML=`<div class="folio-nav"><span class="serial">${String(profiles.indexOf(p)+1).padStart(2,'0')}<small> / ${String(profiles.length).padStart(2,'0')}</small></span><button data-step="-1" aria-label="上一组文脉"><i>←</i>上一</button><button data-step="1" aria-label="下一组文脉">下一<i>→</i></button></div><span class="kind">${esc(p.kind)}</span><h2>${esc(p.name)}</h2><dl class="facts"><dt>年代</dt><dd>${esc(p.period)}</dd><dt>地域</dt><dd>${esc(p.region)}</dd></dl>${p.intro?`<p class="pintro">${esc(p.intro)}</p>`:''}${photo}${works}<details id="profileNotes" class="notes" ${keepOpen.has('profileNotes')?'open':''}><summary>延伸阅读</summary>${p.note?`<p>${esc(p.note)}</p>`:''}<p>地图上的光点标出核心区域或窑址所在，并非历史疆界。</p>${p.source?`<p class="source"><a href="${esc(p.source)}" target="_blank" rel="noopener">资料来源 ↗</a></p>`:''}</details>`;
}
function niceTicks(a,b){const span=b-a,steps=[50,100,200,250,500,1000,2000],max=innerWidth<760?3:7;const st=steps.find(s=>span/s<=max)||2000;const out=[];for(let y=Math.ceil(a/st)*st;y<=b;y+=st)out.push(y);return out}
/* ---------- 时间轴：每组文脉是一根横条 ---------- */
const ERA_SEG=[[-4500,-1800,.34,'新石器'],[-1800,220,.24,'先秦秦汉'],[220,960,.15,'魏晋隋唐'],[960,1368,.11,'宋元'],[1368,1644,.08,'明'],[1644,1911,.08,'清']];
const KIND_ORDER=['考古文化','墓葬','同一原址','窑口','艺术群体'];
function scaleFor(a,b){
 if(period!==0)return {x:y=>(y-a)/(b-a),inv:t=>a+t*(b-a),segs:null};
 const segs=[];let acc=0;for(const [s,e,w,n] of ERA_SEG){segs.push({s,e,w,n,o:acc});acc+=w}
 const x=y=>{y=Math.max(-4500,Math.min(1911,y));const g=segs.find(g=>y<=g.e)||segs[segs.length-1];return g.o+(y-g.s)/(g.e-g.s)*g.w};
 const inv=t=>{t=Math.max(0,Math.min(1,t));const g=segs.find(g=>t<=g.o+g.w)||segs[segs.length-1];return g.s+(t-g.o)/g.w*(g.e-g.s)};
 return {x,inv,segs};
}
let chronoScale=null,chronoRange=[-4500,1911];
const KIND_SHORT={'考古文化':'文化','墓葬':'墓葬','同一原址':'遗址','窑口':'窑口','艺术群体':'画派'};
let measureCtx=null;
function textW(s,font){measureCtx=measureCtx||document.createElement('canvas').getContext('2d');measureCtx.font=font;return measureCtx.measureText(s).width}
function drawChrono(a,b,sel){
 const box=$('#chrono'),lanesEl=$('#chronoLanes'),W=lanesEl.clientWidth||800,S=scaleFor(a,b);chronoScale=S;chronoRange=[a,b];
 const cs=getComputedStyle(lanesEl),font=`300 ${cs.fontSize} ${cs.fontFamily}`,lh=parseFloat(getComputedStyle(box).getPropertyValue('--lh'))||18,gap=lh*.7;
 let y=0;const rows=[],groups=[];
 for(const k of KIND_ORDER){
  const list=profiles.filter(q=>q.kind===k&&q.start<=b&&q.end>=a).sort((m,n)=>m.start-n.start||m.end-n.end);if(!list.length)continue;
  const lanes=[];const g0=y;
  for(const q of list){
   const x0=S.x(Math.max(a,q.start))*W,x1=S.x(Math.min(b,q.end))*W,point=q.end-q.start<15,lw=textW(q.name,font)+10;
   const bl=point?x0-5:x0,br=point?x0+5:x1,opts=[[bl,br+lw,false],[bl-lw,br,true]].filter(o=>o[0]>=-2&&o[1]<=W+2);if(!opts.length)opts.push([bl,br+lw,false]);
   const free=(ln,l,r)=>ln.every(([s,e])=>r+10<s||l>e+10);let li=-1,lf=false;
   for(let i=0;i<lanes.length&&li<0;i++)for(const o of opts)if(free(lanes[i],o[0],o[1])){li=i;lf=o[2];break}
   if(li<0){li=lanes.length;lanes.push([]);lf=opts[0][2]}
   const o=opts.find(o=>o[2]===lf);lanes[li].push([o[0],o[1]]);
   rows.push({q,x0,x1,point,lf,top:g0+li*lh});
  }
  groups.push({k,top:g0,h:lanes.length*lh});y=g0+lanes.length*lh+gap;
 }
 box.style.setProperty('--ch',(y-gap)+'px');
 lanesEl.innerHTML=groups.map(g=>`<em class="cgroup" style="top:${g.top}px;height:${g.h}px"><b>${KIND_SHORT[g.k]}</b></em>`).join('')+rows.map(({q,x0,x1,point,lf,top})=>{
  const on=(kind==='全部'||q.kind===kind)&&(year===null||q.start<=year&&q.end>=year);
  return `<button class="cbar k${KIND_ORDER.indexOf(q.kind)}${point?' pt':''}${lf?' lf':''}${q.name===selected?' sel':''}${on?'':' dim'}" data-name="${esc(q.name)}" title="${esc(q.name+' · '+q.period)}" style="top:${top}px;${lf?`right:${(W-(point?x0:x1)).toFixed(1)}px`:`left:${x0.toFixed(1)}px`};--w:${point?0:Math.max(2,x1-x0).toFixed(1)}px"><i></i><span>${esc(q.name)}</span></button>`}).join('');
 $('#chronoEras').innerHTML=S.segs?S.segs.map(g=>`<span style="left:${(g.o*100).toFixed(2)}%;width:${(g.w*100).toFixed(2)}%"><b>${g.n}</b></span>`).join(''):'';
 const tk=S.segs?(W<600?[-4000,-2000,0,1000,1911]:[-4000,-3000,-2000,-1000,0,500,1000,1368,1644,1911]):niceTicks(a,b);
 $('#scale').innerHTML=tk.map(y=>`<span style="left:${(S.x(y)*100).toFixed(2)}%">${shortYear(y)}</span>`).join('');
 const c=$('#chronoCursor');c.hidden=year===null;if(year!==null){c.style.left=`calc(var(--gut) + (100% - var(--gut)) * ${S.x(year).toFixed(4)})`;c.querySelector('i').textContent=shortYear(year)}
}
function render(){
 if(!geo)return;
 try{sessionStorage.setItem('zj-culture-view',JSON.stringify({period,kind,year,selected}))}catch{}
 const visible=currentProfiles();if(!visible.some(p=>p.name===selected))selected=visible[0]?.name||'';
 const p=profiles.find(p=>p.name===selected);
 $('#periods').innerHTML=periods.map((p,i)=>`<button aria-pressed="${period===i}" data-period="${i}">${p[0]}</button>`).join('');
 $('#filters').innerHTML=['全部','考古文化','窑口','艺术群体','同一原址','墓葬'].map(k=>`<button aria-pressed="${kind===k}" data-kind="${k}">${k}</button>`).join('');
 $('#status').textContent=`${visible.length} 组文脉 · ${items.filter(o=>visible.some(p=>matches(o,p))).length} 件作品`;
 $('#catalogCount').textContent=visible.length;
 $('#cultureList').innerHTML=visible.map(p=>`<button data-name="${esc(p.name)}" aria-pressed="${p.name===selected}">${esc(p.name)}${items.some(o=>matches(o,p))?`<small>${items.filter(o=>matches(o,p)).length}</small>`:''}</button>`).join('')||'<p>这个时段暂无文脉，可选择其他年代。</p>';
 // Selected marker comes last so nearby kiln locations do not obscure it.
 $('#regions').innerHTML=visible.filter(x=>x!==p).map(regionMarkup).join('')+(p?regionMarkup(p):'');
 $('#cultureFocus').innerHTML=p?regionDecoration(p):'';
 $('#mapPlace').textContent=p?.areas.length?p.region:p?'跨地域艺术群体，不划定单一范围':'选择时代，查看地域';
 renderDetail(p,visible);
 const [,a,b]=periods[period];$('#year').min=a;$('#year').max=b;$('#year').value=year??Math.round((a+b)/2);
 $('#yearLabel').textContent=year===null?periods[period][0]:shortYear(year);$('#year').setAttribute('aria-valuetext',year===null?'当前显示整段年代，移动滑块查看某一年':yearText(year));
 drawChrono(a,b,p);
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-name],[data-period],[data-kind],[data-key],[data-step],[data-reset]');if(!el)return;
 if(el.dataset.period!==undefined){period=+el.dataset.period;year=null;render()}
 else if(el.dataset.kind){kind=el.dataset.kind;render()}
 else if(el.dataset.name){const p=profiles.find(p=>p.name===el.dataset.name);if(year!==null&&(year<p.start||year>p.end))year=null;choose(p.name);document.querySelectorAll('.more-controls details').forEach(d=>d.open=false);if(el.closest('#chrono')&&matchMedia('(max-width:760px)').matches)scrollTo({top:0,behavior:'smooth'})}
 else if(el.dataset.key){parent.postMessage({zjCultureOpen:el.dataset.key},location.origin)}
 else if(el.dataset.step){const ps=currentProfiles(),i=ps.findIndex(p=>p.name===selected);if(ps.length)choose(ps[(i+ +el.dataset.step+ps.length)%ps.length].name)}
 else if(el.dataset.reset){year=null;render()}
});
function previewCulture(name){const p=profiles.find(p=>p.name===name);if(!p)return;document.querySelectorAll('#regions .region').forEach(g=>g.classList.toggle('selected',g.dataset.name===name));$('#cultureFocus').innerHTML=regionDecoration(p);$('#mapPlace').textContent=p.areas.length?p.region:'跨地域艺术群体，不划定单一范围';renderDetail(p,currentProfiles())}
let hoveredName='';
function nearestMapProfile(e){const svg=$('#map'),m=svg.getScreenCTM();if(!m)return null;const p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;const at=p.matrixTransform(m.inverse());let best=null,distance=24;for(const profile of currentProfiles()){for(const [x,y] of profile.areas){const d=Math.hypot(x-at.x,y-at.y);if(d<distance){distance=d;best=profile.name}}}return best}
$('#map').addEventListener('pointermove',e=>{if(e.pointerType==='touch')return;const name=nearestMapProfile(e)||'';if(name===hoveredName)return;hoveredName=name;previewCulture(name||selected)});
$('#map').addEventListener('pointerleave',()=>{hoveredName='';if(selected)previewCulture(selected)});
$('#map').addEventListener('click',e=>{const name=nearestMapProfile(e);if(name){e.preventDefault();e.stopPropagation();choose(name)}});
$('#map').addEventListener('focusin',e=>{const g=e.target.closest('[data-name]');if(g)previewCulture(g.dataset.name)});
$('#map').addEventListener('keydown',e=>{const g=e.target.closest('[data-name]');if(g&&['Enter',' '].includes(e.key)){e.preventDefault();choose(g.dataset.name);$('#regions .selected')?.focus({preventScroll:true})}});
(()=>{const box=$('#chrono');let drag=false;
 const at=e=>{const r=$('#chronoLanes').getBoundingClientRect();const t=(e.clientX-r.left)/r.width;const [a,b]=chronoRange;let y=Math.round((chronoScale?chronoScale.inv(t):a+t*(b-a))/10)*10;return Math.max(a,Math.min(b,y))};
 const set=e=>{year=at(e);$('#yearLabel').textContent=shortYear(year);if(!yearFrame)yearFrame=requestAnimationFrame(()=>{yearFrame=0;render()})};
 let t0=null;
 box.addEventListener('pointerdown',e=>{if(e.target.closest('.cbar'))return;if(e.pointerType==='touch'){t0={x:e.clientX,y:e.clientY};return}drag=true;box.setPointerCapture(e.pointerId);set(e)});
 box.addEventListener('pointermove',e=>{if(t0&&!drag){const dx=e.clientX-t0.x,dy=e.clientY-t0.y;if(Math.abs(dx)>8&&Math.abs(dx)>Math.abs(dy)*1.2){drag=true;try{box.setPointerCapture(e.pointerId)}catch(_){}}else if(Math.abs(dy)>8)t0=null}if(drag)set(e)});
 const end=e=>{if(t0&&!drag&&e.type==='pointerup'&&Math.hypot(e.clientX-t0.x,e.clientY-t0.y)<8)set(e);drag=false;t0=null};box.addEventListener('pointerup',end);box.addEventListener('pointercancel',end);
 let rt=0;addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(render,120)});})();
$('#year').addEventListener('input',e=>{year=+e.target.value;$('#yearLabel').textContent=shortYear(year);if(!yearFrame)yearFrame=requestAnimationFrame(()=>{yearFrame=0;render()})});$('#allTime').onclick=()=>{year=null;render()};
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('.more-controls details[open]').forEach(d=>d.open=false)});
document.querySelectorAll('.more-controls details').forEach(d=>d.addEventListener('toggle',()=>{if(d.open)document.querySelectorAll('.more-controls details').forEach(other=>{if(other!==d)other.open=false})}));
async function refreshItems(){
 try{const r=await fetch('culture-items.json',{cache:'no-store'});if(!r.ok)throw Error();const d=await r.json();if(JSON.stringify(d.items)!==JSON.stringify(items)){items=d.items;render()}}
 catch{if(geo)$('#status').textContent='作品暂时无法加载'}
}
async function loadAtlas(){
 try{
  const results=await Promise.all(['culture-profiles.json','culture-geography.json','culture-items.json'].map(async path=>{const r=await fetch(path,{cache:'no-store'});if(!r.ok)throw Error(path);return r.json()}));
  [profiles,geo]=results;items=results[2].items;const d=geo.prov.map(p=>p.d).join('');
  const rivers=(geo.rivers||[]).map(r=>`<path class="river${r.r<=1?' major':''}" d="${r.d}"/>`).join('');
  const marks=geo.marks?['黄河','长江'].filter(k=>geo.marks[k]).map(k=>`<text class="water-label" x="${geo.marks[k][0]}" y="${geo.marks[k][1]}">${k}</text>`).join('')+['东海','黄海','南海','渤海'].filter(k=>geo.marks[k]).map(k=>`<text class="sea-label" x="${geo.marks[k][0]}" y="${geo.marks[k][1]}">${k}</text>`).join(''):'';
  $('#map').innerHTML=`<defs><clipPath id="cultureLand"><path d="${d}"/></clipPath><radialGradient id="cultureLamp"><stop stop-color="#ffe6c2" stop-opacity=".55"/><stop offset=".3" stop-color="#ffe6c2" stop-opacity=".2"/><stop offset="1" stop-color="#ffe6c2" stop-opacity="0"/></radialGradient><radialGradient id="cultureCore"><stop stop-color="#c6a46c" stop-opacity=".3"/><stop offset=".45" stop-color="#c6a46c" stop-opacity=".12"/><stop offset="1" stop-color="#c6a46c" stop-opacity="0"/></radialGradient><linearGradient id="landTone" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1c1915"/><stop offset=".6" stop-color="#211d17"/><stop offset="1" stop-color="#26211a"/></linearGradient></defs>${geo.grat?`<path class="grat" d="${geo.grat}"/>`:''}${geo.nb?`<path class="nb" d="${geo.nb}"/>`:''}<path class="coast" d="${d}"/><path class="land" d="${d}"/><image class="terrain" href="shade.webp" width="${geo.W}" height="${geo.H}" clip-path="url(#cultureLand)" preserveAspectRatio="none"/><path class="prov" d="${d}"/><g clip-path="url(#cultureLand)">${geo.lakes?`<path class="lake" d="${geo.lakes}"/>`:''}${rivers}</g>${marks}<g id="regions"></g><g id="cultureFocus" style="pointer-events:none"></g>`;
  render();
 }catch{$('#status').textContent='图谱暂未加载';$('#detail').innerHTML='<div class="empty">图谱暂时无法加载。<button id="retryLoad">重新加载</button></div>';$('#retryLoad').onclick=loadAtlas}
}
loadAtlas();setInterval(()=>{if(!document.hidden&&geo)refreshItems()},5000);
