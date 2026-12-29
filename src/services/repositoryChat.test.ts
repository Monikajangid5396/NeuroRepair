import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  requestRepositoryChat,
  generalChatHistory,
} from './repositoryChat';

import type { ChatMessage } from '../types/domain';

function validResult() {
  return {
    answer: 'The average_sales function divides sales by days. [E1]',
    evidence: [
      {
        evidence_id: 'E1',
        relative_path: 'inventory.py',
        start_line: 9,
        end_line: 10,
        reason: 'symbol',
      },
      {
        evidence_id: 'E2',
        relative_path: 'inventory.py',
        start_line: 1,
        end_line: 2,
        reason: 'symbol',
      },
    ],
    cited_evidence_ids: ['E1'],
    context_bytes: 200,
    selected_context_budget: 1600,
    metrics: null,
  };
}

function response(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

test('repository chat uses only the local repository endpoint', async t => {
  const signal = new AbortController().signal;

  const fetchMock = t.mock.method(
    globalThis,
    'fetch',
    async (url: RequestInfo | URL, init?: RequestInit) => {
      assert.equal(
        url,
        '/neurorepair-local-api/api/repository/analyze',
      );

      assert.deepEqual(JSON.parse(String(init?.body)), {
        question: 'Explain average_sales.',
      });

      assert.equal(init?.signal, signal);

      const headers = new Headers(init?.headers);
      assert.equal(headers.get('X-NeuroRepair-Cloud'), null);

      return response(validResult());
    },
  );

  const answer = await requestRepositoryChat(
    '  Explain average_sales.  ',
    signal,
  );

  assert.ok(answer.includes('average_sales'));
  assert.ok(answer.includes('lines 9–10 (cited)'));
  assert.ok(answer.includes('lines 1–2 (retrieved, not cited)'));
  assert.equal(fetchMock.mock.callCount(), 1);
});

test('general chat excludes repository history', () => {
  const messages: ChatMessage[] = [
    {
      id: '1',
      role: 'user',
      content: 'General question',
      createdAt: '2026-12-29',
    },
    {
      id: '2',
      role: 'user',
      content: 'PRIVATE REPOSITORY QUESTION',
      chatMode: 'repository',
      createdAt: '2026-12-29',
    },
    {
      id: '3',
      role: 'assistant',
      content: 'PRIVATE SOURCE EVIDENCE',
      chatMode: 'repository',
      createdAt: '2026-12-29',
    },
    {
      id: '4',
      role: 'assistant',
      content: 'General answer',
      chatMode: 'general',
      createdAt: '2026-12-29',
    },
  ];

  assert.deepEqual(generalChatHistory(messages), [
    { role: 'user', content: 'General question' },
    { role: 'assistant', content: 'General answer' },
  ]);
});

test('unknown citations are rejected', async t => {
  t.mock.method(globalThis, 'fetch', async () =>
    response({
      ...validResult(),
      cited_evidence_ids: ['E999'],
    })
  );

  await assert.rejects(
    requestRepositoryChat('Explain inventory', new AbortController().signal),
    /unknown evidence references/,
  );
});

test('invalid source line ranges are rejected', async t => {
  const result = validResult();
  result.evidence[0].start_line = 0;

  t.mock.method(globalThis, 'fetch', async () => response(result));

  await assert.rejects(
    requestRepositoryChat('Explain inventory', new AbortController().signal),
    /Invalid repository evidence/,
  );
});

test('duplicate evidence identifiers are rejected', async t => {
  const result = validResult();
  result.evidence[1].evidence_id = 'E1';

  t.mock.method(globalThis, 'fetch', async () => response(result));

  await assert.rejects(
    requestRepositoryChat('Explain inventory', new AbortController().signal),
    /Invalid repository evidence/,
  );
});

test('repository failure does not fall back to general or cloud chat', async t => {
  const fetchMock = t.mock.method(
    globalThis,
    'fetch',
    async () => response({ detail: 'Repository unavailable.' }, 503),
  );

  await assert.rejects(
    requestRepositoryChat('Explain inventory', new AbortController().signal),
    /Repository unavailable/,
  );

  assert.equal(fetchMock.mock.callCount(), 1);
});

test('invalid questions never reach the backend', async t => {
  const fetchMock = t.mock.method(
    globalThis,
    'fetch',
    async () => response(validResult()),
  );

  for (const question of ['', '   ', 'a'.repeat(1001)]) {
    await assert.rejects(
      requestRepositoryChat(question, new AbortController().signal),
      /1–1000 characters/,
    );
  }

  assert.equal(fetchMock.mock.callCount(), 0);
});

test('cancelled requests never reach the backend', async t => {
  const fetchMock = t.mock.method(
    globalThis,
    'fetch',
    async () => response(validResult()),
  );

  const controller = new AbortController();
  controller.abort();

  await assert.rejects(
    requestRepositoryChat('Explain inventory', controller.signal),
    { name: 'AbortError' },
  );

  assert.equal(fetchMock.mock.callCount(), 0);
});

test('missing evidence is explicitly reported', async t => {
  t.mock.method(globalThis, 'fetch', async () =>
    response({
      ...validResult(),
      answer: 'Insufficient evidence in retrieved context.',
      evidence: [],
      cited_evidence_ids: [],
    })
  );

  const answer = await requestRepositoryChat(
    'Explain an unknown function.',
    new AbortController().signal,
  );

  assert.ok(answer.includes('Insufficient evidence'));
  assert.ok(answer.includes('No source evidence was returned.'));
});
