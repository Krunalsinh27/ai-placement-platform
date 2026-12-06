/**
 * JWT configuration helpers.
 *
 * - Tokens are always signed and verified with HS256 so a token cannot pick a
 *   different (or "none") algorithm.
 * - In production the refresh secret must be set, long enough and different from the
 *   access secret. Outside production it falls back to JWT_SECRET for convenience.
 */

const JWT_ALGORITHM = 'HS256';
const MIN_SECRET_LENGTH = 32;

function getAccessSecret(env = process.env) {
  return env.JWT_SECRET;
}

function getRefreshSecret(env = process.env) {
  if (env.NODE_ENV === 'production') return env.JWT_REFRESH_SECRET;
  return env.JWT_REFRESH_SECRET || env.JWT_SECRET;
}

/**
 * Throws a FATAL error when the JWT secrets are unsafe for production.
 * Does nothing outside production.
 */
function validateJwtConfig(env = process.env) {
  if (env.NODE_ENV !== 'production') return true;

  if (!env.JWT_SECRET || env.JWT_SECRET.length < MIN_SECRET_LENGTH) {
    throw new Error(`FATAL: JWT_SECRET must be at least ${MIN_SECRET_LENGTH} characters long in production`);
  }
  if (!env.JWT_REFRESH_SECRET || env.JWT_REFRESH_SECRET.length < MIN_SECRET_LENGTH) {
    throw new Error(`FATAL: JWT_REFRESH_SECRET must be at least ${MIN_SECRET_LENGTH} characters long in production`);
  }
  if (env.JWT_REFRESH_SECRET === env.JWT_SECRET) {
    throw new Error('FATAL: JWT_REFRESH_SECRET must be different from JWT_SECRET in production');
  }
  return true;
}

module.exports = { JWT_ALGORITHM, MIN_SECRET_LENGTH, getAccessSecret, getRefreshSecret, validateJwtConfig };
