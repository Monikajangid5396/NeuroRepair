import test from 'node:test';
import assert from 'node:assert/strict';
import { bugReportSchema, loginSchema, projectSchema, registerSchema } from './forms';

test('loginSchema validates email format and minimum password length', () => {
  const bad = loginSchema.safeParse({ email: 'not-an-email', password: '123' });
  assert.equal(bad.success, false);

  const ok = loginSchema.safeParse({ email: 'dev@acme.io', password: 'password123' });
  assert.equal(ok.success, true);
});

test('registerSchema rejects mismatched passwords and unchecked terms', () => {
  const mismatch = registerSchema.safeParse({
    fullName: 'Test Engineer',
    email: 'dev@acme.io',
    password: 'password123',
    confirmPassword: 'different123',
    acceptTerms: true,
  });
  assert.equal(mismatch.success, false);

  const noTerms = registerSchema.safeParse({
    fullName: 'Test Engineer',
    email: 'dev@acme.io',
    password: 'password123',
    confirmPassword: 'password123',
    acceptTerms: false,
  });
  assert.equal(noTerms.success, false);
});

test('bugReportSchema enforces required technical defect fields', () => {
  const invalid = bugReportSchema.safeParse({
    repositoryId: '',
    branch: '',
    title: 'Hi',
    description: 'short',
    errorMessage: '',
    expectedBehavior: '',
    actualBehavior: '',
    reproductionSteps: '',
  });
  assert.equal(invalid.success, false);

  const valid = bugReportSchema.safeParse({
    repositoryId: 'repo-auth-core',
    branch: 'main',
    title: 'Null pointer in token refresh',
    description: 'Concurrent token refresh requests throw a null dereference error.',
    errorMessage: "TypeError: Cannot read properties of null (reading 'userId')",
    expectedBehavior: 'Returns 401 structured error.',
    actualBehavior: 'Returns 500 unhandled exception.',
    reproductionSteps: 'Refresh in two tabs simultaneously.',
  });
  assert.equal(valid.success, true);
});

test('projectSchema enforces name and description length', () => {
  assert.equal(
    projectSchema.safeParse({ name: 'A', description: 'Too short', repositoryName: 'org/repo', owner: 'Dev' }).success,
    false,
  );
  assert.equal(
    projectSchema.safeParse({
      name: 'Auth Hardening',
      description: 'Reliability improvements for JWT rotation service.',
      repositoryName: 'acme/auth-gateway',
      owner: 'Arjun Verma',
    }).success,
    true,
  );
});
