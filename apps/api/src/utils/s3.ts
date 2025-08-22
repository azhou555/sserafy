import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { v4 as uuidv4 } from 'uuid'

// S3 configuration
const s3Client = new S3Client({
  region: process.env.AWS_REGION || 'us-east-1',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
})

const BUCKET_NAME = process.env.S3_BUCKET_NAME!
const SIGNED_URL_EXPIRES_IN = 60 * 5 // 5 minutes

// Allowed file types for music files
export const ALLOWED_MIME_TYPES = [
  'application/vnd.recordare.musicxml',
  'application/vnd.recordare.musicxml+xml',
  'text/xml', // MusicXML can be plain XML
  'application/xml', // MusicXML can be application/xml
  'application/x-guitar-pro', // GP files
  'application/octet-stream', // Some GP files might be detected as this
] as const

export const ALLOWED_FILE_EXTENSIONS = [
  'musicxml',
  'xml',
  'gp3',
  'gp4',
  'gp5',
  'gpx',
] as const

export const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10MB

/**
 * Generate a unique S3 key for a file
 */
export function generateS3Key(userId: string, originalName: string, isShared: boolean = false): string {
  const fileId = uuidv4()
  const extension = originalName.substring(originalName.lastIndexOf('.'))
  const sanitizedName = originalName
    .replace(/[^a-zA-Z0-9.-]/g, '_')
    .substring(0, 100) // Limit filename length
  
  if (isShared) {
    return `shared/files/${fileId}_${sanitizedName}`
  }
  
  return `users/${userId}/files/${fileId}_${sanitizedName}`
}

/**
 * Generate S3 key for shared directory
 */
export function generateSharedS3Key(originalName: string): string {
  return generateS3Key('', originalName, true)
}

/**
 * Generate a presigned URL for uploading a file to S3
 */
export async function generateUploadUrl(
  s3Key: string,
  mimeType: string,
  fileSizeBytes: number
): Promise<string> {
  // Use a default MIME type if empty or invalid
  const safeMimeType = mimeType || 'application/octet-stream'

  if (fileSizeBytes > MAX_FILE_SIZE) {
    throw new Error(`File too large: ${fileSizeBytes} bytes (max: ${MAX_FILE_SIZE})`)
  }

  const command = new PutObjectCommand({
    Bucket: BUCKET_NAME,
    Key: s3Key,
    ContentType: safeMimeType,
    ContentLength: fileSizeBytes,
    // Add metadata
    Metadata: {
      uploadedAt: new Date().toISOString(),
    },
  })

  return getSignedUrl(s3Client, command, { expiresIn: SIGNED_URL_EXPIRES_IN })
}

/**
 * Generate a presigned URL for downloading a file from S3
 */
export async function generateDownloadUrl(s3Key: string): Promise<string> {
  const command = new GetObjectCommand({
    Bucket: BUCKET_NAME,
    Key: s3Key,
  })

  return getSignedUrl(s3Client, command, { expiresIn: SIGNED_URL_EXPIRES_IN })
}

/**
 * Delete a file from S3
 */
export async function deleteFile(s3Key: string): Promise<void> {
  const command = new DeleteObjectCommand({
    Bucket: BUCKET_NAME,
    Key: s3Key,
  })

  await s3Client.send(command)
}

/**
 * Get the public URL for a file (without presigning)
 */
export function getPublicUrl(s3Key: string): string {
  return `https://${BUCKET_NAME}.s3.${process.env.AWS_REGION || 'us-east-1'}.amazonaws.com/${s3Key}`
}

/**
 * Validate file type based on extension and MIME type
 */
export function validateFileType(fileName: string, mimeType: string): { 
  isValid: boolean 
  fileType: string | null 
  error?: string 
} {
  const lastDot = fileName.lastIndexOf('.')
  if (lastDot === -1) {
    return {
      isValid: false,
      fileType: null,
      error: 'File must have an extension'
    }
  }
  const extension = fileName.toLowerCase().substring(lastDot + 1) // skip the dot
  
  if (!ALLOWED_FILE_EXTENSIONS.includes(extension as any)) {
    return {
      isValid: false,
      fileType: null,
      error: `Unsupported file extension: ${extension}. Allowed: ${ALLOWED_FILE_EXTENSIONS.join(', ')}`
    }
  }

  // Be more lenient with MIME type validation since browsers may not correctly
  // detect MIME types for music files (especially Guitar Pro files)
  const isValidMimeType = ALLOWED_MIME_TYPES.includes(mimeType as any) ||
    mimeType === '' ||
    mimeType === 'application/octet-stream' ||
    mimeType.startsWith('text/') ||
    mimeType.startsWith('application/')

  if (!isValidMimeType) {
    return {
      isValid: false,
      fileType: null,
      error: `Unsupported MIME type: ${mimeType}. Allowed: ${ALLOWED_MIME_TYPES.join(', ')}`
    }
  }

  // Determine file type
  let fileType: string
  if (['musicxml', 'xml'].includes(extension)) {
    fileType = 'musicxml'
  } else if (['gp3', 'gp4', 'gp5', 'gpx'].includes(extension)) {
    fileType = 'guitarpro'
  } else {
    return {
      isValid: false,
      fileType: null,
      error: `Unable to determine file type for extension: ${extension}`
    }
  }

  return {
    isValid: true,
    fileType
  }
}

/**
 * List shared files from S3
 */
export async function listSharedFiles(): Promise<string[]> {
  try {
    const command = new ListObjectsV2Command({
      Bucket: BUCKET_NAME,
      Prefix: 'shared/files/',
    })

    const response = await s3Client.send(command)
    return response.Contents?.map(obj => obj.Key!).filter(key => key) || []
  } catch (error) {
    console.error('Error listing shared files:', error)
    return []
  }
}

/**
 * Get file size limit in human readable format
 */
export function getMaxFileSizeString(): string {
  const mb = MAX_FILE_SIZE / (1024 * 1024)
  return `${mb}MB`
}