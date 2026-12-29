import {byId} from './places.js';
// These are synthetic full-scale coefficients, not published capacity figures.
// Power = idle load + occupancy-dependent load + scheduled plant load.
// No values in this file are measurements from the university.
export const meters={
  lib:[2050,102,263],t1:[1190,36,132],electric:[630,49,143],t2:[960,31,115],t3:[640,28,113],
  admin:[320,34,84],t5:[1140,62,192],t6:[925,86,180],tech:[730,77,142],bio:[570,104,166],
  eng1:[960,47,126],eng2:[1200,56,175],t7:[1460,121,255],makers:[1590,120,206],
  arts:[780,57,131],human:[680,41,116],civil:[640,58,133],lab:[130,32,86],solar:[160,22,61],agri:[285,30,71],
  gym:[380,11,56],basket:[270,12,61],hall:[360,8,41],club:[350,16,57],bads:[130,9,32],
  canteen:[990,63,240],westfood:[730,46,198],eastfood:[525,35,152],northfood:[680,42,180],
  grad:[3090,77,228],west:[4780,128,371],east:[3030,72,251],north:[4950,145,399],foreign:[590,19,54],clinic:[92,26,38]
};
export const ids=Object.keys(meters);
export const metrics={
  power:{label:'用电功率',short:'用电',unit:'kW',icon:'Zap',min:0,max:420,precision:1},
  people:{label:'在楼人数',short:'人数',unit:'人',icon:'Users',min:0,max:2400,precision:0},
  temp:{label:'室内温度',short:'温度',unit:'°C',icon:'Thermometer',min:18,max:30,precision:1}
};
export const ramp=[0x246ae8,0x24abd1,0x31ba87,0xe9ac38,0xe26941];
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const dormSet=new Set(['grad','east','west','north','foreign']);
const bell=(x,m,s)=>Math.exp(-.5*Math.pow((x-m)/s,2));
export function synthetic(id,hour){
  const [capacity,base,variable]=meters[id],idx=ids.indexOf(id),bias=.88+.09*Math.sin(idx*14.81);
  let t=hour+Math.sin(idx)*.26,occ=.018+.87*bell(t,9.45,1.63)+.78*bell(t,15,1.73)+.25*bell(t,19.83,1.22);
  if(dormSet.has(id))occ=.22+.72*bell(t,0,5.37)+.68*bell(t,23.74,3.91)+.22*bell(t,12.45,1);
  if(id.includes('food')||id==='canteen')occ=.01+.45*bell(t,7.35,.73)+.94*bell(t,12,.87)+.78*bell(t,17.8,.97);
  if(id==='lib')occ=.02+.72*bell(t,10.28,1.83)+.91*bell(t,15.67,1.88)+.82*bell(t,20.18,1.44);
  if(byId[id].cat==='culture')occ=.012+.15*bell(t,9,1.8)+.73*bell(t,16.21,1.97)+.6*bell(t,20,1.57);
  if(id==='admin'||id==='clinic')occ=.036+.91*bell(t,9.7,1.27)+.86*bell(t,15.3,1.36);
  occ=clamp(occ*bias,0,.98);
  const people=Math.round(capacity*occ);
  const temp=20.5+3.58*bell(t,15,4.4)+1.72*occ+Math.sin(idx*7.1)*1.04;
  const power=base*(.85+.21*bell(t,15,4.9))+variable*(occ*.88+.24*bell(t,16,4.87)+.09*bell(t,20.4,1.9));
  return {id,hour,power:+power.toFixed(1),people,temp:+temp.toFixed(1)};
}
export function demoDay(){
  return Object.fromEntries(ids.map(id=>[id,Array.from({length:24},(_,h)=>synthetic(id,h))]))
}
export function valuesAt(data,hour,one=''){
  const rows=(one?[one]:Object.keys(data)).map(id=>data[id]?.[hour]).filter(Boolean);
  const sum=k=>rows.reduce((a,b)=>a+b[k],0);
  return {rows,n:rows.length,power:rows.length?+sum('power').toFixed(1):null,people:rows.length?sum('people'):null,temp:rows.length?+(sum('temp')/rows.length).toFixed(1):null}
}
export function colorsAt(rows,metric){
  const {min,max}=metrics[metric];
  return Object.fromEntries(rows.map(v=>[v.id,ramp[clamp(Math.floor(5*(v[metric]-min)/(max-min)),0,4)]]))
}
export function series(data,metric,id=''){
  return Array.from({length:24},(_,h)=>valuesAt(data,h,id)[metric])
}
export const header='id,hour,power_kw,people,temp_c';
export function asCSV(data) {
  const lines=[header];
  for(const id of ids){
    for(const row of data[id]||[])if(row)lines.push([id,row.hour,row.power,row.people,row.temp].join(','));
  }
  return '\uFEFF'+lines.join('\r\n')+'\r\n'
}
export function parseReadings(text){
  if(typeof text!=='string'||text.length>1500000)throw new Error('请使用 1.5 MB 以内的文本数据');
  const src=text.replace(/^\uFEFF/,'').trim();
  const out=Object.create(null);let count=0;
  function accept(row,index){
    const id=typeof row.id==='string'?row.id.trim():'';
    if(!ids.includes(id))throw new Error('第 '+index+' 行的建筑 ID 不在点位表中');
    function get(key,min,max,whole=false){
      const raw=row[key],v=Number(raw);
      if(!(typeof raw==='number'||typeof raw==='string'&&/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(raw.trim()))||!Number.isFinite(v)||v<min||v>max||(whole&&!Number.isInteger(v)))
        throw new Error('第 '+index+' 行的 '+key+' 应为 '+min+' 至 '+max+' 的'+(whole?'整数':'数值'));
      return v;
    }
    const hour=get('hour',0,23,true);
    if(!out[id])out[id]=Array(24).fill(null);
    if(out[id][hour])throw new Error('第 '+index+' 行与已有记录的楼宇和小时重复');
    out[id][hour]={id,hour,power:get('power_kw',0,1000000),people:get('people',0,100000,true),temp:get('temp_c',-50,85)};
    count++;
  }
  if(src.startsWith('[')){
    let rows;
    try{rows=JSON.parse(src)}catch{throw new Error('JSON 数组格式有误')}
    rows.forEach((row,i)=>{
      if(!row||typeof row!=='object')throw new Error('第 '+(i+1)+' 条记录格式有误');
      accept(row,i+1)
    });
  }else{
    const rows=src.split(/\r?\n/),split=s=>s.split(',').map(v=>v.trim().replace(/^"(.*)"$/,'$1'));
    const names=split(rows[0]);
    if(names.length!==5||!header.split(',').every(k=>names.includes(k)))throw new Error('表头应包含 '+header);
    rows.slice(1).forEach((r,i)=>{
      if(!r.trim())return;
      const cols=split(r);
      if(cols.length!==5)throw new Error('第 '+(i+2)+' 行应有 5 列');
      accept(Object.fromEntries(names.map((k,j)=>[k,cols[j]])),i+2)
    });
  }
  if(!count)throw new Error('没有找到可用的楼宇数据');
  return out
}
// Bound the decoded stream even if the server omits Content-Length or compresses it.
export async function readSnapshot(response){
  const limit=1500000,error='接口数据量超出 1.5 MB';
  if(Number(response.headers.get('content-length'))>limit){
    await response.body?.cancel();throw Error(error)
  }
  if(!response.body)throw Error('没有找到可用的楼宇数据');
  const reader=response.body.getReader(),decoder=new TextDecoder('utf-8');
  let bytes=0,txt='';
  try{
    for(;;){
      const {value,done}=await reader.read();if(done)break;
      bytes+=value.byteLength;
      if(bytes>limit){await reader.cancel();throw Error(error)}
      txt+=decoder.decode(value,{stream:true})
    }
  }finally{reader.releaseLock()}
  return parseReadings(txt+decoder.decode())
}
export const dateInWuhan=(now=new Date())=>new Date(now.getTime()+8*3600000);
export const hourNow=()=>dateInWuhan().getUTCHours();
export function selectHour(data,preferred) {
  if(valuesAt(data,preferred).n)return preferred;
  for(let h=23;h>=0;h--)if(valuesAt(data,h).n)return h;
  return preferred
}
export function weatherKind(code,day=true){
  if(code===0)return ['晴',day?'Sun':'Moon'];
  if([1,2].includes(code))return ['少云',day?'CloudSun':'CloudMoon'];
  if(code===3)return ['阴','Cloud'];
  if([45,48].includes(code))return ['雾','CloudFog'];
  if([71,73,75,77,85,86].includes(code))return ['雪','CloudSnow'];
  if([95,96,99].includes(code))return ['雷雨','CloudLightning'];
  if(code>=51&&code<=82)return ['雨','CloudRain'];
  return ['天气','Cloud']
}

