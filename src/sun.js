// NOAA Global Monitoring Division, General Solar Position Calculations.
// x,z axes are shared with geo.js. Times are decimal hours in Wuhan (UTC+8).
const rad=Math.PI/180,{cos,sin,acos,asin,atan2}=Math;
export function solar(site,date,hour) {
  const [lon,latDeg]=site.origin,lat=latDeg*rad,t=site.yaw*rad;
  const utc=Date.parse(date+'T00:00:00Z'),year=new Date(utc).getUTCFullYear();
  const jan=Date.UTC(year,0,1),days=(Date.UTC(year+1,0,1)-jan)/86400000;
  const g=2*Math.PI*((utc-jan)/86400000+(hour-12)/24)/days;
  const eq=229.18*(.000075+.001868*cos(g)-.032077*sin(g)-.014615*cos(2*g)-.040849*sin(2*g));
  const d=.006918-.399912*cos(g)+.070257*sin(g)-.006758*cos(2*g)+.000907*sin(2*g)-.002697*cos(3*g)+.00148*sin(3*g);
  const noon=12-(eq+4*lon-480)/60;
  const span=acos((cos(90.833*rad)-sin(lat)*sin(d))/(cos(lat)*cos(d)))/rad/15;
  const ha=(hour-noon)*15*rad;
  const up=sin(lat)*sin(d)+cos(lat)*cos(d)*cos(ha);
  const east=-cos(d)*sin(ha),north=cos(lat)*sin(d)-sin(lat)*cos(d)*cos(ha);
  const altitude=asin(up)/rad,azimuth=(atan2(east,north)/rad+360)%360;
  return {altitude,azimuth,noon,rise:noon-span,set:noon+span,
    direction:[north*cos(t)-east*sin(t),up,east*cos(t)+north*sin(t)]}
}
export const wuhanDate=()=>new Date(Date.now()+28800000).toISOString().slice(0,10);
export function formatHour(time){
  const total=Math.round(time*60);
  return [Math.floor(total/60)%24,total%60].map(v=>String(v).padStart(2,'0')).join(':')
}
