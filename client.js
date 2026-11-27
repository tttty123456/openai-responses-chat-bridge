import { extension_settings, renderExtensionTemplateAsync } from '../../../extensions.js';
import { saveSettingsDebounced, getRequestHeaders, eventSource, event_types } from '../../../../script.js';
import { chat_completion_sources } from '../../../openai.js';

const MODULE = 'third-party/openai-responses-chat-bridge';
const defaults = { endpoint: '', model: '', apiKey: '', configToken: '', allowedOrigin: '' };

export async function init() {
    extension_settings[MODULE] = { ...defaults, ...(extension_settings[MODULE] || {}) };
    const settings = extension_settings[MODULE];
    const host = document.getElementById('extensions_settings');
    if (!host || document.getElementById('responses_bridge_settings')) return;
    host.insertAdjacentHTML('beforeend', await renderExtensionTemplateAsync(MODULE, 'settings'));
    const endpoint = document.getElementById('responses_bridge_endpoint');
    const model = document.getElementById('responses_bridge_model');
    const key = document.getElementById('responses_bridge_key');
    const configToken = document.getElementById('responses_bridge_config_token');
    const allowedOrigin = document.getElementById('responses_bridge_allowed_origin');
    const status = document.getElementById('responses_bridge_status');
    endpoint.value = settings.endpoint; model.value = settings.model; key.value = settings.apiKey; configToken.value = settings.configToken; allowedOrigin.value = settings.allowedOrigin;
    for (const [element, name] of [[endpoint, 'endpoint'], [model, 'model'], [key, 'apiKey'], [configToken, 'configToken'], [allowedOrigin, 'allowedOrigin']]) {
        element.addEventListener('input', () => { settings[name] = name === 'apiKey' || name === 'configToken' ? element.value : element.value.trim(); saveSettingsDebounced(); });
    }
    document.getElementById('responses_bridge_apply').addEventListener('click', async () => {
        const base = settings.endpoint.trim().replace(/\/+$/, '');
        if (!/^https?:\/\//i.test(base)) { status.textContent = '请输入有效的 http(s) Responses API 地址'; return; }
        if (!settings.model) { status.textContent = '请填写模型 ID'; return; }
        try {
            const headers = { ...getRequestHeaders(), 'Content-Type': 'application/json' };
            if (settings.configToken) headers['X-Bridge-Config-Token'] = settings.configToken;
            if (settings.allowedOrigin && settings.allowedOrigin !== location.origin) throw new Error('允许来源与当前酒馆 Origin 不一致');
            const response = await fetch('/api/plugins/responses-chat-bridge/config', {
                method: 'POST', headers,
                body: JSON.stringify({ endpoint: base, apiKey: settings.apiKey }),
            });
            if (!response.ok) throw new Error(`桥接服务配置失败 (${response.status})`);
            $('#chat_completion_source').val(chat_completion_sources.CUSTOM).trigger('change');
            $('#custom_api_url_text').val(`${location.origin}/api/plugins/responses-chat-bridge/v1`).trigger('input');
            $('#custom_model_id').val(settings.model).trigger('input');
            $('#api_key_custom').val('').trigger('input');
            saveSettingsDebounced();
            await eventSource.emit(event_types.CHATCOMPLETION_SOURCE_CHANGED, chat_completion_sources.CUSTOM);
            status.textContent = '已切换到 Custom；现在用酒馆连接面板发送测试消息。';
        } catch (error) { status.textContent = error.message || '配置失败'; }
    });
}
