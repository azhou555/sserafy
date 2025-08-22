import React, { useState, useEffect } from 'react'
import { FileService, formatFileSize, type FileResponse, type ListFilesParams } from '../../services/fileService'
import { useTheme } from '../../hooks/useTheme'

interface FileListProps {
  onFileSelect?: (file: FileResponse) => void
  onFileDelete?: (fileId: string) => void
  refreshTrigger?: number
  className?: string
}

export function FileList({ onFileSelect, onFileDelete, refreshTrigger, className = '' }: FileListProps) {
  const { isDark } = useTheme()
  const [files, setFiles] = useState<FileResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<'all' | 'musicxml' | 'guitarpro'>('all')
  const [deletingFileId, setDeletingFileId] = useState<string | null>(null)

  const loadFiles = async () => {
    try {
      setLoading(true)
      setError(null)

      const params: ListFilesParams = { limit: 50 }
      if (filter !== 'all') {
        params.fileType = filter
      }

      const response = await FileService.listFiles(params)
      setFiles(response.files)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load files')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadFiles()
  }, [filter, refreshTrigger])

  const handleDelete = async (fileId: string) => {
    if (!confirm('Are you sure you want to delete this file?')) {
      return
    }

    setDeletingFileId(fileId)
    try {
      await FileService.deleteFile(fileId)
      setFiles(files.filter(f => f.id !== fileId))
      onFileDelete?.(fileId)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete file')
    } finally {
      setDeletingFileId(null)
    }
  }

  const handleDownload = async (file: FileResponse) => {
    if (!file.downloadUrl) {
      alert('Download URL not available')
      return
    }

    try {
      const blob = await FileService.downloadFile(file.downloadUrl)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = file.originalName
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to download file')
    }
  }

  const getFileIcon = (fileType: string) => {
    switch (fileType) {
      case 'musicxml':
        return (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <path d="M9 18V5l12-2v13" />
            <circle cx="6" cy="18" r="3" />
            <circle cx="18" cy="16" r="3" />
          </svg>
        )
      case 'guitarpro':
        return (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2z" />
            <path d="M8 12h8" />
            <path d="M12 8v8" />
          </svg>
        )
      default:
        return (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14,2 14,8 20,8" />
          </svg>
        )
    }
  }

  if (loading) {
    return (
      <div className={`file-list ${className}`}>
        <div className="loading">
          <div className="spinner" />
          <span>Loading files...</span>
        </div>
        <style>{`
          .loading {
            display: flex;
            align-items: center;
            gap: 12px;
            padding: 40px;
            justify-content: center;
            color: ${isDark ? '#9ca3af' : '#6b7280'};
          }
          .spinner {
            width: 20px;
            height: 20px;
            border: 2px solid #f3f4f6;
            border-top: 2px solid #3b82f6;
            border-radius: 50%;
            animation: spin 1s linear infinite;
          }
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    )
  }

  if (error) {
    return (
      <div className={`file-list ${className}`}>
        <div className="error">
          <p>Error: {error}</p>
          <button onClick={loadFiles} className="retry-button">
            Retry
          </button>
        </div>
        <style>{`
          .error {
            padding: 24px;
            text-align: center;
            color: #dc2626;
          }
          .retry-button {
            margin-top: 12px;
            padding: 8px 16px;
            background: #3b82f6;
            color: white;
            border: none;
            border-radius: 6px;
            cursor: pointer;
          }
          .retry-button:hover {
            background: #2563eb;
          }
        `}</style>
      </div>
    )
  }

  return (
    <div className={`file-list ${className}`}>
      <div className="file-list-header">
        <h3>Your Music Files</h3>
        <div className="filters">
          <button
            className={`filter-button ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            All ({files.length})
          </button>
          <button
            className={`filter-button ${filter === 'musicxml' ? 'active' : ''}`}
            onClick={() => setFilter('musicxml')}
          >
            MusicXML
          </button>
          <button
            className={`filter-button ${filter === 'guitarpro' ? 'active' : ''}`}
            onClick={() => setFilter('guitarpro')}
          >
            Guitar Pro
          </button>
        </div>
      </div>

      {files.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14,2 14,8 20,8" />
            </svg>
          </div>
          <p>No files uploaded yet</p>
          <p className="empty-subtitle">Upload some music files to get started</p>
        </div>
      ) : (
        <div className="file-grid">
          {files.map((file) => (
            <div key={file.id} className="file-item">
              <div className="file-header">
                <div className="file-icon-wrapper">
                  <div className="file-icon">
                    {getFileIcon(file.fileType)}
                  </div>
                  <div className="file-badges">
                    <span className="file-type-badge">{file.fileType}</span>
                    {file.isShared && (
                      <span className="shared-badge" title="Shared with all users">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                          <circle cx="9" cy="7" r="4" />
                          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                        </svg>
                        Shared
                      </span>
                    )}
                  </div>
                </div>
                <div className="file-actions">
                  <button
                    onClick={() => onFileSelect?.(file)}
                    className="action-button view-button"
                    title="View/Render"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  </button>
                  <button
                    onClick={() => handleDownload(file)}
                    className="action-button download-button"
                    title="Download"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="7,10 12,15 17,10" />
                      <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                  </button>
                  <button
                    onClick={() => handleDelete(file.id)}
                    className="action-button delete-button"
                    disabled={deletingFileId === file.id}
                    title="Delete"
                  >
                    {deletingFileId === file.id ? (
                      <div className="spinner-small" />
                    ) : (
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                        <polyline points="3,6 5,6 21,6" />
                        <path d="m19,6v14a2,2 0 0,1 -2,2H7a2,2 0 0,1 -2,-2V6m3,0V4a2,2 0 0,1 2,-2h4a2,2 0 0,1 2,2v2" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              <div className="file-content">
                <h4 className="file-name" title={file.originalName}>
                  {file.originalName}
                </h4>
                <div className="file-meta">
                  <span className="file-size">{formatFileSize(file.fileSize)}</span>
                  <span className="file-date">
                    {new Date(file.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <div className="file-status">
                  {file.processed ? (
                    <span className="status-processed">✓ Processed</span>
                  ) : (
                    <span className="status-pending">⏳ Processing</span>
                  )}
                  {file.processingError && (
                    <span className="status-error" title={file.processingError}>
                      ⚠ Error
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <style>{`
        .file-list {
          width: 100%;
        }

        .file-list-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 24px;
          padding-bottom: 16px;
          border-bottom: 1px solid ${isDark ? '#374151' : '#e5e7eb'};
        }

        .file-list-header h3 {
          margin: 0;
          font-size: 20px;
          font-weight: 600;
          color: ${isDark ? '#f9fafb' : '#1f2937'};
        }

        .filters {
          display: flex;
          gap: 8px;
        }

        .filter-button {
          padding: 6px 12px;
          border: 1px solid ${isDark ? '#4b5563' : '#d1d5db'};
          background: ${isDark ? '#1f2937' : 'white'};
          color: ${isDark ? '#d1d5db' : '#6b7280'};
          border-radius: 6px;
          font-size: 14px;
          cursor: pointer;
          transition: all 0.2s;
        }

        .filter-button:hover {
          border-color: #3b82f6;
          color: #3b82f6;
        }

        .filter-button.active {
          background: #3b82f6;
          color: white;
          border-color: #3b82f6;
        }

        .empty-state {
          text-align: center;
          padding: 60px 24px;
          color: ${isDark ? '#9ca3af' : '#6b7280'};
        }

        .empty-icon {
          margin-bottom: 16px;
          opacity: 0.5;
        }

        .empty-subtitle {
          font-size: 14px;
          color: ${isDark ? '#6b7280' : '#9ca3af'};
        }

        .file-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
          gap: 16px;
        }

        .file-item {
          border: 1px solid ${isDark ? '#374151' : '#e5e7eb'};
          border-radius: 12px;
          padding: 16px;
          background: ${isDark ? '#1f2937' : 'white'};
          transition: all 0.2s;
        }

        .file-item:hover {
          border-color: #3b82f6;
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
        }

        .file-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 12px;
        }

        .file-icon-wrapper {
          display: flex;
          align-items: flex-start;
          gap: 8px;
        }

        .file-icon {
          color: #3b82f6;
          margin-top: 2px;
        }

        .file-badges {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .file-type-badge {
          font-size: 12px;
          background: ${isDark ? '#374151' : '#f3f4f6'};
          color: ${isDark ? '#d1d5db' : '#6b7280'};
          padding: 2px 8px;
          border-radius: 4px;
          text-transform: uppercase;
          font-weight: 500;
          width: fit-content;
        }

        .shared-badge {
          font-size: 11px;
          background: #ecfdf5;
          color: #065f46;
          padding: 2px 6px;
          border-radius: 3px;
          font-weight: 500;
          display: flex;
          align-items: center;
          gap: 4px;
          width: fit-content;
          border: 1px solid #a7f3d0;
        }

        .file-actions {
          display: flex;
          gap: 4px;
        }

        .action-button {
          padding: 6px;
          border: none;
          border-radius: 4px;
          cursor: pointer;
          transition: all 0.2s;
          background: transparent;
        }

        .view-button {
          color: #3b82f6;
        }

        .view-button:hover {
          background: #eff6ff;
        }

        .download-button {
          color: #10b981;
        }

        .download-button:hover {
          background: #ecfdf5;
        }

        .delete-button {
          color: #ef4444;
        }

        .delete-button:hover:not(:disabled) {
          background: #fef2f2;
        }

        .delete-button:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .spinner-small {
          width: 16px;
          height: 16px;
          border: 2px solid #f3f4f6;
          border-top: 2px solid #ef4444;
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }

        .file-content {
          flex: 1;
        }

        .file-name {
          margin: 0 0 8px 0;
          font-size: 16px;
          font-weight: 500;
          color: ${isDark ? '#f9fafb' : '#1f2937'};
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .file-meta {
          display: flex;
          justify-content: space-between;
          margin-bottom: 8px;
          font-size: 14px;
          color: ${isDark ? '#9ca3af' : '#6b7280'};
        }

        .file-status {
          display: flex;
          gap: 8px;
          font-size: 12px;
        }

        .status-processed {
          color: #10b981;
        }

        .status-pending {
          color: #f59e0b;
        }

        .status-error {
          color: #ef4444;
          cursor: help;
        }

        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  )
}