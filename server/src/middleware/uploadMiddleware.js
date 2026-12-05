'use strict';

const fs = require('fs');
const multer = require('multer');

const MAX_RESUME_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const memoryStorage = multer.memoryStorage();

const ALLOWED_EXT_REGEX = /\.(pdf|docx|txt|md)$/i;
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/x-pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'text/markdown',
]);

const resumeFileFilter = (_req, file, cb) => {
  const original = file.originalname || '';
  const mime = (file.mimetype || '').toLowerCase();
  const hasAllowedExt = ALLOWED_EXT_REGEX.test(original);
  const isDocxGenericZip =
    /\.docx$/i.test(original) &&
    ['application/zip', 'application/x-zip-compressed', 'application/octet-stream'].includes(mime);
  const hasAllowedMime = ALLOWED_MIME_TYPES.has(mime) || isDocxGenericZip;

  if (!hasAllowedExt || !hasAllowedMime) {
    const err = new Error('Only PDF (.pdf), Word (.docx), or plain text (.txt/.md) resume files are allowed.');
    err.status = 400;
    return cb(err);
  }

  cb(null, true);
};

const upload = multer({
  storage: memoryStorage,
  limits: { fileSize: MAX_RESUME_SIZE_BYTES },
  fileFilter: resumeFileFilter,
});

/**
 * Deletes a temporary disk file safely when callers provide a path.
 * No-op for memory-buffered uploads.
 * @param {string | undefined | null} filePath
 */
const cleanupFile = async (filePath) => {
  if (!filePath) return;
  try {
    await fs.promises.unlink(filePath);
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.warn(`Cleanup warning for ${filePath}: ${err.message}`);
    }
  }
};

/**
 * Express middleware accepting either JSON payloads (manual resume text fallback)
 * or a single resume file (.pdf, .docx, .txt, .md) under `resume`, `file`, or `document`,
 * buffering uploads in memory on `req.file` so no orphaned files remain on disk.
 */
const uploadResumePdf = (req, res, next) => {
  if (req.is('application/json')) {
    return next();
  }

  const multiFieldHandler = upload.fields([
    { name: 'resume', maxCount: 1 },
    { name: 'file', maxCount: 1 },
    { name: 'document', maxCount: 1 },
  ]);

  multiFieldHandler(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          success: false,
          error: 'Resume file exceeds the 10 MB size limit.',
        });
      }
      return res.status(err.status || 400).json({
        success: false,
        error: err.message || 'Invalid file upload.',
      });
    }

    if (!req.file && req.files) {
      req.file =
        req.files.resume?.[0] ||
        req.files.file?.[0] ||
        req.files.document?.[0] ||
        null;
    }

    next();
  });
};

module.exports = {
  upload,
  uploadResumePdf,
  cleanupFile,
};
