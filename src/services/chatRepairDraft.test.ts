import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ChatMessage } from '../types/domain';

import { buildChatRepairDraft } from './chatRepairDraft';
import { requestRepositoryChatResult } from './repositoryChat';

const PROJECT_A = 'a'.repeat(32);
const PROJECT_B = 'b'.repeat(32);

const user: ChatMessage = {
  id: 'user-a',
  role: 'user',
  chatMode: 'repository',
  repositoryId: PROJECT_A,
  repositoryName: 'Inventory',
  content: 'Fix the discount function in pricing.py.',
  createdAt: '2026-12-30T00:00:00Z',
};

const assistant: ChatMessage = {
  ...user,
  id: 'assistant-a',
  role: 'assistant',
  model: 'Local repository analysis',
  replyToMessageId: user.id,
  repositoryEvidenceCited: true,
  content: 'Incorrect percentage calculation. [E1]',
};

test('repair preserves original project and question', () => {

  assert.deepEqual(
    buildChatRepairDraft(
      [user, assistant],
      assistant.id,
    ),
    {
      repositoryId: PROJECT_A,
      repositoryName: 'Inventory',
      prompt: user.content,
    }
  );
});

test('later questions from other projects never replace repair context', () => {

  const other: ChatMessage = {
    ...user,
    id: 'user-b',
    repositoryId: PROJECT_B,
    content: 'Fix a completely different function.',
  };

  const result = buildChatRepairDraft(
    [user, assistant, other],
    assistant.id,
  );

  assert.equal(result?.repositoryId, PROJECT_A);
  assert.equal(result?.prompt, user.content);
});

test('cross-project message linkage rejected', () => {

  assert.equal(
    buildChatRepairDraft(
      [
        { ...user, repositoryId: PROJECT_B },
        assistant,
      ],
      assistant.id,
    ),
    null,
  );
});

test('general and cloud assistant messages rejected', () => {

  for (const model of ['Groq Cloud AI', 'Local repository analysis']) {

    assert.equal(
      buildChatRepairDraft(
        [
          user,
          {
            ...assistant,
            model,
            chatMode: 'general',
          },
        ],
        assistant.id,
      ),
      null,
    );
  }
});

test('uncited and unsuccessful responses rejected', () => {

  for (const candidate of [
    { ...assistant, repositoryEvidenceCited: false },
    { ...assistant, content: '' },
    { ...assistant, error: 'Request failed' },
  ]) {

    assert.equal(
      buildChatRepairDraft(
        [user, candidate],
        candidate.id,
      ),
      null,
    );
  }
});

test('missing linked message never falls back', () => {

  assert.equal(
    buildChatRepairDraft(
      [
        user,
        {
          ...assistant,
          replyToMessageId: 'missing',
        },
      ],
      assistant.id,
    ),
    null,
  );
});

test('legacy messages without verified metadata rejected', () => {

  assert.equal(
    buildChatRepairDraft(
      [
        user,
        {
          ...assistant,
          repositoryEvidenceCited: undefined,
          replyToMessageId: undefined,
        },
      ],
      assistant.id,
    ),
    null,
  );
});

test('invalid and missing project identifiers rejected', () => {

  for (const repositoryId of ['invalid', undefined]) {

    assert.equal(
      buildChatRepairDraft(
        [
          { ...user, repositoryId },
          { ...assistant, repositoryId },
        ],
        assistant.id,
      ),
      null,
    );
  }
});

test('ambiguous message identifiers rejected', () => {

  assert.equal(
    buildChatRepairDraft(
      [user, { ...user }, assistant],
      assistant.id,
    ),
    null,
  );
});

test('validated citations enable repair metadata', async t => {

  t.mock.method(globalThis, 'fetch', async () => {

    return new Response(JSON.stringify({
      answer: 'Incorrect discount calculation. [E1]',
      evidence: [{
        evidence_id: 'E1',
        relative_path: 'pricing.py',
        start_line: 1,
        end_line: 2,
        reason: 'symbol',
      }],
      cited_evidence_ids: ['E1'],
      context_bytes: 120,
      selected_context_budget: 2400,
      metrics: null,
    }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  });

  const result = await requestRepositoryChatResult(
    user.content,
    new AbortController().signal,
    PROJECT_A,
  );

  assert.equal(result.hasCitedEvidence, true);
});

test('retrieved but uncited evidence cannot enable repair', async t => {

  t.mock.method(globalThis, 'fetch', async () => {

    return new Response(JSON.stringify({
      answer: 'Insufficient evidence.',
      evidence: [{
        evidence_id: 'E1',
        relative_path: 'pricing.py',
        start_line: 1,
        end_line: 2,
        reason: 'symbol',
      }],
      cited_evidence_ids: [],
      context_bytes: 120,
      selected_context_budget: 2400,
      metrics: null,
    }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  });

  const result = await requestRepositoryChatResult(
    user.content,
    new AbortController().signal,
    PROJECT_A,
  );

  assert.equal(result.hasCitedEvidence, false);
});
