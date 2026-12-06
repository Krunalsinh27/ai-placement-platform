const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { JWT_ALGORITHM, getRefreshSecret } = require('./jwtConfig');

/**
 * Generate a signed JWT access token (15 minutes)
 * @param {string} id - User ID
 * @returns {string} - JWT Token
 */
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: '15m',
    algorithm: JWT_ALGORITHM,
  });
};

/**
 * Generate a signed JWT refresh token (7 days)
 * @param {string} id - User ID
 * @returns {string} - JWT Refresh Token
 */
const generateRefreshToken = (id) => {
  const secret = getRefreshSecret();
  return jwt.sign(
    {
      id,
      tokenType: 'refresh',
      jti: crypto.randomBytes(16).toString('hex'),
    },
    secret,
    {
      expiresIn: '7d',
      algorithm: JWT_ALGORITHM,
    }
  );
};

/**
 * Hash a token using SHA-256 for secure DB storage
 * @param {string} token
 * @returns {string}
 */
const hashToken = (token) => {
  return crypto.createHash('sha256').update(token).digest('hex');
};

generateToken.generateToken = generateToken;
generateToken.generateRefreshToken = generateRefreshToken;
generateToken.hashToken = hashToken;

module.exports = generateToken;
