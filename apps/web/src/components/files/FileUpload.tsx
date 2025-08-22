import React, { useState, useCallback } from 'react'
import { FileService, validateFileType, formatFileSize, type FileResponse } from '../../services/fileService'

interface FileUploadProps {
  onUploadComplete?: (file: FileResponse) => void
  onUploadError?: (error: string) => void
  className?: string
}

export function FileUpload({ onUploadComplete, onUploadError, className = '' }: FileUploadProps) {
  const [isDragging, setIsDragging] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)

    const files = Array.from(e.dataTransfer.files)
    if (files.length > 0) {
      handleFileSelection(files[0])
    }
  }, [])

  const handleFileInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (files && files.length > 0) {
      handleFileSelection(files[0])
    }
  }, [])

  const handleFileSelection = useCallback((file: File) => {
    const validation = validateFileType(file)
    if (!validation.isValid) {
      onUploadError?.(validation.error!)
      return
    }

    setSelectedFile(file)
  }, [onUploadError])

  const handleUpload = useCallback(async () => {
    if (!selectedFile) return

    setIsUploading(true)
    setUploadProgress(0)

    try {
      const fileResponse = await FileService.uploadFile(selectedFile, setUploadProgress)
      onUploadComplete?.(fileResponse)
      setSelectedFile(null)
    } catch (error) {
      onUploadError?.(error instanceof Error ? error.message : 'Upload failed')
    } finally {
      setIsUploading(false)
      setUploadProgress(0)
    }
  }, [selectedFile, onUploadComplete, onUploadError])

  const handleCancel = useCallback(() => {
    setSelectedFile(null)
    setUploadProgress(0)
  }, [])

  return (
    <div className={`file-upload ${className}`}>
      {!selectedFile ? (
        <div
          className={`upload-dropzone ${isDragging ? 'dragging' : ''} ${isUploading ? 'uploading' : ''}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <div className="upload-content">
            <div className="upload-icon">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7,10 12,15 17,10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
            </div>
            <h3>Upload Music Files</h3>
            <p>Drag and drop your MusicXML or Guitar Pro files here, or click to browse</p>
            <p className="file-types">
              Supported: .musicxml, .xml, .gp3, .gp4, .gp5, .gpx (max 10MB)
            </p>
            <input
              type="file"
              accept=".musicxml,.xml,.gp3,.gp4,.gp5,.gpx"
              onChange={handleFileInputChange}
              className="file-input"
              disabled={isUploading}
            />
            <button className="browse-button" disabled={isUploading}>
              Choose Files
            </button>
          </div>
        </div>
      ) : (
        <div className="file-preview">
          <div className="file-info">
            <div className="file-icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14,2 14,8 20,8" />
              </svg>
            </div>
            <div className="file-details">
              <h4>{selectedFile.name}</h4>
              <p>{formatFileSize(selectedFile.size)}</p>
              <p className="file-type">{selectedFile.type || 'Unknown type'}</p>
            </div>
          </div>

          {isUploading && (
            <div className="upload-progress">
              <div className="progress-bar">
                <div
                  className="progress-fill"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
              <span className="progress-text">{uploadProgress}%</span>
            </div>
          )}

          <div className="file-actions">
            <button
              onClick={handleCancel}
              className="cancel-button"
              disabled={isUploading}
            >
              Cancel
            </button>
            <button
              onClick={handleUpload}
              className="upload-button"
              disabled={isUploading}
            >
              {isUploading ? 'Uploading...' : 'Upload'}
            </button>
          </div>
        </div>
      )}

      <style>{`
        .file-upload {
          width: 100%;
          max-width: 600px;
        }

        .upload-dropzone {
          border: 2px dashed #d1d5db;
          border-radius: 12px;
          padding: 48px 24px;
          text-align: center;
          background: #fafafa;
          transition: all 0.2s ease;
          position: relative;
          cursor: pointer;
        }

        .upload-dropzone:hover {
          border-color: #3b82f6;
          background: #f0f9ff;
        }

        .upload-dropzone.dragging {
          border-color: #3b82f6;
          background: #dbeafe;
        }

        .upload-dropzone.uploading {
          pointer-events: none;
          opacity: 0.6;
        }

        .upload-content {
          position: relative;
        }

        .upload-icon {
          margin-bottom: 16px;
          color: #6b7280;
        }

        .upload-icon svg {
          width: 48px;
          height: 48px;
        }

        .upload-dropzone h3 {
          margin: 0 0 8px 0;
          font-size: 20px;
          font-weight: 600;
          color: #1f2937;
        }

        .upload-dropzone p {
          margin: 0 0 8px 0;
          color: #6b7280;
        }

        .file-types {
          font-size: 14px;
          color: #9ca3af;
        }

        .file-input {
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          opacity: 0;
          cursor: pointer;
        }

        .browse-button {
          margin-top: 16px;
          padding: 12px 24px;
          background: #3b82f6;
          color: white;
          border: none;
          border-radius: 8px;
          font-weight: 500;
          cursor: pointer;
          transition: background 0.2s;
          pointer-events: none;
        }

        .browse-button:hover:not(:disabled) {
          background: #2563eb;
        }

        .browse-button:disabled {
          background: #9ca3af;
          cursor: not-allowed;
        }

        .file-preview {
          border: 1px solid #e5e7eb;
          border-radius: 12px;
          padding: 24px;
          background: white;
        }

        .file-info {
          display: flex;
          align-items: center;
          gap: 16px;
          margin-bottom: 16px;
        }

        .file-icon {
          color: #3b82f6;
          flex-shrink: 0;
        }

        .file-details h4 {
          margin: 0 0 4px 0;
          font-size: 16px;
          font-weight: 500;
          color: #1f2937;
        }

        .file-details p {
          margin: 0 0 2px 0;
          font-size: 14px;
          color: #6b7280;
        }

        .file-type {
          font-size: 12px;
          color: #9ca3af;
        }

        .upload-progress {
          margin-bottom: 16px;
        }

        .progress-bar {
          width: 100%;
          height: 8px;
          background: #f3f4f6;
          border-radius: 4px;
          overflow: hidden;
          margin-bottom: 8px;
        }

        .progress-fill {
          height: 100%;
          background: #3b82f6;
          transition: width 0.3s ease;
        }

        .progress-text {
          font-size: 14px;
          color: #6b7280;
        }

        .file-actions {
          display: flex;
          gap: 12px;
          justify-content: flex-end;
        }

        .cancel-button,
        .upload-button {
          padding: 10px 20px;
          border: none;
          border-radius: 6px;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.2s;
        }

        .cancel-button {
          background: #f3f4f6;
          color: #6b7280;
        }

        .cancel-button:hover:not(:disabled) {
          background: #e5e7eb;
        }

        .upload-button {
          background: #3b82f6;
          color: white;
        }

        .upload-button:hover:not(:disabled) {
          background: #2563eb;
        }

        .cancel-button:disabled,
        .upload-button:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }
      `}</style>
    </div>
  )
}