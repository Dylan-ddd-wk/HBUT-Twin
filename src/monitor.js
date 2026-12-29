import {ids,metrics,valuesAt,colorsAt,series,demoDay,asCSV,parseReadings,readSnapshot,hourNow,selectHour,ramp} from './telemetry.js';
import {byId} from './places.js';
import {$,$$,icon,mini,btn,fmt,hh,esc,heading,modal,download,toast,closeModal} from './ui.js';
const hex=c=>'#'+c.toString(16).padStart(6,'0');
const org=()=>Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',hour12:false,hour:'2-digit',minute:'2-digit',second:'2-digit'}).format(new Date());
function graph(arr,h){
  const values=arr.filter(Number.isFinite);
  const lower=Math.min(0,...values),upper=Math.max(0,...values);
  const spread=Math.max(1,upper-lower),low=lower<0?lower-spread*.06:0;
  const high=upper+(upper===lower?1:spread*.12);
  const y=n=>+(86-(n-low)/(high-low)*77).toFixed(2),x=i=>+(3+i*266/23).toFixed(2);
  let segments=[],path=[];
  for(let i=0;i<=24;i++){
    if(arr[i]==null){
      if(path.length){segments.push(path);path=[]}
    }else path.push([x(i),y(arr[i])])
  }
  return `<svg class="trend" aria-hidden="true" viewBox="0 0 272 109">
   <defs><linearGradient id="fillChart" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4f8aff" stop-opacity=".28"/><stop offset="1" stop-color="#4f8aff" stop-opacity=".035"/></linearGradient></defs>
   ${[15,39,62,86].map(z=>`<path d="M3 ${z}H269" stroke="#dce4ee" stroke-dasharray="3 3"/>`).join('')}
   ${lower<0?`<path d="M3 ${y(0)}H269" stroke="#8397ad" stroke-width="1.2"/><text x="3" y="${y(0)-3}" font-size="9.5" fill="#4b627c">0</text>`:''}
   ${segments.map(path=>path.length===1?`<circle cx="${path[0][0]}" cy="${path[0][1]}" r="3" fill="#1c68f2"/>`:`<path d="M${path.join('L')}L${path.at(-1)[0]},${y(0)} L${path[0][0]},${y(0)}Z" fill="url(#fillChart)"/><path d="M${path.join('L')}" fill="none" stroke="#2468ed" stroke-linejoin="round" stroke-width="2.2"/>`).join('')}
   <path stroke="#3872ea" stroke-width="1" stroke-dasharray="3 2" d="M${x(h)} 6V86"/>
   ${arr[h]==null?'':`<circle cx="${x(h)}" cy="${y(arr[h])}" r="4.4" stroke="white" stroke-width="2" fill="#135fe9"/>`}
   ${[0,6,12,18,23].map(i=>`<text x="${x(i)}" y="102" font-size="10" fill="#5e7087" text-anchor="${i===0?'start':i===23?'end':'middle'}">${String(i).padStart(2,'0')}:00</text>`).join('')}
  </svg>`;
}
export class Monitor {
  constructor(refresh) {
    this.refresh=refresh;this.demo=demoDay();this.data=this.demo;
    this.id='';this.hour=hourNow();this.metric='power';this.source='模拟数据';this.sourceName='';this.expanded=false;
    this.live=true;this.play=false;this.pollTimer=0;this.url='';this.epoch=0;this.error='';this.lastRead='';
  }
  get simulated(){return this.data===this.demo||this.source==='模拟接口'}
  get validIds(){return ids.filter(id=>this.data[id])}
  get label(){
    return this.error?'更新失败':this.source
  }
  get rows(){return valuesAt(this.data,this.hour).rows}
  get colors(){return colorsAt(this.rows,this.metric)}
  badge(){
    return `<button data-do="dataSource" class="tag ${this.simulated||this.error?'sim':'feed'}">${icon(this.error?'CircleAlert':'Database',13)}${this.label}${icon('ChevronDown',12)}</button>`
  }
  setHour(h){
    this.live=false;this.hour=h;
  }
  stop(){
    clearInterval(this.playTimer);this.play=false;
  }
  pausePolling(){
    this.epoch++;
    this.controller?.abort();clearTimeout(this.pollTimer)
  }
  follow(){
    if(this.live&&this.source!=='本地文件'){
      const h=selectHour(this.data,hourNow());
      if(h!==this.hour){this.hour=h;this.refresh()}
    }
  }
  chartBody(){
    const key=this.metric,{unit,precision,label}=metrics[key];
    const s=series(this.data,key,this.id);
    const max=Math.max(...s.filter(v=>v!==null)),peak=s.indexOf(max);
    const legend=peak<0?'暂无数据':'最高 '+fmt(max,precision)+' '+unit+' · '+hh(peak);
    return `<div class="section-head"><h3>全天${label}</h3><span>${legend}</span></div>${graph(s,this.hour)}
      <details class="read-chart"><summary>查看逐时数据</summary>
      <table><caption>${this.id?byId[this.id].name:'已上报楼宇'} · ${this.label}</caption><thead><tr><th scope="col">时刻</th><th scope="col">kW</th><th scope="col">人</th><th scope="col">°C</th></tr></thead>
      <tbody>${s.map((_,h)=>{const v=valuesAt(this.data,h,this.id);return `<tr><th scope="row">${hh(h)}</th><td>${fmt(v.power,1)}</td><td>${fmt(v.people)}</td><td>${fmt(v.temp,1)}</td></tr>`}).join('')}</tbody></table></details>`;
  }
  metricsBody(){
    const v=valuesAt(this.data,this.hour,this.id);
    return `<div class="metricgroup">${Object.entries(metrics).map(([key,m])=>`<button aria-pressed="${key===this.metric}" data-do="metric:${key}">
      <span>${icon(m.icon,14)}${m.short}</span><b>${fmt(v[key],m.precision)}</b><small>${m.unit}</small></button>`).join('')}</div>`;
  }
  body(){
    const id=this.id;
    const rows=this.rows;
    const n=valuesAt(this.data,this.hour,id).n;
    const sourceText=this.error?'上次更新 '+this.lastRead+'，数据可能过期':this.simulated?(this.lastRead?'本地演示 · 更新于 '+this.lastRead:'按时段模拟，非学校实测值'):this.sourceName+(this.lastRead?' · '+this.lastRead:'');
    return `<section>${heading('运行监测',{append:this.badge()})}
      <div class="pane-content scroll">
        <div class="subtle small source-line">${esc(sourceText)}</div>
        <label for="sensor" class="sr">查看楼宇</label>
        <div class="sensor-select">${icon('Building2',17)}
          <select id="sensor"><option value="">全部楼宇</option>${this.validIds.map(n=>`<option value="${n}" ${id===n?'selected':''}>${byId[n].name}</option>`).join('')}</select>
          ${icon('ChevronDown',16)}
        </div>
        <div id="readings">${this.metricsBody()}</div>
        <div class="section-head"><h3><label for="timeSlot">时段回放</label></h3><strong id="hourReadout">${hh(this.hour)}</strong>
        ${mini('playTime',this.play?'Pause':'Play',this.play?'暂停回放':'播放全天','mini-btn play-time')}</div>
        <input id="timeSlot" type="range" min="0" max="23" step="1" value="${this.hour}" aria-valuetext="${hh(this.hour)}">
        <div class="timeinfo"><span id="coverage">${n?(id?'1 个上报点':rows.length+' 个上报点'):'当前时段无记录'}</span><button data-do="now" class="link">${icon('Clock3',13)}当前时段</button></div>
        <div id="chart">${this.chartBody()}</div>
        <div class="section-head"><h3>${metrics[this.metric].label}排名</h3><span id="rankingHour">${hh(this.hour)}</span></div>
        <div id="rankingList">${this.rankings()}</div>
        <p class="small subtle">功率与人数按上报楼宇求和，温度取平均。聚合数据不代表全校总量。</p>
        <div class="btnrow">${btn('dataSource','接入数据','Database','soft')}${btn('export','导出 CSV','Download')}</div>
      </div>
    </section>`
  }
  rankings(){
    const m=this.metric,unit=metrics[m].unit;
    const list=[...this.rows].sort((a,b)=>b[m]-a[m]);
    if(!list.length)return '<p class="small subtle">此时段没有上报数据</p>';
    const items=list.slice(0,this.expanded?list.length:5).map((row,i)=>`<li><button data-do="visit:${row.id}" ${row.id===this.id?'aria-current="true"':''}><span>${i+1}</span><b>${byId[row.id].name}</b><em>${fmt(row[m],metrics[m].precision)} ${unit}</em></button></li>`).join('');
    const toggle=list.length<=5?'':`<button class="link rank-switch" data-do="ranking" aria-expanded="${this.expanded}" aria-controls="ranked">${this.expanded?'收起排名':'查看全部 '+list.length+' 个点位'}${icon(this.expanded?'ChevronUp':'ChevronDown',14)}</button>`;
    return `<ol id="ranked" class="ranking">${items}</ol>${toggle}`;
  }
  legend(){
    const m=metrics[this.metric],width=(m.max-m.min)/5;
    return `<div><b>${m.label} · ${m.unit}</b><span>${this.label}</span></div><div class="ramp">${ramp.map((c,i)=>`<i style="background:${hex(c)}" title="${i===0?'低于 '+(m.min+width):i===4?'不低于 '+(m.min+width*4):(m.min+width*i)+' – '+(m.min+width*(i+1))}"></i>`).join('')}</div><div class="rampTxt"><span>低</span>${[1,2,3,4].map(i=>`<span>${+(m.min+i*width).toFixed(1)}</span>`).join('')}<span>高</span></div>`;
  }
  sourceDialog(){
    modal('接入楼宇数据',`
      <p class="notice">正在使用${this.label}。数据按武汉时间的小时归档，每个点位每小时一条。切换数据源后只展示该来源的记录，空缺时段保留为空。</p>
      <div class="source-group"><h2>本地 CSV 或 JSON</h2>
      <p>选择单日汇总文件，内容只在本页处理。可先下载示例和可用的建筑编号。</p>
      <div class="btnrow left">${btn('chooseFile','选择文件','Upload','primary')}${btn('template','示例','Download')}${btn('ids','点位表','List')}</div>
      <input hidden id="fileInput" type="file" accept=".csv,.json,text/csv,application/json">
      <details><summary>字段格式与单位</summary><pre>id,hour,power_kw,people,temp_c
lib,8,135.6,248,23.5
electric,8,84.1,152,24</pre>
      <p>依次为建筑编号、0–23 时、用电功率（kW）、在楼人数（人）和室内温度（°C）。JSON 使用同名字段的对象数组。仅导入汇总数据，文件限 1.5 MB。</p></details></div>
      <div class="source-group"><h2>只读接口</h2><p>向指定的 HTTPS 或本机接口发送 GET，每 30 秒更新一次，响应格式同上。需允许跨域读取。关闭页面后停止，请勿在地址中填写密钥。</p>
        <label for="endpoint" class="sr">接口地址</label><input type="url" class="text-input" id="endpoint" autocomplete="off" value="${esc(this.url)}" placeholder="http://127.0.0.1:8787/readings">
        <div class="btnrow left">${btn('connect','连接接口','PlugZap','soft')}${btn('restoreDemo','切换到模拟数据','RotateCcw')}</div>
      </div>
      <p id="sourceError" role="status">${esc(this.error)}</p>`,'wide');
    $('#fileInput').onchange=async e=>{
      const file=e.target.files[0];if(!file)return;
      try{
        if(file.size>1500000)throw Error('请使用 1.5 MB 以内的文件');
        const d=parseReadings(await file.text());
        if(!$('#dialog').open||!$('#sourceError'))return;
        this.use(d,'本地文件',file.name);closeModal();toast('已载入 '+Object.keys(d).length+' 个楼宇点位');
      }catch(err){this.fail(err.message)}
    }
  }
  fail(message){const el=$('#sourceError');if(el){el.textContent=message;el.scrollIntoView({block:'nearest'})}else toast(message)}
  use(d,source,name){
    this.pausePolling();this.stop();
    this.data=d;this.source=source;this.sourceName=name;this.error='';this.lastRead='';
    this.id='';this.url='';this.live=source!=='本地文件';this.expanded=false;
    this.hour=selectHour(d,hourNow());this.refresh(true)
  }
  async connect(){
    let url;
    try{url=new URL($('#endpoint').value.trim())}catch{this.fail('请输入完整的接口地址');return}
    const loop=['127.0.0.1','localhost','[::1]'].includes(url.hostname);
    if(url.username||url.password||!(url.protocol==='https:'||loop&&url.protocol==='http:')){this.fail('请填写 HTTPS 地址或本机 HTTP 地址，不要包含账号密码');return}
    const control=$('[data-do="connect"]');control.disabled=true;
    $('#sourceError').textContent='正在读取并校验…';
    const seq=this.epoch;
    try{
      const {data,sim}=await this.read(url.href);
      if(this.epoch!==seq||!$('#dialog').open||!control.isConnected)return;
      this.use(data,sim?'模拟接口':'接口数据',url.hostname);this.url=url.href;this.lastRead=org();this.poll();
      closeModal();this.refresh();toast('已连接 '+url.hostname+'，每 30 秒更新');
    }catch(err){if(this.epoch===seq)this.fail(this.problem(err))}
    finally{control.disabled=false}
  }
  async read(address,signal){
    const resp=await fetch(address,{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:signal||AbortSignal.timeout(9000)});
    if(!resp.ok)throw Error('接口返回 HTTP '+resp.status);
    return {data:await readSnapshot(resp),sim:resp.headers.get('X-HBUT-Demo')==='1'};
  }
  problem(err){
    return err.name==='TimeoutError'||err.name==='AbortError'?'连接超时，请检查地址和网络':err instanceof TypeError?'连接失败，请检查地址、网络与跨域设置':err.message
  }
  poll(){
    clearTimeout(this.pollTimer);const tick=this.epoch;
    this.pollTimer=setTimeout(async()=>{
      if(!this.url||this.epoch!==tick)return;
      if(document.hidden){this.poll();return}
      this.controller=new AbortController();let timer=setTimeout(()=>this.controller.abort(),9000);
      try{
        const {data,sim}=await this.read(this.url,this.controller.signal);
        if(this.epoch!==tick)return;
        this.data=data;this.source=sim?'模拟接口':'接口数据';
        if(this.id&&!data[this.id])this.id='';
        if(this.live)this.hour=selectHour(data,hourNow());
        this.error='';this.lastRead=org();
      }catch(err){if(this.epoch===tick)this.error=this.problem(err)}
      finally{clearTimeout(timer)}
      if(this.epoch===tick){this.refresh();this.poll()}
    },30000)
  }
  csv(type){
    const content=type==='ids'?'\uFEFFid,name\r\n'+ids.map(i=>i+','+byId[i].name).join('\r\n'):asCSV(type==='template'?this.demo:this.data);
    const name=type==='ids'?'楼宇编号':type==='template'?'模拟数据示例':this.source;
    download(new Blob([content],{type:'text/csv;charset=utf-8'}),'HBUT-'+name+'.csv')
  }
}

