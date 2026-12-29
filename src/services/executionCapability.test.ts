import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getExecutionCapability,
} from './verifiedRepairApi';

test('execution enabled by server', async t => {

  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ executionEnabled: true })
  );

  assert.equal(await getExecutionCapability(), true);

});

test('execution disabled by server', async t => {

  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ executionEnabled: false })
  );

  assert.equal(await getExecutionCapability(), false);

});

test('unavailable server is rejected', async t => {

  t.mock.method(globalThis, 'fetch', async () =>
    new Response(null, { status: 503 })
  );

  await assert.rejects(getExecutionCapability());

});

test('malformed capability is rejected', async t => {

  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ executionEnabled: 'true' })
  );

  await assert.rejects(getExecutionCapability());

});
