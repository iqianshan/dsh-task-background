# 任务背景图 · dsh-task-background

为 DeepSeek Harness 的每个对话任务独立设置背景图片。插件不替换会话、消息或输入框组件，而是通过官方 additive slots 添加背景层、图片按钮和设置模块。

<img width="724" height="628" alt="ScreenShot_2026-11-28_105936_573@2x" src="https://github.com/user-attachments/assets/667ca360-1781-4e34-b837-abcbcffa8991" />
<img width="1062" height="596" alt="ScreenShot_2026-11-28_105737_429@2x" src="https://github.com/user-attachments/assets/c204447c-8166-425b-9d4b-bdba1080cd4f" />
<img width="1076" height="658" alt="ScreenShot_2026-11-28_105831_767@2x" src="https://github.com/user-attachments/assets/3183a763-8720-4281-98fb-15452f9a9934" />


## 功能

- **逐任务背景**：当前主会话任务的选择不影响其他对话；新任务默认使用原始背景。右侧嵌入式子会话不显示独立入口，子任务打开为主会话后可单独设置。
- **统一图片库**：在“设置 → 任务背景图”中上传、查看和删除图片。
- **适度模糊**：选择后可在 0–40 px 间调整，默认 14 px。
- **可读性保护**：背景上叠加当前主题色遮罩，消息与输入框始终位于背景层之上。
- **一键恢复**：可随时清除当前任务背景。
- **本地保存**：图片以独立文件保存，任务映射与元数据保存在当前 DSH 环境的插件 KV 中，不上传到外部服务；旧版本图库会自动迁移。

## 使用

1. 打开“设置 → 任务背景图”，上传 PNG、JPEG、WebP 或 GIF 图片。推荐 16:9、至少 1600×900；单张最大 8 MB，最多 40 张。
2. 回到任务会话，点击输入框“工作区内修改”右侧的图片按钮。
3. 选择图片，按需调整模糊度。点击“恢复默认背景”可清除当前任务的设置。
4. 删除图片库中的图片时，引用它的任务会自动恢复默认背景。

## 兼容性

已在 DeepSeek Harness **0.2.2-rc.5** 的 Web/Desktop 界面开发。声明兼容 `>=0.2.2-rc.5`；后续版本仍建议在安装后确认插槽行为。

## 开发

包内已包含可直接安装的预构建 `lib/index.js` 与 `lib/client.js`，仅有一个轻量 DSH 路径解析运行时依赖，无安装脚本。

```bash
npm test
npm pack --dry-run
```

技术约束：Host 声明 `connection`、`webServer`、`storage`、`storage.backend.json` 和 `attachments`；Client 声明 `slots`、`locale` 和 `connection`。RPC 使用受 DSH 本地鉴权保护的 `/dsh-task-background` 通道，不新增监听端口。固定弹层通过 React portal 挂载到 `document.body`，样式使用 DSH 主题 token。

## 许可

MIT © 谦山
