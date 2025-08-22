import { getAuthHeaders } from './authService'

const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://localhost:3001'

// Types matching the backend schemas
export interface FileUploadRequest {
  fileName: string
  mimeType: string
  fileSizeBytes: number
  isShared?: boolean
}

export interface UploadUrlResponse {
  fileId: string
  uploadUrl: string
  s3Key: string
  expiresIn: number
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

export interface ListFilesParams {
  limit?: number
  offset?: number
  fileType?: 'musicxml' | 'guitarpro'
}

export class FileService {
  /**
   * Generate a presigned URL for uploading a file
   */
  static async generateUploadUrl(request: FileUploadRequest): Promise<UploadUrlResponse> {
    const response = await fetch(`${API_BASE_URL}/files/upload-url`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      body: JSON.stringify(request),
    })

    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error || 'Failed to generate upload URL')
    }

    const data = await response.json()
    return data.data
  }

  /**
   * Upload file to S3 using presigned URL
   */
  static async uploadToS3(uploadUrl: string, file: File): Promise<void> {
    const response = await fetch(uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': file.type,
      },
      body: file,
    })

    if (!response.ok) {
      throw new Error('Failed to upload file to S3')
    }
  }

  /**
   * Confirm file upload completion
   */
  static async confirmUpload(fileId: string): Promise<FileResponse> {
    const response = await fetch(`${API_BASE_URL}/files/confirm-upload`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      body: JSON.stringify({ fileId }),
    })

    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error || 'Failed to confirm upload')
    }

    const data = await response.json()
    return data.file
  }

  /**
   * Upload a file (complete flow)
   */
  static async uploadFile(
    file: File,
    onProgress?: (progress: number) => void
  ): Promise<FileResponse> {
    onProgress?.(0)

    // Step 1: Generate upload URL
    const uploadData = await this.generateUploadUrl({
      fileName: file.name,
      mimeType: file.type,
      fileSizeBytes: file.size,
    })

    onProgress?.(25)

    // Step 2: Upload to S3
    await this.uploadToS3(uploadData.uploadUrl, file)

    onProgress?.(75)

    // Step 3: Confirm upload
    const fileResponse = await this.confirmUpload(uploadData.fileId)

    onProgress?.(100)

    return fileResponse
  }

  /**
   * List user's files
   */
  static async listFiles(params?: ListFilesParams): Promise<ListFilesResponse> {
    const searchParams = new URLSearchParams()
    
    if (params?.limit) searchParams.append('limit', params.limit.toString())
    if (params?.offset) searchParams.append('offset', params.offset.toString())
    if (params?.fileType) searchParams.append('fileType', params.fileType)

    const url = `${API_BASE_URL}/files${searchParams.toString() ? '?' + searchParams.toString() : ''}`

    const response = await fetch(url, {
      headers: getAuthHeaders(),
    })

    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error || 'Failed to list files')
    }

    const data = await response.json()
    return data.data
  }

  /**
   * Get a specific file
   */
  static async getFile(fileId: string): Promise<FileResponse> {
    const response = await fetch(`${API_BASE_URL}/files/${fileId}`, {
      headers: getAuthHeaders(),
    })

    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error || 'Failed to get file')
    }

    const data = await response.json()
    return data.data
  }

  /**
   * Delete a file
   */
  static async deleteFile(fileId: string): Promise<void> {
    const response = await fetch(`${API_BASE_URL}/files/${fileId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    })

    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error || 'Failed to delete file')
    }
  }

  /**
   * Download file content
   */
  static async downloadFile(downloadUrl: string): Promise<Blob> {
    const response = await fetch(downloadUrl)

    if (!response.ok) {
      throw new Error('Failed to download file')
    }

    return response.blob()
  }
}

// File validation utilities
export function validateFileType(file: File): { isValid: boolean; error?: string } {
  const allowedExtensions = ['.musicxml', '.xml', '.gp3', '.gp4', '.gp5', '.gpx']
  const allowedMimeTypes = [
    'application/vnd.recordare.musicxml',
    'application/vnd.recordare.musicxml+xml',
    'text/xml',
    'application/xml',
    'application/x-guitar-pro',
    'application/octet-stream',
  ]

  const extension = file.name.toLowerCase().substring(file.name.lastIndexOf('.'))
  
  if (!allowedExtensions.includes(extension)) {
    return {
      isValid: false,
      error: `Unsupported file extension: ${extension}. Allowed: ${allowedExtensions.join(', ')}`
    }
  }

  // For file uploads, be more lenient with MIME type validation since browsers
  // may not correctly detect MIME types for music files (especially Guitar Pro files)
  // If we have a valid extension, allow common generic MIME types
  const isValidMimeType = allowedMimeTypes.includes(file.type) || 
    file.type === '' || // Empty MIME type
    file.type === 'application/octet-stream' || // Generic binary
    file.type.startsWith('text/') || // Text-based files
    file.type.startsWith('application/')

  if (!isValidMimeType) {
    return {
      isValid: false,
      error: `Unsupported file type: ${file.type}. Please select a valid music file.`
    }
  }

  const maxSize = 10 * 1024 * 1024 // 10MB
  if (file.size > maxSize) {
    return {
      isValid: false,
      error: `File too large: ${Math.round(file.size / 1024 / 1024)}MB (max: 10MB)`
    }
  }

  return { isValid: true }
}

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes'

  const k = 1024
  const sizes = ['Bytes', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))

  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}