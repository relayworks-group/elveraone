// No-op transport for the test environment (no SMTP/SendGrid available).
// Returns a fake message id so callers that persist it (campaign sends)
// still get a value.
export function createNoopAdapter() {
  return {
    name: 'noop',
    async send() {
      return { messageId: `noop:${Date.now()}` };
    },
  };
}
