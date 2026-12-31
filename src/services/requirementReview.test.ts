import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  parseRequirementReview,
  reviewedCaseInputs,
} from './requirementReview';

import {
  generatePatch,
} from './patchApi';

import type {
  RequirementReview,
} from './requirementReview';

const PROJECT_ID = 'a'.repeat(32);
const PROPOSAL_ID = 'b'.repeat(32);
const SHA256 = 'c'.repeat(64);

const binding = {
  repositoryId: PROJECT_ID,
  proposalId: PROPOSAL_ID,
  sourceSha256: SHA256,
  relativePath: 'shared.py',
};

const review: RequirementReview = {
  repository_id: PROJECT_ID,
  proposal_id: PROPOSAL_ID,
  source_sha256: SHA256,
  relative_path: 'shared.py',
  target_function: 'discount',
  status: 'review_required',
  requires_human_review: true,
  cases: [
    {
      function_name: 'discount',
      args: [200, 20],
      expected: 160,
      source_line: 2,
    },
    {
      function_name: 'discount',
      args: [500, 10],
      expected: 450,
      source_line: 3,
    },
  ],
  issues: [],
};

test('valid requirement review preserved', () => {

  assert.deepEqual(
    parseRequirementReview(review, binding),
    review,
  );
});

test('legacy proposal without requirements supported', () => {

  assert.equal(
    parseRequirementReview(undefined, binding),
    undefined,
  );
});

test('different repository identifier rejected', () => {

  assert.throws(() =>
    parseRequirementReview({
      ...review,
      repository_id: 'd'.repeat(32),
    }, binding),
  );
});

test('different proposal identifier rejected', () => {

  assert.throws(() =>
    parseRequirementReview({
      ...review,
      proposal_id: 'd'.repeat(32),
    }, binding),
  );
});

test('different source fingerprint rejected', () => {

  assert.throws(() =>
    parseRequirementReview({
      ...review,
      source_sha256: 'd'.repeat(64),
    }, binding),
  );
});

test('different target file rejected', () => {

  assert.throws(() =>
    parseRequirementReview({
      ...review,
      relative_path: 'other.py',
    }, binding),
  );
});

test('review cannot bypass human confirmation', () => {

  assert.throws(() =>
    parseRequirementReview({
      ...review,
      requires_human_review: false,
    }, binding),
  );

  assert.throws(() =>
    reviewedCaseInputs(review, false),
  );
});

test('different function name rejected', () => {

  assert.throws(() =>
    parseRequirementReview({
      ...review,
      cases: [{
        ...review.cases[0],
        function_name: 'calculate',
      }],
    }, binding),
  );
});

test('invalid expected outputs rejected', () => {

  for (const expected of [
    true,
    NaN,
    Infinity,
    1e15,
    '160',
  ]) {

    assert.throws(() =>
      parseRequirementReview({
        ...review,
        cases: [{
          ...review.cases[0],
          expected,
        }],
      }, binding),
    );
  }
});

test('duplicate extracted arguments rejected', () => {

  assert.throws(() =>
    parseRequirementReview({
      ...review,
      cases: [
        review.cases[0],
        review.cases[0],
      ],
    }, binding),
  );
});

test('inconsistent argument counts rejected', () => {

  assert.throws(() =>
    parseRequirementReview({
      ...review,
      cases: [
        review.cases[0],
        {
          ...review.cases[1],
          args: [500],
        },
      ],
    }, binding),
  );
});

test('conflicting requirements cannot contain usable cases', () => {

  assert.throws(() =>
    parseRequirementReview({
      ...review,
      status: 'conflicting_requirements',
    }, binding),
  );
});

test('confirmed cases preserve independent expected outputs', () => {

  assert.deepEqual(
    reviewedCaseInputs(review, true),
    [
      {args: '200, 20', expected: '160'},
      {args: '500, 10', expected: '450'},
    ],
  );
});

test('single requirement requires an additional manual case', () => {

  const rows = reviewedCaseInputs({
    ...review,
    cases: [review.cases[0]],
  }, true);

  assert.deepEqual(rows, [
    {args: '200, 20', expected: '160'},
    {args: '', expected: ''},
  ]);
});

test('patch client validates proposal-bound review metadata', async t => {

  t.mock.method(
    globalThis,
    'fetch',
    async () => new Response(
      JSON.stringify({
        status: 'proposed',
        reason: 'Static patch checks passed.',
        proposal_id: PROPOSAL_ID,
        relative_path: 'shared.py',
        source_sha256: SHA256,
        syntax_valid: true,
        execution_verified: false,
        requirement_review: review,
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
        },
      },
    ),
  );

  const result = await generatePatch({
    title: 'Incorrect discount',
    description:
      'discount(200,20) should return 160\n' +
      'discount(500,10) should return 450',
  }, PROJECT_ID);

  assert.deepEqual(
    result.requirement_review,
    review,
  );
});

test('patch client rejects cross-project requirement metadata', async t => {

  t.mock.method(
    globalThis,
    'fetch',
    async () => new Response(
      JSON.stringify({
        status: 'proposed',
        reason: 'Static patch checks passed.',
        proposal_id: PROPOSAL_ID,
        relative_path: 'shared.py',
        source_sha256: SHA256,
        syntax_valid: true,
        execution_verified: false,
        requirement_review: {
          ...review,
          repository_id: 'd'.repeat(32),
        },
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
        },
      },
    ),
  );

  await assert.rejects(() =>
    generatePatch({
      title: 'Incorrect discount',
      description:
        'discount(200,20) should return 160',
    }, PROJECT_ID),
  );
});
