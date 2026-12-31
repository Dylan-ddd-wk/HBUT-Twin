import { $, $$, icon, esc, download, assets, ext, photoSource } from './ui.js';
import {byId} from './places.js';
import {locator} from './locator.js';
import { makeLens, project, optics, clamp, RAD } from './lens.js';
import {stops} from './stops.js';
export {stops};
const station=new Map(stops.map(v=>[v.id,v]));
export const cameraFor=place=>stops.find(v=>v.place===place)?.id;
const button=(action,image,label,cls='')=>`<button type="button" class="lens-icon ${cls}" data-tour="${action}" title="${label}" aria-label="${label}">${icon(image,20)}</button>`;
const resource=(kind,id)=>document.getElementById('media-'+kind+'-'+id)?.textContent||'';
// Keep a single decoded 6K image in flight. A photo cache retaining all sixteen
// uncompressed panoramas could occupy over a gigabyte on a mobile device.
async function decodeSphere(src){
  if(typeof createImageBitmap==='function'&&src.startsWith('data:image/webp;base64,')){
    const data=src.slice(src.indexOf(',')+1);
    let bytes;
    if(Uint8Array.fromBase64)bytes=Uint8Array.fromBase64(data);
    else{
      const raw=atob(data);
      bytes=new Uint8Array(raw.length);
      for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
    }
    try{return await createImageBitmap(new Blob([bytes],{type:'image/webp'}))}catch{}
  }
  const img=new Image();img.decoding='async';img.src=src;await img.decode();return img
}
const short=n=>String(n).padStart(2,'0');
let last='gate';
const modes={sphere:'360° 全景',photo:'日景',dusk:'暮色',compare:'日暮对比'};
const panoramaKeys={photo:'sphere',dusk:'360dusk',compare:'360compare'};
const lightFor=Object.fromEntries(Object.entries(panoramaKeys).map(([key,id])=>[id,key]));
const template=canModel=>`
  <div class="pan-stage">
    <div class="pan-view">
      <img class="pan-photo" alt="" tabindex="0" draggable="false" aria-describedby="photo-instructions" hidden>
      <div class="pan-night" hidden aria-hidden="true"><img alt="" draggable="false"></div>
      <div class="pan-compare" hidden>
        <span class="split-line" aria-hidden="true"></span>
        <label class="scrub-bar">
          <input type="range" min="0" max="100" value="41" aria-label="日景与暮色分界">
          <span class="scrub-handle" aria-hidden="true">${icon('ChevronLeft',17)+icon('ChevronRight',17)}</span>
        </label>
        <span class="left-label" aria-hidden="true">日景</span>
        <span class="right-label" aria-hidden="true">暮色</span>
      </div>
      <canvas class="pan-lens" role="application" tabindex="0" aria-label="全景视角" aria-describedby="pan-instructions"></canvas>
      <div class="pan-links"></div>
      <span class="pan-spinner" hidden></span>
    </div>
    <header class="pan-top">
      <div class="pan-brand"><span class="signature" role="img" aria-label="湖北工业大学"></span><span>数字孪生校园</span></div>
      <div class="pan-right">
        <button class="pan-to-map" type="button" data-tour="map">${icon('Map',18)}${canModel?'三维地图':'校园地图'}</button>
        ${button('full','Maximize','进入全屏','pan-full')}
      </div>
    </header>
    <div class="pan-tools">
      <div class="pan-stack">
        ${button('plus','Plus','放大视角')+button('minus','Minus','缩小视角')+button('reset','Focus','恢复初始视角')}
      </div>
      <div class="pan-stack">
        ${button('spin','Rotate3d','自动环视')+button('pins','MapPin','显示地点跳转')}
      </div>
      ${button('chrome','Scan','隐藏界面','pan-clear')}
    </div>
    <footer class="pan-bottom">
      <div class="pan-summary">
        <div class="pan-caption">
          <p class="pan-count"><span></span><i></i><span></span></p>
          <div class="pan-title">
            <h1 id="dialogTitle" aria-live="polite"></h1>
            <div class="pan-actions">
              <button type="button" class="pan-locate" data-tour="locate">${icon('MapPinned',15)}定位</button>
              <button type="button" class="pan-locate" data-tour="reference" aria-controls="pan-reference" aria-expanded="false" title="查看校方实景照片">${icon('Camera',15)}实景</button>
            </div>
          </div>
        </div>
        <div class="pan-modes">
          <div class="pan-selectors">
            <div class="pan-switch" role="group" aria-label="浏览方式">
              <button type="button" data-tour="sphere" title="拖动查看四周">${icon('Orbit',17)}<span>360° </span>全景</button>
              <button type="button" data-tour="still" title="查看建筑摄影机画面">${icon('Image',17)}定帧</button>
            </div>
            <div class="pan-switch" role="group" aria-label="光照">
              <button type="button" data-tour="photo" title="日景">${icon('Sun',16)}日景</button>
              <button type="button" data-tour="dusk" title="暮色">${icon('Moon',16)}暮色</button>
              <button type="button" data-tour="compare" title="拖动对比日景和暮色" aria-label="日暮对比">${icon('Columns2',16)}对比</button>
            </div>
          </div>
          ${button('save','Download','下载当前渲染图')+button('strip','ChevronDown','收起地点栏')}
        </div>
      </div>
      <nav class="pan-browse" aria-label="全景地点" id="pan-browse">
        ${button('prev','ChevronLeft','上一站')}
        <ol>${stops.map(s=>`<li><button type="button" data-camera="${s.id}"><img alt="" draggable="false" src="${resource('thumb',s.id)}"><span>${s.name}</span></button></li>`).join('')}</ol>
        ${button('next','ChevronRight','下一站')}
      </nav>
      <div class="pan-meta">
        <span><span lang="en">Blender Cycles</span> 渲染 · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a></span>
        <span class="pan-prompt"></span>
      </div>
    </footer>
    <div class="pan-locator" role="img" hidden>
      <canvas aria-hidden="true"></canvas>
      <svg viewBox="-56 -56 112 112" aria-hidden="true">
        <path data-wedge fill="#ffbd4190" stroke="#ffda80" stroke-width="1.5"></path>
        <circle r="6" fill="#ffad25" stroke="white" stroke-width="3"></circle>
      </svg>
      <span></span>
    </div>
    <figure id="pan-reference" class="pan-reference" hidden aria-label="校方实景参照">
      <button type="button" class="ref-image" data-tour="enlarge" aria-expanded="false" aria-label="放大实景照片">
        <img alt="" draggable="false"><span>${icon('Expand',15)}</span>
      </button>
      <figcaption>
        <strong></strong>
        <span class="ref-source"></span>
        ${button('close-ref','X','收起实景照片')}
      </figcaption>
    </figure>
    <p id="pan-instructions" class="sr">拖动或方向键环顾，滚轮或加减号缩放，Home 复位。实景按钮显示校方照片。按 Esc 返回地图。使用上一页与下一页键切换地点。</p>
    <p id="photo-instructions" class="sr">双击或用加减号放大画面，用鼠标或方向键查看各处细节。Home 恢复全图。</p>
    <span role="status" class="pan-message" hidden></span>
  </div>`;

