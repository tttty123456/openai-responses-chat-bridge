# OpenAI Responses Bridge — SillyTavern Extension + Server Plugin

This repository contains a SillyTavern third-party UI extension plus a server plugin that translates OpenAI Chat Completions requests into the OpenAI Responses API.

## Install the UI extension

In SillyTavern, open **Extensions → Install extension** and enter:

`https://github.com/tttty123456/openai-responses-chat-bridge`

Reload SillyTavern. The extension settings panel appears under Extensions. It can apply a configured bridge endpoint and model to the built-in Custom API source.

## Server plugin requirement

The repository-root `index.js` is a separate SillyTavern server plugin. Install it in the server's scanned `plugins/responses-bridge-plugin/` directory and enable `enableServerPlugins: true` in `config.yaml`. The server plugin loader in SillyDroid's bundled SillyTavern defaults to disabled; the APK may not expose this setting or a writable plugin directory.

Configure before startup with:

- `RESPONSES_BRIDGE_URL=https://api.example/v1` (or a complete `/responses` URL)
- `RESPONSES_BRIDGE_API_KEY=...` (optional)
- `RESPONSES_BRIDGE_CONFIG_TOKEN=...` (optional; required as the UI's configuration token when set)
- `RESPONSES_BRIDGE_ALLOWED_ORIGINS=https://tavern.example` (optional comma-separated browser origins permitted to change upstream settings; set this and a config token when using the UI configuration route). The UI page origin must match an allowed entry.

The server route is `/api/plugins/responses-chat-bridge/v1/chat/completions`; health check is `/api/plugins/responses-chat-bridge/health`.

## Supported scope

Text messages, manually selected model, non-streaming responses and text SSE. Tool calls, multimodal content, WebSocket, and automatic model discovery are not implemented. The UI extension does not monkey-patch SillyTavern's generation code and does not replace its native provider list. The server plugin must be loaded separately for the bridge route to work.

The extension stores its settings through SillyTavern's extension settings. Treat a shared Tavern instance as trusted before entering API credentials.

## Verification

The manifest/client/template follow the bundled SillyTavern third-party extension layout. Syntax and runtime installation on a SillyDroid device have not been verified; server plugin scanning is separately gated by the setting above.
