/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { validateInput } = require('../backend/n8n/policy.cjs');
test('validation rejects dispatch before any destination can be used', () => {
 const body = { agent_id: 'synthetic', action_type: 'email_send', content: 'synthetic', execution_endpoint: 'https://receiver.example/axon' };
 assert.throws(() => validateInput({ ...body, mode: 'validate_and_dispatch' }), /INVALID_MODE/);
 assert.equal(validateInput(body).body.execution_endpoint, null);
 assert.equal(validateInput(body).body.mode, 'validate_only');
});
