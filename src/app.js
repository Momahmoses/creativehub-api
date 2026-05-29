'use strict';
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const logger = require('./utils/logger');
const { errorHandler } = require('./middleware/error.middleware');

const app = express();
app.use(helmet()); app.use(cors()); app.use(compression()); app.use(express.json());
app.use(morgan('combined', { stream: { write: m => logger.info(m.trim()) } }));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 300, standardHeaders: true, legacyHeaders: false }));

app.use('/api/v1/auth', require('./routes/auth.routes'));
app.use('/api/v1/projects', require('./routes/project.routes'));
app.use('/api/v1/assets', require('./routes/asset.routes'));

app.get('/health', (_, res) => res.json({ status: 'ok', service: 'creativehub-api' }));
app.use((_, res) => res.status(404).json({ success: false, message: 'Route not found.' }));
app.use(errorHandler);
module.exports = app;
