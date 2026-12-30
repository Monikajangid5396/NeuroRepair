import assert from 'node:assert/strict';
import { test } from 'node:test';

import { getProjectStorage } from './projectApi';

test('persistent storage reported by local server', async t => {

  t.mock.method(
    globalThis,
    'fetch',
    async (
      url: RequestInfo | URL,
      options?: RequestInit,
    ) => {

      assert.equal(
        String(url),
        '/neurorepair-local-api/api/projects/storage'
      );

      assert.equal(options?.cache, 'no-store');

      return Response.json({
        storage_mode: 'persistent',
        execution_enabled: false,
      });
    }
  );

  assert.equal(
    await getProjectStorage(),
    'persistent'
  );
});

test('temporary storage reported by local server', async t => {

  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      storage_mode: 'temporary',
      execution_enabled: false,
    })
  );

  assert.equal(
    await getProjectStorage(),
    'temporary'
  );
});

test('invalid storage mode is rejected', async t => {

  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      storage_mode: 'unknown',
      execution_enabled: false,
    })
  );

  await assert.rejects(
    getProjectStorage(),
    /Invalid project storage status/
  );
});

test('unexpected execution capability is rejected', async t => {

  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      storage_mode: 'persistent',
      execution_enabled: true,
    })
  );

  await assert.rejects(
    getProjectStorage(),
    /Invalid project storage status/
  );
});

test('storage service failure never guesses storage mode', async t => {

  t.mock.method(globalThis, 'fetch', async () =>
    Response.json(
      { detail: 'Storage unavailable.' },
      { status: 503 }
    )
  );

  await assert.rejects(
    getProjectStorage(),
    /Storage unavailable/
  );
});
