# OpenAI Responses Chat Bridge（SillyTavern Server Plugin）

服务端插件将 `/api/plugins/responses-chat-bridge/v1/chat/completions` 的 OpenAI Chat Completions 请求转换为上游 `/v1/responses`，并将文本 SSE 转回 Chat Completions 流。

## 能力/限制
- 支持文本消息、手动模型名、可选 Bearer key、普通回复和流式文本。
- 工具调用、多模态、WebSocket、自动模型发现暂未实现。`install.ps1` 仅将目录复制到已知插件路径；它不是 APK 内安装器，也不会更改宿主插件开关。
- 这是服务端桥接器；SillyDroid 的插件 loader 默认关闭(`enableServerPlugins: false`)。必须确认宿主支持启用并将目录装入运行时 `plugins/` 后，插件才能加载。该目录无 UI 连接源注入；使用方式是另行指向桥接 URL 的 OpenAI-compatible 客户端/扩展。
- API key 从 `RESPONSES_BRIDGE_API_KEY` 环境变量读取，不写入包内。

## 配置
启动 SillyTavern 前设置：
- `RESPONSES_BRIDGE_URL=https://api.example/v1`（也可写完整 `/responses`）
- `RESPONSES_BRIDGE_API_KEY=...`（可选）

服务器插件路由挂载在 Tavern 同源：
`http://127.0.0.1:<TAVERN_PORT>/api/plugins/responses-chat-bridge/v1/chat/completions`

健康检查：`/api/plugins/responses-chat-bridge/health`。

## SillyDroid 安装
1. 备份酒馆数据并确认 SillyDroid 设置中“Server Plugins”可启用。当前 APK 默认值是关闭的；在该开关不开放时，仅复制此文件夹不会生效。
2. 将整个文件夹 `responses-bridge-plugin`复制到运行时可持久化的 SillyTavern `plugins/` 目录。
3. 在服务进程环境中设置上述变量，完全停止再启动酒馆。
4. 打开 health URL，确认返回 `{"ok":true}`。

运行时插件目录在这份 APK 上还未通过设备验证；此交付是标准 SillyTavern server plugin 文件夹，是否可直接注入当前 SillyDroid 取决于其 `plugins/` 挂载路径和 server plugin 开关。
