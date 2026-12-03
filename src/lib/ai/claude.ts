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
    if (req.video) throw new AIError('aierr.noVideo', 'other');
    const prompt = req.readUrl
      ? `${req.prompt}\n\nThe page to read is: ${req.readUrl}`
      : req.prompt;
    try {
      const response = await this.client.messages.create({
        model: this.model,
        max_tokens: 16000,
        system: req.system,
        messages: [
          {
            role: 'user',
            content: req.images?.length
              ? [
                  ...req.images.map((im) => ({
                    type: 'image' as const,
                    source: { type: 'base64' as const, media_type: im.mime as 'image/jpeg', data: im.base64 },
                  })),
                  { type: 'text' as const, text: prompt },
                ]
              : prompt,
          },
        ],
        ...(req.readUrl
          ? { tools: [{ type: 'web_fetch_20260209', name: 'web_fetch', max_uses: 2 } as unknown as Anthropic.ToolUnion] }
          : {}),
      });
      if (response.stop_reason === 'refusal') {
        throw new AIError('aierr.declined', 'bad-output');
      }
      const text = response.content
        .filter((b): b is Anthropic.TextBlock => b.type === 'text')
        .map((b) => b.text)
        .join('');
      if (!text) throw new AIError('aierr.empty', 'bad-output');
      return text;
    } catch (error) {
      if (error instanceof AIError) throw error;
      if (error instanceof Anthropic.AuthenticationError) {
        throw new AIError('aierr.badClaudeKey', 'bad-key');
      } else if (error instanceof Anthropic.RateLimitError) {
        throw new AIError('aierr.claudeLimit', 'rate-limit');
      } else if (error instanceof Anthropic.APIConnectionError) {
        throw new AIError('aierr.network', 'network');
      } else if (error instanceof Anthropic.APIError) {
        throw new AIError('aierr.status', 'other', { status: error.status ?? '?' });
      }
      throw error;
    }
  }
}
