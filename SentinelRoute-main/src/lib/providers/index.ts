export type Provider = {
  id: string;
  send: (delivery: any) => Promise<void>;
};

const providers = new Map<string, Provider>();

export function registerProvider(p: Provider) {
  providers.set(p.id, p);
}

export function getProvider(id: string) {
  return providers.get(id);
}

export function listProviders() {
  return Array.from(providers.values()).map((p) => p.id);
}

// Default noop provider
registerProvider({
  id: 'noop',
  send: async () => {
    // no-op
  },
});

// Conditionally register providers if configured
try {
  // Webhook provider always useful
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const webhook = require('./webhook').default;
  registerProvider(webhook);
} catch (e) {
  // ignore
}

try {
  if (process.env.SENDGRID_API_KEY) {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const sg = require('./sendgrid').sendgridProvider;
    registerProvider(sg);
  }
} catch (e) {}

try {
  if (process.env.TWILIO_ACCOUNT_SID) {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const tw = require('./twilio').twilioProvider;
    registerProvider(tw);
  }
} catch (e) {}

// Local/mock provider for developer testing
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const local = require('./mock-local').mockLocalProvider;
  registerProvider(local);
} catch (e) {}

export default { registerProvider, getProvider, listProviders };
