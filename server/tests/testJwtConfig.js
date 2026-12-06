/**
 * Unit tests for JWT configuration (no database needed).
 * Run: node tests/testJwtConfig.js
 */
const assert = require('assert');
const jwt = require('jsonwebtoken');
const { validateJwtConfig, getRefreshSecret, JWT_ALGORITHM } = require('../utils/jwtConfig');

const A = 'a'.repeat(40);
const B = 'b'.repeat(40);

// Outside production nothing is enforced
assert.strictEqual(validateJwtConfig({ NODE_ENV: 'development' }), true);
assert.strictEqual(validateJwtConfig({ NODE_ENV: 'test', JWT_SECRET: 'short' }), true);

// Production: valid pair passes
assert.strictEqual(validateJwtConfig({ NODE_ENV: 'production', JWT_SECRET: A, JWT_REFRESH_SECRET: B }), true);

// Production: each problem is rejected with a clear message
assert.throws(() => validateJwtConfig({ NODE_ENV: 'production', JWT_REFRESH_SECRET: B }), /JWT_SECRET must be at least 32/);
assert.throws(() => validateJwtConfig({ NODE_ENV: 'production', JWT_SECRET: A }), /JWT_REFRESH_SECRET must be at least 32/);
assert.throws(() => validateJwtConfig({ NODE_ENV: 'production', JWT_SECRET: A, JWT_REFRESH_SECRET: 'short' }), /JWT_REFRESH_SECRET must be at least 32/);
assert.throws(() => validateJwtConfig({ NODE_ENV: 'production', JWT_SECRET: A, JWT_REFRESH_SECRET: A }), /must be different/);

// Refresh secret fallback only outside production
assert.strictEqual(getRefreshSecret({ NODE_ENV: 'development', JWT_SECRET: A }), A);
assert.strictEqual(getRefreshSecret({ NODE_ENV: 'production', JWT_SECRET: A }), undefined);
assert.strictEqual(getRefreshSecret({ NODE_ENV: 'production', JWT_SECRET: A, JWT_REFRESH_SECRET: B }), B);

// Algorithm pinning: HS256 token verifies, HS512 and "none" tokens are rejected
const ok = jwt.sign({ id: '1' }, A, { algorithm: JWT_ALGORITHM });
assert.strictEqual(jwt.verify(ok, A, { algorithms: [JWT_ALGORITHM] }).id, '1');
const hs512 = jwt.sign({ id: '1' }, A, { algorithm: 'HS512' });
assert.throws(() => jwt.verify(hs512, A, { algorithms: [JWT_ALGORITHM] }), /invalid algorithm/);
const none = Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url') + '.' + Buffer.from('{"id":"1"}').toString('base64url') + '.';
assert.throws(() => jwt.verify(none, A, { algorithms: [JWT_ALGORITHM] }));

console.log('testJwtConfig: all assertions passed');
