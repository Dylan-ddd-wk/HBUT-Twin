# 在 Blender 中查看湖工大

用 Blender 打开 **HBUT.blend**。制作和验证使用 Windows 上的 Blender 5.3.1、Cycles 和 CPU 渲染。工程默认打开相机场景，外部贴图已经打包，题字是可编辑网格。播放和出图无需启用自动执行脚本。

## 两个场景

- **01 校园** 保存 8 台建筑相机和 8 台全景相机。用时间轴标记或直接输入帧号切换地点。按小键盘 0 切换相机观察，F12 渲染当前建筑画面。首次编译材质需要时间。交付的高分辨率图像由下方脚本分块渲染。
- **02 漫游** 是共享建筑、景观与灯光的独立时间轴。切换到它后，从第 1 帧播放到第 600 帧，共 24 秒。第 376 帧由白天切入暮色。运动相机是带位置、姿态和镜头参数关键帧的实体相机，可以在曲线编辑器中调整。它使用 8∶15 的时间映射，让光照切换与镜头相接。修改前请另存工程副本，两个场景对建筑和材质的修改会互相影响。

| 地点 | 代号 | 日景帧 | 暮色帧 | 动画帧段 |
| --- | --- | ---: | ---: | ---: |
| 图书馆 | library | 1 | 201 | 526–600 |
| 图书馆广场 | axis | 26 | 226 | 301–375 |
| 东门 | gate | 51 | 251 | 76–150 |
| 教一楼 | first | 76 | 276 | 151–225 |
| 电气楼 | electric | 101 | 301 | 226–300 |
| 巡司河畔 | river | 126 | 326 | 451–525 |
| 中区操场 | field | 151 | 351 | 376–450 |
| 校园鸟瞰 | aerial | 176 | 376 | 1–75 |

建筑相机使用透视投影。全景相机位于集合 11，采用 2∶1 等距柱状投影。日间全景与对应暮色全景共享相机，中心方向为 Blender 的 +Y，向上为 +Z。`panoramas/views.json` 中的三元组是 Blender 世界坐标，单位为米。换成网页坐标时，`(x, y, z)` 对应 `(x, z, -y)`。参照原点在图书馆附近，方位换算见上级 README。

## 重新出图

以下命令在解压后的项目根目录（包含 `START.html` 和 `blender` 文件夹）中用 PowerShell 运行。普通 Python 需要 3.10 或更新版本，分块拼接需要另装 FFmpeg。Blender 内的 Python 脚本使用 Blender 自带的模块。

```powershell
$env:BLENDER_PATH = 'D:\Blender\blender.exe'
$env:FFMPEG_PATH = (Get-Command ffmpeg.exe).Source
& $env:BLENDER_PATH -b blender/HBUT.blend --python-exit-code 1 -P blender/audit.py -- artifacts/audit.json
```

如果 FFmpeg 未加入 PATH，把第二行等号右侧改为本机 ffmpeg.exe 的完整路径。

**先看小样**。以下命令仅向 `artifacts` 写入检查图，不会改动工程或正式原图。

```powershell
& $env:BLENDER_PATH -b blender/HBUT.blend -t 8 --python-exit-code 1 -P blender/shoot.py -- artifacts/stills 960 5 gate dusk-gate
& $env:BLENDER_PATH -b blender/HBUT.blend -t 8 --python-exit-code 1 -P blender/panoramas.py -- artifacts/spheres 1536 5 library river
& $env:BLENDER_PATH -b blender/HBUT.blend -t 8 --python-exit-code 1 -P blender/panoramas.py -- artifacts/blue 1536 5 library river --night
& $env:BLENDER_PATH -b blender/HBUT.blend -t 8 --python-exit-code 1 -P blender/film.py -- artifacts/motion-preview 768 4 proof
```

**正式出图**。一个位置可单独更新四种画面。省略任务名会检查全部 32 张图并补齐缺失项。已有尺寸、亮度和解码检查合格的原图默认跳过。修改模型之后，要让脚本重算指定机位，请在命令中加 `--force`。

