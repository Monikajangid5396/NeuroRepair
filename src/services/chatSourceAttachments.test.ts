import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  selectChatSourceFiles,
  registerFolder,
} from './projectApi';

function file(name: string, content = 'x = 1\n') {
  return new File([content], name);
}

test('accepts Python files without folder paths', () => {

  const result = selectChatSourceFiles([
    file('inventory.py'),
    file('pricing.py'),
  ]);

  assert.equal(result.files.length, 2);

  assert.deepEqual(
    result.files.map(item => item.relativePath),
    ['inventory.py', 'pricing.py'],
  );
});

test('rejects mixed unsupported attachments', () => {

  assert.throws(() =>
    selectChatSourceFiles([
      file('app.py'),
      file('README.md'),
    ])
  );
});

test('rejects sensitive source filenames', () => {

  assert.throws(() =>
    selectChatSourceFiles([
      file('app.py'),
      file('secrets.py'),
    ])
  );
});

test('rejects duplicate attachment paths', () => {

  assert.throws(() =>
    selectChatSourceFiles([
      file('app.py'),
      file('APP.py'),
    ])
  );
});

test('rejects oversized source files', () => {

  assert.throws(() =>
    selectChatSourceFiles([
      file('large.py', 'x'.repeat(256 * 1024 + 1)),
    ])
  );
});

test('uploads complete source beyond preview limit', async t => {

  const content =
    '# ' + 'a'.repeat(800) + '\n' +
    'def average_sales(total, days):\n' +
    '    return total / days\n';

  const selection = selectChatSourceFiles([
    file('inventory.py', content),
  ]);

  t.mock.method(
    globalThis,
    'fetch',
    async (
      url: RequestInfo | URL,
      options?: RequestInit,
    ) => {

      assert.equal(
        url,
        '/neurorepair-local-api/api/projects/register',
      );

      const body = JSON.parse(String(options?.body));

      const uploaded = Buffer.from(
        body.files[0].content_base64,
        'base64',
      ).toString('utf8');

      assert.equal(uploaded, content);
      assert.ok(uploaded.length > 600);

      const headers = new Headers(options?.headers);

      assert.equal(
        headers.get('X-NeuroRepair-Project'),
        '1',
      );

      assert.equal(
        headers.has('X-NeuroRepair-Lab-Token'),
        false,
      );

      return Response.json({
        repository_id: 'a'.repeat(32),
        name: selection.name,
        file_count: 1,
        source_bytes: Buffer.byteLength(content),
        mode: 'analysis-only',
        execution_enabled: false,
      });
    }
  );

  const result = await registerFolder(selection);

  assert.equal(result.execution_enabled, false);
});
