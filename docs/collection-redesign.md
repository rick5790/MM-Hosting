# 图鉴改版检查与交付

这次以附件方案四为视觉参照。旧站的图鉴入口保持可用，新图鉴在 `GET /api/collection/v2` 准备完成后启用。

| 阶段 | 文件与改动 |
| --- | --- |
| A | `index.html`、`collection.html`、`assets/collection-redesign.js`、`assets/collection-redesign.css`、`assets/subpages.js`。首页图鉴以箭头提示两侧可滑动内容，独立图鉴沿用旧版页头，图鉴与全站共享语言。附件图片只用于本机视觉比对。 |
| B | 后台独立补丁包括 SQLite 图鉴元数据、管理表单、v2 接口、批量 WebP 回填。50 条旧记录保留 ID。编号留档防复用，印章只按后台内容输出。 |
| C | 50 张公开原图生成 150 张 WebP，验收要求与状态见下文。 |
| D | `index.html` 和 `assets/subpages.*` 增加汉堡菜单当前页高亮。首页首屏、预定区和其他全站改动归入单独备份。 |
| E | 登录页作为独立工作保留。 |

## 商品说明

`GET /api/collection/v2` 中 `item.description.zh` 读取关联产品的 `products.description`，英文读取 `products.description_en`。图鉴编辑的独立保存调用 `PATCH /api/admin/collection/:id/description`，只保存说明和更新时间。图鉴短注释仍是独立字段。某个语言的说明、标题或印章没有填写时留白。

## 验收与发布边界

- 图鉴图片带尺寸，系列商品图按屏幕宽度通过 `srcset` 选择 WebP。展开时才加载叠放照片，首排以外的封面使用浏览器懒加载。当前范围的首屏 300 KB 和 CLS 仍待复核。
- 图鉴通过原生横向滚动和 CSS 滚动吸附呈现，照片动效使用 `transform`。标题字体按需载入 Google Fonts `text=` 子集，图鉴正文用系统字体。
- 鼠标悬停展开叠放照片，单击进入系列。触摸先点开照片，再点进入系列。两种输入都在展开时才请求背后的两张照片。
- 独立图鉴的创意甜品封面收起时居中叠放三张拍立得。展开时四张缩略图过渡到同一横排，窄屏可横滑。「卡片／列表」放在图鉴页头右侧。
- 「层层夹心」暂时移出公开导航和站点地图，并标记 `noindex`。原页面和直接访问保留。
- 早期首页 / 图鉴 / 系列的移动 Lighthouse 基线是 68 / 84 / 82，均低于 90。新版范围的当前结果仍待复测。Safari、iOS、Duo 和微信真机留待验收。
- 图鉴缺失内容留待店主补充，包括已列出的英文名、三条英文注释与 Duo 介绍。示例印章未迁移。
- 本地 Chrome 通过 375px、768px 和 1440px 图鉴横滑回归，检查鼠标拖拽、触滑、横向滚轮、方向键、卡片展开以及手机菜单当前页。后台图鉴范围补丁通过 364 项后台 UI 契约和隔离 SQLite 的商品说明回归。
- 后台上线前先备份代码及数据库，使用既有 SSH 流程发布。迁移使用新增表和新列。运行 `scripts/backfillCollectionWebp.js` 先核对，再明确执行 `--apply`。脚本要求显式 `DB_FILE` 与 `UPLOAD_DIR`。待图鉴 API v2 返回 200 且所有变体存在，再做上线验收。检查 `/uploads/collection/variants/` 的公开图片响应和非公开路径策略。
