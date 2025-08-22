import { Request, Response } from 'express'
import { db } from '../lib/db.js'
import {
  generateUploadUrl,
  generateDownloadUrl,
  deleteFile,
  generateS3Key,
  validateFileType,
  getPublicUrl
} from '../utils/s3.js'
import {
  GenerateUploadUrlInput,
  ConfirmUploadInput,
  DeleteFileInput,
  GetFileInput,
  ListFilesInput,
  UploadUrlResponse,
  FileResponse,
  ListFilesResponse,
  ConfirmUploadResponse
} from '../schemas/fileSchemas.js'

interface AuthenticatedRequest extends Request {
  user?: {
    userId: string
    email: string
    firstName?: string
    lastName?: string
  }
  body: any
  query: any
  params: any
}

export class FileController {
  /**
   * Generate a presigned URL for file upload
   */
  static async generateUploadUrl(
    req: AuthenticatedRequest,
    res: Response
  ) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required' })
      }

      const { fileName, mimeType, fileSizeBytes } = req.body
      const userId = req.user.userId

      // Validate file type
      const validation = validateFileType(fileName, mimeType)
      if (!validation.isValid) {
        return res.status(400).json({ error: validation.error })
      }

      // Check if upload should be shared (you can add logic here for admin users or special conditions)
      const isShared = req.body.isShared === true // Allow frontend to specify shared upload

      // Generate S3 key
      const s3Key = generateS3Key(userId, fileName, isShared)

      // Generate presigned URL
      const uploadUrl = await generateUploadUrl(s3Key, mimeType, fileSizeBytes)

      // Create file record in database (pending upload)
      const file = await db.file.create({
        data: {
          userId: isShared ? null : userId,
          fileName: fileName.substring(0, 255), // Ensure it fits in DB
          originalName: fileName,
          fileType: validation.fileType!,
          mimeType,
          s3Key,
          s3Url: getPublicUrl(s3Key),
          fileSize: fileSizeBytes,
          processed: false,
          isShared,
        }
      })

      const response: UploadUrlResponse = {
        fileId: file.id,
        uploadUrl,
        s3Key,
        expiresIn: 300, // 5 minutes
      }

      console.log(`Generated upload URL for user ${userId}: ${fileName}`)

      res.status(200).json({
        message: 'Upload URL generated successfully',
        data: response,
      })
    } catch (error) {
      console.error('Generate upload URL error:', error)

      if (error instanceof Error) {
        if (error.message.includes('Invalid file type') || error.message.includes('File too large')) {
          return res.status(400).json({ error: error.message })
        }
      }

      res.status(500).json({ error: 'Internal server error' })
    }
  }

  /**
   * Confirm file upload completion
   */
  static async confirmUpload(
    req: AuthenticatedRequest,
    res: Response
  ) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required' })
      }

      const { fileId } = req.body
      const userId = req.user.userId

      // Find the file and verify ownership
      const file = await db.file.findFirst({
        where: {
          id: fileId,
          userId,
        }
      })

      if (!file) {
        return res.status(404).json({ error: 'File not found' })
      }

      // Mark as processed (basic processing - just marking as uploaded)
      const updatedFile = await db.file.update({
        where: { id: fileId },
        data: { processed: true }
      })

      // Generate download URL
      const downloadUrl = await generateDownloadUrl(file.s3Key)

      const fileResponse: FileResponse = {
        id: updatedFile.id,
        fileName: updatedFile.fileName,
        originalName: updatedFile.originalName,
        fileType: updatedFile.fileType,
        mimeType: updatedFile.mimeType,
        fileSize: updatedFile.fileSize,
        processed: updatedFile.processed,
        processingError: updatedFile.processingError || undefined,
        downloadUrl,
        isShared: updatedFile.isShared,
        createdAt: updatedFile.createdAt.toISOString(),
        updatedAt: updatedFile.updatedAt.toISOString(),
      }

      const response: ConfirmUploadResponse = {
        file: fileResponse,
        message: 'File upload confirmed successfully'
      }

      console.log(`✅ File upload confirmed for user ${userId}: ${file.fileName}`)

      res.status(200).json(response)
    } catch (error) {
      console.error('Confirm upload error:', error)
      res.status(500).json({ error: 'Internal server error' })
    }
  }

  /**
   * List user's files
   */
  static async listFiles(
    req: AuthenticatedRequest,
    res: Response
  ) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required' })
      }

      const { limit = 20, offset = 0, fileType } = req.query
      const userId = req.user.userId

      // Build where clause - include user's files AND shared files
      const where: any = {
        OR: [
          { userId }, // User's personal files
          { isShared: true } // All shared files
        ]
      }
      if (fileType) {
        where.fileType = fileType
      }

      // Get files with pagination
      const [files, total] = await Promise.all([
        db.file.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          take: typeof limit === 'string' ? parseInt(limit, 10) : limit,
          skip: typeof offset === 'string' ? parseInt(offset, 10) : offset,
        }),
        db.file.count({ where })
      ])

      // Convert to response format with download URLs
      const fileResponses: FileResponse[] = await Promise.all(
        files.map(async (file): Promise<FileResponse> => {
          let downloadUrl: string | undefined
          try {
            downloadUrl = await generateDownloadUrl(file.s3Key)
          } catch (error) {
            console.warn(`Failed to generate download URL for file ${file.id}:`, error)
          }

          return {
            id: file.id,
            fileName: file.fileName,
            originalName: file.originalName,
            fileType: file.fileType,
            mimeType: file.mimeType,
            fileSize: file.fileSize,
            processed: file.processed,
            processingError: file.processingError || undefined,
            downloadUrl,
            isShared: file.isShared,
            createdAt: file.createdAt.toISOString(),
            updatedAt: file.updatedAt.toISOString(),
          }
        })
      )

      const response: ListFilesResponse = {
        files: fileResponses,
        total,
        limit,
        offset,
      }

      res.status(200).json({
        message: 'Files retrieved successfully',
        data: response,
      })
    } catch (error) {
      console.error('List files error:', error)
      res.status(500).json({ error: 'Internal server error' })
    }
  }

  /**
   * Get a specific file
   */
  static async getFile(
    req: AuthenticatedRequest,
    res: Response
  ) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required' })
      }

      const { fileId } = req.params
      const userId = req.user.userId

      const file = await db.file.findFirst({
        where: {
          id: fileId,
          userId,
        }
      })

      if (!file) {
        return res.status(404).json({ error: 'File not found' })
      }

      // Generate fresh download URL
      const downloadUrl = await generateDownloadUrl(file.s3Key)

      const fileResponse: FileResponse = {
        id: file.id,
        fileName: file.fileName,
        originalName: file.originalName,
        fileType: file.fileType,
        mimeType: file.mimeType,
        fileSize: file.fileSize,
        processed: file.processed,
        processingError: file.processingError || undefined,
        downloadUrl,
        isShared: file.isShared,
        createdAt: file.createdAt.toISOString(),
        updatedAt: file.updatedAt.toISOString(),
      }

      res.status(200).json({
        message: 'File retrieved successfully',
        data: fileResponse,
      })
    } catch (error) {
      console.error('Get file error:', error)
      res.status(500).json({ error: 'Internal server error' })
    }
  }

  /**
   * Delete a file
   */
  static async deleteFile(
    req: AuthenticatedRequest,
    res: Response
  ) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required' })
      }

      const { fileId } = req.params
      const userId = req.user.userId

      const file = await db.file.findFirst({
        where: {
          id: fileId,
          userId,
        }
      })

      if (!file) {
        return res.status(404).json({ error: 'File not found' })
      }

      // Delete from S3
      try {
        await deleteFile(file.s3Key)
      } catch (error) {
        console.warn(`Failed to delete file from S3: ${file.s3Key}`, error)
        // Continue with database deletion even if S3 deletion fails
      }

      // Delete from database
      await db.file.delete({
        where: { id: fileId }
      })

      console.log(`File deleted for user ${userId}: ${file.fileName}`)

      res.status(200).json({
        message: 'File deleted successfully',
      })
    } catch (error) {
      console.error('Delete file error:', error)
      res.status(500).json({ error: 'Internal server error' })
    }
  }
}