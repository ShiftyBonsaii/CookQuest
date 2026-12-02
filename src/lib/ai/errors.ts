export class AIError extends Error {
  constructor(
    message: string,
    public kind: 'no-key' | 'bad-key' | 'rate-limit' | 'network' | 'bad-output' | 'other' = 'other',
  ) {
    super(message);
  }
}
