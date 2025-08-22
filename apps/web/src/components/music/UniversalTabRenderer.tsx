import React, { useEffect, useRef, useState, useCallback } from 'react'
import { TabDetail } from '../../services/tabService'

interface UniversalTabRendererProps {
  tabData: TabDetail
  className?: string
  showCursor?: boolean
  currentPosition?: { measure: number; beat: number }
  onPositionChange?: (position: { measure: number; beat: number }) => void
  practiceMode?: boolean
  highlightedNote?: string
  onNoteClick?: (note: string) => void
  feedbackMode?: boolean
  zoom?: number
}

// Lazy loading for music libraries
let OSMD: any = null
let AlphaTab: any = null

async function loadOSMD() {
  if (!OSMD) {
    try {
      const osmdModule = await import('opensheetmusicdisplay')
      OSMD = osmdModule.OpenSheetMusicDisplay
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
      AlphaTab = alphaTabModule.default || alphaTabModule
    } catch (error) {
      console.warn('Failed to load AlphaTab:', error)
    }
  }
  return AlphaTab
}

export function UniversalTabRenderer({
  tabData,
  className = '',
  showCursor = false,
  currentPosition,
  onPositionChange,
  practiceMode = false,
  highlightedNote,
  onNoteClick,
  feedbackMode = false,
  zoom = 1
}: UniversalTabRendererProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [renderer, setRenderer] = useState<'osmd' | 'alphatab' | 'fallback' | null>(null)
  const [rendererInstance, setRendererInstance] = useState<any>(null)
  const [currentZoom, setCurrentZoom] = useState(zoom)
  const [viewMode, setViewMode] = useState<'notation' | 'tablature' | 'both'>('both')
  const [cursorPosition, setCursorPosition] = useState<{ x: number; y: number } | null>(null)

  // Determine which renderer to use based on file type and content
  const determineRenderer = useCallback((content: string): 'osmd' | 'alphatab' | 'fallback' => {
    if (tabData.notation === 'alphatab' || content.includes('\\track') || content.includes('\\tuning')) {
      return 'alphatab'
    }
    if (tabData.notation === 'musicxml' || content.includes('<?xml') || content.includes('<score-partwise')) {
      return 'osmd'
    }
    return 'fallback'
  }, [tabData.notation])

  // Load and render tab content
  useEffect(() => {
    const loadAndRender = async () => {
      if (!containerRef.current) return

      try {
        setLoading(true)
        setError(null)

        // Fetch tab content
        let content = ''
        if (tabData.content) {
          content = tabData.content
        } else if (tabData.sourceUrl) {
          const response = await fetch(tabData.sourceUrl)
          content = await response.text()
        } else {
          throw new Error('No tab content available')
        }

        const rendererType = determineRenderer(content)
        setRenderer(rendererType)

        // Clear container
        containerRef.current.innerHTML = ''

        if (rendererType === 'alphatab') {
          await renderWithAlphaTab(content, containerRef.current)
        } else if (rendererType === 'osmd') {
          await renderWithOSMD(content, containerRef.current)
        } else {
          renderFallback(content, containerRef.current)
        }

      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to render tab')
        renderErrorState(containerRef.current!)
      } finally {
        setLoading(false)
      }
    }

    loadAndRender()
  }, [tabData, determineRenderer, viewMode])

  // AlphaTab renderer
  const renderWithAlphaTab = async (content: string, container: HTMLElement) => {
    const AlphaTabModule = await loadAlphaTab()
    if (!AlphaTabModule) {
      throw new Error('Failed to load AlphaTab renderer')
    }

    try {
      const settings = {
        file: content,
        player: {
          enablePlayer: practiceMode,
          soundFont: '/soundfonts/MusyngKite.sf2',
          scrollElement: container
        },
        display: {
          scale: currentZoom,
          stretchForce: 0.8,
          layoutMode: viewMode === 'notation' ? 'page' : 'horizontal',
          staveProfile: viewMode === 'notation' ? 'default' : 'tab'
        },
        notation: {
          elements: {
            scoreTitle: true,
            scoreSubTitle: true,
            scoreArtist: true,
            scoreAlbum: true,
            tuning: true,
            trackNames: true,
            chordDiagrams: true,
            rhythmBeams: true,
            rhythmBrackets: true,
            effectSlur: true,
            effectBend: true,
            effectTapping: true,
            effectFadeIn: true,
            effectHarmonic: true,
            effectPalmMute: true,
            effectLetRing: true,
            effectPickStroke: true,
            effectSlap: true,
            effectTap: true
          },
          rhythmMode: 'showwithbars',
          rhythmHeight: 15
        }
      }

      // Show both notation and tablature based on view mode
      if (viewMode === 'both') {
        settings.display.staveProfile = 'default'
      }

      const api = new AlphaTabModule.AlphaTabApi(container, settings)
      
      // Set up event listeners for practice mode
      if (practiceMode && onPositionChange) {
        api.playerPositionChanged.on((e: any) => {
          const measure = Math.floor(e.currentTick / (api.score.masterVolume || 960)) + 1
          const beat = Math.floor((e.currentTick % (api.score.masterVolume || 960)) / 240) + 1
          onPositionChange({ measure, beat })
        })
      }

      setRendererInstance(api)
    } catch (err) {
      throw new Error(`AlphaTab rendering failed: ${err instanceof Error ? err.message : 'Unknown error'}`)
    }
  }

  // OSMD renderer  
  const renderWithOSMD = async (content: string, container: HTMLElement) => {
    const OSMDClass = await loadOSMD()
    if (!OSMDClass) {
      throw new Error('Failed to load OSMD renderer')
    }

    try {
      const osmd = new OSMDClass(container, {
        autoResize: true,
        backend: 'svg',
        drawTitle: true,
        drawComposer: true,
        drawCredits: true,
        drawPartNames: true,
        coloringMode: 0,
        cursorsOptions: showCursor ? [{
          type: 0,
          color: '#3b82f6',
          alpha: 0.5
        }] : [],
        followCursor: practiceMode,
        drawingParameters: viewMode
      })

      await osmd.load(content)
      osmd.zoom = currentZoom
      osmd.render()
      
      setRendererInstance(osmd)
    } catch (err) {
      throw new Error(`OSMD rendering failed: ${err instanceof Error ? err.message : 'Unknown error'}`)
    }
  }

  // Fallback renderer for basic text tabs
  const renderFallback = (content: string, container: HTMLElement) => {
    const isTabFormat = content.includes('E|') || content.includes('e|') || 
                       /^\s*[EADGBE]\|/.test(content)

    if (isTabFormat) {
      renderTextTab(content, container)
    } else {
      renderPlainText(content, container)
    }
  }

  const renderTextTab = (content: string, container: HTMLElement) => {
    const lines = content.split('\n').filter(line => line.trim())
    
    container.innerHTML = `
      <div class="text-tab-container">
        <div class="tab-header">
          <h3>${tabData.title}</h3>
          <p>by ${tabData.artist}</p>
          ${tabData.tuning ? `<p class="tuning">Tuning: ${tabData.tuning}</p>` : ''}
        </div>
        <pre class="tab-content">${lines.map((line, i) => 
          `<div class="tab-line" data-line="${i}">${line}</div>`
        ).join('')}</pre>
      </div>
      <style>
        .text-tab-container {
          font-family: 'Courier New', monospace;
          background: white;
          border-radius: 8px;
          padding: 20px;
        }
        .tab-header h3 {
          margin: 0 0 4px 0;
          font-size: 18px;
          font-weight: bold;
        }
        .tab-header p {
          margin: 0 0 4px 0;
          color: #666;
          font-size: 14px;
        }
        .tuning {
          font-weight: 500;
          color: #333 !important;
        }
        .tab-content {
          font-size: 14px;
          line-height: 1.4;
          white-space: pre;
          overflow-x: auto;
          background: #f8f9fa;
          padding: 16px;
          border-radius: 6px;
          border: 1px solid #e9ecef;
        }
        .tab-line {
          position: relative;
          margin: 2px 0;
        }
        .tab-line.current-position {
          background: rgba(59, 130, 246, 0.1);
          border-radius: 2px;
        }
      </style>
    `

    // Highlight current position if provided
    if (currentPosition && showCursor) {
      updateTabCursor(container, currentPosition)
    }
  }

  const renderPlainText = (content: string, container: HTMLElement) => {
    container.innerHTML = `
      <div class="plain-text-container">
        <div class="tab-header">
          <h3>${tabData.title}</h3>
          <p>by ${tabData.artist}</p>
        </div>
        <pre class="text-content">${content}</pre>
      </div>
      <style>
        .plain-text-container {
          background: white;
          border-radius: 8px;
          padding: 20px;
        }
        .text-content {
          font-family: 'Courier New', monospace;
          font-size: 14px;
          line-height: 1.6;
          white-space: pre-wrap;
          background: #f8f9fa;
          padding: 16px;
          border-radius: 6px;
          border: 1px solid #e9ecef;
          overflow-x: auto;
        }
      </style>
    `
  }

  const renderErrorState = (container: HTMLElement) => {
    container.innerHTML = `
      <div class="error-container">
        <div class="error-icon">⚠️</div>
        <h3>Failed to render tab</h3>
        <p>${error}</p>
        <div class="tab-info">
          <p><strong>${tabData.title}</strong> by ${tabData.artist}</p>
          ${tabData.sourceUrl ? `<a href="${tabData.sourceUrl}" target="_blank" class="download-link">Download Original</a>` : ''}
        </div>
      </div>
      <style>
        .error-container {
          text-align: center;
          padding: 40px;
          background: #fef2f2;
          border: 1px solid #fecaca;
          border-radius: 8px;
          color: #dc2626;
        }
        .error-icon {
          font-size: 48px;
          margin-bottom: 16px;
        }
        .tab-info {
          margin-top: 20px;
          padding-top: 20px;
          border-top: 1px solid #fecaca;
          color: #6b7280;
        }
        .download-link {
          color: #3b82f6;
          text-decoration: none;
          font-weight: 500;
        }
        .download-link:hover {
          text-decoration: underline;
        }
      </style>
    `
  }

  // Update cursor position for text tabs
  const updateTabCursor = (container: HTMLElement, position: { measure: number; beat: number }) => {
    const lines = container.querySelectorAll('.tab-line')
    lines.forEach((line, index) => {
      line.classList.remove('current-position')
      // Simple approximation - highlight line based on measure
      if (index === Math.floor((position.measure - 1) / 2)) {
        line.classList.add('current-position')
      }
    })
  }

  // Update position when currentPosition changes
  useEffect(() => {
    if (currentPosition && showCursor && containerRef.current && renderer === 'fallback') {
      updateTabCursor(containerRef.current, currentPosition)
    }
  }, [currentPosition, showCursor, renderer])

  // Update zoom when prop changes
  useEffect(() => {
    setCurrentZoom(zoom)
  }, [zoom])

  // Control functions
  const handleZoomIn = useCallback(() => {
    const newZoom = Math.min(currentZoom * 1.2, 3.0)
    setCurrentZoom(newZoom)
    
    if (rendererInstance) {
      if (renderer === 'osmd') {
        rendererInstance.zoom = newZoom
        rendererInstance.render()
      } else if (renderer === 'alphatab') {
        rendererInstance.settings.display.scale = newZoom
        rendererInstance.render()
      }
    }
  }, [currentZoom, rendererInstance, renderer])

  const handleZoomOut = useCallback(() => {
    const newZoom = Math.max(currentZoom * 0.8, 0.5)
    setCurrentZoom(newZoom)
    
    if (rendererInstance) {
      if (renderer === 'osmd') {
        rendererInstance.zoom = newZoom
        rendererInstance.render()
      } else if (renderer === 'alphatab') {
        rendererInstance.settings.display.scale = newZoom
        rendererInstance.render()
      }
    }
  }, [currentZoom, rendererInstance, renderer])

  const handleResetZoom = useCallback(() => {
    setCurrentZoom(1.0)
    
    if (rendererInstance) {
      if (renderer === 'osmd') {
        rendererInstance.zoom = 1.0
        rendererInstance.render()
      } else if (renderer === 'alphatab') {
        rendererInstance.settings.display.scale = 1.0
        rendererInstance.render()
      }
    }
  }, [rendererInstance, renderer])

  // Cleanup
  useEffect(() => {
    return () => {
      if (rendererInstance) {
        try {
          if (renderer === 'osmd') {
            rendererInstance.clear?.()
          } else if (renderer === 'alphatab') {
            rendererInstance.destroy?.()
          }
        } catch (e) {
          console.warn('Error cleaning up renderer:', e)
        }
      }
    }
  }, [rendererInstance, renderer])

  if (loading) {
    return (
      <div className={`universal-tab-renderer ${className}`}>
        <div className="loading-container">
          <div className="spinner"></div>
          <span>Loading tab...</span>
        </div>
        <style>{`
          .loading-container {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 12px;
            padding: 60px;
            background: white;
            border-radius: 8px;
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

  return (
    <div className={`universal-tab-renderer ${className}`}>
      {/* Renderer Header */}
      <div className="renderer-header">
        <div className="tab-info">
          <h3>{tabData.title}</h3>
          <span className="artist">by {tabData.artist}</span>
          <span className="renderer-type">{renderer?.toUpperCase()}</span>
        </div>
        
        <div className="controls">
          {/* View Mode Controls (for supported renderers) */}
          {(renderer === 'alphatab' || renderer === 'osmd') && (
            <div className="view-mode-controls">
              <button
                className={`view-button ${viewMode === 'notation' ? 'active' : ''}`}
                onClick={() => setViewMode('notation')}
              >
                Notation
              </button>
              <button
                className={`view-button ${viewMode === 'tablature' ? 'active' : ''}`}
                onClick={() => setViewMode('tablature')}
              >
                Tab
              </button>
              <button
                className={`view-button ${viewMode === 'both' ? 'active' : ''}`}
                onClick={() => setViewMode('both')}
              >
                Both
              </button>
            </div>
          )}
          
          {/* Zoom Controls */}
          <div className="zoom-controls">
            <button onClick={handleZoomOut} className="zoom-button" title="Zoom Out">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <circle cx="11" cy="11" r="8" />
                <path d="M21 21l-4.35-4.35" />
                <line x1="8" y1="11" x2="14" y2="11" />
              </svg>
            </button>
            <button onClick={handleResetZoom} className="zoom-button" title="Reset Zoom">
              {Math.round(currentZoom * 100)}%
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

      {/* Renderer Container */}
      <div className="renderer-container" ref={containerRef} />

      <style>{`
        .universal-tab-renderer {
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

        .tab-info {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .tab-info h3 {
          margin: 0;
          font-size: 16px;
          font-weight: 600;
          color: #1f2937;
        }

        .artist {
          color: #6b7280;
          font-size: 14px;
        }

        .renderer-type {
          font-size: 11px;
          background: #3b82f6;
          color: white;
          padding: 2px 6px;
          border-radius: 3px;
          font-weight: 500;
        }

        .controls {
          display: flex;
          gap: 16px;
          align-items: center;
        }

        .view-mode-controls {
          display: flex;
          border: 1px solid #d1d5db;
          border-radius: 6px;
          overflow: hidden;
        }

        .view-button {
          padding: 6px 12px;
          border: none;
          background: white;
          color: #6b7280;
          cursor: pointer;
          transition: all 0.2s;
          font-size: 13px;
        }

        .view-button:not(:last-child) {
          border-right: 1px solid #d1d5db;
        }

        .view-button:hover {
          background: #f3f4f6;
        }

        .view-button.active {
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

          .tab-info {
            justify-content: center;
          }
        }
      `}</style>
    </div>
  )
}

export default UniversalTabRenderer