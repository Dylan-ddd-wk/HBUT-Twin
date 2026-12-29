import {byId,places,categories,mapOrder} from './places.js';
import {icon,$,fmt} from './ui.js';
import {metrics} from './telemetry.js';
import {NORTH} from './scene.js';
export class Markers{
  constructor(){
    this.host=$('#annotations');this.items=[];this.mode='home';this.selected='';
    this.arrow=$('#arrow');this.letter=$('#letter');
  }
  set({mode='home',selected='',list,rows=[],metric,route,tour=false}={}){
    this.selected=selected;this.mode=mode;this.filter=Boolean(list);
    const pins=[],values=Object.fromEntries(rows.map(r=>[r.id,r[metric]]));
    if(mode==='measure'){this.items=[];this.host.replaceChildren();return}
    const add=(id,html,cl='pin',color,stem=19)=>{
      const node=document.createElement(cl==='routePin'?'span':'button');
      node.className=cl;node.style.setProperty('--pin',color);node.style.setProperty('--stem',stem+'px');
      if(cl!=='routePin')node.dataset.do='visit:'+id;
      node.innerHTML=html;
      pins.push({node,id,stem,p:byId[id]})
    };
    if(mode==='route'&&route?.result){
      const ids=[route.from,route.to];
      ids.forEach((id,i)=>{
        add(id,(i?'终':'起')+' · '+(byId[id].short||byId[id].name),'routePin',i?'#bf4720':'#14755e',24);
        pins.at(-1).target=i?route.result.points.at(-1):route.result.points[0];
      });
    }else{
      const ids=list?list.map(p=>p.id):mode==='data'?[...rows].sort((a,b)=>b[metric]-a[metric]).map(r=>r.id):[...mapOrder,...places.map(p=>p.id)];
      for(const id of new Set([selected,...ids].filter(Boolean))){
        const p=byId[id];if(!p)continue;
        const color=mode==='data'?'#174d8e':categories[p.cat][1];
        const val=values[id],sub=mode==='data'&&val!=null?`<em>${fmt(val,metric==='temp'?1:0)} ${metrics[metric].unit}</em>`:'';
        const flag=selected===id?' chosen':'';
        add(id,`<span class="pin-text"><i>${icon(mode==='data'?metrics[metric].icon:p.icon,14)}</i>${p.short||p.name}${sub}</span>`,'pin'+flag,color,selected===id?25:18);
        if(tour)break;
      }
    }
    this.host.replaceChildren(...pins.map(item=>item.node));
    for(const i of pins){i.w=i.node.offsetWidth;i.h=i.node.offsetHeight;i.node.hidden=true}
    this.items=pins;
  }
  draw(view){
    const {width:w,height:h,pose}=view;
    const deg=(pose.yaw-NORTH)*180/Math.PI;
    this.arrow.setAttribute('transform','rotate('+deg+' 32 32)');
    this.letter.setAttribute('transform','translate('+(32+Math.sin(pose.yaw-NORTH)*24.1)+' '+(32-Math.cos(pose.yaw-NORTH)*24.1)+')');
    const [l,r,t,b]=view.bounds,route=this.mode==='route',mobile=w<=760;
    const scale=view.proj.scale;
    const candidates=[.5,1,2,5,10,20,25,50,100,200,500];
    const meters=candidates.filter(v=>v*scale<100).at(-1)||.5;
    const bar=$('#scale');$('i',bar).style.width=meters*scale+'px';$('span',bar).textContent=meters+' m';
    const occupied=[];
    if(this.mode==='data'){
      const el=$('#legend');
      if(!el.hidden)occupied.push({x0:el.offsetLeft,y0:el.offsetTop,x1:el.offsetLeft+el.offsetWidth,y1:el.offsetTop+el.offsetHeight})
    }
    let count=0;
    const near=pose.range<595;
    const max=mobile?(near?4:6):this.mode==='data'?11:near?9:Math.min(15,Math.max(8,Math.round((w-l)*h/95500)));
    for(const o of this.items){
      const {p,node,id,w:mw,h:mh,stem}=o;
      const sel=id===this.selected;
      if(!route&&(!view.labelsOn||count>=max||!this.filter&&this.mode==='home'&&!near&&!sel&&!mapOrder.slice(0,15).includes(id))){
        node.hidden=true;continue;
      }
      const [x,y]=view.project(...(o.target||p.p),route?1:view.planar?0:p.h+(p.h>3?1:.28));
      let px=Math.round(x-mw*.5),py=Math.round(y-mh-stem);
      const padding=mobile?6:13,dx=near?20:23,dy=near?28:34;
      const bottom=(x>w/2-300&&x<w/2+300&&!mobile)?Math.max(b,91):b;
      let obstacle=px<l+padding||py<t+padding||px+mw>w-r-padding||py+mh+stem>h-bottom-padding||
        (px+mw>w-(mobile?66:98)&&py<(mobile?243:322));
      if(!route&&!sel&&!obstacle){
        obstacle=occupied.some(v=>px<v.x1+dx&&px+mw+dx>v.x0&&py<v.y1+dy&&py+mh+stem+dy>v.y0);
      }
      if(route){
        if(occupied.length&&occupied[0].x1>px-4&&occupied[0].x0<px+mw+4&&Math.abs(occupied[0].y0-py)<54){
          py-=58;node.style.setProperty('--stem',(stem+58)+'px');
        }else node.style.setProperty('--stem',stem+'px');
        obstacle=x<0||x>w||y<0||y>h;
      }
      if(sel&&!route){
        obstacle=x<l||x>w-r||y<t||y>h-b;
        if(!obstacle)py=Math.max(t+5,py)
      }
      node.hidden=obstacle;if(obstacle)continue;
      node.style.transform='translate3d('+px+'px,'+py+'px,0)';
      occupied.push({x0:px,y0:py,x1:px+mw,y1:py+mh+stem});
      count++;
    }
  }
}

