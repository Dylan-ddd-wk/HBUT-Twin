# 湖北工业大学数字孪生校园 · 资料索引

本项目是独立的交互式校园模型。资料整理于 2026 年 12 月。链接用于追溯校情、照片、地点与空间参考。学校后续建设可能与模型存在差异。

## 空间与校情

| 资料 | 采用内容 |
| --- | --- |
| [湖北工业大学 · 校园地图及校园文化地图](https://www.hbut.edu.cn/xyfw/xydt.htm) | 校区结构、道路名称、楼群位置及文化景观 |
| [湖北工业大学 · 学校简介](https://www.hbut.edu.cn/xxgk/xxjj.htm) | 1952 年建校、校园占地 1,600 余亩、校舍建筑面积 110 余万平方米。网页的校情数字对应学校标注的 2026 年 10 月 20 日版本 |
| [湖北工业大学 · 章程](https://www.hbut.edu.cn/xxgk/xxzc.htm) | 校名、校址及办学信息 |
| [档案馆 · 主校门的历史变迁](https://dag.hbut.edu.cn/info/1061/1675.htm) | 东门的沿革、外观与高度、宽度参考 |
| [档案馆 · 图书馆的前世今生](https://dag.hbut.edu.cn/info/1061/1676.htm) | 新馆、原图书馆与现行政楼的关系，建筑年代和规模 |
| [档案馆 · 巡司河上的桥梁](https://dag.hbut.edu.cn/info/1061/1735.htm) · [交通变迁](https://dag.hbut.edu.cn/info/1061/1691.htm) | 桥名、过河通道及校园周边交通背景 |
| [学校新闻网 · 教一楼](https://news.hbut.edu.cn/info/1036/18843.htm) | 教一楼的架空门厅、轮廓、建成与修缮年代 |
| [学校新闻网 · 工业文化长廊](https://news.hbut.edu.cn/info/1036/19099.htm) · [巡司河景观带](https://news.hbut.edu.cn/info/1036/19097.htm) | 长廊主题与约 590 米的长度、蒸汽机车和河畔景观 |
| [学校新闻网 · 2025 级新生开学典礼](https://news.hbut.edu.cn/info/1011/22782.htm) | 中区操场场景与活动背景 |
| [基建处 · 机械综合实训大楼](https://jjc.hbut.edu.cn/info/1121/2291.htm) · [创新创业实验实训中心](https://jjc.hbut.edu.cn/info/1121/2281.htm) | 机械楼、双创中心的形体与规模 |
| [基建处 · 研究生公寓](https://jjc.hbut.edu.cn/info/1121/2261.htm) · [二号教学楼](https://jjc.hbut.edu.cn/info/1121/2271.htm) | 研究生公寓竣工信息与教二楼改造背景 |
| [英文官网 · 校园建筑](https://en.hbut.edu.cn/info/1075/1554.htm) | 教学、体育、生活等各类建筑外观参考 |
| [学校关于公共区域节能的通知](https://www.hbut.edu.cn/info/1040/11405.htm) | 校园运行管理的场景参考。模拟读数由程序独立生成 |

用 [OpenStreetMap 武汉南湖片区](https://www.openstreetmap.org/#map=17/30.48253/114.30147) 的公开几何数据建立局部参考坐标，手工整理河道、路口和建筑组团，并依照校方公开资料增加细节。经纬度和模型米制坐标的近似换算见 `src/geo.js`。导出的地点坐标指向相机锚点附近，路线端点落在步道上，两者可能有一定距离。

局部空间数据库 `src/site.json` 及派生的空间数据按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。署名为 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)。可用 GeoJSON 的 `osm_way` 追溯原始要素，例如在 https://www.openstreetmap.org/way/ 后追加该编号。没有编号的道路是补绘的示意线。整理后的数据可在网页“模型说明”中下载。

不同来源的地图版本和拍摄时间各异。图书馆、东门等地标使用有出处的尺寸或照片比例，其余高度、门窗和屋顶布局按外观估计。照片、校情数字与示意模型各自独立。2026 年以后的实地情况请以学校最新信息为准。

## 网页影像

以下文件位于 `assets/`，包含 1 个校名图样与 21 张照片。页面展示的实景和三维模型分开存放，点击实景照片可以查看影像出处。作者与拍摄时间以相应页面的原始图注为准。保留来源不代表已取得公开传播或商业授权。使用校名图样、校徽及照片时请尊重原权利人，公开部署、展映或二次分发前须自行核实使用条件。

| 文件 | 影像说明 | 校方原页 |
| --- | --- | --- |
| logo.png | 校徽与中英文校名组合 | [官网](https://www.hbut.edu.cn/) · [标识文件](https://www.hbut.edu.cn/images/libpic/logo1.png) |
| campus2.jpg、campus4.jpg、campus6.jpg | 教一楼与晨曦路、蒸汽机车、工业文化长廊 | [学校简介](https://www.hbut.edu.cn/xxgk/xxjj.htm) |
| first4.jpg | 教一楼楼群侧翼，用于电气楼附近场景对照，原文配图署名张莱 | [教一楼](https://news.hbut.edu.cn/info/1036/18843.htm) |
| gate7.jpg | 主校门 | [档案馆](https://dag.hbut.edu.cn/info/1061/1675.htm) |
| lib10.jpg、lib11.jpg | 原图书馆、现图书馆 | [档案馆](https://dag.hbut.edu.cn/info/1061/1676.htm) |
| hack4.jpg | 创新创业实验实训中心 | [基建处](https://jjc.hbut.edu.cn/info/1121/2281.htm) |
| mech4.jpg | 机械综合实训大楼 | [基建处](https://jjc.hbut.edu.cn/info/1121/2291.htm) |
| newd4.png | 新建研究生公寓 | [基建处](https://jjc.hbut.edu.cn/info/1121/2261.htm) |
| river1.png | 巡司河 | [新闻网](https://news.hbut.edu.cn/info/1036/19097.htm) |
| track1.jpg | 中区操场 | [新闻网](https://news.hbut.edu.cn/info/1011/22782.htm) |
| views5.jpg、views7.jpg、views8.jpg | 西区宿舍、体育馆、土木建筑相关教学楼 | [校园建筑](https://en.hbut.edu.cn/info/1075/1554.htm) |
| views9.jpg、views10.jpg、views11.jpg | 西区操场、大学生活动中心、教二楼 | [校园建筑](https://en.hbut.edu.cn/info/1075/1554.htm) |
| views13.jpg、views14.jpg、views15.jpg | 校医院、综合科技楼、艺术设计学院 | [校园建筑](https://en.hbut.edu.cn/info/1075/1554.htm) |

## 动态数据与计算

- 天气由 [Open-Meteo](https://open-meteo.com/) 提供，采用固定校园坐标对应的网格天气，依照 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 署名。页面将天气代码转换为中文和图标，并将温度取整。天气服务可选，校园模型独立运行。
- 日照以 [NOAA 太阳位置近似公式](https://gml.noaa.gov/grad/solcalc/solareqns.PDF) 为参考，采用北京时间与校园附近经纬度换算。几何阴影未考虑周围实测遮挡和实际云量。
- 35 个楼宇或建筑群的功率、人数和温度由 `src/telemetry.js` 按不同用途、时段和系数生成。演示接口加入小幅时间变化。示例没有使用学校实测能耗、个人定位或门禁数据。导入数据时，以使用者提供的合法汇总记录为准。
- 步行时间、路线长度、测量结果、动画、夜间亮灯状态、绿化和校外配景均为示意或计算值。

## Blender 建模、光照与材质

东门参照档案馆所列的 2014 年主校门及 12.2 米高、30.8 米宽的尺度。图书馆参照档案馆新馆影像、学校简介和广场照片。教一楼、电气楼参考校园中轴与楼群侧翼的公开照片。巡司河参考学校新闻网所述景观带与亭台关系。相关校方链接见上方表格。校名与楼名字样通过系统字体生成几何，窗格、幕墙、雨篷、亭子、栈道、周围城市天际线和植被均为艺术化重建。实景参照小窗中的校方照片与渲染画面分开标示。

项目使用 [Blender](https://www.blender.org/) 和内置 Cycles 生成 4K 定帧、6K 全景、植被图集及漫游画面。全景由模型摄影机在八个位置渲染，未在校内实地拍摄全景。灯光、植被、建筑开窗、天空和倒影用于展示，不能反映校内实时状况。网页的实时地图对高精度几何、贴图和反射做了简化。

下列 HDRI 和材质贴图取自 [Poly Haven](https://polyhaven.com/)，该站[素材许可](https://polyhaven.com/license)为 CC0。文件位于 `blender/textures/`，使用的资源已打包进工程。

| 资源 | 用途 |
| --- | --- |
| [Kloofendal 48d Partly Cloudy Pure Sky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) | 4K HDRI 天空、日间环境照明和暮色调色 |
| [Asphalt 02](https://polyhaven.com/a/asphalt_02) | 沥青路面颜色与粗糙度 |
| [Concrete Wall 007](https://polyhaven.com/a/concrete_wall_007) | 混凝土和建筑立面纹理 |
| [Pavement 03](https://polyhaven.com/a/pavement_03) | 步道铺装 |
| [Rock Face 03](https://polyhaven.com/a/rock_face_03) | 石材纹理 |

`blender/Site.blend` 是基于同一校园底图建成的 Blender 场地库，包含基础建筑、道路、Cycles 材质和植栽定位点。`models/HBUT-Map.glb` 由加入 Blender 地标细节后的网页导出。Blender 局部坐标相对网页平面旋转到 Z 轴向上，单位为米。`panoramas/views.json` 与 `panoramas/dusk/views.json` 记录机位，坐标相同便于原地切换两组光照。

## 软件与标准

网页使用 [Three.js](https://threejs.org/)、[Lucide](https://lucide.dev/) 和随 Three.js 提供的 [fflate 0.8.2](https://github.com/101arrowz/fflate/tree/v0.8.2)，由 [esbuild](https://esbuild.github.io/) 打包。开发验证使用 [Playwright](https://playwright.dev/)、[axe-core](https://github.com/dequelabs/axe-core) 和 [glTF Validator](https://github.com/KhronosGroup/glTF-Validator)。各软件的许可文本在 `licenses/` 内。静态三维模型采用 [glTF 2.0](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html) 二进制格式。分块拼接、WebP 与视频编码使用另行安装的 [FFmpeg](https://ffmpeg.org/)，项目中不含编码器。

