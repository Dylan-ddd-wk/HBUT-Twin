import {byId,places,featured,categories,tours} from './places.js';
import {cameraFor} from './immersive.js';
import {icon,assets,heading,placeCard,btn,mini,selectPlaces,ext,esc,metersLabel} from './ui.js';

export const modes={home:['校园总览','Map'],tour:['校园漫游','Orbit'],route:['路线规划','Route'],data:['运行监测','Activity']};
const names={featured:'推荐',...Object.fromEntries(Object.entries(categories).map(([k,[v]])=>[k,v]))};
const searchString=v=>v.toLowerCase().replace(/[\s·—()（）-]+/g,'');
export function findPlaces(s){
  if(s.query.trim()){
    const q=searchString(s.query);
    return places.filter(p=>searchString([p.name,p.short,p.zone,p.kind,p.alias,names[p.cat],p.id].filter(Boolean).join(' ')).includes(q))
      .sort((a,b)=>Number(b.name.includes(q))-Number(a.name.includes(q)));
  }
  return s.category==='featured'?featured.map(i=>byId[i]):places.filter(p=>p.cat===s.category)
}
export function overview(s,list){
  const searching=Boolean(s.query.trim());
  const categories=Object.entries(names).map(([k,name])=>`<button aria-pressed="${s.category===k}" data-do="category:${k}">${name}</button>`).join('');
  return `<section class="overview">
    ${heading(searching?'搜索结果':'校园导览',{count:searching?list.length+' 个地点':''})}
    ${searching?'':`<div class="categories" role="group" aria-label="地点分类">${categories}</div>`}
    ${list.length?`<ul class="place-list scroll">${list.map(placeCard).join('')}</ul>`:
      `<div class="empty scroll">${icon('Search',28)}<b>没有找到相关地点</b><p>试试“图书馆”“教一”或“食堂”</p><button data-do="clear" class="link">清空搜索</button></div>`}
    ${searching?'':`<div class="pfoot">${btn('tourStart:0','开始校园漫游','Play','primary block play-cta')}</div>`}
    </section>`;
}
export function detail(p,mon){
  const lens=cameraFor(p.id);
  const [cat,color]=categories[p.cat];
  const image=p.photo?
    `<button class="pic" data-do="photo:${p.id}"><img src="${assets[p.photo]}" alt="${p.photoLabel||p.name}的实景照片"><span>${icon('Expand',14)}${p.photoLabel||'查看实景'}</span></button>`:'';
  return `<section class="details">${heading(p.name,{back:true})}
    <div class="scroll">
      ${image}
      <div class="pane-content place-desc">
        <div class="photo-placeholder" style="--pin:${color}">${icon(p.icon,18)} ${p.zone} · ${p.kind}</div>
        ${lens?`<button class="link360" data-do="immersive:${lens}">${icon('Orbit',17)}查看 Blender 全景${icon('ChevronRight',17)}</button>`:''}
        <p>${p.about}</p>
        ${p.facts?`<div class="tags">${p.facts.map(f=>'<span class="tag">'+f+'</span>').join('')}</div>`:''}
        <div class="info-link"><span>资料来源</span>${ext(p.source)}</div>
        ${mon.validIds.includes(p.id)?`<button class="jump-data" data-do="monitor:${p.id}">${icon('ChartSpline',19)}查看楼宇运行数据 <span>${mon.label}</span>${icon('ChevronRight',15)}</button>`:''}
      </div>
    </div>
    <div class="detail-actions">${btn('routeFrom:'+p.id,'从这出发','Flag') + btn('routeTo:'+p.id,'到这里','Route','primary')}</div>
    </section>`;
}
export function directions(route,canRoam){
  const {from,to,result}=route;
  const inputs=`<div class="journey"><div>
     <div class="route-input"><i></i>${selectPlaces('origin',from,'选择起点')}${icon('ChevronDown',16)}</div>
     <div class="route-input"><i></i>${selectPlaces('destination',to,'选择终点')}${icon('ChevronDown',16)}</div>
     </div>${mini('swap','ArrowUpDown','交换起终点','swap btn')}</div>`;
  const body=result?`<div class="distance"><span>${icon('Footprints',20)}步行约 <b>${result.minutes}</b> 分钟</span><i></i>约 ${metersLabel(result.distance)}</div>
    <ol class="steps">
      <li><i></i><b>${byId[from].name}</b><small>起点</small></li>
      ${result.steps.map(({name,d})=>`<li><i></i><span>${esc(name)}</span><small>${metersLabel(d)}</small></li>`).join('')}
      <li><i></i><b>${byId[to].name}</b><small>终点</small></li>
    </ol>
    <p class="small subtle">按校内示意路网估算，未考虑门禁及施工。请以现场通行条件为准。</p>`:
     `<div class="empty">${icon('RouteOff',25)}<b>${from===to?'起点和终点相同':'暂时未找到可用步道'}</b><p>请选择另一个校园地点。</p></div>`;
  return `<section>${heading('路线规划',{append:result?mini('routeSave','Download','导出路线 GeoJSON'):''})}<div class="pane-content scroll">${inputs}
    <p class="hint">${icon('MousePointer2',14)}点击地图上的建筑可更换终点</p>
    ${body}</div>
    ${result?`<div class="detail-actions route-actions">${canRoam?btn('walk','俯瞰路线','Map')+btn('street','沿路漫游','Footprints','primary'):btn('routeFrame','看全程','Scan')+btn('walk','预览路线','Play','primary')}</div>`:''}
  </section>`
}
export function tourList(){
  return `<section>${heading('校园漫游')}<div class="pane-content scroll tourlist">
    ${tours.map(({title,desc,route,icon:ic},i)=>`<button data-do="tourStart:${i}" class="tour-card">
      <img src="${assets[['gate7','campus6','river1'][i]]}" alt="">
      <span class="tour-text"><b>${title}</b><em>${route.length} 站</em><small>${desc}</small></span>
      <span class="go">${icon('Play',16)}</span></button>`).join('')}
    </div></section>`;
}
export function tourPane(s){
  const {route,title}=tours[s.tourIndex],p=byId[route[s.stop]];
  return `<section>${heading(title,{append:`<button class="link" data-do="tourExit">更换路线</button>`})}
   <div class="scroll pane-content stops">
     ${p.photo?`<button class="pic" data-do="photo:${p.id}"><img src="${assets[p.photo]}" alt="${p.photoLabel||p.name}实景照片"><span>${icon('Expand',14)}${p.photoLabel||'查看实景'}</span></button>`:''}
     <h3>${p.name}</h3><p class="panel-copy">${p.about}</p>
     <ol>${route.map((id,i)=>`<li><button data-do="station:${i}" aria-pressed="${s.stop===i}"><i>${i+1}</i>${byId[id].name}${icon('ChevronRight',16)}</button></li>`).join('')}</ol>
   </div></section>`;
}
export function tourPlayer(s){
  const {route}=tours[s.tourIndex];
  const last=s.stop===route.length-1;
  return `<div class="playing-title"><small>校园漫游　${s.stop+1} / ${route.length}</small><b>${byId[route[s.stop]].name}</b></div>
   ${mini('prev','SkipBack','上一站')}
   ${mini('playTour',s.playing?'Pause':s.ended?'RotateCcw':'Play',s.playing?'暂停漫游':s.ended?'重新播放':'继续漫游','round')}
   ${mini('next','SkipForward',last?'回到第一站':'下一站')}
   <span class="split"></span>${mini('tourExit','X','退出漫游')}`;
}
export function walkPlayer(playing,street,canRoam,rate){
  return `${mini('walkToggle',playing?'Pause':'Play',playing?'暂停预览':'继续预览','round')}
    <div class="trace"><label for="walkRange">${street?'沿路漫游':'路线预览'} <span id="walkStatus">0%</span></label>
    <input id="walkRange" min="0" max="1000" type="range" step="1" value="0"></div>
    <button data-do="rate" class="speed" aria-label="${rate}× 预览倍速" title="切换预览倍速">${rate}×</button>
    ${canRoam?`<button data-do="switchView" class="swapview" title="${street?'俯瞰路线':'沿路漫游'}">${icon(street?'Map':'Footprints',17)}<span>${street?'俯瞰':'沿路'}</span></button>`:''}
    ${mini('walkEnd','X','结束预览')}`
}
