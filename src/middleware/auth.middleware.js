'use strict';
const jwt = require('jsonwebtoken');
const { error } = require('../utils/response');
function authenticate(req, res, next) {
  const h = req.headers.authorization;
  if (!h?.startsWith('Bearer ')) return error(res, 'Authentication required.', 401);
  try { req.user = jwt.verify(h.slice(7), process.env.JWT_SECRET); next(); }
  catch { return error(res, 'Invalid or expired token.', 401); }
}
function optionalAuth(req, res, next) {
  const h = req.headers.authorization;
  if (h?.startsWith('Bearer ')) try { req.user = jwt.verify(h.slice(7), process.env.JWT_SECRET); } catch {}
  next();
}
module.exports = { authenticate, optionalAuth };
