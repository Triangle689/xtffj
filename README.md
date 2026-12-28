# 烯烃复分解反应 · 五份课程报告专题

最终站点：**[metathesis-site/index.html](metathesis-site/index.html)**

本站以五份课程报告为骨架，按报告 01—05 的顺序组织为学术型专题：发现与命名、前周期催化剂、后周期催化剂、立体选择性控制、合成应用。页面采用 EXSY 编辑式长页、科学插图与浅色面板语言；默认图注模式，保留图版、图注、短标签与交互，顶栏可切换全文。

- 5 份报告，111 页
- 35 幅原文献图版（23 幅原文献 + 12 幅报告所引图版）
- 45 篇参考文献
- 保留 v1 的阶段时间线、Chauvin 四步、Schrock 配体热点、Ru 催化剂柜、Z/E、Z-时间与自修复交互
- 顶栏固定悬浮；智能体支持右侧抽屉、全屏与可拖拽 / 缩放的悬浮窗
- 四步机制图改由 ChemDraw 重绘（Grubbs I 活性物种 + 乙烯示例，CDXML 随站）；六类拓扑改用 Grau 2022 原图
- 第一、三章改为报告 01 / 03 幻灯片原文主导；第一章每个阶段 2 张报告图，第三章加入报告框架、五类催化剂图与 Os 势能面图
- Z/E 教学示意校正为 C¹=C² 与 C³→M=C³；Schrock 与 Z/E 模块均提供原图核验入口
- 新增 ChemDraw 首屏交换方程、图注 / 全文切换、片段高亮、图版与文献档案、移动端阅读模式
- P17 对映选择性补讲：能垒差、Mo/Ru 两条路线、原文校正与控制杠杆，默认图注模式也能读到核心论证
- 站内智能体：四模式、站内检索、来源跳转；图版来源可打开档案并定位到具体图版

## 最终站点

```
metathesis-site/
  index.html
  assets/           CSS、JS、检索、字体、hero 结构式、报告图版、35 幅原文献图版
  data/             site.json、rag-index.json
  downloads/        五份报告的 PPTX
  preview/          桌面 / 移动预览
  README.md
  DESIGN.md
```

## 化学结构与图版

- 首页图 1 采用 ChemDraw 重新绘制，取代 v1 的 EXSY 1D/2D 交换图；结构式与报告 01 图版核对。
- 报告 05 的 ROMP / 乙烯基加成对照改用报告第 8 页原图，取代 v1 自绘的降冰片烯简图。
- 交互机理图为教学示意（标注 not to scale）；35 幅原文献图版与 45 篇文献置于“图版 35”档案，可按图号查看大图、图注与出处。
- 图版用于课堂研讨与教学展示，原始版权归原作者。

## 智能体问答

最终站点内置四模式智能体：`auto`、`extract`、`direct`、`proxy`。默认优先使用同源代理；代理不可用时，如已填 Key 则浏览器直连，否则使用无需 Key 的站内原文抽取。回答/检索只依据站内章节、图版、文献题录与报告原文；模型模式要求 `[来源 N]` 标注。

API Key、模型与历史记录只保存在浏览器本地。服务端代理位于 `functions/api/ask.js`，使用环境变量 `DEEPSEEK_API_KEY`。部署与预览说明见 **[metathesis-site/README.md](metathesis-site/README.md)**。

## 构建资料

- `_site_work/build_v3_page.py`：v3 首屏、顶栏与标题的生成
- `_site_work/build_atlas.py`：35 幅图版与 45 篇文献档案
- `_site_work/build_v3_rag.py`：v3 智能体检索索引
- `_site_work/build_mech_states.py`：Grubbs I / 乙烯四步机制图的 CDXML 生成
- `_site_work/subset_fonts_v3.py`：v3 字体子集
- `_site_work/fonts_src/`：用于子集化的 Noto 可变字体源文件
- `_site_work/prepare_assets.py`：报告图版抽取与网页化
- `_site_work/build_v2.py`、`_site_work/build_v2_html.py`：v2 学术型页面与数据
- `site/`：v2 学术型基础站
- `_archive/`：旧版站点与历史设计
- `functions/`：Cloudflare Pages 智能体代理与检索函数
- `.github/workflows/pages.yml`：GitHub Pages 自动发布（输出目录为 `metathesis-site/`）
- `wrangler.toml`：Cloudflare Pages 输出目录配置

## 本地预览

直接双击 `metathesis-site/index.html` 即可阅读；站内数据、检索索引、字体与图版均已本地化。智能体在无模型接口时使用原文抽取模式。

带同源代理的本地预览：

```bash
python -m http.server 4321
# 打开 http://127.0.0.1:4321/metathesis-site/
```

## 部署

- **GitHub Pages**：`pages.yml` 已指向 `metathesis-site/`。推送到 `main` 后自动发布。GitHub Pages 不提供 `/api/ask`，自动模式会自动跳过代理。
- **Cloudflare Pages**：`wrangler.toml` 输出目录为 `metathesis-site/`，`functions/` 自动成为 API。请在 Pages 环境变量中配置 `DEEPSEEK_API_KEY`，不要提交到仓库。

```bash
npx wrangler@latest pages deploy
```

## 使用声明

图版取自课程报告及其引用的原始文献；原始文献出处见各图注与文献题录。图版用于课堂研讨与教学展示，如涉及版权问题请按原文献授权处理。字体使用 Noto Serif SC 与 Noto Sans SC，许可文件位于 `metathesis-site/assets/fonts/OFL.txt`。
