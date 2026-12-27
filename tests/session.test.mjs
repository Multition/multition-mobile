import assert from 'node:assert/strict';
import { test } from 'node:test';

import { tokenForAccount } from '../src/features/auth/session-token.ts';

const session = (id, token) => ({ user: { id }, access_token: token });
const response = (session) => ({ data: { session }, error: null });

test('restore uses the current account and does not refresh an already replaced token', async () => {
  const auth = { getSession: async () => response(session('a', 'current')), refreshSession: assert.fail };
  assert.equal(await tokenForAccount(auth, 'a'), 'current');
  assert.equal(await tokenForAccount(auth, 'a', 'expired'), 'current');
  assert.equal(await tokenForAccount(auth, 'b'), null);
});

test('logout or account switch during a refresh cannot resume an old request', async () => {
  const auth = { getSession: async () => response(session('a', 'old')) };
  for (const next of [null, session('b', 'different')]) {
    const switched = { ...auth, refreshSession: async () => response(next) };
    assert.equal(await tokenForAccount(switched, 'a', 'old'), null);
  }
  const signedOut = { getSession: async () => response(null), refreshSession: assert.fail };
  assert.equal(await tokenForAccount(signedOut, 'a'), null);
});
