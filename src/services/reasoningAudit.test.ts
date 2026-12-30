import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  parseNumericClaimChecks,
} from './reasoningAudit';

import {
  requestRepositoryChatResult,
} from './repositoryChat';

import {
  localizeBug,
} from './localizationApi';

const PROJECT_ID = 'a'.repeat(32);

const cited = new Set(['E1']);

const supported = {
  claim: 'discount(200,20) = 180',
  evidence_id: 'E1',
  scope: 'original_source',
  status: 'supported',
  reason: 'numeric_match',
  claimed_value: 180,
  actual: 180,
};

const contradicted = {
  ...supported,
  claim: 'discount(200,20) = 160',
  status: 'contradicted',
  reason: 'numeric_mismatch',
  claimed_value: 160,
  actual: 180,
};

const evidence = [{
  evidence_id: 'E1',
  relative_path: 'shared.py',
  start_line: 1,
  end_line: 2,
  reason: 'symbol',
}];

test('absent audit is not declared verified', () => {
  assert.equal(
    parseNumericClaimChecks(undefined, cited),
    undefined,
  );
});

test('empty audit contains no verified claims', () => {
  assert.deepEqual(
    parseNumericClaimChecks([], cited),
    [],
  );
});

test('supported numeric claim is preserved', () => {
  assert.deepEqual(
    parseNumericClaimChecks([supported], cited),
    [supported],
  );
});

test('contradicted claim preserves actual result', () => {
  assert.deepEqual(
    parseNumericClaimChecks([contradicted], cited),
    [contradicted],
  );
});

test('arithmetic scope remains distinct', () => {
  const claim = {
    ...supported,
    claim: '2 + 3 = 5',
    scope: 'arithmetic',
    claimed_value: 5,
    actual: 5,
  };

  assert.deepEqual(
    parseNumericClaimChecks([claim], cited),
    [claim],
  );
});

test('unknown evidence reference rejected', () => {
  assert.throws(() =>
    parseNumericClaimChecks([
      {...supported, evidence_id: 'E99'},
    ], cited),
  );
});

test('uncited evidence cannot verify a claim', () => {
  assert.throws(() =>
    parseNumericClaimChecks(
      [supported],
      new Set<string>(),
    ),
  );
});

test('invalid status rejected', () => {
  assert.throws(() =>
    parseNumericClaimChecks([
      {...supported, status: 'execution_verified'},
    ], cited),
  );
});

test('false supported result rejected', () => {
  assert.throws(() =>
    parseNumericClaimChecks([
      {...supported, actual: 160},
    ], cited),
  );
});

test('false contradiction rejected', () => {
  assert.throws(() =>
    parseNumericClaimChecks([
      {...contradicted, actual: 160},
    ], cited),
  );
});

test('duplicate numeric claims rejected', () => {
  assert.throws(() =>
    parseNumericClaimChecks([
      supported,
      supported,
    ], cited),
  );
});

test('nonfinite numeric values rejected', () => {
  for (const actual of [NaN, Infinity, -Infinity]) {
    assert.throws(() =>
      parseNumericClaimChecks([
        {...supported, actual},
      ], cited),
    );
  }
});

test('oversized numeric value rejected', () => {
  assert.throws(() =>
    parseNumericClaimChecks([{
      ...supported,
      claimed_value: 1e15,
      actual: 1e15,
    }], cited),
  );
});

test('boolean numeric value rejected', () => {
  assert.throws(() =>
    parseNumericClaimChecks([
      {...supported, actual: true},
    ], cited),
  );
});

test('oversized audit batch rejected', () => {
  const claims = Array.from(
    {length: 17},
    (_, i) => ({
      ...supported,
      claim: `${i} + 1 = ${i + 1}`,
      scope: 'arithmetic',
      claimed_value: i + 1,
      actual: i + 1,
    }),
  );

  assert.throws(() =>
    parseNumericClaimChecks(claims, cited),
  );
});

test('unknown scope cannot support a claim', () => {
  assert.throws(() =>
    parseNumericClaimChecks([
      {...supported, scope: 'unknown'},
    ], cited),
  );
});

test('repository chat preserves contradiction metadata', async t => {
  const fetchMock = t.mock.method(
    globalThis,
    'fetch',
    async () => new Response(
      JSON.stringify({
        answer: 'Numeric claim: discount(200,20) = 160 [E1]',
        evidence,
        cited_evidence_ids: ['E1'],
        context_bytes: 57,
        selected_context_budget: 4096,
        metrics: null,
        numeric_claim_checks: [contradicted],
      }),
      {
        status: 200,
        headers: {'Content-Type': 'application/json'},
      },
    ),
  );

  const result = await requestRepositoryChatResult(
    'Calculate discount(200,20).',
    new AbortController().signal,
    PROJECT_ID,
  );

  assert.equal(result.hasCitedEvidence, true);

  assert.deepEqual(
    result.numericClaimChecks,
    [contradicted],
  );

  assert.equal(
    fetchMock.mock.calls.length,
    1,
  );

  assert.equal(
    fetchMock.mock.calls[0].arguments[0],
    `/neurorepair-local-api/api/projects/${PROJECT_ID}/analyze`,
  );
});

test('repository chat rejects invalid reasoning evidence', async t => {
  t.mock.method(
    globalThis,
    'fetch',
    async () => new Response(
      JSON.stringify({
        answer: 'Numeric claim: discount(200,20) = 180 [E1]',
        evidence,
        cited_evidence_ids: ['E1'],
        numeric_claim_checks: [
          {...supported, evidence_id: 'E99'},
        ],
      }),
      {
        status: 200,
        headers: {'Content-Type': 'application/json'},
      },
    ),
  );

  await assert.rejects(() =>
    requestRepositoryChatResult(
      'Check discount.',
      new AbortController().signal,
      PROJECT_ID,
    ),
  );
});

test('localization rejects invalid reasoning metadata', async t => {
  t.mock.method(
    globalThis,
    'fetch',
    async () => new Response(
      JSON.stringify({
        files: [],
        functions: [],
        diagnosis_verified: false,
        explanation: {
          answer: 'Numeric claim: discount(200,20) = 180 [E1]',
          evidence,
          cited_evidence_ids: ['E1'],
          context_bytes: 57,
          numeric_claim_checks: [
            {...supported, actual: 160},
          ],
        },
      }),
      {
        status: 200,
        headers: {'Content-Type': 'application/json'},
      },
    ),
  );

  await assert.rejects(() =>
    localizeBug({
      title: 'Incorrect discount',
      description: 'Check percentage calculation.',
      explain: true,
    }, PROJECT_ID),
  );
});
