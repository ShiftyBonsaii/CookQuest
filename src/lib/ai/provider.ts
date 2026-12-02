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
}

export interface AIProvider {
  readonly name: string;
  /** Returns the model's reply, which should be JSON text. */
  generate(req: AIRequest): Promise<string>;
}

export function getProvider(ai: AISettings): AIProvider {
  if (ai.provider === 'claude') {
    if (!ai.claudeKey) throw new AIError('Add your Claude API key in Me → Settings → AI helper.', 'no-key');
    return new ClaudeProvider(ai.claudeKey, ai.claudeModel || 'claude-opus-5-5');
  }
  if (!ai.geminiKey) throw new AIError('Add your free Gemini key in Me → Settings → AI helper.', 'no-key');
  return new GeminiProvider(ai.geminiKey, ai.geminiModel);
}

/** Pull the first JSON object out of a model reply (tolerates ```json fences). */
export function parseJsonReply<T>(text: string): T {
  let t = text.trim();
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) t = fence[1].trim();
  const start = t.indexOf('{');
  const end = t.lastIndexOf('}');
  if (start === -1 || end === -1) throw new AIError("The AI's answer didn't contain a recipe. Try again.", 'bad-output');
  try {
    return JSON.parse(t.slice(start, end + 1)) as T;
  } catch {
    throw new AIError("The AI's answer was cut off or garbled. Try again.", 'bad-output');
  }
}
