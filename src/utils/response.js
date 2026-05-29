'use strict';
const success = (res, data = {}, message = 'OK', code = 200) => res.status(code).json({ success: true, message, data });
const created = (res, data = {}, message = 'Created') => res.status(201).json({ success: true, message, data });
const error = (res, message = 'Error', code = 400) => res.status(code).json({ success: false, message });
const paginated = (res, data = [], meta = {}) => res.status(200).json({ success: true, data, meta });
module.exports = { success, created, error, paginated };
