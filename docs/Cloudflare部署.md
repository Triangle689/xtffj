# 部署到 Cloudflare（公开联网 + 真正的 DeepSeek）

> 历史说明：本文档记录改版前的部署细节；当前输出目录为 `metathesis-site/`，请以根目录 `README.md` 与 `metathesis-site/README.md` 为准。文中片段数、路径与界面截图属于旧版本。
>
> 目标：把站点放到公网 `*.pages.dev`，AI 问答真的调 DeepSeek，
> 而 **API Key 只存在 Cloudflare 的加密变量里**，浏览器永远拿不到。

---

## 0. 先理解一件事：为什么不能还是「纯静态」

之前单文件版是把 Key 填在浏览器 localStorage 里、由浏览器直接调 DeepSeek。
放到公网就有两个问题：

1. 每个访问者都得自己填 Key —— 不可能；
2. 如果把你的 Key 写进前端，任何人打开 DevTools 就能拿走。

所以这次加了一个**服务端代理** `functions/api/ask.js`（Cloudflare Pages Function）：

```
浏览器                     Cloudflare Pages Function             DeepSeek
  │  POST /api/ask {q}            │                                  │
  ├──────────────────────────────▶│  1. 从 data/rag-index.json 取 81 个片段
  │                               │  2. 本地 BM25 检索 + 命中门控
  │                               │  3. 未命中 → 直接返回「站内没有」，不花钱
  │                               │  4. 命中 → 用服务端 DEEPSEEK_API_KEY 调模型
  │◀────── SSE: sources + deltas ─┤◀─────────────────────────────────┤
```

关键点：**检索和拼上下文都在服务端**。浏览器只发一句问题，
既拿不到 Key，也无法伪造「站内资料」去骗你的额度。

---

## 1. 准备

| 需要 | 说明 |
|---|---|
| Cloudflare 账号 | 免费即可，Pages 免费额度足够 |
| DeepSeek API Key | 在 <https://platform.deepseek.com/api_keys> 创建，形如 `sk-...` |
| Node.js ≥ 18 | 用 wrangler 直传时需要；用 Git 集成则不需要本地环境 |
| 仓库 | `Triangle689/xtffj`（已就绪，尚未推送也能用 wrangler 直传） |

---

## 2. 部署（两条路，选一条）

### 路线 A：wrangler 直传（最快，不用连 GitHub）

在仓库根目录执行：

```powershell
cd "D:\A清华\现代化学创新思维训练"

# 首次：登录（浏览器会弹授权页）
npx wrangler@latest login

# 部署：静态资源 = site/，函数 = functions/
npx wrangler@latest pages deploy
```

`wrangler.toml` 里已经写好：

```toml
name = "olefin-metathesis"
pages_build_output_dir = "site"
```

所以 `pages deploy` 不需要再带参数。首次会问是否创建项目，选 **Create a new project**，
项目名默认 `olefin-metathesis`，也可以改成你喜欢的（之后访问域名就是这个）。

部署完会打印形如：

```
Deployment complete! Take a peek over at https://olefin-metathesis.pages.dev
```

> ⚠️ 别用 Dashboard 里的「拖拽上传文件夹」——那条路**只传静态文件，不带 `functions/`**，
> 结果就是 `/api/ask` 一直 404。要么用 wrangler，要么用路线 B。

### 路线 B：Git 集成（push 即部署，推荐长期用）

1. 先把仓库推上去（如果还没推）：

```powershell
git remote add origin https://github.com/Triangle689/xtffj.git
git branch -M main
git push -u origin main
```

2. Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**
3. 选 `Triangle689/xtffj`，分支 `main`
4. 构建设置：
   - **Framework preset**：`None`
   - **Build command**：**留空**
   - **Build output directory**：`site`
5. **Save and Deploy**

之后每次 `git push` 都会自动重新部署，`functions/` 会一起打进去。

---

## 3. 设置 Secret（关键一步）

Key 必须配成 **Secret（加密）**，不要配成普通变量，也不要写进仓库。

### 方式一：Dashboard（推荐）

1. Dashboard → **Workers & Pages** → 你的项目（`olefin-metathesis`）
2. **Settings** → **Variables and Secrets**
3. **Add**：
   - **Type**：`Secret`
   - **Variable name**：`DEEPSEEK_API_KEY`
   - **Value**：粘贴你的 `sk-...`
