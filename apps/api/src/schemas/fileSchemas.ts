import { z } from 'zod'
import { ALLOWED_MIME_TYPES, ALLOWED_FILE_EXTENSIONS, MAX_FILE_SIZE } from '../utils/s3.js'

export const generateUploadUrlSchema = z.object({
  fileName: z
    .string()
    .min(1, 'File name is required')
    .max(255, 'File name too long')
    .refine(
      (fileName) => {
        const lastDot = fileName.lastIndexOf('.')
        if (lastDot === -1) return false
        const extension = fileName.toLowerCase().substring(lastDot + 1) // skip the dot
        return ALLOWED_FILE_EXTENSIONS.includes(extension)
      },
      {
        message: `File must have one of these extensions: ${ALLOWED_FILE_EXTENSIONS.join(', ')}`
      }
    ),
  mimeType: z
    .string()
    .optional()
    .default('application/octet-stream')
    .transform((val) => val || 'application/octet-stream'),
  fileSizeBytes: z
    .number()
    .int('File size must be an integer')
    .min(1, 'File size must be greater than 0')
    .max(MAX_FILE_SIZE, `File size must be less than ${MAX_FILE_SIZE} bytes (${Math.round(MAX_FILE_SIZE / 1024 / 1024)}MB)`),
  isShared: z
    .boolean()
    .optional()
    .default(false)
})

export const confirmUploadSchema = z.object({
  fileId: z
    .string()
    .min(1, 'File ID is required'),
})

export const deleteFileSchema = z.object({
  fileId: z
    .string()
    .min(1, 'File ID is required'),
})

export const getFileSchema = z.object({
  fileId: z
    .string()
    .min(1, 'File ID is required'),
})

export const listFilesSchema = z.object({
  limit: z
    .string()
    .optional()
    .transform((val) => val ? parseInt(val, 10) : 20)
    .refine((val) => !isNaN(val) && val >= 1 && val <= 100, {
      message: "Limit must be a number between 1 and 100"
    }),
  offset: z
    .string()
    .optional()
    .transform((val) => val ? parseInt(val, 10) : 0)
    .refine((val) => !isNaN(val) && val >= 0, {
      message: "Offset must be a number >= 0"
    }),
  fileType: z
    .enum(['musicxml', 'xml', 'gp3', 'gp4', 'gp5', 'gpx', 'guitarpro'])
    .optional(),
})

// Type exports
export type GenerateUploadUrlInput = z.infer<typeof generateUploadUrlSchema>
export type ConfirmUploadInput = z.infer<typeof confirmUploadSchema>
export type DeleteFileInput = z.infer<typeof deleteFileSchema>
export type GetFileInput = z.infer<typeof getFileSchema>
export type ListFilesInput = z.infer<typeof listFilesSchema>

// Response types
export interface UploadUrlResponse {
  fileId: string
  uploadUrl: string
  s3Key: string
  expiresIn: number // seconds
}

export interface FileResponse {
  id: string
  fileName: string
  originalName: string
  fileType: string
  mimeType: string
  fileSize: number
  processed: boolean
  processingError?: string
  downloadUrl?: string
  isShared: boolean
  createdAt: string
  updatedAt: string
}

export interface ListFilesResponse {
  files: FileResponse[]
  total: number
  limit: number
  offset: number
}

export interface ConfirmUploadResponse {
  file: FileResponse
  message: string
}