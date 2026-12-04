'use strict';

const fs = require('fs');
const path = require('path');
const multer = require('multer');

const UPLOADS_DIR = path.resolve(__dirname, '../../uploads');
const MAX_PDF_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const diskStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const sanitized = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}-${sanitized}`);
  },
});

const pdfFileFilter = (_req, file, cb) => {
  const hasPdfExt = /\.pdf$/i.test(file.originalname || '');
  const allowedMimes = ['application/pdf', 'application/x-pdf'];
  const hasPdfMime = allowedMimes.includes((file.mimetype || '').toLowerCase());

  if (!hasPdfExt || !hasPdfMime) {
    const err = new Error('Only PDF resume files (.pdf) are allowed.');
    err.status = 400;
    return cb(err);
  }

  cb(null, true);
};

const upload = multer({
  storage: diskStorage,
  limits: { fileSize: MAX_PDF_SIZE_BYTES },
  fileFilter: pdfFileFilter,
});

/**
 * Deletes an uploaded file safely (used for cleanup after failed scans).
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
 * Express middleware accepting a single PDF under `resume`, `file`, or `document`,
 * normalizing it onto `req.file` and returning clean 400 responses on upload errors.
 */
const uploadResumePdf = (req, res, next) => {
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
          error: 'Resume PDF exceeds the 10 MB size limit.',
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
  UPLOADS_DIR,
};
