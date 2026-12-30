import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  selectProjectArchive,
  registerArchive,
} from './projectApi';

test('accepts local ZIP selection', () => {

  const selected = selectProjectArchive(
    new File(['test'], 'inventory.zip')
  );

  assert.equal(selected.name, 'inventory');
});

test('rejects non-ZIP file', () => {

  assert.throws(() =>
    selectProjectArchive(
      new File(['test'], 'inventory.txt')
    )
  );
});

test('rejects empty ZIP file', () => {

  assert.throws(() =>
    selectProjectArchive(
      new File([], 'empty.zip')
    )
  );
});

test('rejects oversized ZIP file', () => {

  assert.throws(() =>
    selectProjectArchive(
      new File(
        [new Uint8Array(2 * 1024 * 1024 + 1)],
        'large.zip',
      )
    )
  );
});

test('uploads exact archive bytes only to local registry', async t => {

  const bytes = new Uint8Array([
    80, 75, 3, 4, 0, 128, 255,
  ]);

  const selected = selectProjectArchive(
    new File([bytes], 'demo.zip')
  );

  t.mock.method(
    globalThis,
    'fetch',
    async (
      url: RequestInfo | URL,
      options?: RequestInit,
    ) => {

      assert.equal(
        url,
        '/neurorepair-local-api/api/projects/register-zip',
      );

      const body = JSON.parse(String(options?.body));

      assert.equal(body.name, 'demo');

      assert.deepEqual(
        Buffer.from(body.archive_base64, 'base64'),
        Buffer.from(bytes),
      );

      const headers = new Headers(options?.headers);

      assert.equal(headers.get('X-NeuroRepair-Project'), '1');
      assert.equal(headers.has('X-NeuroRepair-Lab-Token'), false);

      return Response.json({
        repository_id: 'a'.repeat(32),
        name: 'demo',
        file_count: 1,
        source_bytes: 20,
        mode: 'analysis-only',
        execution_enabled: false,
      });
    }
  );

  const result = await registerArchive(selected);

  assert.equal(result.execution_enabled, false);
});

test('rejected ZIP does not fall back to another service', async t => {

  const selected = selectProjectArchive(
    new File(['invalid'], 'invalid.zip')
  );

  let calls = 0;

  t.mock.method(globalThis, 'fetch', async () => {

    calls++;

    return Response.json(
      { detail: 'Invalid ZIP archive.' },
      { status: 422 },
    );
  });

  await assert.rejects(
    registerArchive(selected),
    /Invalid ZIP archive/,
  );

  assert.equal(calls, 1);
});

test('accepts ordinary ZIP filenames with underscores', () => {

  const archive = selectProjectArchive(
    new File(['test'], 'unsafe_path_test.zip')
  );

  assert.equal(archive.name, 'unsafe_path_test');
});

test('rejects unsafe ZIP filenames containing colon', () => {

  assert.throws(() =>
    selectProjectArchive(
      new File(['test'], 'C:invalid.zip')
    )
  );
});