4. 可选再加一条（非必须）：`DEEPSEEK_MODEL` = `deepseek-chat`
5. 保存后回到 **Deployments**，对最新一次部署点 **Redeploy**

> 变量变更**不会**自动生效到已运行的实例，必须重新部署一次。

### 方式二：命令行

```powershell
npx wrangler@latest pages secret put DEEPSEEK_API_KEY --project-name olefin-metathesis
# 把 --project-name 换成你的项目名；粘贴 Key 后回车
```

CLI 写入后同样建议触发一次重新部署：

```powershell
npx wrangler@latest pages deploy
```

---

## 4. 验证

> ⚠️ **PowerShell 下不要用 `curl.exe -d "{\"q\":\"...\"}"`**。
> PowerShell 不会把 `\"` 当转义，`-d` 的参数会被拆成好几段，curl 把碎片当成 URL，
> 结果就是 `URL rejected: Port number was not a decimal number`，
> 而服务器收到的是残缺 body，返回 `{"error":"bad-json"}`。
> 下面给的是 PowerShell 原生写法。

### 4.0 先自检：函数到底读到了哪些变量

```powershell
Invoke-RestMethod -Uri "https://<你的项目>.pages.dev/api/health"
```

期望：

```json
{
  "ok": true,
  "key": { "present": true, "length": 35, "looksLikeDeepSeek": true, "hasWhitespace": false },
  "model": "deepseek-chat",
  "envVarNames": ["DEEPSEEK_API_KEY", "DEEPSEEK_MODEL"]
}
```

三种失败形态，对应三种病因：

| health 返回 | 含义 | 处理 |
|---|---|---|
| `present: false`，且 `envVarNames` 里**没有** `DEEPSEEK_API_KEY` | 变量没绑到这个环境 | 见下方「Production 还是 Preview」 |
| `present: false`，但 `envVarNames` 里**有** | 变量是空的 | 重填值 |
| `present: true` 但 `hasWhitespace: true` | 粘贴时带了空格/换行 | 重新粘贴，别带前后空白 |

### 4.1 验证命中（会调模型）

```powershell
$body = @{ q = "Chauvin 的机理为什么难验证？" } | ConvertTo-Json -Compress
Invoke-WebRequest -Uri "https://<你的项目>.pages.dev/api/ask" -Method Post `
  -ContentType "application/json" -Body $body | Select-Object -Expand Content
```

期望看到 SSE：

```
event: meta
data: {"ok":true,"sources":[{"anchor":"#phase-p1","title":"1955–1978 现象 → 机理之争",…}]}

data: {"delta":"Chauvin 在 1971 年提出…"}
data: [DONE]
```

想用 curl 的话，把 body 写进文件再发，避免引号问题：

```powershell
'{ "q": "Chauvin 的机理为什么难验证？" }' | Out-File -Encoding utf8 body.json
curl.exe -X POST "https://<你的项目>.pages.dev/api/ask" -H "content-type: application/json" --data-binary "@body.json"
Remove-Item body.json
```

### 4.2 验证「未命中不花钱」

```powershell
$body = @{ q = "今天天气怎么样" } | ConvertTo-Json -Compress
Invoke-RestMethod -Uri "https://<你的项目>.pages.dev/api/ask" -Method Post `
  -ContentType "application/json" -Body $body
```

期望返回对象（不是流）：

```json
{"ok":false,"reason":"no-content-term","question":"今天天气怎么样",…}
```

这条请求**不会**到达 DeepSeek，因此不产生费用。

### 4.3 页面上验

打开站点 → 右下角 **✦ AI 问答** → 输入问题 → 应当流式出现回答、带 `[来源 n]` 徽章、
下方 5 个来源按钮，页面自动滚到最相关章节。

---

## 4.5 最容易踩的坑：Production 还是 Preview

Pages 的**变量分环境存两套**：Production 和 Preview。`https://<项目>.pages.dev`
访问的是 **Production**，所以变量必须加在 Production 那一栏。

判断你当前加在哪儿：

- Dashboard → 项目 → **Settings** → **Variables and Secrets**，
  页面上方有 `Production` / `Preview` 两个切换；
- 若你能在某处看到变量、但 health 说没有，八成是加在了 Preview。

