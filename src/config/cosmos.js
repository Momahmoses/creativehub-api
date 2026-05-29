'use strict';
const { CosmosClient } = require('@azure/cosmos');
const logger = require('../utils/logger');

const client = new CosmosClient({ endpoint: process.env.COSMOS_ENDPOINT, key: process.env.COSMOS_KEY });
const DB_NAME = process.env.COSMOS_DATABASE || 'creativehub';
let db;

const CONTAINERS = {
  USERS: 'users',
  PROJECTS: 'projects',
  ASSETS: 'assets',
  COMMENTS: 'comments',
  TEMPLATES: 'templates',
};

async function connect() {
  const { database } = await client.databases.createIfNotExists({ id: DB_NAME });
  db = database;
  const defs = [
    { id: CONTAINERS.USERS, partitionKey: '/id' },
    { id: CONTAINERS.PROJECTS, partitionKey: '/ownerId' },
    { id: CONTAINERS.ASSETS, partitionKey: '/projectId' },
    { id: CONTAINERS.COMMENTS, partitionKey: '/assetId' },
    { id: CONTAINERS.TEMPLATES, partitionKey: '/category' },
  ];
  for (const d of defs) await database.containers.createIfNotExists({ id: d.id, partitionKey: { paths: [d.partitionKey] } });
  logger.info(`Cosmos DB connected — database: ${DB_NAME}`);
}

function container(name) { return db.container(name); }
module.exports = { connect, container, CONTAINERS };
