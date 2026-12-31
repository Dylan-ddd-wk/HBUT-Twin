// GitHub Pages entry. Load the map, Three.js and the campus mesh only on demand.
import {openTour} from './immersive.js';
const overlay=document.getElementById('arrival');
const message=overlay.querySelector('p');
const mode=new URLSearchParams(location.search).get('quality');
const constrained=matchMedia('(max-width: 760px), (pointer: coarse) and (max-width: 1100px)').matches
  ||navigator.connection?.saveData;
const lite=mode==='lite'||(mode!=='full'&&constrained);
for(const node of document.querySelectorAll('script[data-lite]')){
  if(lite)node.textContent=node.dataset.lite;
}
let active,loading=false;
const kinds={360:'sphere',render:'photo',dusk:'dusk',compare:'compare','360dusk':'360dusk','360compare':'360compare'};
async function map(hash){
  if(loading)return;
  loading=true;
  window.removeEventListener('hashchange',route);
  if(hash)history.replaceState(null,'',hash);
  overlay.hidden=false;
  message.textContent='正在加载校园地图…';
  try{
    await import('./app.js');
    overlay.hidden=true;
    document.querySelector('.pan-entrance')?.focus({preventScroll:true});
  }catch(error){
    console.error(error);
    message.textContent='校园地图加载失败，请检查网络后重试。';
    overlay.querySelector('button').hidden=false;
  }
}
function route(){
  active?.close();
  const [kind,id]=location.hash.slice(1).split('/');
  if(kind&&!Object.hasOwn(kinds,kind)){map();return}
  let place;
  active=openTour({
    id:id||'gate',initial:kinds[kind]||'sphere',
    // The tour emits showMap just before showPlace on a location click.
    showMap:()=>queueMicrotask(()=>map(place?'#place/'+place:'#home')),
    showPlace:value=>{place=value}
  });
  overlay.hidden=true;
}
window.addEventListener('hashchange',route);
route();
