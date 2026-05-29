'use strict';
require('dotenv').config();
const { connect } = require('../src/config/cosmos');
const logger = require('../src/utils/logger');
async function migrate() { await connect(); logger.info('Cosmos DB containers created/verified.'); }
migrate().catch(err => { logger.error(err); process.exit(1); });
