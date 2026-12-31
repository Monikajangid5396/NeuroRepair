import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  runProjectAdaptiveRepair,
  type AdaptiveRepairResult,
} from './adaptiveRepairApi';

import { projectRepairEndpoint } from './projectRepairEndpoint';

const REPOSITORY_ID = 'a'.repeat(32);
const PROPOSAL_ID = 'b'.repeat(32);
const SOURCE_SHA = 'c'.repeat(64);
const PATH = 'shared.py';

const CASES = [
  { args: [200, 20], expected: 160 },
  { args: [500, 10], expected: 450 },
];

const baseline = [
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
];

function result(): AdaptiveRepairResult {

  return {
    repository_id: REPOSITORY_ID,
    proposal_id: PROPOSAL_ID,
    relative_path: PATH,
    source_sha256: SOURCE_SHA,
    target_function: 'discount',
    status: 'behavior_passed',
    reason: 'Behavioral checks passed.',
    refinement_requests: 1,
    symbolic_requests: 0,
    behavior_checks_passed: true,
    execution_verified: false,
    applied: false,
    cases: structuredClone(CASES),
    attempts: [
      {
        attempt: 1,
        origin: 'initial',
        relative_path: PATH,
        source_sha256: SOURCE_SHA,
        diff: 'Initial candidate diff',
        changed_lines: 2,
        syntax_valid: true,
        verification: {
          status: 'failed',
          reason: 'Candidate failed.',
          behavior_checks_passed: false,
          execution_verified: false,
          baseline: structuredClone(baseline),
          patched: [
            {
              passed: false,
              actual: 180,
              reason: 'incorrect_value',
            },
            {
              passed: false,
              actual: 475,
              reason: 'incorrect_value',
            },
          ],
        },
      },
      {
        attempt: 2,
        origin: 'neural',
        relative_path: PATH,
        source_sha256: SOURCE_SHA,
        diff: 'Refined candidate diff',
        changed_lines: 2,
        syntax_valid: true,
        verification: {
          status: 'behavior_passed',
          reason: 'Candidate passed.',
          behavior_checks_passed: true,
          execution_verified: false,
          baseline: structuredClone(baseline),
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
        },
      },
    ],
  };
}

function run(confirmed = true) {

  return runProjectAdaptiveRepair(
    REPOSITORY_ID,
    PROPOSAL_ID,
    SOURCE_SHA,
    PATH,
    CASES,
    confirmed,
  );
}

test('adaptive requests require a registered project', () => {

  assert.throws(() =>
    projectRepairEndpoint('adaptive-repair')
  );
});

test('exact local adaptive endpoint and request', async t => {

  const fetchMock = t.mock.method(
    globalThis,
    'fetch',
    async (
      url: string | URL | Request,
      options?: RequestInit,
    ) => {

      assert.ok(options);
      assert.ok(typeof options.body === 'string');

      assert.equal(
        url,
        `/neurorepair-local-api/api/projects/${REPOSITORY_ID}/adaptive-repair`,
      );

      assert.equal(
        new Headers(options.headers).get('X-NeuroRepair-Project'),
        '1',
      );

      assert.deepEqual(
        JSON.parse(options.body),
        {
          proposal_id: PROPOSAL_ID,
          confirmed: true,
          cases: CASES,
        },
      );

      return Response.json(result());
    },
  );

  const response = await run();

  assert.equal(response.status, 'behavior_passed');
  assert.equal(response.attempts.length, 2);
  assert.equal(fetchMock.mock.callCount(), 1);
});

test('confirmation required before contacting server', async t => {

  const fetchMock = t.mock.method(
    globalThis,
    'fetch',
    async () => Response.json(result()),
  );

  await assert.rejects(
    () => run(false),
    /confirm/,
  );

  assert.equal(fetchMock.mock.callCount(), 0);
});

test('mismatched project rejected', async t => {

  const data = result();

  data.repository_id = 'd'.repeat(32);

  t.mock.method(
    globalThis,
    'fetch',
    async () => Response.json(data),
  );

  await assert.rejects(() => run(), /Invalid adaptive/);
});

test('changed expected output rejected', async t => {

  const data = result();

  data.cases[0].expected = 999;

  t.mock.method(
    globalThis,
    'fetch',
    async () => Response.json(data),
  );

  await assert.rejects(() => run(), /Invalid adaptive/);
});

test('cross-source candidate rejected', async t => {

  const data = result();

  data.attempts[1].source_sha256 = 'd'.repeat(64);

  t.mock.method(
    globalThis,
    'fetch',
    async () => Response.json(data),
  );

  await assert.rejects(() => run(), /Invalid adaptive/);
});

