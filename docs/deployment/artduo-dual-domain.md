# ArtDuo 双域名部署

## 2026-12-12 现行入口

主站为 [aitoshuu.art/ArtDuo](https://aitoshuu.art/ArtDuo)，腾讯源站使用 `/opt/artduo/current` 与本机 3240 端口。两个旧域名的首页现已 308 跳转到主站，原展深链与 `/ArtDuo/memories` 仍需在旧域名下工作，供用户在原浏览器找回留念。请保留这两条同源访问路径。来源配置为 `ARTDUO_PUBLIC_ORIGIN=https://aitoshuu.me` 和 `ARTDUO_PUBLIC_ORIGINS=https://tongye.me,https://aitoshuu.art`，手写服务继续检查请求的实际 Host。后续发布应先核对服务器实时配置、系统盘空间和[互动馆藏的来源及上一版恢复记录](../verification/artduo-brushes-2026-12-11/README.md)。

### 2026-12-12 画面线索、观展节奏与互动馆藏

开发提交 `e9d2686`、`80beb29`、`78324ab`，发布提交 `82b638f`、`1fbc7c1`、`a9eea0d`，构建 `fWnbwJPQ7XZ9DE4xocW9r`。腾讯源站的 `/opt/artduo/current` 指向 `/opt/artduo/releases/20261212-pace`。回滚目录为 `/opt/artduo/releases/20261212-tempo`，切换前备份在 `/var/backups/artduo/20261212-pace`。上一版构建 `6slwFjsrTjCE_q9h3iEgJ`，对应 `1fbc7c1`，备份在 `/var/backups/artduo/20261212-tempo`。在隔离状态目录构建、预热和验证候选服务，构建限制为 CPU 80%、内存 960 MiB，按系统内存压力自动中止。切换前保留旧版静态资源和旧展览，未替换数据发布包。

固定 30 条请求共 87 个阶段，739 件可选馆藏。使用同一观察索引和分词候选策略，按阶段取前六件，命中从 193 件升到 261 件。分母按每阶段正例数和 6 的较小值累加，得到 193/338（57.1%）和 261/338（77.2%）。按全部标注正例计为 193/1133（17.0%）和 261/1133（23.0%）。69 个有正例的阶段中，至少一件命中从 62 个升到 68 个。431 个候选中 170 个未判定，已知负例从 1 个降到 0 个。硬约束冲突和重复选画均为 0，仍有 5 条路线少于请求数量。这组题参与了调试。另用六条新问法抽查首阶段前三候选的观察记录，石桥和雨中行人有直接证据，雪地配风车、桌上陶罐配花仍常只满足部分条件。抽查没有独立的全库正例标注，不并入召回率。

对固定 25 条路线按近期曝光顺序回放，不调用在线重排。用独立留存的模型读数检查相邻作品，唤醒度目标差至少 0.1 时，16 次转折中同向从 11 次升到 14 次，另有一次持平和一次逆向。亲近感同向从 15/24 升至 17/24，愉悦度从 6/7 降至 5/7，惊奇感从 17/26 降至 15/26，紧张度维持 3/3。91 个展位覆盖 68 件不同作品，原为 70 件。这些数值不能代替观众反馈。

首页输入框交由浏览器保管，避免脚本加载完毕时清空已输入的愿望。快速规划覆盖简单情绪、能完整解析的起止方向和部分明确的人物衣纹请求。复杂顺序和排除条件仍走完整规划。停留时间只保存在会话中，是否按停留节奏调整过渡的开关留在本机。网络正常时在读序言期间只额外准备第二幅画，快看时在相邻画面后多准备一张预览，省流和慢速连接保持原限制。明示想遇见雕塑时，至少两幅画之间可提供一次邀请。明确要求衣纹或音乐时，优先选择具有相应特征的雕塑，避免被“人物”这样的宽泛标签冲淡。未指定时仍按相邻画作的共同视觉特征、情绪和概率安排。18 件雕塑均用真实馆藏的相邻特征做过可达性测试。可从“我的长廊”直接进入[雕塑厅](https://aitoshuu.art/ArtDuo/experience/sculptures)。

[互动馆藏](https://aitoshuu.art/ArtDuo/memories?paint=all) 的 12 件作品使用新版笔触，旧笔迹与纹理采样保留原回放逻辑。直达画室时在响应中提示加载底图和指定来源。可试[从《星月夜》采样到《睡莲》](https://aitoshuu.art/ArtDuo/memories?paint=lilies&from=starry&sample=3)或[在白纸上创作](https://aitoshuu.art/ArtDuo/memories?paint=paper&from=starry&tool=brush)。

公网在 `1fbc7c1` 验证本轮策展与画室的冷启动。三条相同请求用新浏览器会话，从提交到序言按钮可用的中位数由 5832 毫秒降至 3743 毫秒。三条分别为 3743、3173、4855 毫秒，未达到 3 秒目标。另一次含排除条件和多个场景的完整规划为 5389 毫秒。重开已存的衣纹展为 1820 毫秒，单独计量。12 件作品每件直开一次，6 次手机尺寸和 6 次桌面尺寸，画布就绪中位数由 6078 毫秒降至 5243 毫秒，范围 3563 至 9698 毫秒。每件恰好一次底图请求，均由页面预加载发起。36 种笔触均改变画布像素，撤销均还原原图。不同网络时段和少量样本不足以估计全站平均速度。

在 `1fbc7c1` 与 `a9eea0d` 之间，选相同的两场已保存展览，按手机、桌面、手机各开一个独立会话。序言按钮出现后等 1750 毫秒，首画稳定后等 1250 毫秒再翻页。用浏览器逐帧检查第二幅的序号和画面就绪状态，计时起点为网页收到点击。旧版三次为 1213、2598、2884 毫秒，新版为 3180、1315、572 毫秒。中位数从 2598 降至 1315 毫秒，最慢一次仍超过 3 秒。第二幅的首次资源请求均已提前到进入展厅前。某些会话翻页时预取仍未完成，页面会继续请求画作，速度仍受网络影响。

工作区类型检查、720 项自动化测试和 38 项本机生产构建浏览器测试通过。最终候选版再跑 6 项浏览器测试。候选服务中预热后的《睡莲》从网页收到点击到画布可绘制为 33 毫秒，已实测保存和返回。公网衣纹主题展从第三幅进入雅典娜侧厅，3D 模型加载完成，离开后接回第四幅并看完全部六幅。主站和两个旧域名均核对入口、长廊、四项健康检查与 12 张互动底图的文件内容。此前证书过期的 `tongye.me` 本轮可按正常 TLS 校验访问。沿用此前的大小写规则，主站小写 `/artduo` 仍返回 404。

### 2026-12-12 首幅画预加载与梵高笔触

开发提交 `77aea2e`、`05f6c22`，发布提交 `b2cc87b`、`c848b93`，构建 `6ihxImL3b5RZ2WagIksXN`。该版应用在 `/opt/artduo/releases/20261212-impasto`。保留 739 件馆藏与 12 张互动底图。回滚目录为 `/opt/artduo/releases/20261212-space`，备份为 `/var/backups/artduo/20261212-impasto`。回退应用时保留实时任务和额度。

从首页首次进入展览时，服务端随序言发送首画与响应式展墙的预加载提示。用 `cold-entry.spec.ts` 暂停展厅脚本，检查两张图已开始请求，宽 390 像素、像素比 1 时只选择 960 版展墙。展厅会先加载眼前的画和墙，距互动作品最多两件时才准备该幅底图与画笔。页面隐藏、离线、省流量或连接提示为 3G 及以下时跳过主动预取。

在本机生产构建中，给互动底图请求固定增加 1850 毫秒延迟，以手机尺寸沿同一路线打开《睡莲》。点击到画布可落笔的中位数从 2336 毫秒降至 118 毫秒，每版各测三次。快速翻页的一次测量为 854 毫秒。这组数据只衡量涂鸦入口，不包含策展和首屏时间。

参考 [Simon 阿文的梵高麦田](https://www.bilibili.com/video/BV15M41167Jz/) 和 [Wet Paint Flow](https://github.com/simonxxooxxoo/wet-paint-flow)，用二维画布实现沿纹理生长的笔触和厚涂明暗。验收时在[白纸](https://aitoshuu.art/ArtDuo/memories?paint=paper&from=starry&tool=brush)点星后横画流风，再到[《睡莲》](https://aitoshuu.art/ArtDuo/memories?paint=lilies&from=starry&tool=brush)借用旋涡。保存、重开、撤销和重做后应能还原先前笔迹。历史作品仍使用原笔触版本回放。

公网复测用了独立的手机尺寸浏览器会话和同一场已保存的展览。从浏览器接收到点击事件至画布标记可绘制，旧版一次为 1429 毫秒，新版两次分别为 74 和 70 毫秒。两次均只请求一次《睡莲》，并完成落笔、保存和继续观展。这是单条路线的小样本，不能推算全站平均耗时。

主站与 `aitoshuu.me` 已核对入口、留念页、健康检查和 12 张底图的文件内容。发布前后 `tongye.me` 的证书均已过期，无法验证这个旧入口。主站使用区分大小写的 `/ArtDuo`，小写 `/artduo` 仍返回 404。

### 2026-12-12 展厅留白与墙面视差

开发提交 `490620e`，发布提交 `8edd1c3`，构建 `YBWZye1RMubFkG0JPyGx9`。该版应用在 `/opt/artduo/releases/20261212-space`。沿用 739 件馆藏、12 张互动底图和现有域名路由。回滚目录为 `/opt/artduo/releases/20261212-flow`，备份为 `/var/backups/artduo/20261212-space`。回退应用时保留实时任务和额度。

展签按实际文本、屏幕和安全区测量。横屏先尝试同墙并排，竖屏按画框与展签的组合高度定位。验收时在有深度图的画作上分别检查画内视差和墙面位移。用鼠标移动、触屏拖动空墙、系统减少动态效果三种方式复测，确认画框和展签稳定，打开阅读层后可正常返回。手机方向感应须由用户在观展设置里开启，自动化使用模拟传感器。

首次构建遇到内存压力后中止。重试前等待其他构建结束并连续检查可用内存和压力，继续以单工作区、960 MiB 内存和 80% 单核配额构建。隔离候选通过 31 项浏览器测试。切换后复核三个域名的健康状态、构建标识、展览深链和 12 张底图，验证旧域名留念、跨画采样、保存与继续创作。公网用同场的《River Landscape》检查 11 种窗口尺寸，390 × 844 下画框与展签相距约 31 px，1440 × 900 下相距约 52 px。检查视差时先等待窗口尺寸稳定，再移动鼠标，松开触屏后等墙面回到原位。

### 2026-12-12 观展节奏与选画

开发提交 `636ffd4`，发布提交 `a2a8309`，构建 `dyKcXhpvueTRQNVwprVRu`。该版应用在 `/opt/artduo/releases/20261212-flow`。沿用 739 件馆藏、12 张互动底图与既有代理。新展用 `visualTermsVersion=1` 区分选画缓存，原展仍按原记录恢复。

验收时先连续翻到最后两件，确认「下一件」不会打开画具。再从「试着画一笔」或作品目录进入，保存后在同一场的结语继续画。画具代码按需加载，发布时保留上一版静态资源，避免已打开的展厅找不到文件。跨画采样、旧站留念找回和原展续看的地址保持不变。

本轮首次构建期间，共享源站的监控显示 CPU 达到 100%、内存利用率达到 98.7%，随后三个入口无法正常访问。经确认正常重启实例后，先验收旧版和邻站再继续。后续应错开其他构建，设置 `ARTDUO_LOW_MEMORY_BUILD=1` 和 `ARTDUO_DISABLE_BUILD_CACHE=1`，逐个构建工作区。用独立 systemd 单元限制构建资源，本次设置 `MemoryMax=960M`、`MemorySwapMax=390M` 和 `CPUQuota=80%`。持续检查主站健康、可用内存和内存压力，保留回滚目录。

备份在 `/var/backups/artduo/20261212-flow`。核对 `snapshot.sha256` 和 `RESTORE.txt`，回退应用时使用 `/opt/artduo/releases/20261212-mix`，保留当前额度和实时任务。回退后复测本版含「浪花」等复合词的新展链接，旧版可能按旧规则校验选画。

### 2026-12-12 跨画采样与白纸创作

[在《睡莲》上盖印《星月夜》的旋涡](https://aitoshuu.art/ArtDuo/memories?paint=lilies&from=starry&sample=3)和[从白纸开始](https://aitoshuu.art/ArtDuo/memories?paint=paper&from=starry&sample=3)共用长廊入口。代理需原样保留查询参数。`paint` 指定画布，`from` 选择来源，`sample` 选择第 1 到 4 枚采样。`tool=brush` 可直接借用来源画作的画笔和配色。

开发提交 `35d01a8`，发布提交 `18069fe`，构建 `e7R0c11KEtbzDeTmOF3ft`。该版应用在 `/opt/artduo/releases/20261212-mix`。保留 739 件馆藏、12 张互动底图、原代理及持久数据。发布时检查三站的底图和健康状态、展厅续看、旧入口留念找回及跨画作续画。

备份在 `/var/backups/artduo/20261212-mix`。核对 `snapshot.sha256` 与 `RESTORE.txt` 后，可将应用回退到 `/opt/artduo/releases/20261212-motifs`，保留实时任务和额度。画作只保存在原站点的浏览器里。回退后应暂停编辑本版的跨画作和白纸创作，旧版无法识别独立画布和各笔的采样来源。

### 2026-12-12 原画采样与续画

[互动馆藏](https://aitoshuu.art/ArtDuo/memories?paint=all)和[《星月夜》采样](https://aitoshuu.art/ArtDuo/memories?paint=starry&tool=sample)使用原长廊路径。代理须保留查询参数。每幅的四处预设来自相同的馆藏底图。本轮保留十二个底图文件及旧版本笔迹算法。续画需要同域名、同浏览器的 IndexedDB 数据，服务器备份不含这些记录。切回旧版时应暂停编辑新版采样作品，旧版无法解释多枚纹理序列。

开发提交 `79a8db9`，发布提交 `236a7cb`，构建 `r-mMyUjNt1KPKg5UTRKYY`。该版应用在 `/opt/artduo/releases/20261212-motifs`，上一版在 `/opt/artduo/releases/20261211-brushes`。保留原代理、环境配置及 739 件馆藏。复核了三站的图片和健康检查、原展深链、旧入口留念找回、触屏模拟及主站续画。

备份为 `/var/backups/artduo/20261212-motifs`，先核对 `snapshot.sha256` 与 `RESTORE.txt`。本轮按当前状态重新归档了 `.local`，不要直接复用含旧 pnpm 缓存的历史压缩包。代码回退时保留持久状态、任务和额度。

## 早期双域名部署记录

用户已确认：腾讯运行应用、手写后台和持久数据；阿里只转发两个域名的 `/ArtDuo`，使用腾讯现有 HTTPS 加密回源。2026-10-25 完成隔离与恢复验收后，用户明确批准“切换公网测试版”，两个公网入口已启用并通过本轮检查。后续同范围操作复用该批准，不重复申请。

2026-10-28 用户批准继续优化首次进入展览，已移除整页重载和新策展的重复页面请求，提交推送并同步两个公网域名。当前正式版本见 [首次入展提速上线记录](../verification/artduo-first-exhibition-performance-2026-10-28.md)。此前 [观看恢复上线记录](../verification/artduo-viewing-recovery-2026-10-28.md) 与 [前端连续性上线记录](../verification/artduo-frontend-continuity-2026-10-28.md) 保留。首页、五秒翻牌、沉浸随动、18 件雕塑与 50% 概率保持不变，人物雕塑继续作为独立彩蛋。

2026-10-27 的 [自动翻牌上线记录](../verification/artduo-entry-autoflip-production-2026-10-27.md)、[新版默认入口与归档记录](../verification/artduo-default-experience-production-2026-10-27.md) 及 [输入页与按钮上线记录](../verification/artduo-entry-glass-production-2026-10-27.md) 保留。雕塑素材与彩蛋验收见 [雕塑上线记录](../verification/artduo-sculpture-production-2026-10-27.md)。

| 域名 | 普通入口 | 新版体验与手写卡 |
| --- | --- | --- |
| aitoshuu.me | <https://aitoshuu.me/ArtDuo> | <https://aitoshuu.me/ArtDuo?view=experience> |
| tongye.me | <https://tongye.me/ArtDuo> | <https://tongye.me/ArtDuo?view=experience> |

2026-10-27 用户明确要求两个域名默认使用新版，并归档旧版。两个 `/ArtDuo` 入口统一显示当前体验，旧 `view=classic` 地址按新版兼容打开，不再提供经典模式切换；旧源码及来源指纹保存在 `archive/classic-web-2026-10-27/`。此前记录的设备、首画与深度观感验收边界继续保留，不因默认入口切换而自动视为通过。

## 地址与模块

| 位置 | 职责 |
| --- | --- |
| 腾讯 `122.51.59.89` | 一个 Next 实例监听 `127.0.0.1:3240`，一个独立 Inko Worker；均已启动并设为开机启动 |
| `/opt/artduo/releases/<release>` | 与源码、锁文件配对的构建；Linux 上安装依赖 |
| `/opt/artduo/current` | 当前指向 `/opt/artduo/releases/20261028-first-exhibition-performance`；上一版 `20261028-viewing-recovery` 与更早恢复点保留 |
| `/opt/artduo/runtime` | ArtDuo 独立 Node.js v22.23.4、pnpm 8.15.1 运行时 |
| `/etc/artduo/artduo.env` | 私有环境文件，包含现有 DeepSeek、Inko 密钥及随机请求盐；权限 0600 |
| `/var/lib/artduo` | 持久状态、630 张校验预览、额度和手写任务；应用用户独占 |
| 阿里 `47.103.120.24` | `aitoshuu.me`、`tongye.me` 的现有站点只新增 ArtDuo location |

构建和运行均设置 `ARTDUO_BASE_PATH=/ArtDuo`。Next 的导航器自动加前缀；原生链接、表单、history、接口和素材使用共享路径工具。不可把带前缀地址再次传给 Next 导航器。作品原始资源路径仍用于磁盘定位，不作为浏览器公开地址。

`ARTDUO_PUBLIC_ORIGIN=https://aitoshuu.me`，`ARTDUO_PUBLIC_ORIGINS=https://tongye.me`。手写写入要求 Origin 在白名单内且与当前 Host 一致。Cookie 为 host-only、HttpOnly、SameSite=Lax、Secure，路径为 `/ArtDuo/api/handwriting`。两个域名各有自己的会话与草稿，公共语料和版本由同一个后端提供。

## 两层代理

将 `deploy/*http.conf.example` 中的内容各自放入相应主机 Nginx 的 http 配置；将 `*proxy.conf.example` 放入该主机 `/etc/artduo/`。`*locations.conf.example` 仅合并到已核对的 HTTPS server，不更改根路由、DNS 或其他应用。

阿里回源 `https://122.51.59.89`，使用 `aitoshuu.art` 作为 SNI 与 Host，校验可信 CA。阿里覆盖 `X-Real-IP` 和 `X-Forwarded-Host`。腾讯 ArtDuo 路径只允许阿里 IP 和回环检查，校验原始 Host 白名单，再把原域名传入 Next。两层均关闭响应缓冲，限制 16KiB 请求体，阿里另限制每个客户端 32 个并发连接。

不要关闭回源证书校验，也不要将应用端口直接开放公网。源地址限制必须在实际代理上测试，不能仅通过自己构造请求头推断安全。

## 目标机已准备的配置与恢复点

两台主机的 `/etc/artduo/public-ready-20261025/` 保存切流前候选配置。正式切流时已重新核对当前文件：阿里两个站点存在并行修改，因此基于各自当前内容仅合并本项目 include，保留原有修改；没有直接覆盖旧候选。实际切流副本及结果位于 `/etc/artduo/public-cutover-20261025/`，含 `activated.json` 与 `cleanup.json`。

腾讯只在现有 `aitoshuu.art.conf` 的 HTTPS server 增加 `tencent-artduo.locations.conf`；阿里分别在 `html_aitoshuu.me.conf`、`html_tongye.me.conf` 的 HTTPS server 增加 `aliyun-artduo.locations.conf`。已有 HTTP 跳转、根站点及其他应用路由保留。

隔离测试使用过阿里回环端口 `3246` 和腾讯受限临时路径。公网验收后已移除对应临时代理与 `artduo-acceptance-probe`，配置归档到 `/etc/artduo/retired-staging-20261025/`。正式 `map` 与 `limit_conn_zone` 保留在两台主机各自的 `0.artduo-http.conf`，不能重复加载或随临时配置一起删除。

腾讯已在停止本项目两个服务后保存一致的 `/var/backups/artduo/20261025-pre-public/state.tar.gz` 和私有环境副本。恢复点目录为 0700，环境副本为 0600。重启后已存展览和同一手写任务恢复，PNG 指纹不变，未重新生成。回退时保留当前持久数据，不通过清空额度或任务恢复服务。

发布前依赖检查发现 undici 与 esbuild 告警后，已将 undici 固定为 7.30.1、tsx 更新为 4.23.15（锁定 esbuild 0.28.2），本地和腾讯的生产依赖检查均为零告警。修复版本在独立目录完成 Linux 全项目构建后切换本项目两个服务，并再次通过原展览、原手写图、额度和双层代理检查；第二份一致恢复点位于 `/var/backups/artduo/20261025-auditfix-pre-switch/`。详细事实与未完成项见 [隔离验收记录](../verification/artduo-dual-domain-staging-2026-10-25.md)。

## 发布与验收

1. 先运行路径、双来源、会话与原功能回归，完成类型检查和 `/ArtDuo` 生产构建。打包当前发布、依赖的旧版本资源、公共背景与音频、本地 E5 模型、630 张校验预览。不要上传 macOS 的 node_modules、无关私有任务、完整本地查询记录或工作区密钥目录。
2. 在腾讯独立发布目录安装锁定的 Linux 依赖并构建；创建独立应用账户和私有环境文件，使用两个服务模板。只复制本次验收明确使用的展览回放夹具，放入私有目录。不得启动第二个处理同一队列的手写 Worker。
3. 目标机运行 `pnpm release:check -- --warm`，核对 630 张预览和深度图、模型、可写持久目录。隔离入口检查健康、页面、全部素材类别、既有展览回放、详情、手写恢复和下载。已有完整回放不能重新调用模型。
4. 重启 Next 与 Worker，原链接、队列、已生成素材、额度账本仍有效。记录两层代理的头覆盖、SSE、TLS 和来源拒绝测试。保留旧版构建与持久目录备份。
5. 将目标机证据交用户确认正式上线后，再合并两个域名的路由并先检查 Nginx 配置，随后平滑加载。通过两个真实 HTTPS 地址走同一流程，确认 URL 始终保留各自域名和 `/ArtDuo`。

回滚时撤销本次 ArtDuo location 或切回上一版发布目录，再检查健康与既有链接；不删除额度账本或私人任务来恢复服务。发布和回滚都不得覆盖同时进行的其他项目变更。

临时配置归档后，切流前的完整 vhost 副本只用于比对，不能盲目整文件覆盖回当前站点，否则可能恢复已归档的 staging include 并覆盖并行修改。停止公网入口时先撤销阿里两个 HTTPS server 的本项目 include，检查后平滑加载；应用回退保留当前持久数据和额度。

## CDN 与 COS

2026-10-25 的首次公网测试未接入 CDN/COS。当前绘画的 630 张预览、深度图、背景和音频继续由腾讯本机目录提供，经阿里反向代理访问；私有手写素材仍走归属校验接口。2026-10-27 上线的 18 件雕塑使用独立的已核验 COS/CDN 清单，媒体摘要为 `sha256:71dfdbd2050ec2c62a552591fba60dbb327cca4815d42b85027a9f2a8b41fe59`，不改变绘画交付模式。操作与回退见 [COS/CDN 运维](artduo-cdn-cos.md)。

## 当前验收边界

换画此前有效样本已达到 600ms 目标。2026-10-28 首次入展提速前后，在同一公网桌面浏览器分别使用新查询测量：普通缓存条件下首画可操作 8.044s → 7.507s，禁用浏览器 HTTP 缓存条件下 8.843s → 6.285s。更新后两次均未整页重载。每个条件每版只有一个有效样本，冷加载前后首件作品也不同，不能据此宣称所有查询均达到 8s；外部模型、网络和真机性能仍有波动。旧 32.059s 属于历史版本记录，不作为本轮改善基线。完整条件和原始记录见 [本轮验收](../verification/artduo-first-exhibition-performance-2026-10-28.md)。630 张 DA3 深度图已接入，此前整体观感和实体设备验收边界继续保留，尺寸模拟不代替真机。

目标机的 630 张预览与 630 张深度图均已核验；其中 498 件作品的高清原图首次近看仍依赖已核验上游。预览、深度图、背景和音频可以由本机素材提供。模型和资源 readiness 通过，不能代替首次新策展的实际耗时与公网浏览器完整流程验收。
