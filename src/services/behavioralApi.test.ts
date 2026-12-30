import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  parseBehaviorCases,
  verifyProjectBehavior,
} from './behavioralApi';

const PROJECT = 'a'.repeat(32);
const PROPOSAL = 'b'.repeat(32);
const SHA = 'c'.repeat(64);
const PATH = 'src/pricing.py';

const cases = [
  { args: [200, 20], expected: 160 },
  { args: [500, 10], expected: 450 },
];

function result() {

  return {
    status: 'behavior_passed',
    reason: 'Candidate passed supplied cases.',
    behavior_checks_passed: true,
    execution_verified: false,
    repository_id: PROJECT,
    proposal_id: PROPOSAL,
    source_sha256: SHA,
    relative_path: PATH,
    baseline: [
      {
        passed: false,
        actual: 180,
        reason: 'incorrect_value',
      },
      {
        passed: false,
        actual: 490,
        reason: 'incorrect_value',
      },
    ],
    patched: [
      {
        passed: true,
        actual: 160,
        reason: 'matched',
      },
      {
        passed: true,
        actual: 450,
        reason: 'matched',
      },
    ],
  };
}

function verify() {
  return verifyProjectBehavior(
    PROJECT,
    PROPOSAL,
    SHA,
    PATH,
    cases,
  );
}

test('accepts numeric behavioral inputs', () => {

  assert.deepEqual(
    parseBehaviorCases([
      { args: '200, 20', expected: '160' },
      { args: '500, 10', expected: '450' },
    ]),
    cases
  );
});

test('rejects invalid numeric input', () => {

  assert.throws(() =>
    parseBehaviorCases([
      { args: '200, ', expected: '160' },
      { args: '500, 10', expected: '450' },
    ])
  );
});

test('rejects nonfinite and oversized numeric values', () => {

  for (const value of ['Infinity', 'NaN', '1e20']) {

    assert.throws(() =>
      parseBehaviorCases([
        { args: `${value}, 20`, expected: '160' },
        { args: '500, 10', expected: '450' },
      ])
    );
  }
});

test('duplicate test arguments rejected', () => {

  assert.throws(() =>
    parseBehaviorCases([
      { args: '200, 20', expected: '160' },
      { args: '200, 20', expected: '160' },
    ])
  );
});

test('uses exact project and proposal with local authorization', async t => {

  const mock = t.mock.method(
    globalThis,
    'fetch',
    async (url: RequestInfo | URL, options?: RequestInit) => {

      assert.equal(
        String(url),
        `/neurorepair-local-api/api/projects/${PROJECT}/verify-behavior`
      );

      assert.equal(
        new Headers(options?.headers).get('X-NeuroRepair-Project'),
        '1'
      );

      assert.deepEqual(
        JSON.parse(String(options?.body)),
        {
          proposal_id: PROPOSAL,
          cases,
        }
      );

      return Response.json(result());
    }
  );

  const verified = await verify();

  assert.equal(verified.behavior_checks_passed, true);
  assert.equal(verified.execution_verified, false);
  assert.equal(mock.mock.callCount(), 1);
});

test('rejects mismatched proposal and source fingerprints', async t => {

  const mock = t.mock.method(
    globalThis,
    'fetch',
    async () => Response.json({
      ...result(),
      proposal_id: 'd'.repeat(32),
    })
  );

  await assert.rejects(verify());

  mock.mock.mockImplementation(
    async () => Response.json({
      ...result(),
      source_sha256: 'e'.repeat(64),
    })
  );

  await assert.rejects(verify());
});

test('rejects execution verified claims', async t => {

  t.mock.method(
    globalThis,
    'fetch',
    async () => Response.json({
      ...result(),
      execution_verified: true,
    })
  );

  await assert.rejects(verify());
});

test('rejects inconsistent positive behavioral result', async t => {

  const response = result();

  response.patched[0].passed = false;

  t.mock.method(
    globalThis,
    'fetch',
    async () => Response.json(response)
  );

  await assert.rejects(verify());
});

test('expired proposal never falls back to another endpoint', async t => {

  const mock = t.mock.method(
    globalThis,
    'fetch',
    async () => new Response('{}', {
      status: 404,
    })
  );

  await assert.rejects(verify(), /404/);

  assert.equal(mock.mock.callCount(), 1);
});

test('invalid proposal id never reaches backend', async t => {

  const mock = t.mock.method(globalThis, 'fetch');

  await assert.rejects(
    verifyProjectBehavior(
      PROJECT,
      'invalid',
      SHA,
      PATH,
      cases,
    )
  );

  assert.equal(mock.mock.callCount(), 0);
});