另外，**改完变量必须 Redeploy**：变量注入发生在部署时，已经在跑的实例不会热更新。
Dashboard → Deployments → 最新一条右侧 `⋯` → **Retry deployment**（或本地再跑一次
`npx wrangler pages deploy`）。


---

## 5. 排错对照表

| 现象 | 原因 | 处理 |
|---|---|---|
| 提问报「服务端未配置 DEEPSEEK_API_KEY」 | 变量没绑到 **Production**，或改后没 Redeploy | 先看 `GET /api/health` 的 `key.present` 与 `envVarNames`，再按 §4.5 处理 |
| `{"error":"bad-json"}`，同时 curl 报 `URL rejected: Port number…` | PowerShell 把 `-d "{\"q\":…}"` 的引号吃掉，body 被拆碎 | 改用 `Invoke-RestMethod`，或 `--data-binary "@body.json"` |
| 提问后提示「代理返回 404」 | `functions/` 没被部署（拖拽上传 / 输出目录不对） | 换 wrangler 部署，或确认 Build output directory = `site` 且仓库根有 `functions/` |
| `{"error":"no-key"}` | Secret 没配、名字拼错、或没重新部署 | 检查变量名是否正好 `DEEPSEEK_API_KEY`，然后 Redeploy |
| `{"error":"upstream","message":"…401…"}` | Key 无效/已删 | 重新生成 Key 并更新 Secret |
| `{"error":"upstream","message":"…402…"}` | 账户余额不足 | 充值 |
| `{"error":"rate"}` | 同一 IP 10 分钟超 30 次 | 等一会儿，或调大 `functions/api/ask.js` 里的 `LIMIT` |
| 403 `cross-origin` | 别的网站盗用你的接口 | 这是预期行为；如需允许他站，改 `onRequestPost` 里的 origin 校验 |
| 页面能用但 AI 抽屉报「没有检测到站内代理」 | 部署的版本是旧的（没有 functions） | 重新部署；或点 ⚙ 切到「浏览器直连」临时用 |
| Key 明明设了还是 401 | Dashboard 里设成了 **Variable** 而不是 **Secret**，或只改没 Redeploy | 改类型为 Secret，然后 Redeploy |

---

## 6. 成本与额度

| 项 | 免费额度 | 本项目消耗 |
|---|---|---|
| Cloudflare Pages | 无限静态请求、500 次构建/月 | 只有静态资源，基本不触发构建 |
| Pages Functions | 100,000 次请求/天 | 每次提问 1 次；只有命中才走 |
| DeepSeek | 按 token 计费 | 每次命中约 2,500 输入 token + 200 输出 token |

按 `deepseek-chat` 的常见价格，**一次命中问答大约几厘钱人民币**；
未命中的问题不调用模型，零成本。项目里还有 30 次/10 分钟/IP 的限流兜底。

> 想更省：把 `functions/api/ask.js` 里的 `TOP_K` 从 5 降到 3（上下文更短），
> 或把 `max_tokens` 从 700 降到 400。

---

## 7. 可选：绑定自己的域名

1. Dashboard → 项目 → **Custom domains** → **Set up a domain**
2. 填入域名（如 `metathesis.example.com`），按提示加 CNAME
3. 生效后 `https://metathesis.example.com/api/ask` 同样可用（函数自动跟随域名）

---

## 8. 这次改了哪些文件

| 文件 | 作用 |
|---|---|
| `functions/api/ask.js` | 代理入口：同源校验 → 限流 → 检索门控 → 调 DeepSeek → SSE 透传 |
| `functions/lib/search.mjs` | 服务端 BM25（与前端同算法） |
| `functions/lib/prompt.mjs` | 系统提示词与消息组装 |
| `wrangler.toml` | Pages 项目名、输出目录 `site` |
| `package.json` | `type: module` + `dev` / `deploy` 快捷命令 |
| `site/assets/ai.js` | 新增「代理模式」（默认），保留「浏览器直连」作离线兜底 |
| `_tools/mock_cf.mjs` | 本地假 Pages：真实 handler + 打桩 DeepSeek，离线也能测通 |
| `_tools/qa_proxy.mjs` | 浏览器端回归：提问→流式→来源跳转→未命中 |

本地自测（不需要 Key、不需要联网）：

```powershell
node _tools/mock_cf.mjs 4400
# 浏览器打开 http://127.0.0.1:4400/
node _tools/qa_proxy.mjs http://127.0.0.1:4400/
```


