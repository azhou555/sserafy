import React, { useEffect, useRef, useState } from 'react'
import { FileService, type FileResponse } from '../../services/fileService'
import { FontStyles } from 'opensheetmusicdisplay'

interface MusicRendererProps {
  file: FileResponse
  className?: string
}

// Lazy loading for heavy music libraries
let OSMD: any = null
let AlphaTab: any = null

async function loadOSMD() {
  if (!OSMD) {
    try {
      const osmdModule = await import('opensheetmusicdisplay')
      OSMD = osmdModule
    } catch (error) {
      console.warn('Failed to load OSMD:', error)
    }
  }
  return OSMD
}

async function loadAlphaTab() {
  if (!AlphaTab) {
    try {
      const alphaTabModule = await import('@coderline/alphatab')
      AlphaTab = alphaTabModule
    } catch (error) {
      console.warn('Failed to load AlphaTab:', error)
    }
  }
  return AlphaTab
}

export function MusicRenderer({ file, className = '' }: MusicRendererProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [renderMode, setRenderMode] = useState<'standard' | 'tablature' | 'both'>('standard')
  const [osmdInstance, setOsmdInstance] = useState<any>(null)
  const [fileContent, setFileContent] = useState<string | null>(null)

  // Load file content
  useEffect(() => {
    const loadContent = async () => {
      if (!file.downloadUrl) {
        setError('No download URL available')
        setLoading(false)
        return
      }

      try {
        setLoading(true)
        setError(null)
        
        const blob = await FileService.downloadFile(file.downloadUrl)
        const content = await blob.text()
        setFileContent(content)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load file content')
      } finally {
        setLoading(false)
      }
    }

    loadContent()
  }, [file.downloadUrl])

  // Render music notation
  useEffect(() => {
    if (!containerRef.current || !fileContent || loading || error) {
      return
    }

    const renderNotation = async () => {
      try {
        setLoading(true)
        setError(null)

        if (file.fileType === 'musicxml') {
          await renderMusicXML(fileContent, containerRef.current!)
        } else if (file.fileType === 'guitarpro') {
          await renderGuitarPro(fileContent, containerRef.current!)
        } else {
          setError('Unsupported file type for rendering')
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to render music')
      } finally {
        setLoading(false)
      }
    }

    renderNotation()
  }, [fileContent, file.fileType, renderMode])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (osmdInstance) {
        try {
          osmdInstance.clear()
        } catch (e) {
          console.warn('Error clearing OSMD instance:', e)
        }
      }
    }
  }, [osmdInstance])

  const renderMusicXML = async (content: string, container: HTMLElement) => {
    const OSMDModule = await loadOSMD()
    if (!OSMDModule) {
      throw new Error('Failed to load music notation renderer')
    }

    // Clear previous content
    container.innerHTML = ''

    try {
      const osmd = new OSMDModule.OpenSheetMusicDisplay(container, {
        autoResize: true,
        backend: 'svg',
        drawTitle: true,
        drawComposer: true,
        drawCredits: true,
        drawPartNames: true,
        coloringMode: 0, // No coloring
        cursorsOptions: [{
          type: 0, // Standard cursor
          color: '#3b82f6',
          alpha: 0.3
        }],
      })

      await osmd.load(content)
      osmd.render()
      setOsmdInstance(osmd)
    } catch (err) {
      throw new Error(`Failed to render MusicXML: ${err instanceof Error ? err.message : 'Unknown error'}`)
    }
  }

  const renderGuitarPro = async (content: string, container: HTMLElement) => {
    // For Guitar Pro files, we'd need a specialized library
    // This is a placeholder implementation
    container.innerHTML = `
      <div style="padding: 40px; text-align: center; border: 2px dashed #d1d5db; border-radius: 8px;">
        <h3 style="margin: 0 0 16px 0; color: #6b7280;">Guitar Pro Rendering</h3>
        <p style="margin: 0; color: #9ca3af;">
          Guitar Pro file rendering requires additional setup.<br>
          File: ${file.originalName}
        </p>
        <div style="margin-top: 20px;">
          <button 
            onclick="window.open('${file.downloadUrl}', '_blank')"
            style="padding: 8px 16px; background: #3b82f6; color: white; border: none; border-radius: 6px; cursor: pointer;"
          >
            Download File
          </button>
        </div>
      </div>
    `
  }

  const handleRenderModeChange = (mode: 'standard' | 'tablature' | 'both') => {
    setRenderMode(mode)
  }

  const handleZoomIn = () => {
    if (osmdInstance) {
      try {
        osmdInstance.zoom *= 1.2
        osmdInstance.render()
      } catch (e) {
        console.warn('Error zooming in:', e)
      }
    }
  }

  const handleZoomOut = () => {
    if (osmdInstance) {
      try {
        osmdInstance.zoom *= 0.8
        osmdInstance.render()
      } catch (e) {
        console.warn('Error zooming out:', e)
      }
    }
  }

  const handleResetZoom = () => {
    if (osmdInstance) {
      try {
        osmdInstance.zoom = 1.0
        osmdInstance.render()
      } catch (e) {
        console.warn('Error resetting zoom:', e)
      }
    }
  }

  if (loading) {
    return (
      <div className={`music-renderer ${className}`}>
        <div className="loading-state">
          <div className="spinner" />
          <span>Loading music notation...</span>
        </div>
        <style>{`
          .loading-state {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 12px;
            padding: 60px;
            color: #6b7280;
          }
          .spinner {
            width: 24px;
            height: 24px;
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
      <div className={`music-renderer ${className}`}>
        <div className="error-state">
          <div className="error-icon">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <circle cx="12" cy="12" r="10" />
              <line x1="15" y1="9" x2="9" y2="15" />
              <line x1="9" y1="9" x2="15" y2="15" />
            </svg>
          </div>
          <h3>Failed to render music</h3>
          <p>{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="retry-button"
          >
            Retry
          </button>
        </div>
        <style>{`
          .error-state {
            text-align: center;
            padding: 60px;
            color: #dc2626;
          }
          .error-icon {
            margin-bottom: 16px;
            opacity: 0.5;
          }
          .error-state h3 {
            margin: 0 0 8px 0;
            font-size: 18px;
            font-weight: 600;
          }
          .error-state p {
            margin: 0 0 20px 0;
            color: #6b7280;
          }
          .retry-button {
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
    <div className={`music-renderer ${className}`}>
      <div className="renderer-header">
        <div className="file-info">
          <h3>{file.originalName}</h3>
          <span className="file-type">{file.fileType.toUpperCase()}</span>
        </div>
        
        <div className="controls">
          {file.fileType === 'musicxml' && (
            <div className="render-mode-controls">
              <button
                className={`mode-button ${renderMode === 'standard' ? 'active' : ''}`}
                onClick={() => handleRenderModeChange('standard')}
              >
                Standard
              </button>
              <button
                className={`mode-button ${renderMode === 'tablature' ? 'active' : ''}`}
                onClick={() => handleRenderModeChange('tablature')}
              >
                Tab
              </button>
              <button
                className={`mode-button ${renderMode === 'both' ? 'active' : ''}`}
                onClick={() => handleRenderModeChange('both')}
              >
                Both
              </button>
            </div>
          )}
          
          <div className="zoom-controls">
            <button onClick={handleZoomOut} className="zoom-button" title="Zoom Out">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <circle cx="11" cy="11" r="8" />
                <path d="M21 21l-4.35-4.35" />
                <line x1="8" y1="11" x2="14" y2="11" />
              </svg>
            </button>
            <button onClick={handleResetZoom} className="zoom-button" title="Reset Zoom">
              100%
            </button>
            <button onClick={handleZoomIn} className="zoom-button" title="Zoom In">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <circle cx="11" cy="11" r="8" />
                <path d="M21 21l-4.35-4.35" />
                <line x1="11" y1="8" x2="11" y2="14" />
                <line x1="8" y1="11" x2="14" y2="11" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      <div className="renderer-container" ref={containerRef} />

      <style>{`
        .music-renderer {
          width: 100%;
          border: 1px solid #e5e7eb;
          border-radius: 12px;
          background: white;
          overflow: hidden;
        }

        .renderer-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 16px 20px;
          border-bottom: 1px solid #e5e7eb;
          background: #f9fafb;
        }

        .file-info {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .file-info h3 {
          margin: 0;
          font-size: 16px;
          font-weight: 600;
          color: #1f2937;
        }

        .file-type {
          font-size: 12px;
          background: #3b82f6;
          color: white;
          padding: 2px 8px;
          border-radius: 4px;
          font-weight: 500;
        }

        .controls {
          display: flex;
          gap: 16px;
          align-items: center;
        }

        .render-mode-controls {
          display: flex;
          border: 1px solid #d1d5db;
          border-radius: 6px;
          overflow: hidden;
        }

        .mode-button {
          padding: 6px 12px;
          border: none;
          background: white;
          color: #6b7280;
          cursor: pointer;
          transition: all 0.2s;
          font-size: 14px;
        }

        .mode-button:not(:last-child) {
          border-right: 1px solid #d1d5db;
        }

        .mode-button:hover {
          background: #f3f4f6;
        }

        .mode-button.active {
          background: #3b82f6;
          color: white;
        }

        .zoom-controls {
          display: flex;
          gap: 4px;
          align-items: center;
        }

        .zoom-button {
          padding: 6px;
          border: 1px solid #d1d5db;
          background: white;
          color: #6b7280;
          border-radius: 4px;
          cursor: pointer;
          transition: all 0.2s;
          font-size: 12px;
          min-width: 32px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .zoom-button:hover {
          border-color: #3b82f6;
          color: #3b82f6;
        }

        .renderer-container {
          padding: 20px;
          min-height: 400px;
          overflow: auto;
        }

        /* Responsive adjustments */
        @media (max-width: 768px) {
          .renderer-header {
            flex-direction: column;
            gap: 12px;
            align-items: stretch;
          }

          .controls {
            justify-content: space-between;
          }

          .renderer-container {
            padding: 16px;
          }
        }
      `}</style>
    </div>
  )
}