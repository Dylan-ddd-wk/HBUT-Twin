import eyes from '../panoramas/views.json' with {type:'json'};

// The headings face the landmarks. Frame origins are exported directly by Blender.
export const stops=[
  ['gate','东门','东区','gate',0,4.9,63,'穿过石柱与琉璃瓦门楼，正前方是厚德桥与晨曦路。',['first','river']],
  ['first','教一楼','中区','t1',.75,5.4,56,'从晨曦路望向教一楼，门洞另一侧通往图书馆广场。',['electric','axis','gate']],
  ['electric','电气楼','中区','electric',36,8.3,68,'沿草坪望向教一楼北翼，楼体以浅色石材与横向窗带为主。',['first','gate','field']],
  ['axis','图书馆广场','中区','square',0,1.4,59,'校训石、两侧草坪和图书馆沿校园主轴依次展开。',['library','first','field']],
  ['library','图书馆','中区','lib',-34.5,5.3,83,'从广场侧面观察图书馆的玻璃幕墙、入口台阶和金属雨篷。',['axis','field']],
  ['field','中区操场','中区','track',-46,-18.5,88,'在跑道东侧上空俯瞰足球场、篮球场与周边教学楼。',['library','electric','aerial']],
  ['river','巡司河畔','东区','river',77,1.3,72,'沿着水面看向岸边的木栈道、亭子和成排垂柳。',['gate','first','axis']],
  ['aerial','校园鸟瞰','全校','',16,-41,91,'从空中俯看教学楼群、操场和贯穿校园的主轴。校外建筑仅示意。',['axis','field','first','river','gate','electric','library']]
].map(([id,name,zone,place,yaw,pitch,fov,alt,next],index)=>({id,name,zone,place,yaw,pitch,fov,alt,next,index,eye:eyes[id]}));

