import {$,$$,assets,icon,compass,mini,modal,ext,btn,hh,toast,download} from './ui.js';
import {modes} from './panels.js';
import {hourNow,dateInWuhan,weatherKind} from './telemetry.js';
import {NORTH} from './scene.js';
import {formatHour,wuhanDate} from './sun.js';
let weather=null,fetching=false,lastFetch=0;

function time(){
  const local=dateInWuhan().toISOString();
  $('#time').textContent=local.slice(11,19);
  $('#time').dateTime=local.slice(0,19)+'+08:00';
  $('#time').title=local.slice(0,10)+' 武汉时间';
}
function weatherKey(){
  const el=$('#weather'),h=hourNow();
  const [label,ic]=weather?weatherKind(weather.weather_code,h>=6&&h<18):['武汉市','MapPin'];
  el.innerHTML=icon(ic,19)+(weather?Math.round(weather.temperature_2m)+'°C':label);
  el.classList.toggle('sun',ic==='Sun');
  el.title='武汉市 · '+(weather?label+' · '+weather.time.replace('T',' '):'天气数据');
  el.setAttribute('aria-label',el.textContent+'，武汉市天气'+(weather?'，'+label:'与来源'))
}
export async function updateWeather(){
  if(fetching||document.hidden)return;
  if(navigator.onLine===false){weather=null;weatherKey();return}
  fetching=true;
  try{
    const r=await fetch('https://api.open-meteo.com/v1/forecast?latitude=30.483&longitude=114.302&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&timezone=Asia%2FShanghai',{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(7000)});
    if(!r.ok)throw Error('HTTP');
    const c=(await r.json()).current;
    if(!c||!['temperature_2m','relative_humidity_2m','weather_code','wind_speed_10m'].every(v=>Number.isFinite(c[v]))||!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(c.time))throw Error('format');
    weather=c;
  }catch{weather=null}
  finally{fetching=false;lastFetch=Date.now();weatherKey()}
  if($('#dialog').open&&$('#weatherInfo'))weatherModal()
}
export function weatherModal(){
  const c=weather,h=hourNow(),[desc,ic]=c?weatherKind(c.weather_code,h>=6&&h<18):['暂时无法获取天气','CloudOff'];
  modal('武汉 · 南湖片区',`<div class="weather-summary" id="weatherInfo">${icon(ic,39)}
     <div><b>${c?c.temperature_2m+' °C　'+desc:fetching?'正在读取天气…':desc}</b>
     <p>${c?'武汉时间 '+c.time.replace('T',' '):'联网后可以获取校园附近的天气信息。'}</p></div></div>
     ${c?`<div class="weather-row"><span>${icon('Droplets')} 相对湿度 <b>${c.relative_humidity_2m}%</b></span><span>${icon('Wind')} 风速 <b>${c.wind_speed_10m} km/h</b></span></div>`:''}
     <p>天气来自校园附近的气象网格，每 15 分钟尝试刷新。请求使用固定的校园坐标，不读取您的位置。模型光照与室内模拟温度独立设置。</p>
     <div class="info-link">${ext('meteo')} · CC BY 4.0 ${btn('refreshWeather','刷新','RefreshCw','link')}</div>`)
}
export function shell(){
  document.documentElement.style.setProperty('--seal','url("'+assets.logo+'")');
  $('#nav').innerHTML=Object.entries(modes).map(([id,[name,ic]])=>`<button data-do="mode:${id}" aria-pressed="${id==='home'}">${icon(ic,19)}${name}</button>`).join('');
  $('#helpkey').innerHTML=icon('CircleHelp',21);$('#helpkey').title='操作帮助';
  $('#fskey').hidden=!document.fullscreenEnabled;
  const fs=()=>{
    const on=Boolean(document.fullscreenElement),key=$('#fskey');
    key.innerHTML=icon(on?'Minimize':'Maximize',19);key.title=on?'退出全屏':'进入全屏';key.setAttribute('aria-label',key.title)
  };
  fs();document.addEventListener('fullscreenchange',fs);
  $('#lookup').insertAdjacentHTML('beforeend',icon('Search',21));
  $('#cancel').innerHTML=icon('X',18);
  $('#corner').innerHTML=compass()+`<div class="panel toolbox">${mini('zoomIn','Plus','放大','zoom')+mini('zoomOut','Minus','缩小','zoom')+mini('home','Scan','回到全景（H）','reset')+mini('locate','LocateFixed','重新定位选中地点','locate')+mini('measure','Ruler','地图测量','ruler')}</div>`;
  $('#corner').insertAdjacentHTML('beforeend',`<button type="button" class="pan-entrance" data-do="immersive" title="Blender 全景漫游" aria-label="全景漫游">${icon('Orbit',21)}<span>全景</span></button>`);
  $('#dock').innerHTML=`<div class="segment" role="group" aria-label="地图视角">
    <button data-do="model" aria-pressed="true" title="切换三维模型">3D</button><button data-do="plan" aria-pressed="false" title="切换二维地图">2D</button>
    </div><span class="split"></span>
    <button data-do="popover:layers" aria-expanded="false" aria-controls="popover">${icon('Layers',18)}图层</button>
    <button data-do="popover:light" aria-expanded="false" aria-controls="popover"></button>
    <button data-do="orbit" aria-pressed="false">${icon('Rotate3d',19)}环绕</button>
    <span class="split"></span><button id="shot" aria-label="保存模型截图" title="保存模型截图" data-do="shot">${icon('Camera',19)}</button>`;
  time();setInterval(time,1000);weatherKey();updateWeather();setInterval(updateWeather,900000);
  window.addEventListener('online',updateWeather);
  window.addEventListener('offline',()=>{weather=null;weatherKey();if($('#dialog').open&&$('#weatherInfo'))weatherModal()});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-lastFetch>900000)updateWeather()});
}
const periods=[['早晨','Sunrise','rise'],['日景','Sun','10.5'],['黄昏','Sunset','set'],['夜景','Moon','21']];
function period(v){return !v.day?3:v.solar.altitude<17?(v.clockTime<v.solar.noon?0:2):1}
export class Controls{
  constructor(view,locate,home){
    this.view=view;this.locate=locate;this.home=home;this.pop='';this.sync()
  }
  clear(){
    const key=$('[data-do="popover:'+this.pop+'"]');
    if(key){key.setAttribute('aria-expanded','false');if($('#popover').contains(document.activeElement))key.focus({preventScroll:true})}
    this.pop='';$('#popover').hidden=true;$('#popover').innerHTML='';
  }
  sync(){
    const v=this.view;
    $('[data-do="model"]').disabled=!v.renderer;
    $('#shot').disabled=!!v.measuring;
    $('#shot').title=v.measuring?'测量结果可在面板导出':'保存模型截图';
    $('[data-do="model"]').setAttribute('aria-pressed',String(!v.planar));
    $('[data-do="plan"]').setAttribute('aria-pressed',String(v.planar));
    $('[data-do="orbit"]').setAttribute('aria-pressed',String(v.orbit));
    $('[data-do="orbit"]').disabled=v.planar;
    $('[data-do="popover:light"]').disabled=v.planar;
    const i=period(v),[name,ic]=periods[i];
    $('[data-do="popover:light"]').innerHTML=icon(ic,19)+name;
    $('#stage').classList.toggle('night',!v.day&&!v.planar);
    if(this.pop==='light'){
      $$('#popover .tod button').forEach((b,n)=>b.setAttribute('aria-pressed',n===i));
      $('#lightReadout').textContent=formatHour(v.clockTime);
      $('#sunHour').value=Math.round(v.clockTime*6);
      $('#sunHour').setAttribute('aria-valuetext',formatHour(v.clockTime));
      $('#solarDate').value=v.solarDate;
      const {altitude,azimuth,rise,set}=v.solar;
      $('#sunPosition').textContent=v.day?'高度角 '+altitude.toFixed(1)+'°　方位角 '+azimuth.toFixed(1)+'°':'太阳位于地平线下 · 夜景灯光示意';
      $('#sunTimes').textContent='日出约 '+formatHour(rise)+'　日落约 '+formatHour(set)
    }
  }
  toggle(key){
    const open=this.pop!==key;this.clear();if(!open)return;
    const light=key==='light',v=this.view;
    const layers=[['labels','地点标注',v.labelsOn],['trees','绿化树木',v.treesOn],['context','周边建筑',v.contextOn,v.planar],['shadow','建筑阴影',v.sun.castShadow,v.planar]];
    $('#popover').innerHTML=`<header><h2>${light?'光照预览':'图层管理'}</h2>${mini('closePop','X','关闭')}</header>`+
      (light?`<div class="tod">${periods.map(([label,ic,h])=>`<button data-do="light:${h}">${icon(ic,20)}${label}</button>`).join('')}</div>
        <div class="sunDate"><label for="solarDate">日期</label><input type="date" id="solarDate" min="1952-01-01" max="2100-12-31"></div>
        <div class="section-head"><label for="sunHour">模拟时间</label><strong id="lightReadout"></strong></div>
        <input id="sunHour" type="range" min="0" max="143" step="1">
        <div id="sunPosition" class="small subtle"></div><div id="sunTimes" class="small subtle"></div>
        <button class="link sunlink" data-do="sunNow">${icon('Clock3',15)}使用当前时间</button>`:
        layers.map(([k,label,on,disabled])=>`<label class="switch">${label}<input type="checkbox" role="switch" data-layer="${k}" ${on?'checked':''} ${disabled?'disabled':''}></label>`).join(''));
    this.pop=key;$('#popover').hidden=false;
    $('[data-do="popover:'+key+'"]').setAttribute('aria-expanded','true');this.sync();
    $('#popover button')?.focus({preventScroll:true})
  }
  act(action,value){
    const v=this.view;
    switch(action){
      case 'popover':this.toggle(value);return;
      case 'closePop':this.clear();return;
      case 'light':{
        const hour=value==='rise'?v.solar.rise+.83:value==='set'?v.solar.set-.72:+value;
        v.setLighting(Math.round(hour*6)/6);this.sync();return
      }
      case 'sunNow':{
        const local=dateInWuhan();v.setLighting(local.getUTCHours()+local.getUTCMinutes()/60,wuhanDate());this.sync();return
      }
      case 'zoomIn':v.zoom(.76);return;
      case 'zoomOut':v.zoom(1.31);return;
      case 'home':this.home();return;
      case 'locate':this.locate();return;
      case 'north':v.manual();if(v.street){v.street.turn=NORTH-v.street.yaw;v.street.tilt=0;v.invalidate()}else v.fly({yaw:NORTH},630);return;
      case 'orbit':{
        const was=v.orbit;v.manual();v.setOrbit(!was);return
      }
      case 'shot':{
        const info=v.events.caption?.()||'';
        v.snapshot(info).toBlob(b=>{if(b){download(b,'湖工大校园-'+(v.planar?'平面图':'三维模型')+'.png');toast('已保存当前模型视图')}else toast('截图生成失败')},'image/png');return
      }
      case 'fullscreen':
        (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>toast('浏览器未允许全屏'));return;
      case 'weather':weatherModal();return;
      case 'refreshWeather':updateWeather();weatherModal();return;
    }
  }
}
