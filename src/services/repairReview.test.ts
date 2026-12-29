import { test } from 'node:test';

import { strict as assert } from 'node:assert';

import {
  createRepairReview,
  getApprovedPatch,
} from './repairReview';

import type {
  VerifiedRepairResult,
  TestExecution,
} from './verifiedRepairApi';


function sample(): VerifiedRepairResult {

  const baseline: TestExecution = {

    status: 'completed',

    tests_run: 5,

    test_id_hash: 'a'.repeat(64),

    failures: 0,

    errors: 1,

    skipped: 0,

    expected_failures: 0,

    unexpected_successes: 0,

  };

  return {

    status: 'verified',

    reason: 'Verified',

    execution_verified: true,

    applied: false,

    proposal: {

      status: 'proposed',

      relative_path: 'calculator.py',

      diff: '--- a/calculator.py\n+++ b/calculator.py\n',

      changed_lines: 2,

      syntax_valid: true,

      source_sha256: 'b'.repeat(64),

    },

    verification: {

      status: 'verified',

      reason: 'Same test suite passed.',

      execution_verified: true,

      baseline,

      patched: {

        ...baseline,

        errors: 0,

      },

    },

  };

}


test('verified candidate can be approved', () => {

  const result = sample();

  const review = createRepairReview(
    result,
    'approved',
    'Reviewed candidate',
  );

  assert.equal(
    review.decision,
    'approved',
  );

  assert.equal(
    review.applied,
    false,
  );

  assert.equal(
    getApprovedPatch(review),
    result.proposal.diff,
  );

});


test('rejected candidate cannot be exported as approved patch', () => {

  const review = createRepairReview(
    sample(),
    'rejected',
  );

  assert.throws(
    () => getApprovedPatch(review)
  );

});


test('unverified candidate cannot be approved', () => {

  const result = sample();

  result.execution_verified = false;

  assert.throws(
    () => createRepairReview(
      result,
      'approved',
    )
  );

});


test('mismatched test suite cannot be approved', () => {

  const result = sample();

  result.verification!.patched!.test_id_hash =
    'different';

  assert.throws(
    () => createRepairReview(
      result,
      'approved',
    )
  );

});


test('source fingerprint required', () => {

  const result = sample();

  result.proposal.source_sha256 = null;

  assert.throws(
    () => createRepairReview(
      result,
      'approved',
    )
  );

});


test('failed patched execution cannot be approved', () => {

  const result = sample();

  result.verification!.patched!.errors = 1;

  assert.throws(
    () => createRepairReview(
      result,
      'approved',
    )
  );

});
