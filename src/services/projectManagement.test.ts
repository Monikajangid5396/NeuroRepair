import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  renameProject,
  deleteProject,
} from './projectApi';

const ID = 'a'.repeat(32);
const OTHER = 'b'.repeat(32);

function project(repositoryId = ID) {

  return {
    repository_id: repositoryId,
    name: 'Renamed',
    file_count: 1,
    source_bytes: 10,
    mode: 'analysis-only',
    execution_enabled: false,
  };
}

test('rename targets exact project', async t => {

  t.mock.method(
    globalThis,
    'fetch',
    async (url: RequestInfo | URL, options?: RequestInit) => {

      assert.equal(
        String(url),
        `/neurorepair-local-api/api/projects/${ID}/rename`
      );

      assert.equal(options?.method, 'POST');

      assert.equal(
        new Headers(options?.headers).get('X-NeuroRepair-Project'),
        '1'
      );

      assert.deepEqual(
        JSON.parse(String(options?.body)),
        { name: 'Renamed' }
      );

      return Response.json(project());
    }
  );

  assert.equal(
    (await renameProject(ID, 'Renamed')).repository_id,
    ID
  );
});

test('rename rejects mismatched project response', async t => {

  t.mock.method(globalThis, 'fetch', async () =>
    Response.json(project(OTHER))
  );

  await assert.rejects(
    renameProject(ID, 'Renamed'),
    /Unexpected renamed project response/
  );
});

test('delete requires exact project confirmation', async t => {

  t.mock.method(
    globalThis,
    'fetch',
    async (url: RequestInfo | URL, options?: RequestInit) => {

      assert.equal(
        String(url),
        `/neurorepair-local-api/api/projects/${ID}/delete`
      );

      assert.equal(
        new Headers(options?.headers).get('X-NeuroRepair-Project'),
        '1'
      );

      assert.deepEqual(
        JSON.parse(String(options?.body)),
        { confirm_repository_id: ID }
      );

      return Response.json({
        repository_id: ID,
        deleted: true,
        restart_required: true,
      });
    }
  );

  await deleteProject(ID);
});

test('invalid deletion receipt is rejected', async t => {

  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      repository_id: OTHER,
      deleted: true,
      restart_required: true,
    })
  );

  await assert.rejects(
    deleteProject(ID),
    /Invalid project deletion response/
  );
});

test('invalid identifier never reaches backend', async t => {

  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async () => Response.json({})
  );

  await assert.rejects(renameProject('invalid', 'Renamed'));
  await assert.rejects(deleteProject('invalid'));

  assert.equal(fetch.mock.callCount(), 0);
});

test('invalid project name never reaches backend', async t => {

  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async () => Response.json({})
  );

  await assert.rejects(renameProject(ID, '   '));

  assert.equal(fetch.mock.callCount(), 0);
});

test('missing project never falls back to other routes', async t => {

  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async () => Response.json(
      { detail: 'Repository not found.' },
      { status: 404 }
    )
  );

  await assert.rejects(deleteProject(ID));

  assert.equal(fetch.mock.callCount(), 1);
});
