import {CampusView,site} from './scene.js';
import {openTour,cameraFor} from './immersive.js';
import {geoJSON,sketch} from './geo.js';
import {Ruler} from './measure.js';
import {campusGLB} from './exporter.js';
import {byId,places,tours} from './places.js';
import {network,followLine} from './routes.js';
import {travelPath,renderLocator} from './travel.js';
import {extent} from './ground.js';
import {Markers} from './markers.js';
import {Monitor} from './monitor.js';
import {hourNow,selectHour,valuesAt,metrics} from './telemetry.js';
import {$,$$,icon,mini,btn,hh,photo,help,about,sourcesInfo,toast,download,closeModal} from './ui.js';
import {modes,overview,findPlaces,detail,directions,tourList,tourPane,tourPlayer,walkPlayer} from './panels.js';
import {shell,Controls} from './controls.js';

const s={mode:'home',query:'',category:'featured',selected:'',collapsed:false,big:false,
  touring:false,tourIndex:0,stop:0,playing:false,ended:false,timer:null,
  walking:false,walkPlay:false,fraction:0,walkId:0,walkTime:0,walkLength:0,street:false,rate:1};
const route={from:'gate',to:'lib',result:null};
let paths,markers,ruler,monitor;
const panel=$('#pane'),keyword=$('#keyword'),player=$('#player'),legend=$('#legend'),side=$('#side'),stage=$('#stage');
const small=()=>matchMedia('(max-width:760px) and (orientation:portrait),(max-width:540px)').matches;
let controls=null,view=null,oldScroll=0,hovered='',overlay=[0,0,0,0],lastSmall=small();
function padding(){
  if(small()){
    const offset=s.collapsed?66:s.big?Math.min(stage.clientHeight*.69,540):Math.min(stage.clientHeight*.34,246);
    const top=$('#searchWrap').hidden?6:66;
    overlay=[6,10,top,offset+(s.walking||s.touring?92:78)]
  }else{
    const left=s.collapsed?10:side.offsetLeft+side.offsetWidth+10;
    const bottom=s.walking||s.touring?93:55;
    overlay=[left,Math.min(56,stage.clientWidth*.052),10,bottom]
  }
}
function current(){return s.mode==='data'?monitor.id:s.selected}
function hover(id,x,y){
  const el=$('#hovername');
  if(!byId[id]||s.walking||id===current()){el.hidden=true;id=''}
  if(hovered!==id||view.active!==current()){hovered=id;view.setSelection(current(),id)}
  if(!id)return;
  el.hidden=false;
  el.textContent=byId[id].name;
  el.style.transform='translate('+Math.min(x+13,view.width-el.offsetWidth-5)+'px,'+Math.max(0,y-34)+'px)'
}
function manual(){
  if(hovered)hover('');
  if(s.playing)pauseTour();
  if(s.walkPlay)pauseWalk();
}
function pick(id,x,y){
  if(s.mode==='measure'){ruler.add(view,x,y);refresh();return}
  if(id&&byId[id])visit(id);
  else if(s.mode==='home'&&s.selected)back();
}
function fallback(){
  if(s.walking)endWalk(true);
  if(s.mode==='route')refresh();
  controls?.sync();toast('已启用二维地图，三维展示需要 WebGL 2。',4100)
}
function home(){
  manual();if(s.walking)endWalk(false);view.stop();
  if(s.mode==='home'&&s.selected){s.selected='';refresh()}
  view.home()
}
function locate(ms=860){
  if(!view)return;
  if(s.street){view.faceAhead();return}
  if(s.walking)endWalk(false);
  view.stop();
  if(s.mode==='route'&&route.result)view.frameRoute(route.result.points,ms);
  else if(current())view.focus(current(),ms);
  else view.home(ms)
}
function updateMarkers(){
  const list=s.mode==='home'&&!s.selected&&(s.category!=='featured'||s.query.trim())?findPlaces(s):null;
  markers.set({mode:s.mode,selected:current(),list,rows:s.mode==='data'?monitor.rows:[],metric:monitor.metric,route,tour:s.touring||!!s.selected});
  view.invalidate()
}
function layout(immediate=false){
  stage.dataset.mode=s.mode;
  $('.toolbox .locate').hidden=s.mode==='measure'||s.mode==='home'&&!s.selected;
  $('.toolbox .ruler').hidden=!['home','measure'].includes(s.mode);
  $('.toolbox .ruler').setAttribute('aria-pressed',s.mode==='measure');
  stage.classList.toggle('collapsed',s.collapsed);stage.classList.toggle('raised',s.big);
  stage.classList.toggle('playing',s.walking||s.touring);
  stage.classList.toggle('street',s.street);
  $('#localView').hidden=!s.street;
  const locateLabel=s.street?'朝向路线前方':s.mode==='route'?'查看完整路线':'重新定位选中地点';
  const locateButton=$('.toolbox .locate');locateButton.title=locateLabel;locateButton.setAttribute('aria-label',locateLabel);
  side.classList.toggle('alone',s.walking||s.touring);
  const search=s.mode==='home'&&!s.selected;
  $('#searchWrap').hidden=!search;$('#cancel').hidden=!s.query;$('#short').hidden=!!s.query;
  panel.hidden=s.collapsed;
  $('#unfold').hidden=!s.collapsed;
  const text=s.selected?byId[s.selected].name:s.mode==='home'?'校园导览':s.mode==='measure'?'地图测量':modes[s.mode][0];
  $('#unfold').innerHTML=icon('PanelLeftOpen',17)+text;
  $('#dockWrap').hidden=s.walking||s.touring;
  player.hidden=!(s.walking||s.touring);
  legend.hidden=s.mode!=='data';
  if(s.mode==='data')legend.innerHTML=monitor.legend();
  if(small()&&!s.collapsed){
    const hd=$('.phead',panel);
    if(hd&&!$('[data-do="grow"]',hd)){
      hd.insertAdjacentHTML('afterbegin',mini('grow',s.big?'ChevronDown':'ChevronUp',s.big?'缩小面板':'展开面板','mini-btn grow'));
    }
  }
  padding();view.reframe(immediate)
}
function renderPanel(){
  if(s.mode==='home'){
    panel.innerHTML=s.selected?detail(byId[s.selected],monitor):overview(s,findPlaces(s));
  }else if(s.mode==='tour')panel.innerHTML=s.touring?tourPane(s):tourList();
  else if(s.mode==='route')panel.innerHTML=directions(route,Boolean(view.renderer));
  else if(s.mode==='data')panel.innerHTML=monitor.body();
  else if(s.mode==='measure')panel.innerHTML=ruler.body();
  if(s.touring)player.innerHTML=tourPlayer(s);
}
function refresh(){
  const prev=panel.contains(document.activeElement)?document.activeElement:null;
  const wasFocused=prev?.matches(':focus-visible');
  const key=prev?.dataset.do,id=prev?.id;
  $$('#nav button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.do==='mode:'+(s.mode==='measure'?'home':s.mode)));
  hover('');renderPanel();layout();updateMarkers();
  const target=id?$('#'+id,panel):key?$('[data-do="'+key+'"]',panel):null;
  if(target)target.focus({preventScroll:true});
  else if(wasFocused)$('.phead button',panel)?.focus({preventScroll:true})
}
function resetSearch(){
  s.query='';s.category='featured';keyword.value='';
}
function toMode(mode,action={}){
  controls.clear();
  if($('#dialog').open)closeModal();
  monitor.stop();pauseTour(false);endWalk(false);view.stop();
  if(s.mode==='measure'){ruler.end(view,true);controls.sync()}
  if(s.mode==='route'&&mode!=='route')view.setRoute();
  if(s.mode==='data'&&mode!=='data')view.colorBy();
  Object.assign(s,{mode,selected:'',big:false,collapsed:false,touring:false,playing:false,ended:false});resetSearch();
  if(mode==='route'){
    if(action.to){route.to=action.to;if(route.from===route.to)route.from=route.to==='gate'?'lib':'gate'}
    if(action.from){route.from=action.from;if(route.to===route.from)route.to=route.from==='lib'?'gate':'lib'}
    replan();return
  }
  if(mode==='data'){
    monitor.id=monitor.data[action.id]?action.id:'';view.colorBy(monitor.colors);
  }
  refresh();locate();
}
function replan(){
  if(s.walking)endWalk(false);
  view.stop();
  route.result=paths.route(route.from,route.to);
  view.setRoute(route.result?.points||[]);refresh();locate();
}
function visit(id){
  if(!byId[id])return;
  if(s.mode==='route'){route.to=id;s.collapsed=s.big=false;replan();return}
  if(s.mode==='data'){
    if(!monitor.data[id]){toast('当前数据源没有该地点的记录');return}
    monitor.id=id;s.collapsed=s.big=false;
    refresh();locate();return
  }
  if(s.mode==='tour'){
    const index=tours[s.tourIndex].route.indexOf(id);
    if(s.touring&&index>=0){goStation(index);return}
    toMode('home')
  }
  if(!s.selected)oldScroll=$('.place-list')?.scrollTop||0;
  keyword.blur();s.selected=id;s.collapsed=s.big=false;
  refresh();locate(920)
}
function back(){
  if(s.mode==='home'&&s.selected){
    s.selected='';s.collapsed=false;s.big=false;
    refresh();const list=$('.place-list');if(list)list.scrollTop=oldScroll;
    view.stop();view.home(820)
  }else toMode('home')
}
function collapse(value){
  s.collapsed=value;s.big=false;layout();if(!s.collapsed)refresh();
  const focus=value?$('#unfold'):$('[data-do="collapse"]',panel);
  focus?.focus({preventScroll:true});
  if(view.isHome)view.home(450);
  else if(!s.walking&&!s.playing&&current())locate(480)
}
function setPlanar(flat){
  manual();if(s.walking)endWalk(false);
  const active=view.isHome||!!current()||s.mode==='route';
  view.setMode(flat);controls.sync();if(active)locate(0)
}
function handleSearch(){
  s.query=keyword.value;s.collapsed=false;s.big=small()&&!!s.query;
  refresh();if(view.isHome)view.home(0)
}
function clear(){
  s.query='';s.big=false;keyword.value='';refresh();keyword.focus()
}
function renewMonitor(reset=false){
  if(s.mode!=='data')return;
  const old=$('.pane-content')?.scrollTop||0;
  const opened=$('.read-chart')?.open;
  view.colorBy(monitor.colors);refresh();
  if(!reset){
    const detail=$('.read-chart');if(detail)detail.open=opened;
    const content=$('.pane-content');if(content)content.scrollTop=old
  }else locate()
}
function displayTime(h){
  monitor.setHour(h);const value=hh(h);
  $('#timeSlot').value=h;$('#timeSlot').setAttribute('aria-valuetext',value);$('#hourReadout').textContent=value;
  $('#readings').innerHTML=monitor.metricsBody();
  const opened=$('.read-chart').open;
  $('#chart').innerHTML=monitor.chartBody();$('.read-chart').open=opened;
  $('#rankingList').innerHTML=monitor.rankings();$('#rankingHour').textContent=value;
  const count=valuesAt(monitor.data,h,monitor.id).n;
  $('#coverage').textContent=count?count+' 个上报点':'当前时段无记录';
  view.colorBy(monitor.colors);updateMarkers()
}
function playTime(){
  if(monitor.play)monitor.stop();
  else{
    monitor.play=true;monitor.live=false;
    monitor.playTimer=setInterval(()=>{if(!document.hidden&&!$('#dialog').open)displayTime((monitor.hour+1)%24)},1350);
  }
  const b=$('.play-time');b.title=monitor.play?'暂停回放':'播放全天';b.setAttribute('aria-label',b.title);
  b.innerHTML=icon(monitor.play?'Pause':'Play');
}

// 漫游按站切换。手动旋转、缩放或离开页面时暂停。
function startTour(i){
  toMode('tour');s.tourIndex=i;s.touring=true;s.playing=true;s.collapsed=small();
  if(view.planar&&view.renderer)view.setMode(false);
  controls.sync();goStation(0);
}
function pauseTour(update=true){
  clearTimeout(s.timer);
  if(!s.touring)return;
  s.playing=false;view.setOrbit(false);
  if(update)player.innerHTML=tourPlayer(s)
}
function goStation(n){
  clearTimeout(s.timer);
  const list=tours[s.tourIndex].route;
  s.ended=false;s.stop=(n+list.length)%list.length;
  s.selected=list[s.stop];s.big=false;
  refresh();locate(1450);
  if(s.playing){
    if(!view.motion&&!view.planar)view.setOrbit(true);
    s.timer=setTimeout(()=>{
      if(s.stop===list.length-1){s.ended=true;pauseTour();return}
      goStation(s.stop+1)
    },7600)
  }
}
function beginWalk(street=false){
  if(!route.result)return;
  view.stop();s.walking=true;s.walkPlay=true;s.big=false;s.rate=1;s.fraction=0;
  s.path=travelPath(route.result,byId[route.to]);
  s.walkWasPlanar=view.planar;
  walkCamera(street&&!!view.renderer,true);
  s.walkTime=performance.now()+670;
  s.walkId=requestAnimationFrame(walkStep)
}
function walkCamera(street,first=false){
  if(!s.walking)return;
  if(street&&view.planar){view.setMode(false);controls.sync()}
  view.stop();s.street=street;s.collapsed=street||small();s.big=false;
  view.streetMode(street);
  if(!street&&s.walkWasPlanar&&!view.planar){view.setMode(true);controls.sync()}
  s.walkLength=street?Math.max(11200,route.result.distance*86):Math.max(11500,Math.min(48000,route.result.distance*33));
  layout(true);player.innerHTML=walkPlayer(s.walkPlay,street,!!view.renderer,s.rate);
  $('#tracker').hidden=street;showWalk(first&&!street?620:0);
  $('#localView').classList.toggle('paused',!s.walkPlay);
  if(street)view.canvas.focus({preventScroll:true});
  else $('[data-do="walkToggle"]').focus({preventScroll:true});
}
function showWalk(ms=0){
  if(!s.walking)return;
  if(s.street){
    const at=s.path.sample(s.fraction);
    view.streetPoint(at,s.walkPlay);
    if($('#roadName').textContent!==at.name)$('#roadName').textContent=at.name;
    const distance=at.remain<.5?'已到达':'剩余 '+Math.round(at.remain)+' 米';
    if($('#roadRemaining').textContent!==distance)$('#roadRemaining').textContent=distance;
  }else{
    const [x,z]=s.walkPoint=followLine(route.result.points,s.fraction);
    view.fly({x,z,y:0,pitch:view.planar?Math.PI/2:1.01,range:Math.max(155,Math.min(360,view.height*.28)),yaw:0,framing:1},ms)
  }
  const slider=$('#walkRange'),percent=Math.round(s.fraction*100)+'%';
  slider.value=Math.round(s.fraction*1000);
  slider.setAttribute('aria-valuetext',percent);
  if($('#walkStatus').textContent!==percent)$('#walkStatus').textContent=percent;
}
function walkStep(now){
  if(!s.walking||!s.walkPlay)return;
  if(now>=s.walkTime){
    s.fraction=Math.min(1,s.fraction+Math.min(160,now-s.walkTime)*s.rate/s.walkLength);
    s.walkTime=now;showWalk()
  }
  if(s.fraction<1)s.walkId=requestAnimationFrame(walkStep);
  else{
    if(s.street)pauseWalk();else endWalk(true);
    toast('已到达 '+byId[route.to].name)
  }
}
function pauseWalk(){
  s.walkPlay=false;cancelAnimationFrame(s.walkId);
  $('#localView').classList.add('paused');
  const b=$('[data-do="walkToggle"]');if(!b)return;
  b.innerHTML=icon('Play');b.title=s.fraction>=1?'重新播放':'继续预览';b.setAttribute('aria-label',b.title)
}
function endWalk(recenter=true){
  if(!s.walking)return;
  pauseWalk();view.streetMode(false);s.walking=s.street=s.collapsed=false;s.walkPoint=null;
  if(s.walkWasPlanar&&!view.planar){view.setMode(true);controls.sync()}
  $('#tracker').hidden=true;layout(true);
  if(recenter){locate();$('[data-do="walk"]',panel)?.focus({preventScroll:true})}
}
function toggleWalk(){
  if(s.walkPlay){pauseWalk();return}
  s.walkPlay=true;view.stop();s.walkTime=performance.now();
  if(s.fraction>=1){s.fraction=0;view.faceAhead();showWalk()}
  $('#localView').classList.remove('paused');
  const b=$('[data-do="walkToggle"]');b.innerHTML=icon('Pause');b.title='暂停预览';b.setAttribute('aria-label',b.title);
  s.walkId=requestAnimationFrame(walkStep)
}
let writingModel=false;
async function saveGLB(){
  if(writingModel)return;
  writingModel=true;
  const button=$('[data-do="glb"]'),status=$('#exportStatus');
  const show=msg=>{if(status?.isConnected)status.textContent=msg};
  if(button)button.disabled=true;
  try{
    show('准备校园三维模型…');
    await new Promise(r=>setTimeout(r,50));
    const blob=await campusGLB(view,site,show);
    download(blob,'湖北工业大学校园模型·Blender精细版.glb');
    show('已生成 GLB，文件大小 '+(blob.size/1048576).toFixed(1)+' MB。')
  }catch(err){console.error(err);show('未能生成模型，请在内存充足的电脑上重试。')}
  finally{writingModel=false;if(button)button.disabled=false}
}
let panorama;
function immersive(id,initial='sphere'){
  if(view){manual();view.stop();controls.clear();if(monitor.play)playTime()}
  const focus=document.activeElement;
  panorama=openTour({id,initial,canModel:!view||!!view.renderer,
    showMap:start,exitFocus:focus?.matches('button')?focus:null,
    showPlace:place=>{toMode('home');visit(place)}
  });
}
function action(key,val){
  switch(key){
    case 'immersive':immersive(val||cameraFor(current()||null));break;
    case 'glb':saveGLB();break;
    case 'measure':
      if(s.mode==='measure'){action('measureEnd');return}
      ruler.before={mode:s.mode,selected:s.selected,collapsed:s.collapsed,big:s.big};
      ruler.begin(view);Object.assign(s,{mode:'measure',selected:'',collapsed:false,big:false});
      controls.sync();refresh();if(view.isHome)view.home(0);break;
    case 'measureEnd':
      if(s.mode!=='measure')return;
      Object.assign(s,ruler.before);ruler.end(view,true);controls.sync();refresh();if(view.isHome)view.home(0);break;
    case 'measureClear':ruler.points=[];refresh();break;
    case 'measureUndo':ruler.points.pop();refresh();break;
    case 'area':case 'distance':ruler.polygon=key==='area';refresh();break;
    case 'measureSave':ruler.save();break;
    case 'routeSave':
      if(route.result){
        const feature=sketch(site,route.result.points,false,byId[route.from].name+' 至 '+byId[route.to].name);
        download(new Blob([JSON.stringify(feature)],{type:'application/geo+json'}),'HBUT-步行路线.geojson')
      }
      break;
    case 'mode':toMode(val);break;
    case 'about':manual();about();break;
    case 'help':manual();help(!view.renderer);break;
    case 'sources':manual();sourcesInfo(places.length,view.model.trees);break;
    case 'geo':download(new Blob([JSON.stringify(site)],{type:'application/json'}),'HBUT-site-ODbL.json');break;
    case 'geojson':download(new Blob([JSON.stringify(geoJSON(site,places))],{type:'application/geo+json'}),'HBUT-校园空间数据.geojson');break;
    case 'category':
      s.category=val;s.collapsed=false;s.selected='';refresh();view.stop();view.home(520);break;
    case 'clear':clear();break;
    case 'visit':visit(val);break;
    case 'back':back();break;
    case 'photo':manual();photo(val);break;
    case 'collapse':collapse(true);break;
    case 'expand':collapse(false);break;
    case 'grow':s.big=!s.big;refresh();break;
    case 'plan':setPlanar(true);break;
    case 'model':setPlanar(false);break;
    case 'routeTo':toMode('route',{to:val});break;
    case 'routeFrom':toMode('route',{from:val});break;
    case 'swap':[route.from,route.to]=[route.to,route.from];replan();break;
    case 'routeFrame':endWalk(false);locate();break;
    case 'street':case 'walk':if(s.walking)endWalk(false);beginWalk(key==='street');break;
    case 'switchView':if(s.walking&&view.renderer)walkCamera(!s.street);break;
    case 'rate':
      s.rate=s.rate===1?2:s.rate===2?.5:1;
      $('[data-do="rate"]').textContent=s.rate+'×';
      $('[data-do="rate"]').setAttribute('aria-label',s.rate+'× 预览倍速');break;
    case 'walkEnd':endWalk();break;
    case 'walkToggle':toggleWalk();break;
    case 'tourStart':startTour(+val);break;
    case 'tourExit':toMode('tour');break;
    case 'playTour':
      if(s.playing)pauseTour();
      else{s.playing=true;goStation(s.ended?0:s.stop)}
      break;
    case 'station':goStation(+val);break;
    case 'prev':goStation(s.stop-1);break;
    case 'next':goStation(s.stop+1);break;
    case 'monitor':toMode('data',{id:val});break;
    case 'metric':monitor.metric=val;renewMonitor();break;
    case 'ranking':monitor.expanded=!monitor.expanded;renewMonitor();break;
    case 'playTime':playTime();break;
    case 'now':monitor.stop();monitor.live=monitor.source!=='本地文件';monitor.hour=selectHour(monitor.data,hourNow());renewMonitor();
      if(monitor.hour!==hourNow())toast('当前时段无数据，显示最后有记录的时段');break;
    case 'dataSource':if(monitor.play)playTime();monitor.sourceDialog();break;
    case 'chooseFile':$('#fileInput').click();break;
    case 'connect':monitor.connect();break;
    case 'template':case 'ids':case 'export':monitor.csv(key);break;
    case 'restoreDemo':monitor.use(monitor.demo,'模拟数据','');closeModal();toast('已切换到模拟数据');break;
    default:controls.act(key,val)
  }
}
function bindUI(){
  document.addEventListener('click',e=>{
    if(e.target===$('#dialog')){
      const r=e.target.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeModal();
      return
    }
    const button=e.target.closest('button[data-do]');
    if(button&&!button.disabled)action(...button.dataset.do.split(':'));
  });
  document.addEventListener('pointerdown',e=>{
    if(controls.pop&&!e.target.closest('#dockWrap'))controls.clear();
  },true);
  document.addEventListener('change',({target:t})=>{
    if(t.dataset.layer)view.setLayer(t.dataset.layer,t.checked);
    if(t.id==='solarDate'){
      if(!t.value||!t.validity.valid){t.value=view.solarDate;toast('请选择 1952 至 2100 年之间的日期');return}
      view.setLighting(view.clockTime,t.value);controls.sync()
    }
    if(t.id==='origin'||t.id==='destination'){
      route[t.id==='origin'?'from':'to']=t.value;
      if(small())s.big=false;replan()
    }
    if(t.id==='sensor'){monitor.id=t.value;s.big=false;refresh();locate()}
  });
  document.addEventListener('input',({target:t})=>{
    if(t===keyword)handleSearch();
    if(t.id==='timeSlot'){if(monitor.play)playTime();displayTime(+t.value)}
    if(t.id==='sunHour'){view.setLighting(+t.value/6);controls.sync()}
    if(t.id==='walkRange'){pauseWalk();s.fraction=+t.value/1000;if(s.street)view.faceAhead();showWalk()}
  });
  document.addEventListener('keydown',e=>{
    if(e.isComposing||e.metaKey||e.ctrlKey||e.altKey)return;
    if($('#dialog').open){
      if(e.key==='Enter'&&e.target.id==='endpoint'&&!$('[data-do="connect"]').disabled)monitor.connect();
      return
    }
    if(e.key==='Escape'){
      e.preventDefault();
      if(controls.pop){controls.clear();return}
      if(s.mode==='measure'){action('measureEnd');return}
      if(s.touring){toMode('tour');return}
      if(s.walking){endWalk();return}
      if(s.big){s.big=false;refresh();keyword.blur();return}
      if(s.selected){back();return}
      if(s.query){clear();return}
      if(view.orbit){view.setOrbit(false);return}
      keyword.blur();collapse(!s.collapsed);return
    }
    if(e.target===keyword&&e.key==='Enter'){const p=findPlaces(s)[0];if(p)visit(p.id);return}
    if(e.key===' '&&s.walking&&!e.target.matches('button,select,a')){e.preventDefault();if(!e.repeat)toggleWalk();return}
    if(e.target.matches('input,select,textarea'))return;
    if(e.key==='/'){
      e.preventDefault();if(s.mode!=='home'||s.selected)toMode('home');
      s.collapsed=false;layout();keyword.focus();keyword.select()
    }
    if(e.key.toLowerCase()==='h')home()
  });
  keyword.addEventListener('focus',()=>{
    if(s.collapsed){s.collapsed=false;layout()}
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden){manual();if(monitor.play)playTime()}else monitor.follow()});
  let timer;
  const resize=()=>{
    clearTimeout(timer);
    timer=setTimeout(()=>{
      if(small()!==lastSmall){lastSmall=small();s.big=false;s.collapsed=lastSmall&&(s.touring||s.walking);refresh()}
      layout(true);
      if(view.isHome)view.home(0);
      else if(s.mode==='route'&&!s.walking)locate(0);
      else if(current()&&!s.touring)locate(0);
      updateMarkers()
    },100)
  };
  window.addEventListener('resize',resize)
}
// Static links from the offline quick guide. Only known views and bundled IDs
// are accepted. A link never opens a sensor feed or starts a file download.
function followBookmark(){
  if($('#dialog').open&&$('#dialog').classList.contains('panorama'))panorama?.close();
  const [mode,a,b]=location.hash.slice(1).split('/');
  const valid=id=>Boolean(id)&&Object.hasOwn(byId,id);
  if(['360','render','dusk','compare','360dusk','360compare'].includes(mode)){
    if($('#dialog').open)closeModal();
    immersive(a,mode==='render'?'photo':mode==='360'?'sphere':mode);
    return
  }
  start();
  switch(mode){
    case 'place':
      if(valid(a)){toMode('home');visit(a)}break;
    case 'route':case 'street':
      route.from=valid(a)?a:'gate';route.to=valid(b)?b:'lib';
      toMode('route');
      if(mode==='street'&&view.renderer&&route.result){
        beginWalk(true);pauseWalk();s.fraction=.18;showWalk()
      }
      break;
    case 'tour':toMode('tour');break;
    case 'data':toMode('data',{id:valid(a)&&monitor.data[a]?a:''});break;
    case 'map':toMode('home');setPlanar(true);break;
    case 'night':
      toMode('home');
      if(view.renderer){setPlanar(false);view.setLighting(21);controls.sync()}
      break;
    case 'model':action('sources');break;
    case 'home':case '':toMode('home');break;
  }
}
function start(){
  // Let panoramas open without a hidden map, a second WebGL context or a
  // weather request. Build the map once, when the visitor actually needs it.
  if(view)return;
  shell();
  paths=network(site,places);markers=new Markers();ruler=new Ruler(site);
  monitor=new Monitor(renewMonitor);
  setInterval(()=>monitor.follow(),30000);
  $('#searchWrap').hidden=false;padding();
  view=new CampusView($('#scene'),{
    caption:()=>{
      if(s.mode==='data'){
        const m=metrics[monitor.metric];
        return [monitor.label,hh(monitor.hour),m.label+'（'+m.unit+'）',monitor.id?byId[monitor.id].name:''].filter(Boolean).join('  ·  ')
      }
      if(s.mode==='route'&&route.result)return byId[route.from].name+' → '+byId[route.to].name+'  ·  约 '+Math.round(route.result.distance)+' 米';
      if(s.selected)return byId[s.selected].name;
      return ''
    },
    padding:()=>overlay,draw:v=>{
      markers.draw(v);
      if(s.street&&v.street){renderLocator(v,$('#localView canvas'),extent);return}
      if(s.mode==='measure')ruler.draw(v);
      if(s.walking&&s.walkPoint){
        const [x,z]=s.walkPoint,[a,b]=v.project(x,z,2);
        const point=$('#tracker');point.hidden=false;
        point.style.transform='translate('+(a-9)+'px,'+(b-9)+'px)'
      }
    },manual,pick,hover,fallback,
    orbit:on=>$('[data-do="orbit"]').setAttribute('aria-pressed',String(on))
  });
  controls=new Controls(view,locate,home);
  bindUI();refresh();view.reframe(true);view.home(0);
  if(!view.renderer)fallback();
  requestAnimationFrame(()=>{
    $('#progress').classList.add('ready');
    setTimeout(()=>$('#progress').hidden=true,350)
  })
}
window.addEventListener('hashchange',followBookmark);
if(location.hash)followBookmark();else immersive('gate');
