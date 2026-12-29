import {summarize,sketch,reference} from './geo.js';
import {icon,mini,btn,heading,fmt,$,toast,download} from './ui.js';

export class Ruler{
  constructor(site){
    this.site=site;this.points=[];this.polygon=false;
    this.overlay=$('#measureOverlay');
  }
  begin(view){
    this.points=[];this.polygon=false;this.overlay.hidden=false;
    this.prev={pose:{...view.pose},planar:view.planar,isHome:view.isHome};
    view.measuring=true;view.stop();view.setMode(true);
  }
  end(view,restore){
    this.overlay.hidden=true;this.overlay.innerHTML='';view.measuring=false;
    if(restore&&this.prev){
      view.setMode(this.prev.planar);
      if(!this.prev.isHome)view.fly(this.prev.pose,0);else view.home(0)
    }
  }
  add(view,x,y){
    const a=view.groundPoint(x,y);
    if(!a||Math.abs(a[0])>1023||a[1]<-446||a[1]>959){toast('请在校园底图覆盖范围内落点');return}
    if(this.points.length>=100){toast('单次测量最多 100 个点');return}
    const prev=this.points.at(-1);
    if(prev&&Math.hypot(a[0]-prev[0],a[1]-prev[1])<.15)return;
    this.points.push(a)
  }
  body(){
    const p=this.points,n=p.length,m=summarize(p,this.polygon),loc=p.at(-1);
    const last=n?reference(this.site).degrees(loc).map(v=>v.toFixed(6)+'°').join('　'):'';
    const complete=this.polygon?m.area>0:n>=2;
    return `<section class="measure">
      ${heading('地图测量',{append:mini('measureEnd','X','退出测量'),collapse:false})}
      <div class="scroll pane-content">
        <div class="toolswitch"><button data-do="distance" aria-pressed="${!this.polygon}">${icon('Ruler',16)}距离</button>
        <button data-do="area" aria-pressed="${this.polygon}">${icon('Pentagon',16)}面积</button></div>
        <div class="result" role="status">
        <span>${this.polygon?'投影面积':'水平距离'}</span><b>${this.polygon?(m.area==null?'—':fmt(m.area,1)):(n>1?fmt(m.length,1):'—')}</b>${this.polygon?'㎡':'米'}
        ${m.close&&!m.complex?`<small>周长 ${fmt(m.length,1)} 米</small>`:''}</div>
        ${m.complex?'<p class="small warn">边界自相交，请撤销并重新选点。</p>':''}
        <p class="small subtle">在地图上依次点击${this.polygon?'至少三个边界点，自动闭合。':'两个或更多位置，可连续测距。'}结果基于示意底图，仅供参考。</p>
        ${n?`<div class="coord"><b>第 ${n} 点</b><br>${last}</div>`:''}
        <div class="btnrow">
          <button class="secondary" data-do="measureUndo" ${n?'':'disabled'}>${icon('Undo2',16)}撤销</button>
          <button class="secondary" data-do="measureClear" ${n?'':'disabled'}>${icon('Trash2',16)}清空</button>
          <button class="soft" data-do="measureSave" ${complete?'':'disabled'}>${icon('Download',16)}导出</button></div>
      </div></section>`
  }
  draw(view){
    const pts=this.points.map(([x,z])=>view.project(x,z,0));
    const poly=this.polygon&&pts.length>=3;
    const path=pts.length>1?'M'+pts.map(p=>p.join(',')).join('L')+(poly?'Z':''):'';
    this.overlay.innerHTML=`<svg width="100%" height="100%" aria-hidden="true">
      <path d="${path}" stroke-width="6" stroke="#fff" fill="none" stroke-linejoin="round"/>
      <path d="${path}" stroke-width="3.25" stroke="#005fee" fill="${poly?'rgba(46,123,255,.25)':'none'}" stroke-linejoin="round"/>
      ${pts.map(([x,y],i)=>`<g transform="translate(${x},${y})"><circle r="9.8" fill="#114dbf" stroke="white" stroke-width="2.5"/><text y="3.5" fill="white" font-size="10.5" text-anchor="middle" font-weight="700">${i+1}</text></g>`).join('')}</svg>`;
  }
  save(){
    const feature=sketch(this.site,this.points,this.polygon,this.polygon?'校园面积估算':'校园水平距离估算');
    download(new Blob([JSON.stringify(feature)],{type:'application/geo+json'}),'HBUT-测量结果.geojson')
  }
}
