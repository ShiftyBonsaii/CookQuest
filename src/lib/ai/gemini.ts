// Google Gemini (free tier with your own key from aistudio.google.com).
// Model names change often, so by default we ask Google which models this
// key can use and pick the best "flash" one, falling back to "flash-lite"
// (which has a much bigger free daily allowance) when we hit a limit.

import type { AIProvider, AIRequest } from './provider';
import { AIError } from './errors';

const BASE = 'https://generativelanguage.googleapis.com/v1beta';

let cachedModels: { key: string; flash: string[]; lite: string[] } | null = null;

function versionOf(id: string): number {
  const m = id.match(/gemini-(\d+(?:\.\d+)?)/);
  return m ? Number(m[1]) : 0;
}

export async function listGeminiModels(key: string): Promise<{ flash: string[]; lite: string[] }> {
  if (cachedModels && cachedModels.key === key) return cachedModels;
  let res: Response;
  try {
    res = await fetch(`${BASE}/models?pageSize=200`, { headers: { 'x-goog-api-key': key } });
  } catch {
    throw new AIError('aierr.network', 'network');
  }
  if (res.status === 400 || res.status === 401 || res.status === 403) {
    throw new AIError('aierr.badGeminiKey', 'bad-key');
  }
  if (!res.ok) throw new AIError('aierr.status', 'other', { status: res.status });
  const data = (await res.json()) as { models?: { name: string; supportedGenerationMethods?: string[] }[] };
  const ids = (data.models ?? [])
    .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
    .map((m) => m.name.replace(/^models\//, ''))
    .filter((id) => /^gemini-[\d.]+-flash(-lite)?$/.test(id)); // stable ids only, no previews
  const byNewest = (a: string, b: string) => versionOf(b) - versionOf(a);
  const flash = ids.filter((id) => !id.endsWith('-lite')).sort(byNewest);
  const lite = ids.filter((id) => id.endsWith('-lite')).sort(byNewest);
  cachedModels = { key, flash, lite };
  return cachedModels;
}

export class GeminiProvider implements AIProvider {
  readonly name = 'Gemini';
  constructor(
    private key: string,
    private model: string,
  ) {}

  private async candidates(): Promise<string[]> {
    if (this.model) return [this.model];
    try {
      const { flash, lite } = await listGeminiModels(this.key);
      const list = [...flash.slice(0, 1), ...lite.slice(0, 1)];
      if (list.length) return list;
    } catch (e) {
      if (e instanceof AIError && e.kind !== 'other') throw e;
    }
    return ['gemini-flash-latest', 'gemini-flash-lite-latest'];
  }

  async generate(req: AIRequest): Promise<string> {
    const models = await this.candidates();
    let lastError: AIError | null = null;
    for (const model of models) {
      try {
        return await this.call(model, req);
      } catch (e) {
        if (!(e instanceof AIError)) throw e;
        lastError = e;
        // Try the next model only for "busy"/"not available" problems.
        if (e.kind !== 'rate-limit' && e.kind !== 'other') throw e;
      }
    }
    throw lastError ?? new AIError('aierr.unavailable');
  }

  private async call(model: string, req: AIRequest): Promise<string> {
    if (req.quick) {
      try {
        return await this.send(model, req, true);
      } catch (e) {
        // An older model may not accept the thinking setting: just ask normally.
        if (!(e instanceof AIError) || e.kind !== 'other') throw e;
      }
    }
    return this.send(model, req, false);
  }

  private async send(model: string, req: AIRequest, fast: boolean): Promise<string> {
    const body: Record<string, unknown> = {
      systemInstruction: { parts: [{ text: req.system }] },
      contents: [
        {
          role: 'user',
          parts: [
            ...(req.video ? [{ file_data: { file_uri: req.video } }] : []),
            ...(req.images ?? []).map((im) => ({ inline_data: { mime_type: im.mime, data: im.base64 } })),
            { text: req.prompt },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.4,
        // Fewer tokens per video frame: plenty for reading a recipe, and the free allowance lasts longer.
        ...(req.video ? { mediaResolution: 'MEDIA_RESOLUTION_LOW' } : {}),
        // Thinking makes small answers slow. Gemini 3 takes a level, 2.5 a budget.
        ...(fast ? { thinkingConfig: /gemini-[3-9]|latest/.test(model) ? { thinkingLevel: 'minimal' } : { thinkingBudget: 0 } } : {}),
      },
    };
    if (req.readUrl) {
      // Let Gemini open the page itself. JSON mode can't be combined with tools.
      body.tools = [{ url_context: {} }];
    } else {
      (body.generationConfig as Record<string, unknown>).responseMimeType = 'application/json';
    }
    let res: Response;
    try {
      res = await fetch(`${BASE}/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': this.key },
        body: JSON.stringify(body),
      });
    } catch {
      throw new AIError('aierr.network', 'network');
    }
    if (res.status === 429) {
      throw new AIError('aierr.geminiLimit', 'rate-limit');
    }
    if (res.status === 400 || res.status === 403) {
      const text = await res.text();
      if (/API key|API_KEY|permission/i.test(text)) {
        throw new AIError('aierr.badGeminiKey', 'bad-key');
      }
      throw new AIError('aierr.status', 'other', { status: res.status });
    }
    if (!res.ok) throw new AIError('aierr.status', 'other', { status: res.status });
    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
      promptFeedback?: { blockReason?: string };
    };
    if (data.promptFeedback?.blockReason) {
      throw new AIError('aierr.declined', 'bad-output');
    }
    const parts = data.candidates?.[0]?.content?.parts ?? [];
    const text = parts.filter((p) => !p.thought && p.text).map((p) => p.text).join('');
    if (!text) throw new AIError('aierr.empty', 'bad-output');
    return text;
  }
}
