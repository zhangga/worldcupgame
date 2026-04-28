# player 云函数

职责：

- `player.create`：创建单主角球员，同时初始化库存并绑定到用户。
- `player.getMine`：读取当前用户球员。
- `player.upgrade`：扣减训练点并升级单项属性，必要时更新段位。

写入集合：

- `players`
- `users`
- `inventories`

事务要求：

- `player.create` 必须防止同一用户重复创建。
- `player.upgrade` 必须原子扣减训练点并更新属性。
