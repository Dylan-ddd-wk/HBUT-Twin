# 湖北工业大学 · 数字孪生校园 · Blender 版

**[在线逛校园](https://dylan-ddd-wk.github.io/HBUT-Twin/)** · [图书馆广场日暮对比](https://dylan-ddd-wk.github.io/HBUT-Twin/#compare/axis) · [巡司河暮色全景](https://dylan-ddd-wk.github.io/HBUT-Twin/#360dusk/river) · [三维地图](https://dylan-ddd-wk.github.io/HBUT-Twin/#home)

直接在浏览器中打开，拖动环顾四周，点击底部缩略图切换地点。右上角可进入地图，查看[从东门到图书馆的路线](https://dylan-ddd-wk.github.io/HBUT-Twin/#route/gate/lib)。网页会按设备选择清晰度，也可以手动选择[轻量画质](https://dylan-ddd-wk.github.io/HBUT-Twin/?quality=lite)或[高清画质](https://dylan-ddd-wk.github.io/HBUT-Twin/?quality=full)。

[![图书馆广场与校训石，左侧为日景，右侧为暮色。点击在线拖动分界线。](guide/compare.jpg)](https://dylan-ddd-wk.github.io/HBUT-Twin/#compare/axis)

## 离线下载与源文件

[下载完整项目 ZIP](https://github.com/Dylan-ddd-wk/HBUT-Twin/archive/refs/heads/main.zip) · [高清单文件网页](https://github.com/Dylan-ddd-wk/HBUT-Twin/raw/refs/heads/main/dist/index.html?download=1) · [轻量单文件网页](https://github.com/Dylan-ddd-wk/HBUT-Twin/raw/refs/heads/main/dist/mobile.html?download=1) · [24 秒校园漫游](https://github.com/Dylan-ddd-wk/HBUT-Twin/raw/refs/heads/main/film/HBUT.mp4?download=1) · [Blender 工程](https://github.com/Dylan-ddd-wk/HBUT-Twin/raw/refs/heads/main/blender/HBUT.blend?download=1)

需要离线使用或编辑模型时，下载完整项目，解压后双击 `START.html`。也可以单独下载一个网页，用 Edge 或 Chrome 打开。如果浏览器显示源码，请将文件另存为 `.html` 后打开。

在 8 个地点环顾校园，拖动分界线比较日景与暮色，或切换到三维地图规划路线。项目包含 16 张 4K 渲染图、16 张 6K 全景图，以及带有材质、相机和漫游动画的可编辑 Blender 工程。

这是一个可在浏览器本地运行的校园三维展示与楼宇数据联动项目。范围以武汉市洪山区南李路 28 号校园为主，含教学区、生活区、两处操场、巡司河和四座桥。资料整理于 2026 年 12 月。

## 直接运行

打开 [dist/index.html](dist/index.html) 即可从东门进入校园。模型、图标、照片、渲染图和交互程序都已内嵌。看全景、看图和浏览模型无需安装 Blender。没有 WebGL 2 时可以切换日暮定帧、比较光照和使用二维地图。

打开 [START.html](START.html) 可看图文操作指南、选择机位、取用原图或打开工程。推荐先看[东门全景](dist/index.html#360/gate)，再到[图书馆广场](dist/index.html#compare/axis)拖动分界线，最后沿着[巡司河](dist/index.html#360dusk/river)转一圈。

设备内存有限时可用 [轻量版网页](dist/mobile.html)。它保留原有交互和地图，全景图降至 3072 × 1536，定帧降至 1920 × 1080。只看建筑画面时可以直接打开 [校园光影](renders/index.html)，点图查看对应的 4K 原始 PNG。

## 全景与建筑渲染

8 处机位各有日景和暮色。全景和定帧由 Blender Cycles 独立渲染，两种光照的相机位置完全对应。全景与定帧的取景位置因构图需要可能不同。两组浏览方式都能在同一视角切换光照或左右对比。夜景用灯和明暗分布均为演示设计。

原始全景 JPG 和网页下载的单幅全景 WebP 内含 [GPano 全景信息](https://developers.google.com/streetview/spherical-metadata)，记录投影方式、视角和估算朝向。支持相应格式的查看器可读取这些参数。如果打开后看到一张横向展开图，请用项目的全景入口浏览。对比模式下载的是取景画面。

| 操作 | 效果 |
| --- | --- |
| 360° 全景 | 拖动或按方向键环顾，滚轮、双指或加减号缩放。双击或按 Home 复位。图钉可显示跳转位置和方位图。黄色圆点是机位，扇形表示视野范围，北向在上 |
| 定帧 | 切换到建筑摄影机视角，双击放大，按住拖动检查细节 |
| 日景、暮色、对比 | 切换时尽量保留视角与缩放。拖动分界线，左侧日景，右侧暮色。聚焦滑杆后也可用方向键调整 |
| 实景 | 查看对应的校方照片和原始出处。点照片放大。拍摄时间、视角和建筑状态可能不同 |
| 下载 | 单一光照保存完整 WebP。全景对比保存当前取景，定帧对比按分界位置保存整幅图。下方目录保留原始 JPG 和 PNG |
| Page Up / Page Down、I、Esc | 切换地点、隐藏或恢复控件、逐层退出。拖动对比滑杆时 Page Up 和 Page Down 改为调整分界线 |
| 定位、三维地图 | 定位打开对应建筑信息。进入地图后可自由移动、规划路线、测量或查看楼宇数据 |

直接链接可组合机位编号。全景使用 `#360/gate`、`#360dusk/gate`、`#360compare/gate`，定帧使用 `#render/gate`、`#dusk/gate`、`#compare/gate`。其他编号为 `first`、`electric`、`axis`、`library`、`field`、`river`、`aerial`。网址带 `#home` 时直接进入校园地图。

| 路径 | 内容 |
| --- | --- |
| [blender/HBUT.blend](blender/HBUT.blend) | 可编辑的双场景 Blender 工程，含建模、光照、相机与漫游时间轴。贴图已打包 |
| [blender/README.md](blender/README.md) | 切换机位、重新出图、生成动画与重建模型的步骤 |
| `renders/`、`renders/dusk/` | 日景和暮色各 8 张 3840 × 2160 PNG |
| `panoramas/`、`panoramas/dusk/` | 日景和暮色各 8 张 6144 × 3072 等距柱状投影 JPG，配有相机坐标 |
| [models/HBUT-Map.glb](models/HBUT-Map.glb) | 从网页导出的便携静态模型，含 Blender 提取的地标细节 |
| [film/HBUT.mp4](film/HBUT.mp4) | Cycles 实际移动相机拍摄的 24 秒无声校园漫游，1920 × 1080，25 帧/秒 |

网页中的 3D 地图使用 Three.js 实时绘制。`media/landmarks.bin.gz` 保存从 Blender 提取的立面、标识、校训石、河岸等 8 组几何和绿化位置。玻璃和水面的反射取样自校园全景，树冠使用 8 类植被、每类 4 个观察方向的透明渲染图。三维地图内的日期、日照和楼宇数据不会改变离线渲染图。

## 三维地图与楼宇数据

| 入口 | 可以做什么 |
| --- | --- |
| 校名图样 | 查看学校概况及其校方来源 |
| 校园总览 | 搜索 51 个地点，按类别浏览，点建筑或标注飞到近景。带照片的地点可放大查看校方影像 |
| 校园漫游 | 选择“湖工初印象”“工业与创新”或“巡司河畔”。每条线路 6 站，支持暂停、跳站、重播 |
| 路线规划 | 选起终点或在模型中点建筑更换终点。可交换端点、俯瞰路线、沿路漫游、拖动进度、导出 GeoJSON |
| 运行监测 | 35 个楼宇或建筑群的用电功率、在楼人数、室内温度。可查看单楼、排名、逐时表格、数据接入和 CSV 导出 |
| 右侧工具 | 点击指南针朝北。直尺工具默认切入平面图，可逐点估算水平距离或面积、撤销和导出 |
| 底部工具 | 2D / 3D、地点标注、绿化、校外体块、阴影、指定日期日照、夜景、自动环绕、导出模型画面 |
| 右下角“模型说明” | 查看精度、参考资料和版权信息，导出 GLB、局部米制底图或带经纬度的 GeoJSON |

鼠标左键拖动平移，右键或 Shift 加左键拖动旋转，滚轮缩放。触屏单指平移，双指缩放、转动或调整俯仰。手机上用面板左上角的箭头展开，右上角按钮收起。

**沿路漫游**仅在支持 WebGL 2 的设备上提供。默认路线从东门经厚德桥、晨曦路和图书馆广场，沿校训石一侧到达图书馆。模型估算约 550 米，步行约 8 分钟。漫游相机在路面上方约 3.65 米，速度为了演示而加快。小地图朝向与镜头保持一致。拖动或按方向键可暂停并看向四周，点击定位键恢复朝向。点播放或聚焦画布后按空格继续，点击倍速在 1×、2× 和 0.5× 之间循环。切换俯瞰与沿路视角保留进度。按 Esc 返回路线面板。

可在网页文件名或本地网页地址后附加片段，例如 `#place/lib`、`#tour`、`#route/gate/lib`、`#street/gate/lib`、`#data/electric`、`#night`、`#map` 和 `#model`。地点编号见 `data/places.csv`，监测编号见 `data/building-ids.csv`。沿路链接会暂停在路线的 18% 处，需手动播放。

按 / 搜索，按 H 回到全景，按 Esc 关闭弹窗或退出当前操作。聚焦画布后，方向键平移，A 和 D 旋转，W 和 S 调整俯仰，+ 和 − 缩放。系统开启减少动态效果时会省略镜头过渡。

## 数据来源与精度

- 参考[湖北工业大学校园地图](https://www.hbut.edu.cn/xyfw/xydt.htm)、[学校简介](https://www.hbut.edu.cn/xxgk/xxjj.htm)、学校档案馆、基建处、新闻网和校方建筑影像。出处与文件对应关系见 [SOURCES.md](SOURCES.md)。
- 本项目为独立制作的展示原型。未使用校内 BIM、实测点云、实时门禁或学校内部系统。建筑轮廓、层数、立面、步道和小型设施按资料重建或估算。没有室内楼层模型，校外浅色体块、植被、人物、车辆和夜景灯光为示意。请勿用作测绘、施工、安防、应急或实际出行依据。
- 参考空间数据来自 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)。本地整理的空间数据按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。保留了 86 条参考建筑外环，部分被分组或以另外的程序化建筑代替。101 条道路与步道折线经路口切分及广场绕行处理后形成 700 条基础边。
- 路线将每个地点的接入参考点投影到最近步道路段，用 Dijkstra 算法寻找当前示意路网中距离最短的路径。时间向上取整，按每分钟 75 米估算。没有校验门禁、施工、无障碍条件、实际楼门和人行信号灯。部分小路采用描述性名称。
- 天气与楼宇数据相互独立。联网时页面向 [Open-Meteo](https://open-meteo.com/) 请求校园附近的网格天气，约每 15 分钟更新。使用固定坐标，未调用定位权限。断网或读取失败时显示武汉市。右上角是武汉时间。场景默认展示当天 10:30，支持自选日期及时间。阴影依据近似太阳方向和示意建筑计算，不能作为正式日照分析。
- 项目现以 MIT 许可开源，许可范围仅覆盖原创代码；校名图样、校徽和实景照片的权益仍归原权利人，不在 MIT 许可范围内。公开展示、部署或二次分发前，请确认相关许可并保留来源与开放数据署名。详见下文“开源许可与素材说明”。

## 运行监测与接入

**初始页面使用 24 小时合成数据。** 每个 ID 表示一栋楼或一组建筑。点击“运行监测”标题旁的数据源按钮，可选择文件、连接只读接口或恢复模拟数据。页面不会把选中的文件上传到服务器。刷新页面后恢复默认数据。请仅使用已获授权的匿名汇总读数。

| 文件 | 用途 |
| --- | --- |
| data/building-ids.csv | 35 个有效建筑编号及名称 |
| data/demo-day.csv | 全日 CSV 示例，35 × 24 共 840 条模拟记录 |
| data/demo-small.json | 3 栋楼的部分时段，便于检查缺报处理 |
| data/places.csv | 51 个地点及近似坐标、分类、资料链接 |
| data/routes.csv | 2,550 个有向起终点组合的示意距离、步行时间与路段顺序 |
| data/campus.geojson | 地点、路网、巡司河和 OSM 参考轮廓，适合导入 QGIS |

单个文件或接口响应表示同一天的数据快照，UTF-8 编码，大小上限 1.5 MB。CSV 使用英文逗号和以下表头。JSON 使用同名字段的对象数组。编号与点位表完全一致，同一地点同一小时最多一条。

```csv
id,hour,power_kw,people,temp_c
lib,8,135.6,248,23.5
electric,8,84.1,152,24
```

| 字段 | 约定 |
| --- | --- |
| id | 建筑或建筑群的稳定编号，见点位表 |
| hour | 武汉时间的整点编号，整数 0 到 23 |
| power_kw | 该时段代表功率，单位 kW，取值 0 到 1,000,000。不同于电量 kWh |
| people | 楼内汇总人数，0 到 100,000 的整数 |
| temp_c | 室内温度，单位 °C，取值 −50 到 85 |

当前时段无记录时，空缺显示为“—”，不补入模拟数据。汇总功率与人数求和，温度按上报点位算术平均。切换数据源时优先选择当前时段，缺报则定位到有记录的最后一小时。排名默认显示前五名，可展开所有上报点。地图按全部上报楼宇着色，选择单楼后左侧指标与折线仅统计该楼。数值色阶的上下界固定，超过范围的值使用端点颜色。

可填写 HTTPS 地址或本机 HTTP 地址，页面按 GET 读取 CSV 或 JSON 数组。前台每 30 秒尝试更新，失败时保留上次数据并给出提示。每次响应应包含需要展示的完整单日快照。跨域接口需允许本页面来源，不附带登录凭据。不要将密钥写进地址。切换数据源或关页可停止连接。

## 在本机验证接口

演示服务器只依赖 Node.js 内置模块，使用 Node.js 22.12 或更新版本。在项目根目录打开终端后运行以下命令。

```sh
npm run demo
```

1. 打开 [本地演示网页](http://127.0.0.1:8787/#home)。
2. 进入“运行监测”，点击“模拟数据”，在只读接口中填写 `http://127.0.0.1:8787/readings` 并点击“连接接口”。
3. 看到“模拟接口”即连接成功。示例按武汉时间生成当天截至当前小时的数据，当前时段的数值会小幅变化。约 30 秒后可以看到更新时间改变。
4. 选择“切换到模拟数据”可断开连接。在终端按 Ctrl+C 停止服务。服务只监听 127.0.0.1，仅暴露示例页面及读数接口。

## 二次开发

在项目根目录运行下列命令。现成网页可离线运行，重新构建时依赖包需要先通过 npm 获取。

```sh
npm ci
npm test
npm run data
npm run build
```

### 构建在线版

运行 `npm run build:pages`，静态网站会输出到 `artifacts/pages/`。脚本使用 `media/` 的高清原图和 `dist/mobile.html` 中的轻量图。若已运行 `npm run build:mobile`，则优先使用新生成的 `artifacts/mobile/`。更换渲染图时请同步更新两种画质。

运行 `npm run check:pages`，在本机临时端口验证桌面、触屏和无 WebGL 模式。将 `PAGES_URL` 设为以斜杠结尾的网站地址，可对已部署版本执行相同检查。

网站由 `gh-pages` 分支的根目录发布。更新时，将生成的网站文件连同 `.nojekyll` 一起提交到该分支。`main` 分支保留源码、离线网页及 Blender 工程。仅更新 `main` 不会更改线上内容。

### 源码结构

- `src/online.js` 与 `src/online.css` 提供在线入口。全景按机位读取，首次打开三维地图时才加载 Three.js 和建筑几何数据。
- `src/places.js` 保存详情、别名、镜头、站点与参考链接。`src/site.json` 保存局部底图。`src/geo.js` 负责坐标换算、测量与地理数据导出。
- `src/geometry.js`、`buildings.js`、`landmarks.js`、`ground.js` 和 `landscape.js` 构建场景。`scene.js` 控制交互相机、渲染与二维后备模式。`sun.js` 与 `lights.js` 控制光照。
- `src/routes.js` 负责路网与路径，`travel.js` 控制沿路镜头和随行小地图，`atmosphere.js` 实现天空与铺装细节。`telemetry.js` 保存模拟参数及数据校验。`monitor.js` 管理监测界面、导入和轮询。`tools/feed.mjs` 是本地演示服务。
- `src/shell.html`、`app.js`、`controls.js`、`markers.js`、`measure.js`、`panels.js`、`ui.js` 及 CSS 实现网页。`src/exporter.js` 在本地生成 GLB。构建脚本把资源内嵌到 `dist/index.html`，无需 CDN。
- `test/campus.test.mjs` 包含地点引用、路线、测量、坐标、日照、数据导入与本机接口的自动检查。构建使用的依赖版本以 `package-lock.json` 为准。
- `src/immersive.js` 和 `src/lens.js` 实现全景投影、机位跳转、实景参照、日暮对比与保存。`src/studio.js`、`forest.js`、`reflections.js` 把 Blender 资产用于地图。`test/studio.test.mjs` 核对投影、相机、网格索引和植被记录。
- 交付的 `media/` 已可直接打包。如果修改渲染原图，请安装带 WebP 编码的 FFmpeg，运行 `npm run media`、`npm run check:media`、`npm run build`。只更新网页界面时直接运行 `npm run build`。

## 将建筑模型导入其他软件

在 Blender 中继续精修时直接打开 `blender/HBUT.blend`。其他软件可读取 `models/HBUT-Map.glb`，也可在“模型说明”中导出该版本。模型按片区和地点分组，以米为单位，采用 glTF 的 Y 轴向上约定。GLB 保留顶点色、地面贴图、建筑及标识，省略了部分远景、Cycles 灯光、复杂材质、漫游动画和动态数据。使用脚本重建校园时，`blender/Site.blend` 提供场地、建筑材质和植栽定位。

局部坐标原点在图书馆附近，参考经纬度为 114.3014669°E、30.4825253°N。X 正方向为北偏西 7.52°，Z 正方向为东偏北 7.52°。在源代码中，平面坐标数组顺序为 [x, z]。GeoJSON 采用经度在前、纬度在后的顺序。坐标换算是校园范围的近似平面处理。

## 测试和演示视频

这些命令供维护项目时使用。完整版包含工程、网页、图文指南、素材、原图、便携模型、短片、示例数据和脚本。主网页只需双击打开。

在项目根目录完成 `npm ci` 和 `npm run build` 后，按需执行下表命令。浏览器脚本默认使用本机安装的 Microsoft Edge。若使用 Chrome，可先在 PowerShell 中运行 `$env:BROWSER_CHANNEL = "chrome"`。脚本使用临时浏览器环境，输出默认保存到 `artifacts/`，同名检查结果会更新。

| 命令 | 检查或生成的内容 |
| --- | --- |
| npm test | 在 Node.js 中验证数据、路网、镜头、测量、日照与示例接口。包括全部 2,550 组起终点 |
| npm run check:desktop | 离线桌面版交互及 axe-core 自动检查 |
| npm run check:mobile | 390 × 844 触控视口模拟及 axe-core 自动检查。真机表现仍取决于设备 |
| npm run check:map | 模拟不支持 WebGL 2，验证二维地图及数据功能 |
| npm run check:live | 在本机临时端口连接模拟接口，等待一次 30 秒更新并断开 |
| npm run check:tour | 检查全景、定帧、日暮对比、照片、触屏、下载、无 WebGL 后备及无障碍特性 |
| npm run check:media | 检查双时段机位坐标与 32 张原图、网页媒体、植被图集的尺寸 |
| npm run build:mobile | 从 32 张原图制作较小的单文件网页，依赖 FFmpeg |
| npm run check:guide | 检查指南、影集、资源路径、无障碍标签与影片播放 |
| npm run check:responsive | 在 23 种窗口尺寸下检查全景按钮、连续跳转、朝向保留与 WebGL 中断后的定帧切换 |
| python tools/audit-images.py | 解码原图，检查尺寸、分块亮度与接缝，记录到 artifacts/master-check.json |
| npm run check:glb | 从网页导出 HBUT-Map.glb，使用 glTF Validator 验证格式，随后重新载入并保存检查画面 |
| node tools/guide-pictures.cjs | 更新 guide/ 内的指南插图，核对示例链接，另存总览图 |
| npm run video:proof | 预览 15 个分镜，结果为 movie-proof.jpg |
| npm run video:render | 逐帧生成 54 秒无声漫游，结果为 movie.mp4，共 1,620 帧，1920 × 1080，30 帧/秒 |

表中 `video:proof`、`video:render` 生成的是额外的 54 秒网页漫游，镜头和字幕在 `tools/reel.js` 设置。24 秒 Cycles 短片使用 Blender 的第二个场景，详见 [Blender 说明](blender/README.md)。编码 MP4 时使用带 libx264 的 FFmpeg，可将其加入 PATH，或先在 PowerShell 中将环境变量 `FFMPEG_PATH` 设为本机 ffmpeg.exe 的绝对路径。

## 常见问题

- 下载中断或担心文件损坏时，可以用 [SHA256SUMS.txt](SHA256SUMS.txt) 核对文件。Windows 用户可在解压后的项目根目录用 PowerShell 运行 `Get-FileHash .\blender\HBUT.blend -Algorithm SHA256`，与清单中同名文件的摘要比较，字母大小写不影响结果。
- 只有二维图时，请确认已在支持 WebGL 2 的浏览器中打开网页，并检查浏览器图形加速设置。在不支持三维的设备上，搜索、路线、测量与楼宇数据仍可使用。
- 打开项目包后看不到图片时，请先完整解压。复制给另一台设备时，可以只复制 `dist/index.html`，也可以保留整个目录以便使用图文指南。
- 连接失败时，请先确认示例服务已启动且地址端口一致。用服务提供的本机网址打开演示页，可使示例页面与接口同源。使用其他数据源时，请核对授权、跨域设置和字段格式。
- 天气读数依赖网络。初始楼宇读数、模型、图片和路线规划可离线使用。

## 开源许可与素材说明

- 项目原创源代码（包括 `src/`、`tools/`、`test/`、`build.mjs` 等）及原创文档以 [MIT 许可](LICENSE) 发布，Copyright (c) 2026 Dylan-ddd-wk。
- `assets/`、`guide/` 中的校名、校徽、校方实景照片等素材权益归原权利人所有，**不包含在 MIT 许可范围内**。本项目仅出于展示与学习目的引用并保留了来源；如需再使用、公开部署或二次分发，请自行向权利人确认授权。出处见 [SOURCES.md](SOURCES.md)。
- 空间参考数据来自 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，本项目整理的派生物（包括 `src/site.json`、`data/campus.geojson` 等）按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。
- 第三方软件依赖（Three.js、Lucide、esbuild、Playwright、axe-core、glTF Validator 等）的许可证文本保留在 `licenses/` 目录。
- Blender 环境光与铺装纹理采用 [Poly Haven](https://polyhaven.com/license) 的 CC0 资源，具体图名与链接见 [SOURCES.md](SOURCES.md)。
- 页面中的楼宇运行数据、天气、路线时间、阴影等均为演示用途的合成或估算结果，不代表学校真实运行数据，不得用于测绘、施工、安防、应急或实际出行依据。
