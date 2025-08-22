import React, { useState } from 'react'
import { FileUpload } from '../components/files/FileUpload'
import { FileList } from '../components/files/FileList'
import { MusicRenderer } from '../components/music/MusicRenderer'
import { useTheme } from '../hooks/useTheme'
import type { FileResponse } from '../services/fileService'

export function Files() {
  const { isDark } = useTheme()
  const [refreshTrigger, setRefreshTrigger] = useState(0)
  const [selectedFile, setSelectedFile] = useState<FileResponse | null>(null)
  const [notification, setNotification] = useState<{
    type: 'success' | 'error'
    message: string
  } | null>(null)

  const handleUploadComplete = (file: FileResponse) => {
    setNotification({
      type: 'success',
      message: `File "${file.originalName}" uploaded successfully!`
    })
    setRefreshTrigger(prev => prev + 1)
    setTimeout(() => setNotification(null), 5000)
  }

  const handleUploadError = (error: string) => {
    setNotification({
      type: 'error',
      message: error
    })
    setTimeout(() => setNotification(null), 5000)
  }

  const handleFileSelect = (file: FileResponse) => {
    setSelectedFile(file)
  }

  const handleCloseViewer = () => {
    setSelectedFile(null)
  }

  const handleFileDelete = (fileId: string) => {
    setRefreshTrigger(prev => prev + 1)
    setNotification({
      type: 'success',
      message: 'File deleted successfully'
    })
    setTimeout(() => setNotification(null), 3000)
  }

  const dismissNotification = () => {
    setNotification(null)
  }

  return (
    <div className="files-page">
      <div className="page-header">
        <h1>Music Files</h1>
        <p>Upload and manage your MusicXML and Guitar Pro files</p>
      </div>

      {notification && (
        <div className={`notification ${notification.type}`}>
          <div className="notification-content">
            <span>{notification.message}</span>
            <button
              onClick={dismissNotification}
              className="notification-close"
              aria-label="Dismiss notification"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {selectedFile ? (
        <div className="viewer-section">
          <div className="viewer-header">
            <button
              onClick={handleCloseViewer}
              className="back-button"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <path d="M19 12H5" />
                <path d="M12 19l-7-7 7-7" />
              </svg>
              Back to Files
            </button>
          </div>
          <MusicRenderer file={selectedFile} />
        </div>
      ) : (
        <div className="files-content">
          <div className="upload-section">
            <FileUpload
              onUploadComplete={handleUploadComplete}
              onUploadError={handleUploadError}
              className="file-upload-component"
            />
          </div>

          <div className="list-section">
            <FileList
              onFileSelect={handleFileSelect}
              onFileDelete={handleFileDelete}
              refreshTrigger={refreshTrigger}
            />
          </div>
        </div>
      )}

      <style>{`
        .files-page {
          max-width: 1200px;
          margin: 0 auto;
          padding: 24px;
        }

        .page-header {
          margin-bottom: 32px;
          text-align: center;
        }

        .page-header h1 {
          margin: 0 0 8px 0;
          font-size: 32px;
          font-weight: 700;
          color: ${isDark ? '#f9fafb' : '#1f2937'};
        }

        .page-header p {
          margin: 0;
          font-size: 16px;
          color: ${isDark ? '#d1d5db' : '#6b7280'};
        }

        .notification {
          margin-bottom: 24px;
          border-radius: 8px;
          padding: 16px;
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        .notification.success {
          background: #ecfdf5;
          border: 1px solid #a7f3d0;
          color: #065f46;
        }

        .notification.error {
          background: #fef2f2;
          border: 1px solid #fecaca;
          color: #991b1b;
        }

        .notification-content {
          display: flex;
          align-items: center;
          justify-content: space-between;
          width: 100%;
        }

        .notification-close {
          background: none;
          border: none;
          cursor: pointer;
          padding: 4px;
          border-radius: 4px;
          color: inherit;
          opacity: 0.7;
          transition: opacity 0.2s;
        }

        .notification-close:hover {
          opacity: 1;
        }

        .files-content {
          display: grid;
          gap: 32px;
        }

        .upload-section {
          display: flex;
          justify-content: center;
        }

        .file-upload-component {
          width: 100%;
          max-width: 600px;
        }

        .list-section {
          width: 100%;
        }

        .viewer-section {
          width: 100%;
        }

        .viewer-header {
          margin-bottom: 20px;
        }

        .back-button {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 8px 16px;
          background: ${isDark ? '#374151' : '#f3f4f6'};
          color: ${isDark ? '#d1d5db' : '#6b7280'};
          border: 1px solid ${isDark ? '#4b5563' : '#d1d5db'};
          border-radius: 6px;
          cursor: pointer;
          transition: all 0.2s;
          font-size: 14px;
        }

        .back-button:hover {
          background: ${isDark ? '#4b5563' : '#e5e7eb'};
          color: ${isDark ? '#f9fafb' : '#374151'};
        }

        @media (max-width: 768px) {
          .files-page {
            padding: 16px;
          }

          .page-header h1 {
            font-size: 28px;
          }

          .files-content {
            gap: 24px;
          }
        }
      `}</style>
    </div>
  )
}