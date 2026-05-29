'use strict';
const logger = require('../utils/logger');
function errorHandler(err, req, res, next) {
  logger.error({ message: err.message, stack: err.stack });
  const s = err.status || 500;
  res.status(s).json({ success: false, message: s === 500 ? 'Internal server error.' : err.message });
}
module.exports = { errorHandler };
