'use strict';
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { container, CONTAINERS } = require('../config/cosmos');
const { success, created, error } = require('../utils/response');

async function register(req, res, next) {
  try {
    const { email, password, display_name } = req.body;
    if (!email || !password || !display_name) return error(res, 'email, password, and display_name are required.', 400);
    if (password.length < 8) return error(res, 'Password must be at least 8 characters.', 400);
    const c = container(CONTAINERS.USERS);
    const { resources: ex } = await c.items.query({ query: 'SELECT * FROM c WHERE c.email = @e', parameters: [{ name: '@e', value: email }] }).fetchAll();
    if (ex.length) return error(res, 'Email already registered.', 409);
    const id = uuidv4();
    const now = new Date().toISOString();
    await c.items.create({ id, email, passwordHash: await bcrypt.hash(password, 12), displayName: display_name, avatarUrl: '', plan: 'free', storageUsedBytes: 0, createdAt: now });
    const token = jwt.sign({ id, email }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });
    return created(res, { token, user: { id, email, displayName: display_name } }, 'Account created.');
  } catch (err) { next(err); }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    if (!email || !password) return error(res, 'Email and password are required.', 400);
    const { resources } = await container(CONTAINERS.USERS).items.query({ query: 'SELECT * FROM c WHERE c.email = @e', parameters: [{ name: '@e', value: email }] }).fetchAll();
    if (!resources.length || !await bcrypt.compare(password, resources[0].passwordHash)) return error(res, 'Invalid credentials.', 401);
    const u = resources[0];
    const token = jwt.sign({ id: u.id, email: u.email }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });
    return success(res, { token, user: { id: u.id, email: u.email, displayName: u.displayName, plan: u.plan } });
  } catch (err) { next(err); }
}

async function me(req, res, next) {
  try {
    const { resource } = await container(CONTAINERS.USERS).item(req.user.id, req.user.id).read();
    if (!resource) return error(res, 'User not found.', 404);
    const { passwordHash, ...safe } = resource;
    return success(res, safe);
  } catch (err) { next(err); }
}

module.exports = { register, login, me };
