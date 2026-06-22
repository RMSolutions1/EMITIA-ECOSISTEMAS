type ChatRole = 'system' | 'user' | 'assistant';

export interface ChatMessage {
  role: ChatRole;
  content: string | unknown[];
}

export interface AIChatOptions {
  messages: ChatMessage[];
  max_tokens?: number;
  temperature?: number;
  response_format?: { type: 'json_object' | 'text' };
  stream?: boolean;
}

export interface AIChatJSONResult {
  content: string;
  provider: string;
}

export interface AIChatStreamResult {
  stream: ReadableStream;
  provider: string;
}

const PROVIDER_ORDER = ['openai', 'gemini', 'anthropic', 'abacus'] as const;

function getPreferredProviders(): string[] {
  const forced = process.env.AI_PROVIDER?.toLowerCase();
  if (forced) return [forced, ...PROVIDER_ORDER.filter((p) => p !== forced)];
  return [...PROVIDER_ORDER];
}

async function callOpenAI(options: AIChatOptions, jsonMode: boolean): Promise<Response> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('OPENAI_API_KEY no configurada');

  return fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
      messages: options.messages,
      max_tokens: options.max_tokens ?? 2000,
      temperature: options.temperature ?? 0.2,
      stream: options.stream === true,
      ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
    }),
  });
}

async function callGemini(options: AIChatOptions, jsonMode: boolean): Promise<Response> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY no configurada');

  const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
  const systemParts = options.messages
    .filter((m) => m.role === 'system')
    .map((m) => ({ text: typeof m.content === 'string' ? m.content : JSON.stringify(m.content) }));
  const contents = options.messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: typeof m.content === 'string' ? m.content : JSON.stringify(m.content) }],
    }));

  return fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: systemParts.length ? { parts: systemParts } : undefined,
        contents,
        generationConfig: {
          temperature: options.temperature ?? 0.2,
          maxOutputTokens: options.max_tokens ?? 2000,
          ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
        },
      }),
    },
  );
}

async function callAnthropic(options: AIChatOptions, jsonMode: boolean): Promise<Response> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY no configurada');

  const system = options.messages
    .filter((m) => m.role === 'system')
    .map((m) => (typeof m.content === 'string' ? m.content : JSON.stringify(m.content)))
    .join('\n\n');

  const messages = options.messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({
      role: m.role,
      content: typeof m.content === 'string' ? m.content : JSON.stringify(m.content),
    }));

  return fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || 'claude-3-5-haiku-20241022',
      system: system || undefined,
      messages,
      max_tokens: options.max_tokens ?? 2000,
      temperature: options.temperature ?? 0.2,
      ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
    }),
  });
}

async function callAbacus(options: AIChatOptions, jsonMode: boolean): Promise<Response> {
  const apiKey = process.env.ABACUSAI_API_KEY;
  if (!apiKey) throw new Error('ABACUSAI_API_KEY no configurada');

  return fetch('https://apps.abacus.ai/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: process.env.ABACUSAI_MODEL || 'gpt-4o-mini',
      messages: options.messages,
      max_tokens: options.max_tokens ?? 2000,
      temperature: options.temperature ?? 0.2,
      stream: options.stream === true,
      ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
    }),
  });
}

async function invokeProvider(provider: string, options: AIChatOptions, jsonMode: boolean): Promise<Response> {
  switch (provider) {
    case 'openai':
      return callOpenAI(options, jsonMode);
    case 'gemini':
      return callGemini(options, jsonMode);
    case 'anthropic':
      return callAnthropic(options, jsonMode);
    case 'abacus':
      return callAbacus(options, jsonMode);
    default:
      throw new Error(`Proveedor IA desconocido: ${provider}`);
  }
}

async function extractContent(provider: string, res: Response): Promise<string> {
  const data = await res.json();

  if (provider === 'gemini') {
    const text = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text).join('') || '';
    if (!text) throw new Error(data?.error?.message || 'Respuesta vacía de Gemini');
    return text;
  }

  if (provider === 'anthropic') {
    const text = data?.content?.map((part: { text?: string }) => part.text).join('') || '';
    if (!text) throw new Error(data?.error?.message || 'Respuesta vacía de Anthropic');
    return text;
  }

  const text = data?.choices?.[0]?.message?.content;
  if (!text) throw new Error(data?.error?.message || 'Respuesta vacía del proveedor IA');
  return text;
}

function buildStreamFromText(text: string): ReadableStream {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode(text));
      controller.close();
    },
  });
}

export async function aiChatJSON(options: AIChatOptions): Promise<AIChatJSONResult> {
  const errors: string[] = [];

  for (const provider of getPreferredProviders()) {
    try {
      const res = await invokeProvider(provider, options, true);
      if (!res.ok) {
        const errBody = await res.text();
        throw new Error(`${provider}: ${errBody.substring(0, 200)}`);
      }
      const content = await extractContent(provider, res);
      return { content, provider };
    } catch (err) {
      errors.push((err as Error).message);
    }
  }

  throw new Error(`No hay proveedor IA disponible. ${errors.join(' | ')}`);
}

export async function aiChatStream(options: AIChatOptions): Promise<AIChatStreamResult> {
  const streamOptions = { ...options, stream: true };
  const errors: string[] = [];

  for (const provider of getPreferredProviders()) {
    try {
      const res = await invokeProvider(provider, streamOptions, false);
      if (!res.ok) {
        const errBody = await res.text();
        throw new Error(`${provider}: ${errBody.substring(0, 200)}`);
      }

      if (res.body && provider === 'openai') {
        return { stream: res.body, provider };
      }

      const content = await extractContent(provider, res);
      return { stream: buildStreamFromText(content), provider };
    } catch (err) {
      errors.push((err as Error).message);
    }
  }

  throw new Error(`No hay proveedor IA disponible para streaming. ${errors.join(' | ')}`);
}
