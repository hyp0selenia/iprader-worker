# iprader-worker

Cloudflare Worker 记录访问日志并异步发送到 Telegram，然后返回 HTTP 302。跳转保留原路径和查询参数，`mid` 仅用于日志。

## Secret 绑定

| 名称 | 值 |
| --- | --- |
| `BOT_TOKEN` | 通过 Telegram BotFather 签发的新 Bot Token |
| `CHAT_ID` | 接收访问日志的 Telegram 聊天 ID |
| `REDIRECT_ORIGIN` | 跳转站点的 HTTPS 源地址，例如 `https://example.com` |

跳转地址会出现在浏览器收到的 `Location` 响应头中。三个绑定名在 `wrangler.jsonc` 中声明，值在 Cloudflare Worker 的 Secrets 中配置。

## 部署

首次部署时，将模板中的三项保存到本机的 `.env.production` 并填入实际值。该文件已加入 Git 忽略规则。可通过 `npx wrangler login` 登录 Cloudflare，或使用具备目标账号 Workers 编辑权限的 `CLOUDFLARE_API_TOKEN`。如果当前终端设置了失效的 API Token，先清除它再登录。随后运行以下命令。

```powershell
npm ci
npm run deploy -- --secrets-file .env.production
npx wrangler secret list
```

部署成功后可删除本地 `.env.production`。日常代码更新可直接运行 `npm run deploy`，Wrangler 会保留已有 Secret。

本地调试时，把 `.dev.vars.example` 复制为 `.dev.vars`，填好测试值后运行 `npm run dev`。
