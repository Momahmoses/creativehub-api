'use strict';

const { v4: uuidv4 } = require('uuid');
const { container, CONTAINERS } = require('../config/cosmos');
const { success, created, error, paginated } = require('../utils/response');

async function uploadAsset(req, res, next) {
  try {
    const { project_id, name, type, file_url, mime_type, size_bytes, width, height, tags } = req.body;
    if (!project_id || !name || !file_url) return error(res, 'project_id, name, and file_url are required.', 400);

    const { resources: projects } = await container(CONTAINERS.PROJECTS).items.query({ query: 'SELECT * FROM c WHERE c.id = @id', parameters: [{ name: '@id', value: project_id }] }).fetchAll();
    if (!projects.length) return error(res, 'Project not found.', 404);
    const project = projects[0];
    const isEditor = project.collaborators?.some(c => c.userId === req.user.id && ['owner', 'editor'].includes(c.role));
    if (!isEditor) return error(res, 'Editor access required.', 403);

    const now = new Date().toISOString();
    const assetId = uuidv4();
    const asset = {
      id: assetId, projectId: project_id, uploadedBy: req.user.id,
      name, type: type || 'image', fileUrl: file_url,
      mimeType: mime_type || 'application/octet-stream',
      sizeBytes: size_bytes || 0,
      width: width || null, height: height || null,
      tags: tags || [],
      version: 1,
      versions: [{ version: 1, fileUrl: file_url, uploadedBy: req.user.id, uploadedAt: now }],
      status: 'active',
      createdAt: now, updatedAt: now,
    };
    await container(CONTAINERS.ASSETS).items.create(asset);

    const updatedProject = { ...project, assetCount: (project.assetCount || 0) + 1, updatedAt: now };
    await container(CONTAINERS.PROJECTS).item(project.id, project.ownerId).replace(updatedProject);

    return created(res, { id: assetId, name, version: 1 }, 'Asset uploaded.');
  } catch (err) { next(err); }
}

async function getProjectAssets(req, res, next) {
  try {
    const { resources } = await container(CONTAINERS.ASSETS).items.query({
      query: 'SELECT * FROM c WHERE c.projectId = @p AND c.status = \'active\' ORDER BY c.createdAt DESC OFFSET 0 LIMIT 50',
      parameters: [{ name: '@p', value: req.params.projectId }],
    }).fetchAll();
    return paginated(res, resources, { projectId: req.params.projectId });
  } catch (err) { next(err); }
}

async function updateAsset(req, res, next) {
  try {
    const { resources } = await container(CONTAINERS.ASSETS).items.query({ query: 'SELECT * FROM c WHERE c.id = @id', parameters: [{ name: '@id', value: req.params.assetId }] }).fetchAll();
    if (!resources.length || resources[0].status !== 'active') return error(res, 'Asset not found.', 404);
    const asset = resources[0];

    const { file_url, name, tags } = req.body;
    const now = new Date().toISOString();
    const newVersion = asset.version + 1;
    const versions = asset.versions || [];
    if (file_url) versions.push({ version: newVersion, fileUrl: file_url, uploadedBy: req.user.id, uploadedAt: now });

    const updated = { ...asset, name: name || asset.name, tags: tags || asset.tags, fileUrl: file_url || asset.fileUrl, version: file_url ? newVersion : asset.version, versions, updatedAt: now };
    await container(CONTAINERS.ASSETS).item(asset.id, asset.projectId).replace(updated);
    return success(res, { version: updated.version }, 'Asset updated.');
  } catch (err) { next(err); }
}

async function deleteAsset(req, res, next) {
  try {
    const { resources } = await container(CONTAINERS.ASSETS).items.query({ query: 'SELECT * FROM c WHERE c.id = @id', parameters: [{ name: '@id', value: req.params.assetId }] }).fetchAll();
    if (!resources.length) return error(res, 'Asset not found.', 404);
    const asset = resources[0];
    await container(CONTAINERS.ASSETS).item(asset.id, asset.projectId).replace({ ...asset, status: 'deleted', deletedAt: new Date().toISOString() });
    return success(res, {}, 'Asset deleted.');
  } catch (err) { next(err); }
}

async function addComment(req, res, next) {
  try {
    const { content, x_position, y_position } = req.body;
    if (!content?.trim()) return error(res, 'Comment content is required.', 400);
    const user = (await container(CONTAINERS.USERS).item(req.user.id, req.user.id).read()).resource;
    const now = new Date().toISOString();
    await container(CONTAINERS.COMMENTS).items.create({
      id: uuidv4(), assetId: req.params.assetId,
      authorId: req.user.id, authorName: user.displayName,
      content: content.trim(),
      xPosition: x_position || null, yPosition: y_position || null,
      isResolved: false, replies: [],
      createdAt: now,
    });
    return created(res, {}, 'Comment added.');
  } catch (err) { next(err); }
}

async function getComments(req, res, next) {
  try {
    const { resources } = await container(CONTAINERS.COMMENTS).items.query({
      query: 'SELECT * FROM c WHERE c.assetId = @a ORDER BY c.createdAt DESC',
      parameters: [{ name: '@a', value: req.params.assetId }],
    }).fetchAll();
    return paginated(res, resources, {});
  } catch (err) { next(err); }
}

async function resolveComment(req, res, next) {
  try {
    const { resources } = await container(CONTAINERS.COMMENTS).items.query({ query: 'SELECT * FROM c WHERE c.id = @id', parameters: [{ name: '@id', value: req.params.commentId }] }).fetchAll();
    if (!resources.length) return error(res, 'Comment not found.', 404);
    const c = resources[0];
    await container(CONTAINERS.COMMENTS).item(c.id, c.assetId).replace({ ...c, isResolved: true, resolvedAt: new Date().toISOString() });
    return success(res, {}, 'Comment resolved.');
  } catch (err) { next(err); }
}

module.exports = { uploadAsset, getProjectAssets, updateAsset, deleteAsset, addComment, getComments, resolveComment };
