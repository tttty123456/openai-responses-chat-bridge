import { TextDecoder } from 'node:util';

export const info = {
    id: 'responses-chat-bridge',
    name: 'OpenAI Responses Chat Bridge',
    description: 'Translates OpenAI Chat Completions requests to the Responses API.',
};
let upstream = String(process.env.RESPONSES_BRIDGE_URL || '').trim().replace(/\/+$/, '');
let apiKey = process.env.RESPONSES_BRIDGE_API_KEY || '';
const configToken = process.env.RESPONSES_BRIDGE_CONFIG_TOKEN || '';
const allowedOrigins = (process.env.RESPONSES_BRIDGE_ALLOWED_ORIGINS || '').split(',').map(value => value.trim()).filter(Boolean);

function responseText(json) {
    return (json.output || []).flatMap(item => item.content || []).filter(part => part.type === 'output_text').map(part => part.text || '').join('');
}
function errorText(json) { return json?.error?.message || json?.message || 'Responses API request failed'; }

export async function init(router) {
    router.get('/health', (_req, res) => res.json({ ok: true, provider: 'openai-responses' }));
    router.get('/v1/models', (_req, res) => res.json({ data: [] }));
    router.post('/config', (req, res) => {
        const origin = req.get('Origin');
        if (origin && !allowedOrigins.includes(origin)) return res.status(403).json({ error: 'Origin not allowed' });
        if (configToken && req.get('X-Bridge-Config-Token') !== configToken) return res.status(403).json({ error: 'Invalid config token' });
        const endpoint = String(req.body?.endpoint || '').trim().replace(/\/+$/, '');
        let parsed; try { parsed = new URL(endpoint); } catch { return res.status(400).json({ error: 'Invalid endpoint URL' }); }
        if (!['http:', 'https:'].includes(parsed.protocol)) return res.status(400).json({ error: 'Only HTTP(S) endpoints are supported' });
        if (['localhost', '127.0.0.1', '::1'].includes(parsed.hostname)) return res.status(400).json({ error: 'Loopback upstreams are not accepted' });
        upstream = endpoint; apiKey = String(req.body?.apiKey || '');
        return res.json({ ok: true });
    });
    router.post('/v1/chat/completions', async (req, res) => {
        if (!upstream) return res.status(503).json({ error: { message: 'Configure RESPONSES_BRIDGE_URL before use.' } });
        const controller = new AbortController();
        req.on('close', () => { if (!res.writableEnded) controller.abort(); });
        try {
            const body = req.body || {};
            if (!body.model || !Array.isArray(body.messages)) return res.status(400).json({ error: { message: 'model and messages are required' } });
            const input = body.messages.map(message => ({
                role: message.role === 'system' ? 'developer' : message.role,
                content: typeof message.content === 'string'
                    ? [{ type: message.role === 'assistant' ? 'output_text' : 'input_text', text: message.content }]
                    : (message.content || []).filter(part => part.type === 'text' || part.type === 'input_text').map(part => ({ type: message.role === 'assistant' ? 'output_text' : 'input_text', text: part.text || '' })),
            }));
            const payload = { model: body.model, input, stream: Boolean(body.stream), max_output_tokens: body.max_completion_tokens ?? body.max_tokens, temperature: body.temperature, top_p: body.top_p };
            if (Array.isArray(body.tools) && body.tools.length) payload.tools = body.tools.map(tool => ({ type: 'function', name: tool.function?.name, description: tool.function?.description, parameters: tool.function?.parameters, strict: tool.function?.strict }));
            for (const key of Object.keys(payload)) if (payload[key] === undefined) delete payload[key];
            const target = upstream.endsWith('/responses') ? upstream : `${upstream}/responses`;
            const upstreamResponse = await fetch(target, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}) }, body: JSON.stringify(payload), signal: controller.signal });
            if (!upstreamResponse.ok) {
                const raw = await upstreamResponse.text(); let parsed; try { parsed = JSON.parse(raw); } catch { parsed = { message: raw || upstreamResponse.statusText }; }
                return res.status(upstreamResponse.status).json({ error: { message: errorText(parsed) } });
            }
            if (!body.stream) {
                const result = await upstreamResponse.json();
                return res.json({ id: result.id, object: 'chat.completion', created: Math.floor(Date.now() / 1000), model: result.model || body.model, choices: [{ index: 0, message: { role: 'assistant', content: responseText(result) }, finish_reason: 'stop' }] });
            }
            res.status(200).set({ 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
            const decoder = new TextDecoder(); let buffer = ''; let finished = false;
            const write = value => { if (!res.writableEnded) res.write(`data: ${JSON.stringify(value)}\n\n`); };
            for await (const chunk of upstreamResponse.body) {
                buffer += decoder.decode(chunk, { stream: true });
                let boundary;
                while ((boundary = buffer.search(/\r?\n\r?\n/)) >= 0) {
                    const event = buffer.slice(0, boundary); const end = buffer.slice(boundary).match(/^\r?\n\r?\n/)[0].length; buffer = buffer.slice(boundary + end);
                    const data = event.split(/\r?\n/).filter(line => line.startsWith('data:')).map(line => line.slice(5).trimStart()).join('\n');
                    if (!data || data === '[DONE]') continue;
                    let item; try { item = JSON.parse(data); } catch { continue; }
                    if (item.type === 'response.output_text.delta' && item.delta) write({ id: item.response_id || 'chatcmpl-responses', object: 'chat.completion.chunk', choices: [{ index: 0, delta: { content: item.delta }, finish_reason: null }] });
                    if (item.type === 'response.failed') { write({ error: { message: errorText(item.response) } }); finished = true; break; }
                    if (item.type === 'response.completed') { write({ id: item.response?.id || 'chatcmpl-responses', object: 'chat.completion.chunk', choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] }); finished = true; break; }
                }
                if (finished) break;
            }
            if (!res.writableEnded) res.end('data: [DONE]\n\n');
        } catch (error) {
            if (controller.signal.aborted) return;
            if (res.headersSent) { res.write(`data: ${JSON.stringify({ error: { message: error.message || 'Bridge request failed' } })}\n\n`); return res.end('data: [DONE]\n\n'); }
            return res.status(502).json({ error: { message: error.message || 'Bridge request failed' } });
        }
    });
}
