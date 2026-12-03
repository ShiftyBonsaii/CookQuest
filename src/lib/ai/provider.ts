// The AI provider layer. Every AI feature in the app calls `getProvider()`
// and only uses this small interface, so switching from Gemini to Claude
// (or anything else) is a settings change, not a rewrite.

import type { AISettings } from '../types';
import { GeminiProvider } from './gemini';
import { ClaudeProvider } from './claude';
import { AIError } from './errors';

export { AIError };

export interface AIRequest {
  system: string;
  prompt: string;
  /** Let the model open a web page itself (used for links on the PC/web version). */
  readUrl?: string;
  /** Small, quick task: answer without long "thinking" (much faster on Gemini). */
  quick?: boolean;
  /** Photos to read, e.g. a cookbook page. JPEG, base64 without the data: prefix. */
  images?: { mime: string; base64: string }[];
  /** A YouTube video to watch (Gemini only). */
  video?: string;
}

export interface AIProvider {
  readonly name: string;
  /** Returns the model's reply, which should be JSON text. */
  generate(req: AIRequest): Promise<string>;
}

export function getProvider(ai: AISettings): AIProvider {
  if (ai.provider === 'claude') {
    if (!ai.claudeKey) throw new AIError('aierr.noClaudeKey', 'no-key');
    return new ClaudeProvider(ai.claudeKey, ai.claudeModel || 'claude-opus-5-5');
  }
  if (!ai.geminiKey) throw new AIError('aierr.noGeminiKey', 'no-key');
  return new GeminiProvider(ai.geminiKey, ai.geminiModel);
}

/** Pull the first JSON object out of a model reply (tolerates ```json fences). */
export function parseJsonReply<T>(text: string): T {
  let t = text.trim();
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) t = fence[1].trim();
  const start = t.indexOf('{');
  const end = t.lastIndexOf('}');
  if (start === -1 || end === -1) throw new AIError('aierr.garbled', 'bad-output');
  try {
    return JSON.parse(t.slice(start, end + 1)) as T;
  } catch {
    throw new AIError('aierr.garbled', 'bad-output');
  }
}
