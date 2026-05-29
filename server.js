'use strict';
require('dotenv').config();
const app = require('./src/app');
const { connect } = require('./src/config/cosmos');
const logger = require('./src/utils/logger');
const PORT = process.env.PORT || 5011;
async function start() {
  await connect();
  app.listen(PORT, () => logger.info(`CreativeHub API running on port ${PORT}`));
}
start().catch(err => { logger.error(err); process.exit(1); });
