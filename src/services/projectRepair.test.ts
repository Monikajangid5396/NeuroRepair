import assert from 'node:assert/strict';
import { test } from 'node:test';

import { localizeBug } from './localizationApi';
import { generatePatch } from './patchApi';
import { projectRepairEndpoint } from './projectRepairEndpoint';

const PROJECT_ID = 'a'.repeat(32);

const report = {
  title: 'Incorrect discount calculation',
  description: 'Treat the discount as a percentage.',
};

test('configured repair endpoints remain unchanged', () => {

  for (const action of ['localize', 'propose-patch'] as const) {

    const request = projectRepairEndpoint(action);

    assert.equal(
      request.url,
      `/neurorepair-local-api/api/repository/${action}`
    );

    assert.equal(
      request.headers['X-NeuroRepair-Project'],
      undefined
    );
  }
});

test('localization uses exact imported project endpoint', async t => {

  t.mock.method(
    globalThis,
    'fetch',
    async (url: RequestInfo | URL, options?: RequestInit) => {

      assert.equal(
        String(url),
        `/neurorepair-local-api/api/projects/${PROJECT_ID}/localize`
      );

      assert.equal(
        new Headers(options?.headers).get('X-NeuroRepair-Project'),
        '1'
      );

      assert.deepEqual(
        JSON.parse(String(options?.body)),
        { ...report, explain: false }
      );

      return Response.json({
        files: [],
        functions: [],
        explanation: null,
        diagnosis_verified: false,
      });
    }
  );

  const result = await localizeBug(
    { ...report, explain: false },
    PROJECT_ID,
  );

  assert.equal(result.diagnosis_verified, false);
});

test('patch generation uses exact imported project endpoint', async t => {

  t.mock.method(
    globalThis,
    'fetch',
    async (url: RequestInfo | URL, options?: RequestInit) => {

      assert.equal(
        String(url),
        `/neurorepair-local-api/api/projects/${PROJECT_ID}/propose-patch`
      );

      assert.equal(
        new Headers(options?.headers).get('X-NeuroRepair-Project'),
        '1'
      );

      assert.deepEqual(
        JSON.parse(String(options?.body)),
        report
      );

      return Response.json({
        status: 'abstained',
        execution_verified: false,
      });
    }
  );

  const result = await generatePatch(
    report,
    PROJECT_ID,
  );

  assert.equal(result.execution_verified, false);
});

test('invalid and empty project identifiers never reach fetch', async t => {

  const mock = t.mock.method(globalThis, 'fetch');

  for (const id of ['', '../outside', 'invalid']) {

    await assert.rejects(
      localizeBug({ ...report, explain: false }, id),
      /Invalid project identifier/
    );

    await assert.rejects(
      generatePatch(report, id),
      /Invalid project identifier/
    );
  }

  assert.equal(mock.mock.callCount(), 0);
});

test('expired project localization never falls back', async t => {

  const mock = t.mock.method(
    globalThis,
    'fetch',
    async () => new Response('{}', { status: 404 })
  );

  await assert.rejects(
    localizeBug(
      { ...report, explain: false },
      PROJECT_ID
    ),
    /404/
  );

  assert.equal(mock.mock.callCount(), 1);
});

test('expired project patch generation never falls back', async t => {

  const mock = t.mock.method(
    globalThis,
    'fetch',
    async () => new Response('{}', { status: 404 })
  );

  await assert.rejects(
    generatePatch(report, PROJECT_ID),
    /404/
  );

  assert.equal(mock.mock.callCount(), 1);
});

test('project repair requests never target cloud services', () => {

  for (const action of ['localize', 'propose-patch'] as const) {

    const request = projectRepairEndpoint(
      action,
      PROJECT_ID
    );

    assert.ok(
      request.url.startsWith('/neurorepair-local-api/')
    );

    assert.equal(
      request.headers['X-NeuroRepair-Cloud'],
      undefined
    );
  }
});
