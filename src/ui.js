import {icons,assets} from 'campus:assets';
import {byId,places,categories,sources} from './places.js';
export {assets};
export const $=(q,root=document)=>root.querySelector(q);
export const $$=(q,root=document)=>[...root.querySelectorAll(q)];
export const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const icon=(key,size=18)=>'<svg aria-hidden="true" class="ico" viewBox="0 0 24 24" width="'+size+'" height="'+size+'">'+(icons[key]||icons.MapPin)+'</svg>';
export const mini=(action,ic,label,cls='mini-btn')=>`<button class="${cls}" data-do="${action}" aria-label="${label}" title="${label}">${icon(ic,18)}</button>`;
export const btn=(action,title,ic,cls='secondary')=>`<button class="${cls}" data-do="${action}">${ic?icon(ic):''}${title}</button>`;
export const ext=(key,label)=>`<a href="${sources[key][1]}" target="_blank" rel="noreferrer">${label||sources[key][0]} ${icon('ArrowUpRight',13)}</a>`;
export const fmt=(n,k=0)=>n==null?'—':n.toLocaleString('zh-CN',{minimumFractionDigits:k,maximumFractionDigits:k});
export const hh=h=>String(h).padStart(2,'0')+':00';
export const metersLabel=n=>n>999?(n/1000).toFixed(2)+' 公里':Math.round(n)+' 米';
export function heading(title,{back=false,count='',append='',collapse=true}={}){
  return `<div class="phead">${back?mini('back','ChevronLeft','返回地点列表','mini-btn back'):''}<h2>${title}</h2>${count!==''?'<span class="count">'+count+'</span>':''}${append}${collapse?mini('collapse','PanelLeftClose','收起面板'):''}</div>`
}
export function placeCard(p){
  const [_,color]=categories[p.cat];
  const media=p.photo?`<img src="${assets[p.photo]}" alt="" draggable="false">`:`<span class="picicon" style="--pin:${color}">${icon(p.icon,23)}</span>`;
  return `<li><button class="place" data-do="visit:${p.id}">${media}<span class="text"><b>${p.name}</b><small>${p.zone}<i></i>${p.kind}</small></span>${icon('ChevronRight',17)}</button></li>`
}
export function selectPlaces(id,value,caption){
  return `<label class="sr" for="${id}">${caption}</label><select id="${id}">${Object.entries(categories).map(([cat,[label]])=>`<optgroup label="${label}">${places.filter(p=>p.cat===cat).map(p=>`<option value="${p.id}" ${p.id===value?'selected':''}>${p.name}</option>`).join('')}</optgroup>`).join('')}</select>`
}
export function compass(){
  const marks=Array.from({length:32},(_,i)=>`<path d="M32 2v${i%4?2.4:4}" transform="rotate(${i*11.25} 32 32)" stroke="${i%4?'#9eabb9':'#51647b'}" stroke-width="${i%4?1:1.3}"/>`).join('');
  return `<button id="needle" data-do="north" title="指北 · 点击朝北" aria-label="视角朝北"><svg class="dial" viewBox="0 0 64 64" aria-hidden="true">${marks}
    <g id="arrow"><path d="M32 14L40.35 32L32 30.1L23.65 32Z" fill="#ee4b46"/><path d="M32 14L23.65 32L32 30.1Z" fill="#cb3037"/>
    <path d="M32 50L23.65 32L32 30.1L40.35 32Z" fill="#a1afbe"/><path d="M32 50L32 30.1L40.35 32Z" fill="#53667c"/></g>
    <g id="letter"><circle r="6.4" fill="white"/><text y="3.5" fill="#293c51" font-size="10.8" font-weight="750" text-anchor="middle">N</text></g></svg></button>`
}
export function toast(message,ms=2550){
  const el=$('#toast');clearTimeout(toast.timer);el.textContent=message;el.classList.add('show');
  toast.timer=setTimeout(()=>{el.classList.remove('show')},ms)
}
export function download(blob,name){
  const href=URL.createObjectURL(blob);
  const link=document.createElement('a');link.href=href;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(href),15000);
}
export function modal(title,body,size=''){
  const dialog=$('#dialog');dialog.className=size;
  dialog.innerHTML=`<div class="modal-head"><h1 id="dialogTitle">${title}</h1><form method="dialog"><button class="iconbtn" autofocus aria-label="关闭窗口">${icon('X',21)}</button></form></div><div class="modal-body">${body}</div>`;
  if(!dialog.open)dialog.showModal();dialog.scrollTop=0
}
export function closeModal(){ $('#dialog').close() }
export function photo(id){
  const p=byId[id];if(!p?.photo)return;
  const label=p.photoLabel||p.name;
  modal(label+' · 校园实景',`<img class="bigpic" src="${assets[p.photo]}" alt="${label}实景"><div class="info-link">影像来源 ${ext(photoSource(p))}</div>`,'large')
}
export function photoSource(p){
  if(p.photo?.startsWith('views'))return 'gym';
  if(p.photo?.startsWith('campus'))return 'school';
  return p.id==='electric'?'first':p.source;
}
export function help(noGPU){
  const mouse=[
    ['Orbit','全景漫游','点地图右侧的全景按钮。拖动环顾，滚轮或双指缩放。切换全景或定帧后，可在原地查看日景、暮色，或拖动分界线对比。Home 复位，Page Up / Down 换地点，I 隐藏界面，Esc 返回。'],
    ['Move','平移','按住左键拖动，或用方向键。'],
    ['Orbit','旋转视角','按住右键或 Shift 加左键拖动。A、D 旋转，W、S 调整俯仰。'],
    ['ZoomIn','缩放','滚轮围绕指针位置缩放，也可以按 + 或 −。'],
    ['Ruler','测量','在校园总览点右侧直尺，依次落点估算距离和面积。按 Esc 返回原视角。'],
    ['Footprints','沿路漫游','在路线规划中选沿路漫游。拖动环顾，空格键暂停或继续，俯瞰按钮切换视角。'],
    ['MousePointer2','查看详情','点击建筑或标注。按 / 搜索地点，按 Esc 收起当前面板。'],
    ['Smartphone','触屏操作','单指拖动平移，双指捏合缩放、转动旋转、上下移动调整俯仰。'],
    ['Compass','回到全景','点击右侧复位键，或按 H。点击指南针让视角朝北。']
  ];
  modal('操作指南',`${noGPU?'<p class="warning">当前浏览器未启用 WebGL 2，已切换到二维地图。可尝试开启浏览器图形加速后重新打开本页。</p>':''}
    <div class="guide">${mouse.map(([i,h,d])=>`<div>${icon(i,20)}<b>${h}</b><span>${d}</span></div>`).join('')}</div>
    <div class="btnrow">${btn('about','学校概况','University')}${btn('sources','数据与模型说明','Info','soft')}</div>`)
}
export function about(){
  modal('湖北工业大学',`<figure class="intro-pic"><img alt="教一楼与晨曦路" src="${assets.campus2}"><figcaption>厚德博学　求实创新</figcaption></figure>
    <div class="facts"><div><b>1952<span> 年</span></b>创建时间</div><div><b>1,600<span> 余亩</span></b>校园占地</div><div><b>110<span> 余万㎡</span></b>校舍建筑面积</div></div>
    <p>湖北工业大学（HBUT）坐落于武汉南湖畔，是一所以工学为主、多学科协调发展的大学。学校以绿色工业为学科特色。由东门跨过巡司河，沿晨曦路一直向西，可以来到图书馆前的开阔广场。</p>
    <p class="address">${icon('MapPin',17)}武汉市洪山区南李路 28 号</p>
    <div class="info-link">校情数据截至 2026 年 10 月 20 日 ${ext('school','学校官网')}</div>
    <div class="btnrow">${btn('sources','建模依据','Info')}${btn('tourStart:0','从东门开始漫游','Play','primary')}</div>`)
}
export function sourcesInfo(count,treeCount){
  modal('数据与模型说明',`
    <p class="notice">本项目为独立制作的校园三维示意模型，供学习与展示使用。没有接入学校内部系统。</p>
      <h2>全景与日暮对比</h2><p>8 个地点的日景和暮色使用 Blender Cycles 离线渲染，全景与定帧均可拖动分界线对比。窗灯、街灯和校外街景均为示意。环境光与部分材质来自 <a href="https://polyhaven.com/" target="_blank" rel="noreferrer">Poly Haven</a>。三维地图使用轻量模型，日照与图层调整只作用于地图。</p>
    <h2>空间范围与精度</h2><p>以湖北工业大学南李路校园为主体，整理 ${count} 个地点。参考 ${ext('map')} 与 ${ext('osm')} 的道路、河道和建筑轮廓，在局部米制坐标中重建。周边浅色体块只表示环境。模型含约 ${fmt(treeCount)} 株示意树木，位置为程序生成。</p>
    <p>部分层高、屋顶、立面、景观及步道依据照片或校园示意图估算。教学楼按建筑群建模。新建项目、楼间关系与现场可能有差异，未进行实地测绘。比例尺为画面中心附近的估算值。</p>
    <h2>路线和运行数据</h2><p>路线连接步道上的参考点，步行时间按 75 米/分钟估算，未考虑门禁、临时封闭与无障碍条件。出行请结合现场标识。</p>
    <p>按校园经纬度、选定日期和武汉时间，用 ${ext('solar')} 计算太阳方向。默认预览当天上午 10:30。阴影、夜景灯光和街景仅供展示，未模拟云量、地形或测光。</p>
    <p>运行监测默认使用按楼宇类型生成的 24 小时模拟序列。可切换到导入文件或只读 HTTP 数据源。人数为楼内汇总数，温度为已上报点位的算术平均值。天气来自 ${ext('meteo')}（CC BY 4.0）提供的武汉附近网格数据，与楼宇数据相互独立。</p>
    <h2>校方资料与影像</h2>
    <div class="source-list">${Object.keys(sources).filter(k=>!['meteo','osm','solar'].includes(k)).map(k=>ext(k)).join('')}</div>
    <p class="fine">校徽、校名图样和实景图片来源于湖北工业大学及其相关网站，权益归相应权利人。对外使用请先确认所需授权。模型、步道与地点数据可在源代码中复查。</p>
    <h2>开放数据与软件</h2>
    <p>地理数据由 ${ext('osm')} 贡献，本地整理后的空间数据库按 <a target="_blank" rel="noreferrer" href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL 1.0</a> 提供。渲染采用 Three.js，界面图标采用 Lucide。</p>
    <p>可下载局部米制建模底图，或导出带经纬度的 GeoJSON，在地理信息软件中查看。图中部分小路采用描述性名称。</p>
    <h2>导出模型</h2>
    <p>GLB 保留按地点分组的建筑、道路、绿化、标识和 Blender 地标细节。仅导出静态日景，省略部分远景、动态数据和网页控件。建议在电脑上生成。</p>
    <div class="btnrow">${btn('glb','三维模型 GLB','Box','primary')}${btn('geo','建模底图','Download','soft')}${btn('geojson','GeoJSON','Download','soft')}</div>
    <div id="exportStatus" class="small" role="status"></div>`,'wide');
}