test('false execution verification rejected', async t => {

  const data = {
    ...result(),
    execution_verified: true,
  };

  t.mock.method(
    globalThis,
    'fetch',
    async () => Response.json(data),
  );

  await assert.rejects(() => run(), /Invalid adaptive/);
});

test('automatic application claim rejected', async t => {

  const data = {
    ...result(),
    applied: true,
  };

  t.mock.method(
    globalThis,
    'fetch',
    async () => Response.json(data),
  );

  await assert.rejects(() => run(), /Invalid adaptive/);
});

test('false numeric success rejected', async t => {

  const data = result();

  data.attempts[1].verification.patched[0].actual =
    999;

  t.mock.method(
    globalThis,
    'fetch',
    async () => Response.json(data),
  );

  await assert.rejects(() => run(), /Invalid adaptive/);
});

test('excess refinement requests rejected', async t => {

  const data = result();

  data.refinement_requests = 3;

  t.mock.method(
    globalThis,
    'fetch',
    async () => Response.json(data),
  );

  await assert.rejects(() => run(), /Invalid adaptive/);
});

test('duplicate attempt diff rejected', async t => {

  const data = result();

  data.attempts[1].diff = data.attempts[0].diff;

  t.mock.method(
    globalThis,
    'fetch',
    async () => Response.json(data),
  );

  await assert.rejects(() => run(), /Invalid adaptive/);
});

test('conflict never falls back to another endpoint', async t => {

  const fetchMock = t.mock.method(
    globalThis,
    'fetch',
    async () => Response.json(
      { detail: 'Proposal already used.' },
      { status: 409 },
    ),
  );

  await assert.rejects(() => run(), /already used/);

  assert.equal(fetchMock.mock.callCount(), 1);
});


test('symbolic success after duplicate neural candidate', async t => {

  const data = result();

  data.symbolic_requests = 1;
  data.attempts[1].origin = 'symbolic';

  t.mock.method(
    globalThis,
    'fetch',
    async () => Response.json(data),
  );

  const value = await run();

  assert.equal(value.status, 'behavior_passed');
  assert.equal(value.attempts.length, 2);
  assert.equal(value.attempts[1].origin, 'symbolic');
});

test('three checked hybrid candidates accepted', async t => {

  const data = result();

  data.symbolic_requests = 1;

  const intermediate = structuredClone(data.attempts[0]);

  intermediate.attempt = 2;
  intermediate.origin = 'neural';
  intermediate.diff = 'Different neural candidate';

  data.attempts[1].attempt = 3;
  data.attempts[1].origin = 'symbolic';

  data.attempts.splice(1, 0, intermediate);

  t.mock.method(
    globalThis,
    'fetch',
    async () => Response.json(data),
  );

  const value = await run();

  assert.equal(value.attempts.length, 3);
});

test('symbolic attempt without request rejected', async t => {

  const data = result();

  data.attempts[1].origin = 'symbolic';

  t.mock.method(
    globalThis,
    'fetch',
    async () => Response.json(data),
  );

  await assert.rejects(() => run(), /Invalid adaptive/);
});

test('excess symbolic requests rejected', async t => {

  const data = result();

  data.symbolic_requests = 2;

  t.mock.method(
    globalThis,
    'fetch',
    async () => Response.json(data),
  );

  await assert.rejects(() => run(), /Invalid adaptive/);
});

test('unaccounted symbolic success rejected', async t => {

  const data = result();

  data.symbolic_requests = 1;

  t.mock.method(
    globalThis,
    'fetch',
    async () => Response.json(data),
  );

  await assert.rejects(() => run(), /Invalid adaptive/);
});

test('symbolic abstention after neural duplicate accepted', async t => {

  const data = result();

  data.symbolic_requests = 1;
  data.status = 'candidate_rejected';
  data.behavior_checks_passed = false;
  data.attempts = [data.attempts[0]];

  t.mock.method(
    globalThis,
    'fetch',
    async () => Response.json(data),
  );

  const value = await run();

  assert.equal(value.status, 'candidate_rejected');
  assert.equal(value.attempts.length, 1);
});

test('forged initial candidate origin rejected', async t => {

  const data = result();

  data.attempts[0].origin = 'symbolic';

  t.mock.method(
    globalThis,
    'fetch',
    async () => Response.json(data),
  );

  await assert.rejects(() => run(), /Invalid adaptive/);
});
