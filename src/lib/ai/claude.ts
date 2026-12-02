// Claude API provider (paid, needs a key from platform.claude.com).
// Not used by default; here so the app can switch over later without changes
// anywhere else. The key stays on your own devices.

import Anthropic from '@anthropic-ai/sdk';
import type { AIProvider, AIRequest } from './provider';
import { AIError } from './errors';

export class ClaudeProvider implements AIProvider {
  readonly name = 'Claude';
  private client: Anthropic;

  constructor(
    key: string,
    private model: string,
  ) {
    // Calls go straight from the app to Anthropic with the user's own key.
    this.client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true });
  }

  async generate(req: AIRequest): Promise<string> {
    const prompt = req.readUrl
      ? `${req.prompt}\n\nThe page to read is: ${req.readUrl}`
      : req.prompt;
    try {
      const response = await this.client.messages.create({
        model: this.model,
        max_tokens: 16000,
        system: req.system,
        messages: [{ role: 'user', content: prompt }],
        ...(req.readUrl
          ? { tools: [{ type: 'web_fetch_20260209', name: 'web_fetch', max_uses: 2 } as unknown as Anthropic.ToolUnion] }
          : {}),
      });
      if (response.stop_reason === 'refusal') {
        throw new AIError('Claude declined to read this text. Try pasting just the recipe part.', 'bad-output');
      }
      const text = response.content
        .filter((b): b is Anthropic.TextBlock => b.type === 'text')
        .map((b) => b.text)
        .join('');
      if (!text) throw new AIError('Claude returned an empty answer. Try again.', 'bad-output');
      return text;
    } catch (error) {
      if (error instanceof AIError) throw error;
      if (error instanceof Anthropic.AuthenticationError) {
        throw new AIError('Anthropic says this Claude key is not valid.', 'bad-key');
      } else if (error instanceof Anthropic.RateLimitError) {
        throw new AIError('Claude is rate limited right now. Try again in a minute.', 'rate-limit');
      } else if (error instanceof Anthropic.APIConnectionError) {
        throw new AIError("Couldn't reach Anthropic. Check your internet connection.", 'network');
      } else if (error instanceof Anthropic.APIError) {
        throw new AIError(`Claude returned an error (${error.status}).`, 'other');
      }
      throw error;
    }
  }
}
