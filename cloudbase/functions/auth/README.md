# auth 云函数

职责：

- `auth.login`：使用微信上下文 openid 登录，创建或更新 `users`。
- `auth.getProfile`：读取当前用户资料、球员 ID 和 onboarding 状态。
- `auth.upsertProfile`：更新昵称、头像、国家/地区等展示资料。

写入集合：

- `users`
- `wechatSessions`：仅服务端保存 `sessionKey`，用于 `social.resolveGroupContext` 解密群上下文。

禁止事项：

- 不在客户端传入 openid 后直接信任。
- 不把 `sessionKey` 返回给客户端，也不接受客户端传入 session key。
- 不在 auth 函数里创建 Player，球员创建由 `player.create` 负责。
