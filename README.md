# ArtDuo

[进入展厅](https://aitoshuu.art/ArtDuo) · [我的长廊](https://aitoshuu.art/ArtDuo/memories) · [健康检查](https://aitoshuu.art/ArtDuo/api/health)

输入一句心情，进入四幕展览，阅读展签和作品讲解，散场后可以留下纪念并重访。画室、雕塑侧厅和手写卡是可选体验。V2 已交付策展会话、讲解和沉浸观展。早期 PRD 的多轮 AI 对话未纳入现行 V2 验收范围。

## 当前版本与验证

- 2026-12-14 核验的数据版本为 `2026-11-19-open-gap-739`，838 条记录，739 件可展作品。另有 18 件雕塑和 12 张互动底图。
- 开发分支为 `codex/artduo-v2-vector-smoke`，发布分支为 `codex/artduo-memory-gallery-release`。历史分支 `main` 仍为 V1。
- 新副本需要单独恢复模型、馆藏和回归材料。先按[数据恢复与检查](docs/reviews/2026-12-14-artduo-verification.md#在新副本恢复)准备，再运行下方命令。常规测试 727 项通过，另有 3 项恢复测试。
- 已检查手机尺寸与触控模拟。独立观众盲评、实体设备验收、复杂请求时延及偶发换画慢仍待复核。见[收尾复核](docs/reviews/2026-12-14-artduo-verification.md)。

## 公网与数据安全

主站为 `https://aitoshuu.art/ArtDuo`。两个旧域 `aitoshuu.me` 和 `tongye.me` 的项目首页通过 308 转到主站。旧域的原展深链和 `/ArtDuo/memories` 必须保留同源访问，供用户找回本机数据。不要整站重定向。

腾讯源站使用 `/opt/artduo/current` 和回环端口 3240。已有公网路由时只更新本项目源站，保留证书校验、请求来源检查、持久数据和回退目录。不要公开应用端口、环境密钥、账本、日志或私人任务。现行配置与回退以[最近发布记录](docs/deployment/artduo-dual-domain.md)顶部为准，旧版部署说明仅供追溯。

## Historical Phase 1 notes

The following snapshot describes the early release only. Use the version and validation notes above for production.

The legacy `frontend/` app is kept as donor/reference material. New runtime work lives under `apps/` and shared packages live under `packages/`.

### Initial thin slice

V2 Phase 1 is closed as a product thin slice.

- `apps/web` is a real Next App Router application.
- Landing -> Gallery -> Detail works against release artifacts.
- Runtime truth source is `data/releases/2026-10-06-paintings/manifest.json` (236 records; 144 eligible flat artworks, including 15 newly verified paintings/prints). Earlier release links remain available.
- The web thin slice currently uses a server-side release bridge: Next.js reads local release shards and runs retrieval on the server.
- Browser-local IndexedDB/Worker retrieval is explicitly deferred; it is not claimed as complete.
- Repeatable acceptance is wired through `pnpm preflight:check`.
- The four-act experience is the default at `/` on both public domains. The retired classic entrance and gallery are archived in `archive/classic-web-2026-10-27/`; existing links retain their saved exhibitions and open in the current experience. Previously recorded device and performance gates remain open.
- The experience now supports explicit feedback on the unseen part of a route, tab-local viewing pace, shareable route order, and a separate artwork reading layer. See the [viewing adaptation acceptance record](docs/reviews/artduo-viewing-adaptation-2026-10-09.md).

Historical Phase 1 closeout evidence (these scores do not describe the refreshed corpus):

- Closeout report: `data/curation/reports/phase1-closeout-report.md`
- Release: `data/releases/2026-04-25-curation-b/`
- Benchmark prompts: `benchmarks/vector-promotion-prompts.json`
- Current benchmark gate: rerank Top-1 `95.83%`, rerank Top-5 `100%`, manual top10 pass rate `83.33%`

## Active Commands

Install dependencies:

```bash
pnpm install
```

Run the V2 web app:

```bash
pnpm --filter @artduo/web dev -- -p 3210 -H 127.0.0.1
```

The original provider example below is historical. For the deployed provider check the private server configuration. Keep developer settings in `.env`:

```dotenv
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_API_KEY=
DEEPSEEK_MODEL=deepseek-v4-flash
```

When all three are present, V2 uses OpenAI-compatible SSE streaming with the grounded artwork prompt. Otherwise it keeps the local deterministic explanation fallback. Exhibition preface and closing remain a single deterministic narrative path; the lower-scoring standalone LLM prompts are not enabled.

Open:

```text
http://127.0.0.1:3210
```

Run the full preflight after restoring data:

```bash
pnpm preflight:check
```

Run only the local vector benchmark:

```bash
pnpm vector:benchmark -- --release-version 2026-04-25-curation-b
```

Run only web E2E:

```bash
pnpm --filter @artduo/web test:e2e
```

By default, Playwright uses port `3211` so it does not collide with manual debugging on `3210`. To explicitly reuse another port:

```bash
ARTDUO_WEB_E2E_PORT=3210 pnpm --filter @artduo/web test:e2e
```

## Workspace Layout

```text
apps/
  web/        Next App Router product thin slice
  api/        API route helpers and tests
  pipeline/   Release artifact, curation, embedding, and benchmark builders
packages/
  contracts/  Shared v0.1 display/data contracts
  corpus/     Release loading, embedding, vector search, rerank
  ui/         Scaffold for shared UI extraction
data/
  releases/   Runtime release artifacts
  curation/   Curation reports, review outputs, closeout evidence
  sources/    Source collection artifacts
docs/
  plans/      Current implementation and continuation plans
  specs/      Shared contracts, UX, corpus, and scene specs
frontend/     Legacy donor/reference app
reference/    External and donor references
```

## Key V2 Files

- `apps/web/app/page.tsx`: Landing page and intent form.
- `apps/web/app/gallery/page.tsx`: Ranked gallery results.
- `apps/web/app/artwork/[id]/page.tsx`: Release-backed artwork detail page.
- `apps/web/components/artwork-image.tsx`: Image fallback handling.
- `apps/web/lib/release-catalog.ts`: Web release loading, hydration, scene selection, and search.
- `packages/corpus/src/query-embedding.ts`: Local query tokenization and alias expansion.
- `packages/corpus/src/vector-search.ts`: Vector search.
- `packages/corpus/src/rerank.ts`: Vector/lexical/grade reranking.
- `apps/web/e2e/`: Playwright E2E coverage for the thin slice and Phase 1 states.
- `apps/web/lib/experience-adapter.ts`: Builds a version-pinned server snapshot from the formal release records.
- `packages/ui/src/experience/`: Four-act experience, room layout, transitions, motion policy, and share card.

## Planning Documents

Start with the [current verification and recovery guide](docs/reviews/2026-12-14-artduo-verification.md).

- Main V2 plan: `docs/plans/artduo-v2-lightweight-rebuild-plan.md`
- Collection runbook: `docs/plans/artduo-v2-artwork-collection-runbook.md`
- Historical continuation plan: `docs/plans/artduo-v2-phase2-continuation-plan.md`
- Roadmap: `docs/roadmaps/artduo-v2-three-phase-roadmap.md`
- Shared contracts/API spec: `docs/specs/artduo-v2-shared-contracts-and-api.md`
- UX state matrix: `docs/specs/artduo-v2-ux-flow-and-state-matrix.md`
- Experience integration and acceptance: `docs/plans/artduo-v2-experience-integration-plan.md` and `docs/reviews/artduo-experience-integration-acceptance.md`
- Local corpus/media schema: `docs/specs/artduo-v2-local-corpus-and-media-schema.md`
- Background scene schema: `docs/specs/artduo-v2-background-scene-schema.md`

## Phase Summary

### Phase 1: Foundation Thin Slice

Status: closed.

Delivered:

- Workspace bootstrap under `apps/` and `packages/`.
- `v0.1` display/data contracts.
- Release manifest and shards for metadata, search, media, background scenes, and embeddings.
- Release-backed Landing -> Gallery -> Detail product path.
- Web state coverage for empty results, bad image fallback, unknown detail route, and missing shard diagnostics.
- Repeatable preflight and Playwright E2E.
- Benchmark and manual top10 gate above the written Phase 1 threshold.

Known deferral:

- Browser-local IndexedDB/Worker retrieval remains a named follow-up.

### Phase 2: Curation Core Experience

Status: curation sessions, streaming and artwork explanations are live.

Original goals:

- Add `v0.2` session, explanation, and event contracts.
- Add curation session APIs and artwork explanation APIs.
- Preserve the Phase 1 fast gallery path while explanations are generated and cached asynchronously.
- Add ownership, idempotency, rate limit, budget, retention, and request redaction boundaries.

See `docs/plans/artduo-v2-phase2-continuation-plan.md` before continuing work.

### Phase 3: Immersive Productization

Status: the immersive gallery and transitions are live. Device acceptance remains open.

Original goals:

- Restore immersive gallery routes and transitions after Phase 2 state/session contracts are stable.
- Add dynamic media, transition registry, SSE enhancement, metrics, and fallback behavior.

## Git Hygiene

Historical Phase 1 delivery groups included the following items.

1. Data/release artifacts for `2026-04-25-curation-b`.
2. Product thin slice under `apps/web`.
3. Repeatable acceptance scripts/config.
4. Closeout docs and main plan updates.

Do not commit local-only output such as `.codex/`, `test-results/`, `playwright-report/`, or `.DS_Store`.
