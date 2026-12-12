# ArtDuo 互动馆藏 · 2026-12-11

## 现场体验

打开[展厅示例](https://aitoshuu.art/ArtDuo/gallery/local/immersive?view=experience&recipeVersion=experience-v1&phase=walk&query=quiet)，点右上角的作品计数，在「本场作品」下方点「互动作品」。正常顺序看展时，点击「下一件」也会遇到一次互动作品。可直接前往下一件或回到刚才的位置。单件展览的互动作品出现在进入结语前。跳看、只在放大视图内切换或从展览末尾直接进入的用户可以手动从目录打开。

四种画的规则和采样逻辑在 `packages/artpad`，由 ArtDuo 的展厅、展览目录和长廊共用。原策展作品、排序、计数、讲解与结束留念不变。以展览标识为随机种子，综合主题词和平均唤醒度选择，规避本场已有原作，尽可能避开最近打开的两幅。以本浏览器、当前站点为范围，首次抽取后用 localStorage 记住作品及其位置。雕塑侧厅若与绘画同处一段，离开侧厅后仍能看到这张画。

画中五种颜色从底图实采。吸管取当前画面的像素，纹理工具从原画取样。笔迹用归一化坐标保存，画面可对照、撤销、重做和恢复。进入「我的长廊」后，「我的创作」中可继续编辑，保存会更新该条记录。每次从展览重新开始创作将另存一幅。创作存于本机 IndexedDB，按域名和浏览器隔离。旧入口的留念迁移只处理观展留念。导出 PNG 留存合成画面，无法从 PNG 恢复单笔。未接入生成式重绘、云端同步或独立站点。

## 底图与对应玩法

四件均有公开来源，随站点提供的画面放在 `apps/web/public/artpad/`，旧版作品回放依赖相同的底图、尺寸和笔刷规则。换图或修改回放算法时需考虑已保存记录的兼容性。

|底图|资料与出处|画具|
|---|---|---|
|starry.jpg|梵高《星月夜》，1889 年。[Wikimedia Commons，Google Art Project](https://commons.wikimedia.org/wiki/File:Van_Gogh_-_Starry_Night_-_Google_Art_Project.jpg)，采用[历史版本的 1280 像素缩略图](https://upload.wikimedia.org/wikipedia/commons/thumb/archive/e/ea/20260302172528%21Van_Gogh_-_Starry_Night_-_Google_Art_Project.jpg/1280px-Van_Gogh_-_Starry_Night_-_Google_Art_Project.jpg)|旋涡、星光、流风|
|lilies.webp|莫奈《睡莲》，1906 年。[芝加哥艺术博物馆](https://www.artic.edu/artworks/16568/water-lilies)，沿用馆藏 artic-16568 预览|水波、晕染、花瓣|
|wave.webp|葛饰北斋《神奈川冲浪里》，约 1830–1832 年。[大都会艺术博物馆](https://www.metmuseum.org/art/collection/search/45434)，沿用馆藏 met-45434 预览|浪花、飞沫、潮汐|
|grid.jpg|蒙德里安《红、蓝、黄构图 II》，1930 年。[Wikimedia Commons，1280 像素版本](https://commons.wikimedia.org/wiki/File:Piet_Mondriaan,_1930_-_Mondrian_Composition_II_in_Red,_Blue,_and_Yellow.jpg)|填色、横分、竖分|

## 发布与验收

- 原发布基线及旧长廊迁移见[上一轮记录](../artduo-revisit-2026-12-11/README.md)。本次保留 v26 的 739 件馆藏与既有公网路由。首轮开发提交 `b39db79`，发布提交 `a5b42cd`，构建 `FeKnGr6xB9FHEk4ZpHenu`。复核 869 个源码清单项和 964 个数据项，Linux 构建、馆藏预热、观察索引一致性检查通过。
- 全工作区串行测试 693 项通过。类型检查通过。Chromium 触控模拟及鼠标测试覆盖四套笔刷、取色与采样、撤销和重做、恢复后撤销、导出 PNG、保存、重开和移除。每幅画对照保存前和重开后的画布抽样像素散列。覆盖宽度 320、390、844、1360、1440 像素的布局检查。未在真实手机上验证。
- 公网主站从首页新策展 4 件作品，目录显示蒙德里安，完成填色与保存后返回展厅。已有 6 件作品的展览在第 5 和第 6 件间遇见北斋，真实主站与旧域名深链验证保存、继续观看和长廊重开。三个站点四份图片响应逐字节核对通过。旧站首页跳转、跨站留念找回、重访、继续观展、相邻路径和运行检查通过。
- 已知观察项包括开发模式下快速重载偶发玻璃按钮样式的水合警告，来自现有按钮效果附加的属性。在并发浏览器验收时，隔离机的旧站迁移有一次等待长廊内容超过 40 秒。单独重测完成，正式站的保存、回看与迁移验证也通过。第二次发布清理临时目录后系统盘可用约 500 MB，未清理历史版本或其他项目。
- 直接从观展网址进入时，等互动作品就绪再启用本场作品按钮。修复雕塑侧厅返回时可能跳过绘画的问题。修复开发提交 `c0ce8cf`，发布提交 `70ffefe`，构建 `5cV_Sff33HO-FIxlf1dbc`。复查类型及 UI 包 165 项测试，两个新增回归用例通过。隔离构建的 13 项浏览器测试及旧入口留念迁移通过。公网复测深链首次点击、浏览器返回、触屏创作、保存、推进一幅和重开。

## 恢复

当前应用目录为 `/opt/artduo/releases/20261211-padentry`，前一版为 `/opt/artduo/releases/20261211-artpad`。首轮之前的目录为 `/opt/artduo/releases/20261211-ready`。没有修改代理、环境变量、手写服务和馆藏数据格式。两轮均在独立目录构建和预热，切换前保留旧的静态资源。代码回退应保留在线持久状态。

两份恢复点在 `/var/backups/artduo/20261211-artpad` 和 `/var/backups/artduo/20261211-padentry`。先查对应的 RESTORE.txt 和 snapshot.sha256。向空目录恢复时展开 local.tar.gz，从 preview-source.tar.gz 仅提取 ./artwork-previews，再展开该轮的 state.tar.gz。旧的预览来源包包含历史记录，勿覆盖当前策展、任务和额度。创作记录由浏览器持有，服务器备份不含这些本机数据。后续发布前复核系统盘空间。
