import { Router } from 'express'
import { FileController } from '../controllers/fileController.js'
import { requireAuth } from '../middleware/auth.js'
import { validateBody, validateQuery, validateParams } from '../middleware/validation.js'
import { rateLimit, keyExtractors } from '../middleware/rateLimit.js'
import {
  generateUploadUrlSchema,
  confirmUploadSchema,
  deleteFileSchema,
  getFileSchema,
  listFilesSchema
} from '../schemas/fileSchemas.js'

const router = Router()

// Rate limiting for file operations
const fileUploadRateLimit = rateLimit({
  windowSec: 60,   // 1 minute
  max: 10,         // 10 upload URLs per minute
  keyFromReq: keyExtractors.byUserOrIP,
  message: 'Too many file upload requests. Please slow down.'
})

const fileOperationRateLimit = rateLimit({
  windowSec: 60,   // 1 minute  
  max: 30,         // 30 file operations per minute
  keyFromReq: keyExtractors.byUserOrIP,
  message: 'Too many file operations. Please slow down.'
})

// Skip auth for OPTIONS requests (CORS preflight), require auth for others
router.use((req, res, next) => {
  if (req.method === 'OPTIONS') {
    return next()
  }
  return requireAuth(req, res, next)
})

// Generate presigned URL for file upload
router.post('/upload-url',
  fileUploadRateLimit,
  validateBody(generateUploadUrlSchema),
  FileController.generateUploadUrl as any
)

// Confirm file upload completion
router.post('/confirm-upload',
  fileOperationRateLimit,
  validateBody(confirmUploadSchema),
  FileController.confirmUpload as any
)

// List user's files
router.get('/',
  fileOperationRateLimit,
  validateQuery(listFilesSchema),
  FileController.listFiles as any
)

// Get specific file
router.get('/:fileId',
  fileOperationRateLimit,
  validateParams(getFileSchema),
  FileController.getFile as any
)

// Delete file
router.delete('/:fileId',
  fileOperationRateLimit,
  validateParams(deleteFileSchema),
  FileController.deleteFile as any
)

export default router