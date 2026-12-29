import test from 'node:test';
import assert from 'node:assert/strict';

import { streamAssistantChat } from './api';

const messages = [
  { role: 'user' as const, content: 'Private local history' },
  { role: 'assistant' as const, content: 'Previous response' },
  { role: 'user' as const, content: 'Current approved prompt' },
];

function options() {
  return {
    messages,
    contextText: 'Private repository context',
    conversationId: 'private-session',
    signal: new AbortController().signal,
    onDelta: () => {},
  };
}

function sse(completion: string) {
  return new Response(
    `data: {"type":"delta","text":"Hello"}\n\n` +
    `data: {"type":"${completion}"}\n\n`,
    {
      status: 200,
      headers: { 'Content-Type': 'text/event-stream' },
    },
  );
}

test('local provider is the default', async (t) => {

  const mock = t.mock.method(
    globalThis,
    'fetch',
    async () => sse('completed'),
  );

  await streamAssistantChat(options());

  const [url, request] = mock.mock.calls[0].arguments;

  assert.equal(
    url,
    '/neurorepair-local-api/api/assistant/chat',
  );

  const body = JSON.parse(String(request?.body));

  assert.equal(body.conversationId, 'private-session');
  assert.equal(body.messages.length, 3);
});

test('cloud request excludes local history', async (t) => {

  const mock = t.mock.method(
    globalThis,
    'fetch',
    async () => sse('done'),
  );

  await streamAssistantChat({
    ...options(),
    provider: 'cloud',
    cloudConsent: true,
  });

  const [url, request] = mock.mock.calls[0].arguments;

  assert.equal(
    url,
    '/neurorepair-local-api/api/cloud/assistant/chat',
  );

  assert.equal(
    new Headers(request?.headers).get('X-NeuroRepair-Cloud'),
    '1',
  );

  const body = JSON.parse(String(request?.body));

  assert.deepEqual(body, {
    messages: [messages[2]],
  });
});

test('cloud request without consent never fetches', async (t) => {

  const mock = t.mock.method(
    globalThis,
    'fetch',
    async () => sse('done'),
  );

  await assert.rejects(
    streamAssistantChat({
      ...options(),
      provider: 'cloud',
    }),
    /consent/i,
  );

  assert.equal(mock.mock.calls.length, 0);
});

test('incomplete cloud stream is rejected', async (t) => {

  t.mock.method(
    globalThis,
    'fetch',
    async () => new Response(
      'data: {"type":"delta","text":"Partial"}\n\n',
    ),
  );

  await assert.rejects(
    streamAssistantChat({
      ...options(),
      provider: 'cloud',
      cloudConsent: true,
    }),
    /did not complete/i,
  );
});

test('cloud failure does not fall back to local', async (t) => {

  const mock = t.mock.method(
    globalThis,
    'fetch',
    async () => new Response(
      JSON.stringify({
        detail: {
          code: 'CLOUD_DISABLED',
          message: 'Cloud AI is disabled.',
        },
      }),
      { status: 503 },
    ),
  );

  await assert.rejects(
    streamAssistantChat({
      ...options(),
      provider: 'cloud',
      cloudConsent: true,
    }),
    /Cloud AI is disabled/i,
  );

  assert.equal(mock.mock.calls.length, 1);
});