export function openTour({id=last,initial='sphere',showPlace,showMap,canModel=true,exitFocus}={}){
  const dialog=$('#dialog');
  if(dialog.open)return;
  const title=document.title;
  const events=new AbortController();
  const on=(node,type,fn,opts={})=>node.addEventListener(type,fn,{...opts,signal:events.signal});
  dialog.className='panorama';dialog.innerHTML=template(canModel);
  const root=dialog.firstElementChild;
  root.style.setProperty('--seal','url("'+assets.logo+'")');
  const find=key=>$(`[data-tour="${key}"]`,root);
  const canvas=$('.pan-lens',root),still=$('.pan-photo',root),rail=$('.pan-browse ol',root);
  const links=$('.pan-links',root),view=$('.pan-view',root),msg=$('.pan-message',root);
  const spinner=$('.pan-spinner',root),pointers=new Map();
  const evening=$('.pan-night img',root),compare=$('.pan-compare',root),divider=$('.scrub-bar input',root);
  const ref=$('.pan-reference',root),refImage=$('img',ref);
  const locatorBox=$('.pan-locator',root);
  let miniMap;
  let pan=null,spot,ended=false,request=0,zoom=1,twist=0,angle=0,config,frame=0,then=0,spin=false,skip=false;
  let mode='sphere',light='photo',ready=false,linksOn=false,pointButtons=[],timer=0,notifyTimer=0;
  const current=()=>mode==='sphere'?panoramaKeys[light]:mode;
  let pendingBitmap=Promise.resolve();
  let w=0,h=0,baseFov=63,pinch=0,onlyImage=false,hideStrip=false;
  let scale=1,dx=0,dy=0,photoW=1,photoH=1;
  const noMotion=matchMedia('(prefers-reduced-motion: reduce)');
  function tell(message){
    clearTimeout(notifyTimer);msg.textContent=message;msg.hidden=false;
    notifyTimer=setTimeout(()=>{msg.hidden=true},2750)
  }
  function pressed(key,val){find(key).setAttribute('aria-pressed',String(val))}
  function label(key,text,ic){
    const b=find(key);b.title=text;b.setAttribute('aria-label',text);
    if(ic)b.innerHTML=icon(ic,19)
  }
  function hideTools(hide){
    onlyImage=hide;root.classList.toggle('clean',hide);
    label('chrome',hide?'显示界面':'隐藏界面',hide?'Minimize':'Scan');
    if(hide)(mode==='sphere'?canvas:still).focus({preventScroll:true});
    resize()
  }
  function refSize(big){
    ref.classList.toggle('large',big);
    find('enlarge').setAttribute('aria-expanded',String(big));
    find('enlarge').setAttribute('aria-label',big?'缩小实景照片':'放大实景照片');
    $('.ref-image span',ref).innerHTML=icon(big?'Minimize':'Expand',15)
  }
  function reference(open){
    const p=byId[spot.id==='axis'?'lib':spot.place];
    const hasPicture=Boolean(p?.photo&&assets[p.photo]);
    find('reference').hidden=!hasPicture;
    const shown=hasPicture&&open;
    ref.hidden=!shown;find('reference').setAttribute('aria-expanded',String(shown));
    locatorBox.hidden=shown||!linksOn||mode!=='sphere';
    invalidate();
    if(!shown){refSize(false);refImage.removeAttribute('src');return}
    const title=spot.id==='axis'?'图书馆广场':(p.photoLabel||spot.name);
    refImage.alt=title+' · 校方实景照片，拍摄角度和时间与模型有差异';
    refImage.src=assets[p.photo];
    $('strong',ref).textContent=title+'实景';
    $('.ref-source',ref).innerHTML=ext(photoSource(p),'校方原页');
  }
  function closeRef(){
    const returnFocus=ref.contains(document.activeElement);
    reference(false);
    if(returnFocus)find('reference').focus({preventScroll:true})
  }
  function full(){
    find('full').hidden=!document.fullscreenEnabled;
    label('full',document.fullscreenElement?'退出全屏':'进入全屏',document.fullscreenElement?'Minimize':'Maximize')
  }
  function renderFrame(now){
    frame=0;
    if(ended||!ready||mode!=='sphere'||skip||document.hidden)return;
    if(spin&&then)twist+=Math.min(.07,(now-then)*.001)*.071;
    then=now;
    pan.draw(twist,angle,config,light==='compare'?+divider.value:100);
    if(linksOn&&!onlyImage){
      if(!locatorBox.hidden)miniMap?.face(twist,angle,config.fx);
      const used=[];
      for(const [b,dir] of pointButtons){
        const pt=project(dir,twist,angle,config);
        const x=pt&&pt[0]*w,y=pt&&pt[1]*h;
        b.hidden=!pt||x<59||x>w-84||y<77||y>h-(hideStrip?120:193)||used.some(([a,c])=>Math.abs(a-x)<117&&Math.abs(c-y)<43);
        if(!b.hidden){used.push([x,y]);b.style.transform=`translate(${x}px,${y}px) translate(-50%,-50%)`}
      }
    }
    if(spin)invalidate()
  }
  function invalidate(){if(!frame&&ready&&!ended&&!document.hidden&&!skip&&mode==='sphere')frame=requestAnimationFrame(renderFrame)}
  function setSpin(on){
    spin=on;then=0;pressed('spin',on);label('spin',on?'停止环视':'自动环视',on?'Pause':'Rotate3d');invalidate()
  }
  function resize(){
    if(!spot||ended)return;
    w=Math.max(1,view.clientWidth);h=Math.max(1,view.clientHeight);
    if(mode!=='sphere'){
      const fit=Math.min(w/(still.naturalWidth||w),h/(still.naturalHeight||h));
      photoW=fit*(still.naturalWidth||w);photoH=fit*(still.naturalHeight||h);
      adjustPhoto();return
    }
    const density=Math.min(devicePixelRatio||1,2,2560/w,2160/h);
    const W=Math.round(w*density),H=Math.round(h*density);
    if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
    if(light==='compare'){
      Object.assign(compare.style,{width:'100%',height:'100%',left:'0',top:'0'});
      updateDivider()
    }
    const aspect=w/h;
    baseFov=clamp(spot.fov+(aspect>1.93?7:0),38,aspect<.8?54:97);
    measure()
  }
  function measure(){
    const total=clamp(baseFov/zoom,25,Math.min(109,2*Math.atan(1.64*w/h)/RAD));
    zoom=baseFov/total;
    const bias=onlyImage?0:hideStrip?.032:h<365&&w>530&&spot.id==='axis'?.148:
      w<650&&h>=480?.052:clamp(54/h,.053,.109);
    config=optics(w,h,total,bias);
    invalidate()
  }
  function reset(){
    dx=dy=0;scale=1;zoom=1;twist=spot.yaw*RAD;angle=spot.pitch*RAD;setSpin(false);resize()
  }
  function adjustPhoto(){
    const limitX=Math.max(0,(photoW*scale-w)/2),limitY=Math.max(0,(photoH*scale-h)/2);
    dx=clamp(dx,-limitX,limitX);dy=clamp(dy,-limitY,limitY);
    // Keep the inscription in the near foreground clear of the filmstrip.
    // Hiding the interface always restores the entire uncropped frame.
    const lift=spot.id==='axis'&&!hideStrip&&!onlyImage&&w/h>1.16?
      Math.min(h*.109,photoH*.137)*Math.max(0,2-scale):0;
    still.style.transform=`translate(${dx}px,${dy-lift}px) scale(${scale})`;
    still.classList.toggle('magnified',scale>1.001);
    if(mode!=='sphere'){
      if(mode==='compare'){
        evening.style.transform=still.style.transform;
        const W=Math.min(w,photoW*scale),top=Math.max(0,(h-photoH*scale)/2-lift);
        const H=Math.min(h,(h+photoH*scale)/2-lift)-top;
        compare.style.width=W+'px';compare.style.height=H+'px';
        compare.style.left=(w-W)/2+'px';compare.style.top=top+'px';
        updateDivider()
      }
      find('minus').disabled=scale<=1.001;find('plus').disabled=scale>=5.999;
    }
  }
  function updateDivider(){
    const pct=Number(divider.value);
    const frame=Math.min(w,photoW*scale);
    const left=(w-frame)/2+frame*pct/100;
    divider.setAttribute('aria-valuetext',`日景 ${pct}%，暮色 ${100-pct}%`);
    compare.style.setProperty('--cut',pct+'%');
    if(mode==='sphere')invalidate();
    else evening.parentElement.style.clipPath=`inset(0 0 0 ${left}px)`;
    compare.classList.toggle('far-left',pct<21);
    compare.classList.toggle('far-right',pct>79)
  }
  function saveCompare(){
    // Capture the actual split viewport, without the divider, rail or toolbars.
    if(mode==='sphere'){
      const name=spot.name+'·全景日暮对比';
      const factor=Math.min(2560/w,2560/h);
      canvas.width=Math.round(w*factor);canvas.height=Math.round(h*factor);
      pan.draw(twist,angle,config,+divider.value);
      canvas.toBlob(blob=>{
        if(blob)download(blob,name+(blob.type==='image/webp'?'.webp':'.png'));
        else tell('图片生成失败，请重试')
      },'image/webp',.96);
      resize();return
    }
    const result=document.createElement('canvas');
    result.width=still.naturalWidth;result.height=still.naturalHeight;
    const ctx=result.getContext('2d');
    const frame=Math.min(w,photoW*scale);
    const cut=.5+((Number(divider.value)/100-.5)*frame-dx)/(photoW*scale);
    ctx.drawImage(still,0,0);
    ctx.beginPath();ctx.rect(Math.round(cut*result.width),0,result.width,result.height);ctx.clip();
    ctx.drawImage(evening,0,0,result.width,result.height);
    const name=spot.name+'·日暮对比';
    result.toBlob(blob=>{
      if(blob)download(blob,name+(blob.type==='image/webp'?'.webp':'.png'));
      else tell('图片生成失败，请重试');
      result.width=result.height=1
    },'image/webp',.95);
  }
  function aim(dx,dy){
    setSpin(false);twist+=dx;angle=clamp(angle+dy,-1.532,1.532);invalidate()
  }
  function toggleLinks(v){
    linksOn=v;links.hidden=!v||mode!=='sphere';pressed('pins',v);
    locatorBox.hidden=links.hidden||!ref.hidden;
    if(v){miniMap??=locator(locatorBox);miniMap.place(spot.eye)}
    label('pins',v?'隐藏方位图与地点跳转':'显示方位图与地点跳转');
    invalidate()
  }
  function markers(){
    links.replaceChildren();
    pointButtons=spot.next.map(id=>{
      const dest=station.get(id);
      const b=document.createElement('button');b.type='button';b.dataset.camera=id;b.hidden=true;
      b.innerHTML=icon('MapPin',15)+esc(dest.name)+icon('ChevronRight',14);
      b.setAttribute('aria-label','前往'+dest.name);
      links.append(b);
      const v=dest.eye.map((n,i)=>n-spot.eye[i]);
      const dist=Math.hypot(v[0],v[1]);
      if(dest.id!=='aerial'&&spot.id!=='aerial')v[2]=clamp(v[2],-dist*.2,dist*.12)+dist*.065;
      return [b,v]
    });
    toggleLinks(linksOn)
  }
  function setup(){
    try{pan=makeLens(canvas)}catch{pan=null}
    if(!pan){
      find('sphere').parentElement.hidden=true;
      find('map').innerHTML=icon('Map',18)+'校园地图';
      $('.pan-prompt',root).textContent='当前设备显示高清静帧'
    }
  }
  function setMode(value){
    light=lightFor[value]||(Object.hasOwn(panoramaKeys,value)?value:'photo');
    mode=pan&&Object.hasOwn(lightFor,value)?'sphere':light;
    const isPano=mode==='sphere';
    root.classList.toggle('in-photo',!isPano);
    canvas.hidden=!isPano;still.hidden=isPano;
    compare.hidden=light!=='compare';
    evening.parentElement.hidden=mode!=='compare';
    if(mode!=='compare')evening.removeAttribute('src');
    if(isPano)still.removeAttribute('src');
    else pan?.clear();
    const isDark=light==='dusk';
    if(rail.classList.contains('night-previews')!==isDark){
      rail.classList.toggle('night-previews',isDark);
      for(const b of $$('[data-camera]',rail))b.firstElementChild.src=resource(isDark?'blue':'thumb',b.dataset.camera)
    }
    find('pins').parentElement.hidden=!isPano;
    find('plus').disabled=find('minus').disabled=false;
    label('reset',isPano?'恢复初始视角':'恢复全图');
    pressed('sphere',isPano);pressed('still',!isPano);
    for(const key of Object.keys(panoramaKeys))pressed(key,light===key);
    label('save',isPano?(light==='compare'?'保存当前对比视角':'保存 360° 全景原图'):'保存'+modes[mode]+'图片');
    $('.pan-prompt',root).textContent=isPano?(matchMedia('(pointer: coarse)').matches?'单指环顾 · 双指缩放':'拖动环顾 · 滚轮缩放'):(pan?'双击或滚轮放大 · 拖动查看细节':'当前设备显示高清静帧 · 双击放大');
    if(light==='compare')$('.pan-prompt',root).textContent='拖动分界线对比 · '+(isPano?'上下区域环顾四周':'双击放大');
    setSpin(false);toggleLinks(linksOn);
    if(!isPano&&document.activeElement===canvas)still.focus({preventScroll:true})
  }
  async function load(next,kind=current()){
    if(ended)return;
    const preserve=spot?.id===next&&(mode==='sphere')===!!(pan&&Object.hasOwn(lightFor,kind));
    const token=++request;
    clearTimeout(timer);
    ready=false;spinner.hidden=true;find('save').disabled=true;root.classList.add('switching');
    timer=setTimeout(()=>{if(request===token&&!ready)spinner.hidden=false},270);
    spot=station.get(next)||stops[0];last=spot.id;
    setMode(kind);
    const active=$(`.pan-browse [data-camera="${spot.id}"]`,root);
    view.style.setProperty('--photo-backdrop','url("'+resource(light==='dusk'?'blue':'thumb',spot.id)+'")');
    pointers.clear();pinch=0;
    canvas.classList.remove('holding');still.classList.remove('holding');
    for(const b of $$('[data-camera]',rail))b.setAttribute('aria-current',b===active?'location':'false');
    const focused=links.contains(document.activeElement);
    if(focused)active.focus({preventScroll:true});
    const center=active.offsetLeft+active.offsetWidth*.5-rail.clientWidth*.5;
    rail.scrollTo({left:Math.max(0,center),behavior:noMotion.matches?'instant':'smooth'});
    const info=$$('.pan-count span',root);
    info[0].textContent=short(spot.index+1)+' / '+short(stops.length);
    info[1].textContent=spot.zone;
    $('#dialogTitle',root).textContent=spot.name;
    document.title=spot.name+' · '+(mode==='sphere'?'360° 全景':'定帧')+' · '+modes[light]+' | 湖北工业大学数字孪生校园';
    canvas.setAttribute('aria-label',spot.name+'全景，'+modes[light]+'。'+spot.alt);
    still.alt=spot.name+'，'+modes[mode]+'。'+spot.alt;
    find('locate').hidden=!spot.place;
    find('locate').setAttribute('aria-label','在地图中定位'+spot.name);
    reference(!ref.hidden);
    markers();if(!preserve)reset();
    try{
      if(mode==='sphere'){
        const kinds=light==='compare'?['sphere','night']:[light==='dusk'?'night':'sphere'];
        pendingBitmap=pendingBitmap.catch(()=>{}).then(async()=>{
          for(const [index,type] of kinds.entries()){
            if(ended||token!==request)return;
            const decoded=await decodeSphere(resource(type,spot.id));
            try{
              if(ended||token!==request)return;
              pan.load(decoded,index,kinds.length===2)
            }finally{decoded.close?.()}
          }
        });
        await pendingBitmap
      }else{
        still.src=resource(mode==='compare'?'photo':mode,spot.id);
        if(mode==='compare')evening.src=resource('dusk',spot.id);
        await Promise.all([still.decode(),mode==='compare'?evening.decode():null])
      }
      if(ended||token!==request)return;
      ready=true;find('save').disabled=false;resize();invalidate()
    }catch(err){
      if(ended||token!==request)return;
      if(mode==='sphere'){tell('全景暂不可用，已切换到高清定帧');return load(spot.id,light)}
      tell('当前画面加载失败，请切换其他地点')
    }finally{
      if(token===request){clearTimeout(timer);spinner.hidden=true;root.classList.remove('switching')}
    }
  }
  function step(d){load(stops[(spot.index+d+stops.length)%stops.length].id)}
  function cleanup(silent=false){
    if(ended)return;
    ended=true;request++;events.abort();
    clearTimeout(timer);clearTimeout(notifyTimer);cancelAnimationFrame(frame);
    observer.disconnect();pointers.clear();pan?.release();
    still.removeAttribute('src');evening.removeAttribute('src');refImage.removeAttribute('src');
    document.title=title;
    if(dialog.className==='panorama'&&!dialog.open){
      dialog.className='';dialog.replaceChildren();
      if(!silent){
        showMap?.();
        (exitFocus?.isConnected?exitFocus:$('.pan-entrance'))?.focus({preventScroll:true})
      }
    }
  }
  function exit(locate,silent=false){
    const target=spot.place;
    dialog.close();cleanup(silent);
    if(locate&&target)showPlace(target)
  }
  function zoomBy(f,x=w/2,y=h/2){
    if(mode!=='sphere'){
      const previous=scale;scale=clamp(previous*f,1,6);
      const ratio=scale/previous;
      dx=dx*ratio+(x-w/2)*(1-ratio);dy=dy*ratio+(y-h/2)*(1-ratio);
      adjustPhoto();return
    }
    setSpin(false);zoom*=f;measure()
  }
  function pointerDist(){
    const [[a,b],[x,y]]=pointers.values();
    return Math.max(1,Math.hypot(a-x,b-y))
  }
  function endPointer(e){
    pointers.delete(e.pointerId);pinch=pointers.size===2?pointerDist():0;
    if(!pointers.size)e.currentTarget.classList.remove('holding')
  }
  function beginPointer(e){
    if(e.button!==0)return;
    setSpin(false);pointers.set(e.pointerId,[e.clientX,e.clientY]);
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.classList.add('holding');
    if(pointers.size===2)pinch=pointerDist();
  }
  function movePointer(e){
    const prev=pointers.get(e.pointerId);
    if(!prev)return;
    pointers.set(e.pointerId,[e.clientX,e.clientY]);
    if(pointers.size===2){
      const gap=pointerDist(),[[a,b],[c,d]]=pointers.values();
      if(pinch)zoomBy(gap/pinch,(a+c)/2,(b+d)/2);
      pinch=gap;return
    }
    if(mode!=='sphere'){dx+=e.clientX-prev[0];dy+=e.clientY-prev[1];adjustPhoto();return}
    const gain=2*config.fx/w;
    aim((prev[0]-e.clientX)*gain,(e.clientY-prev[1])*gain)
  }
  for(const surface of [canvas,still]){
    on(surface,'pointerdown',beginPointer);
    on(surface,'pointermove',movePointer);
    for(const event of ['pointerup','pointercancel','lostpointercapture'])on(surface,event,endPointer);
    on(surface,'wheel',e=>{
      e.preventDefault();zoomBy(Math.exp(clamp(-.00149*e.deltaY*(e.deltaMode?13:1),-.32,.32)),e.clientX,e.clientY)
    },{passive:false});
  }
  on(still,'dblclick',e=>{if(scale>1.02)reset();else zoomBy(w<600?3:2,e.clientX,e.clientY)});
  on(canvas,'dblclick',reset);
  on(canvas,'webglcontextlost',e=>{e.preventDefault();pan=null;setupFallback()});
  function setupFallback(){find('sphere').parentElement.hidden=true;if(mode==='sphere')load(last,light)}
  on(divider,'input',updateDivider);
  on(root,'click',async e=>{
    const stationButton=e.target.closest('[data-camera]');
    if(stationButton){load(stationButton.dataset.camera);return}
    const act=e.target.closest('[data-tour]')?.dataset.tour;
    switch(act){
      case 'map':exit(false);break;
      case 'locate':exit(true);break;
      case 'reference':
        reference(ref.hidden);
        if(!ref.hidden&&root.classList.contains('by-keyboard'))find('enlarge').focus({preventScroll:true});
        break;
      case 'enlarge':refSize(!ref.classList.contains('large'));break;
      case 'close-ref':closeRef();break;
      case 'prev':step(-1);break;
      case 'next':step(1);break;
      case 'reset':reset();break;
      case 'plus':zoomBy(1.23);break;
      case 'minus':zoomBy(1/1.23);break;
      case 'spin':setSpin(!spin);break;
      case 'pins':toggleLinks(!linksOn);break;
      case 'chrome':hideTools(!onlyImage);break;
      case 'sphere':if(mode!=='sphere')load(spot.id,panoramaKeys[light]);break;
      case 'still':if(mode==='sphere')load(spot.id,light);break;
      case 'photo':case 'dusk':case 'compare':
        if(light!==act)load(spot.id,mode==='sphere'?panoramaKeys[act]:act);break;
      case 'full':
        try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
        catch{tell('浏览器未允许全屏')}
        break;
      case 'strip':
        hideStrip=!hideStrip;rail.parentElement.hidden=hideStrip;
        find('strip').setAttribute('aria-expanded',String(!hideStrip));
        label('strip',hideStrip?'展开地点栏':'收起地点栏',hideStrip?'ChevronUp':'ChevronDown');resize();
        if(!hideStrip)$('[aria-current=location]',rail)?.scrollIntoView({block:'nearest',inline:'center'});
        break;
      case 'save':{
        if(light==='compare'){saveCompare();break}
        const link=document.createElement('a');
        link.href=resource(mode==='sphere'&&light==='dusk'?'night':mode,spot.id);
        // The offline data URLs and the hosted image files are both WebP.
        link.download=spot.name+(mode==='sphere'?'·360全景':'')+'·'+modes[light]+'.webp';
        link.click();
        break
      }
    }
  });
  function dismissOverlay(e){
    if(onlyImage){e.preventDefault();hideTools(false)}
    else if(!ref.hidden){e.preventDefault();if(ref.classList.contains('large'))refSize(false);else closeRef()}
  }
  on(dialog,'cancel',dismissOverlay);
  on(dialog,'close',()=>{if(!dialog.open)cleanup()});
  on(dialog,'pointerdown',()=>root.classList.remove('by-keyboard'),{capture:true});
  on(dialog,'keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    const k=e.key;
    if(k==='Escape'){dismissOverlay(e);return}
    if(e.target!==divider&&(k==='PageDown'||k==='PageUp')){e.preventDefault();step(k==='PageDown'?1:-1);return}
    if(k?.toLowerCase()==='i'){e.preventDefault();hideTools(!onlyImage);return}
    if(k==='Tab')root.classList.add('by-keyboard');
    if(e.target!==canvas&&e.target!==still)return;
    const d=.079/zoom;
    const moves={ArrowLeft:[-d,0],ArrowRight:[d,0],ArrowDown:[0,-d],ArrowUp:[0,d]};
    if(Object.hasOwn(moves,k)){
      e.preventDefault();
      if(mode!=='sphere'){
        const [a,b]=moves[k];dx-=a*zoom*755;dy+=b*zoom*755;adjustPhoto()
      }else aim(...moves[k])
    }
    if(k==='Home'){e.preventDefault();reset()}
    if(k==='+'||k==='=')zoomBy(1.16);
    if(k==='-')zoomBy(1/1.16);
  });
  on(document,'fullscreenchange',full);
  on(document,'visibilitychange',()=>{then=0;if(!document.hidden)invalidate()});
  on(view,'contentvisibilityautostatechange',e=>{skip=e.skipped;then=0;if(!skip)invalidate()});
  const observer=new ResizeObserver(resize);observer.observe(view);
  find('strip').setAttribute('aria-controls','pan-browse');
  find('strip').setAttribute('aria-expanded','true');
  full();dialog.showModal();setup();load(id,initial);
  if(mode==='sphere')canvas.focus({preventScroll:true});
  else still.focus({preventScroll:true});
  return {close:()=>exit(false,true)}
}

