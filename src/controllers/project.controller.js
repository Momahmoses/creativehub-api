'use strict';

const { v4: uuidv4 } = require('uuid');
const { container, CONTAINERS } = require('../config/cosmos');
const { success, created, error, paginated } = require('../utils/response');

const ROLES = { owner: 3, editor: 2, viewer: 1 };

async function getProject(req, res, next) {
  try {
    const { resources } = await container(CONTAINERS.PROJECTS).items.query({
      query: 'SELECT * FROM c WHERE c.id = @id',
      parameters: [{ name: '@id', value: req.params.projectId }],
    }).fetchAll();
    if (!resources.length) return error(res, 'Project not found.', 404);
    const project = resources[0];
    const isCollaborator = project.ownerId === req.user?.id || project.collaborators?.some(c => c.userId === req.user?.id);
    if (project.visibility === 'private' && !isCollaborator) return error(res, 'Access denied.', 403);
    return success(res, project);
  } catch (err) { next(err); }
}

async function createProject(req, res, next) {
  try {
    const { name, description, type, visibility, tags } = req.body;
    if (!name?.trim() || !type) return error(res, 'name and type are required.', 400);
    const now = new Date().toISOString();
    const project = {
      id: uuidv4(), ownerId: req.user.id,
      name: name.trim(), description: description || '',
      type, visibility: visibility || 'private',
      tags: tags || [], status: 'active',
      collaborators: [{ userId: req.user.id, role: 'owner', joinedAt: now }],
      assetCount: 0, version: 1,
      createdAt: now, updatedAt: now,
    };
    await container(CONTAINERS.PROJECTS).items.create(project);
    return created(res, { id: project.id, name: project.name }, 'Project created.');
  } catch (err) { next(err); }
}

async function listProjects(req, res, next) {
  try {
    const { resources } = await container(CONTAINERS.PROJECTS).items.query({
      query: 'SELECT * FROM c WHERE c.ownerId = @u OR ARRAY_CONTAINS(c.collaborators, @c, true)',
      parameters: [{ name: '@u', value: req.user.id }, { name: '@c', value: { userId: req.user.id } }],
    }).fetchAll();
    return paginated(res, resources, {});
  } catch (err) { next(err); }
}

async function updateProject(req, res, next) {
  try {
    const { resources } = await container(CONTAINERS.PROJECTS).items.query({ query: 'SELECT * FROM c WHERE c.id = @id', parameters: [{ name: '@id', value: req.params.projectId }] }).fetchAll();
    if (!resources.length) return error(res, 'Project not found.', 404);
    const project = resources[0];
    const collab = project.collaborators?.find(c => c.userId === req.user.id);
    if (!collab || ROLES[collab.role] < ROLES.editor) return error(res, 'Insufficient permissions.', 403);

    const { name, description, visibility, status, tags } = req.body;
    const updated = { ...project, name: name || project.name, description: description !== undefined ? description : project.description, visibility: visibility || project.visibility, status: status || project.status, tags: tags || project.tags, version: project.version + 1, updatedAt: new Date().toISOString() };
    await container(CONTAINERS.PROJECTS).item(project.id, project.ownerId).replace(updated);
    return success(res, { version: updated.version }, 'Project updated.');
  } catch (err) { next(err); }
}

async function addCollaborator(req, res, next) {
  try {
    const { user_id, role } = req.body;
    if (!user_id || !['editor', 'viewer'].includes(role)) return error(res, 'user_id and role (editor|viewer) required.', 400);
    const { resources } = await container(CONTAINERS.PROJECTS).items.query({ query: 'SELECT * FROM c WHERE c.id = @id', parameters: [{ name: '@id', value: req.params.projectId }] }).fetchAll();
    if (!resources.length || resources[0].ownerId !== req.user.id) return error(res, 'Project not found or access denied.', 404);
    const project = resources[0];
    if (project.collaborators.some(c => c.userId === user_id)) return error(res, 'User is already a collaborator.', 409);
    project.collaborators.push({ userId: user_id, role, joinedAt: new Date().toISOString() });
    await container(CONTAINERS.PROJECTS).item(project.id, project.ownerId).replace(project);
    return success(res, {}, 'Collaborator added.');
  } catch (err) { next(err); }
}

async function publishProject(req, res, next) {
  try {
    const { resources } = await container(CONTAINERS.PROJECTS).items.query({ query: 'SELECT * FROM c WHERE c.id = @id', parameters: [{ name: '@id', value: req.params.projectId }] }).fetchAll();
    if (!resources.length || resources[0].ownerId !== req.user.id) return error(res, 'Project not found or access denied.', 404);
    const project = resources[0];
    const updated = { ...project, visibility: 'public', status: 'published', publishedAt: new Date().toISOString() };
    await container(CONTAINERS.PROJECTS).item(project.id, project.ownerId).replace(updated);
    return success(res, {}, 'Project published.');
  } catch (err) { next(err); }
}

module.exports = { createProject, getProject, listProjects, updateProject, addCollaborator, publishProject };
