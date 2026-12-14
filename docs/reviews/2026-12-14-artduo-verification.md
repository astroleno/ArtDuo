# ArtDuo 收尾复核与发布交接

2026-12-14，开发基线 `99a6725`，线上开发代码 `e445c69` 对应发布提交 `6419b73`。本轮更新仓库恢复工具和说明，未改动用户访问的运行代码、数据版本、代理或持久状态。

## 复核结论

- 主站 [ArtDuo](https://aitoshuu.art/ArtDuo) 返回 200，构建标记为 `UG5k9GPpibzZNl9JGDWWo`。[健康检查](https://aitoshuu.art/ArtDuo/api/health) 的四项检查通过，数据版本为 `2026-11-19-open-gap-739`。本地对应清单有 838 条记录，其中 739 件可展。旧 README 的 236 是早期总记录数。
- `aitoshuu.me`、`tongye.me` 的项目首页跳主站已在 [12 月 11 日记录](../verification/artduo-brushes-2026-12-11/README.md) 中出现。两个旧域的 `/ArtDuo/memories` 实测分别返回 200。原展深链和浏览器本地留念仍依赖旧域，请保留同源路径。
- 核对远端时开发分支 `codex/artduo-v2-vector-smoke` 与对应远端同为 `99a6725`。225 是该基线相对历史 `origin/main` 的提交数差。发布分支为 `codex/artduo-memory-gallery-release`。本轮提交后计数会变化。
- 旧 `prd.md` 描述自由对话。[V2 路线图](../roadmaps/artduo-v2-three-phase-roadmap.md) 交付范围包含策展会话、讲解和流式更新，未列出多轮问答。当前未交付自由对话。12 月 11–12 日 39 次提交中 7 次触及 `packages/artpad`，雕塑厅在 10 月已上线。本次保留画室、雕塑和手写卡，不据此判断项目是否需要拆分。
- [12 月 13 日发布记录](../deployment/artduo-dual-domain.md) 显示三条简短请求进入展厅耗时 1512–1976 毫秒，复杂并发请求最高 9847 毫秒。3743 毫秒是旧版的三个样本中位数。最新版本另有一次并行验收换画耗时 14934 毫秒，单独两次复测未重现。尚无稳定达到三秒的结论。

## 本轮检查

用 Git 归档的工作区源码、已跟踪数据与测试包复用本机依赖，按下方流程恢复发布数据和测试资料。7 包 `pnpm -r test` 通过 727 项，零跳过。各包 TypeScript 无输出检查通过。恢复程序另有 3 项测试，覆盖重复运行、内容篡改、已有改动和链接。离线恢复预览后逐一对照已跟踪的媒体清单，739 件通过。

公网 Chromium 触控模拟覆盖 320×640 和 390×844，检查首页输入、无横向溢出、长廊 12 个画作入口、画布点按及撤销后的图像恢复。此阶段仅发送 GET 请求。后续另在主站提交测试句“想看清晨安静的水面”，生成六件作品，进入展厅，打开 Ring 的《A Landscape near Bryrup, Jutland》展签并核对馆藏号 KMS4224，返回后切到第二幅海岸日出画作。未完成散场制卡、真人盲看、真机 Safari 或微信测试。独立盲评材料见[导览验收](../verification/artduo-guide-2026-12-11/README.md)。

## 在新副本恢复

使用 Node.js 22、pnpm 8.15.1 和 Python 3。准备一份可信的已有工作区或私有快照，保留 [锁文件](../../scripts/release-data.lock.json) 中列出的相对路径，以及单独的 `artwork-previews` 预览目录。只有 Git 文件无法重建馆藏、模型和全部历史证据。不要复制整个运行状态、环境文件、额度账本、查询和手写任务。

在隔离副本根目录执行，`SOURCE` 指向已核验快照根目录。若预览单独存放，调整 `PREVIEWS`。

```sh
SOURCE=/path/to/trusted/ArtDuo
PREVIEWS="$SOURCE/.cache/artduo-runtime/artwork-previews"
pnpm install --frozen-lockfile
pnpm release:restore -- --from "$SOURCE" --with-tests
pnpm release:restore -- --check --with-tests
pnpm --filter @artduo/contracts build
pnpm release:prepare-media -- --offline --from "$PREVIEWS"
node --test scripts/restore-release.test.mjs
pnpm -r test
pnpm -r typecheck
```

- 默认恢复当前 964 个发布文件与 E5 模型。`--with-tests` 另恢复七套回归数据、视觉审阅、来源证据与两份按摘要校验的 Python 导入脚本。源文件相对路径及内容按组校验 SHA-256。程序只补缺失项，遇到内容冲突停止，已准备的文件可以复用。不要在运行中的应用目录操作。
- `--check` 只读校验。数据或模型变更时，先独立审核发布工件，再用 `scripts/restore-release.mjs` 导出的 `fingerprint(root, relative).digest` 更新相应锁定值。保留旧版深链所依赖的历史发布目录。仅用新副本上的现行数据不能替代生产历史回放验证。
- `release:prepare-media` 使用已验证的预览或本地原图。`--offline` 和 `--from` 均禁止联网下载。未指定这两项时，缺失的原图可从经校验的馆方 URL 取得。预览在持久目录的 `artwork-previews` 中，当前发布必须符合公开媒体摘要。

## 后续发布与回退

仅发布工具或说明有变更时，核对公网版本和健康状态即可。运行代码或数据有变更时按[发布记录顶部](../deployment/artduo-dual-domain.md)复核源站、空间、上版构建和恢复点。

1. 在腾讯源站独立候选目录准备 Linux 锁定依赖、当前与旧数据、E5、媒体、独立测试状态。按上次限额构建，CPU 最多 80%，内存 960 MiB，在主机内存压力升高时停止。不要在生产工作目录运行构建。
2. 使用候选配置执行 `pnpm release:check -- --warm` 和[观察索引校验](../deployment/artduo-public-release.md#验证观察索引生效)。仅在回环验证候选，覆盖已有展览、长廊、预览、脚本和健康检查。不要启动第二个读取生产队列的手写进程。
3. 核验备份后原子切换 `/opt/artduo/current` 并仅重启本项目服务。复核主站构建、健康、两旧域首页跳转、同源留念与旧展回放。失败时切回切换前记录的上一目录并重新复核，保留线上持久数据与额度。
