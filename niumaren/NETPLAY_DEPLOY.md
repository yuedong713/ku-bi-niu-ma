# 苦逼牛马：公网多人联机部署

## 重要说明
浏览器端不能凭空获得公网服务器。需要先把本目录的 Node.js WebSocket 服务部署到公网，然后所有玩家在房间页面填写同一个 `wss://` 地址。Render、Railway、Fly.io 等支持 WebSocket 的 Node.js 服务均可。

## Render 部署（示例）
1. 将整个项目上传到自己的 GitHub 仓库。
2. 登录 Render，选择 New → Blueprint，并连接该仓库。
3. Render 会读取根目录 `render.yaml`，创建 Node Web Service。
4. 等待部署完成，打开服务页面确认 `/health` 返回 `ok: true`。
5. 复制 Render 分配的域名，例如 `https://kubiniu-ma-multiplayer.onrender.com`。
6. 将协议改成 `wss://`，得到 `wss://kubiniu-ma-multiplayer.onrender.com`。
7. 玩家打开游戏 → 多人模式 → 房间大厅，在服务器地址输入框填写该地址。所有玩家填写同一个地址即可跨城市/跨网络联机。

## 本地运行
```bash
npm install
npm start
```
本机测试地址为 `ws://localhost:3000`。公网正式使用必须使用 HTTPS 页面连接 `wss://`，不要把 localhost 或局域网 IP 当成公网地址。

## 同域部署
如果把游戏网页和 WebSocket 服务放在同一个支持 WebSocket Upgrade 的域名和端口下，服务器地址输入框可以留空，页面会自动按当前网页协议生成 `ws://` 或 `wss://`。如果网页和服务分开部署，请填写云服务提供的 `wss://` 地址。

## 当前多人功能
最多 8 人、5 位房间码、角色昵称、准备状态、10 秒开局倒计时、房间实时聊天、全员准备后推进下一天、30 天结算排行榜。服务端使用内存房间状态；服务器重启会清空进行中的房间。正式长期运营建议增加数据库、断线重连凭证、房间密码和消息频率限制。
