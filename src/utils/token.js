const jwt = require('jsonwebtoken');

const generateToken = (user) => {
  const payload = {
    id: user._id.toString(),
    username: user.username,
    email: user.email,
    role: user.role
  };

  const secret = process.env.JWT_SECRET || 'supersecretjwtkey_change_in_production';
  const expiresIn = process.env.JWT_EXPIRES_IN || '24h';

  return jwt.sign(payload, secret, { expiresIn });
};

const verifyToken = (token) => {
  const secret = process.env.JWT_SECRET || 'supersecretjwtkey_change_in_production';
  return jwt.verify(token, secret);
};

module.exports = { generateToken, verifyToken };