```powershell
python blender/render.py --threads 10 --tile 1100 still/gate dusk/gate pano/gate night/gate
python blender/render.py --threads 10 --tile 1100
npm run media
npm run check:media
npm run build
```

定帧按 3840 × 2160、最多 24 个采样输出到 `renders/` 及其 `dusk/` 子目录，全景按 6144 × 3072、最多 16 个采样输出到 `panoramas/` 及其 `dusk/` 子目录。分块时各方向预留 56 像素重叠用于降噪，拼接时裁掉余量。先写临时文件，完成检查后才替换目标图。`artifacts/tiles/` 保留进度，意外中断后可再次运行同一命令。内存较少时可尝试 `--threads 6 --tile 800`。

## 最终漫游短片

```powershell
python blender/animate.py --threads 10 --samples 12
python blender/animate.py --verify-only
```

该命令使用真实 3D 相机运动，按镜头分段生成 600 张 1920 × 1080 PNG，暂存在 `artifacts/film-1920-12/`。使用带 libx264 的 FFmpeg 输出 `film/HBUT.mp4`，无音轨，另含可开关的中文地点字幕。最后检查解码帧数、亮度和镜头内的画面变化。渲染时间随硬件差别较大。中断可用相同参数恢复。修改相机或模型后请用 `--frames artifacts/new-take` 选一个新缓存目录，避免沿用旧帧。

渲染时如果要暂时给其他程序让出资源，可在 `artifacts` 里新建空文件 `render.pause`。静帧渲染会在下一张前等待，动画会在下一段镜头前等待。移除这个文件即可继续。

## 从基础模型重建

`Site.blend` 是重建用的 Blender 场地库，保存经过 Cycles 材质处理的建筑与道路、已打包的底图和植栽定位点。重建时请保留它、`textures/`、`../src/site.json` 和脚本。可以在场地库中编辑建筑，展开集合 01 并启用“植栽定位点”可调整树位。每个顶点的 XY 决定地面位置，Z 表示树高。成品 `HBUT.blend` 已内嵌几何与贴图，可以单独打开。

重建会调用 Windows 本机字体中的楷体、华文行楷、黑体和 Times New Roman。项目未分发字体文件。在其他系统重建时可在 `architecture.py` 的 `inscription` 中指定可用的中英文字体。成品工程内已经将文字转换为几何体。

```powershell
& $env:BLENDER_PATH -b -t 8 --python-exit-code 1 -P blender/create.py -- artifacts/edited.blend
& $env:BLENDER_PATH -b artifacts/edited.blend -t 8 --python-exit-code 1 -P blender/audit.py -- artifacts/edited-audit.json
```

- `studio.py` 负责局部米制坐标、基础模型、材质和渲染设置。`light.py` 与 `twilight.py` 控制 HDRI、太阳、雾、窗光和路灯。
- `botany.py`、`architecture.py`、`waterside.py` 负责树木、重点立面、标识、道路及河岸。`panoramas.py` 放置全景相机。`director.py` 创建漫游场景。
- 如果修改了地标网格或植被，需要重新运行下面的导出脚本和网页构建。`export_web.py` 按名称找对应对象，新增或改名的地标需同时更新脚本中的 `owners`。`nursery.py` 按程序生成树木投影，修改植被脚本后请加 `--force` 刷新样片缓存。

```powershell
& $env:BLENDER_PATH -b artifacts/edited.blend -t 8 --python-exit-code 1 -P blender/export_web.py
& $env:BLENDER_PATH -b -t 8 --python-exit-code 1 -P blender/nursery.py -- 512 14
npm run build
```

几何和夜景为独立展示模型，未使用校内 BIM、实测三维扫描或实时灯光数据。校方资料、OpenStreetMap、Poly Haven 和软件信息见 [资料索引](../SOURCES.md)。

