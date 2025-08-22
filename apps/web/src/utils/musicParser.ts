/**
 * Music file parsing utilities
 * Handles detection and basic parsing of MusicXML and Guitar Pro files
 */

export interface MusicFileInfo {
  fileType: 'musicxml' | 'guitarpro' | 'unknown'
  title?: string
  artist?: string
  instrument?: string
  measures?: number
  tempo?: number
  keySignature?: string
  timeSignature?: string
  tracks?: number
}

/**
 * Detect file type based on content
 */
export function detectFileType(content: string | ArrayBuffer, fileName: string): 'musicxml' | 'guitarpro' | 'unknown' {
  const extension = fileName.toLowerCase().substring(fileName.lastIndexOf('.'))
  
  // Check by extension first
  if (['.musicxml', '.xml'].includes(extension)) {
    if (typeof content === 'string') {
      // Verify it's actually MusicXML
      if (content.includes('<score-partwise') || content.includes('<score-timewise') || content.includes('<!DOCTYPE score-partwise')) {
        return 'musicxml'
      }
    }
  }
  
  if (['.gp3', '.gp4', '.gp5', '.gpx'].includes(extension)) {
    return 'guitarpro'
  }
  
  // Check content for MusicXML
  if (typeof content === 'string') {
    if (content.includes('<?xml') && (content.includes('score-partwise') || content.includes('score-timewise'))) {
      return 'musicxml'
    }
  }
  
  // Check binary signature for Guitar Pro files
  if (content instanceof ArrayBuffer) {
    const bytes = new Uint8Array(content.slice(0, 8))
    const signature = Array.from(bytes).map(b => String.fromCharCode(b)).join('')
    
    if (signature.startsWith('FICHIER') || signature.includes('GP')) {
      return 'guitarpro'
    }
  }
  
  return 'unknown'
}

/**
 * Parse MusicXML content to extract metadata
 */
export function parseMusicXMLMetadata(content: string): Partial<MusicFileInfo> {
  const info: Partial<MusicFileInfo> = {
    fileType: 'musicxml'
  }
  
  try {
    // Extract title
    const titleMatch = content.match(/<work-title>([^<]+)<\/work-title>/)
    if (titleMatch) {
      info.title = titleMatch[1].trim()
    }
    
    // Extract composer (artist)
    const composerMatch = content.match(/<creator[^>]*type=["']composer["'][^>]*>([^<]+)<\/creator>/)
    if (composerMatch) {
      info.artist = composerMatch[1].trim()
    }
    
    // Count measures
    const measureMatches = content.match(/<measure[^>]*>/g)
    if (measureMatches) {
      info.measures = measureMatches.length
    }
    
    // Extract tempo
    const tempoMatch = content.match(/<per-minute>(\d+)<\/per-minute>/)
    if (tempoMatch) {
      info.tempo = parseInt(tempoMatch[1])
    }
    
    // Extract key signature
    const keyMatch = content.match(/<fifths>([^<]+)<\/fifths>/)
    if (keyMatch) {
      const fifths = parseInt(keyMatch[1])
      info.keySignature = getKeyFromFifths(fifths)
    }
    
    // Extract time signature
    const beatsMatch = content.match(/<beats>(\d+)<\/beats>/)
    const beatTypeMatch = content.match(/<beat-type>(\d+)<\/beat-type>/)
    if (beatsMatch && beatTypeMatch) {
      info.timeSignature = `${beatsMatch[1]}/${beatTypeMatch[1]}`
    }
    
    // Count parts (tracks)
    const partMatches = content.match(/<score-part[^>]*>/g)
    if (partMatches) {
      info.tracks = partMatches.length
    }
    
  } catch (error) {
    console.warn('Error parsing MusicXML metadata:', error)
  }
  
  return info
}

/**
 * Parse Guitar Pro metadata (basic implementation)
 * Note: Full GP parsing requires specialized libraries
 */
export function parseGuitarProMetadata(content: ArrayBuffer, fileName: string): Partial<MusicFileInfo> {
  const info: Partial<MusicFileInfo> = {
    fileType: 'guitarpro',
    instrument: 'Guitar'
  }
  
  try {
    const bytes = new Uint8Array(content)
    
    // This is a very basic implementation
    // Real GP parsing would require the full GP format specification
    // For now, we'll just extract the filename as title
    const nameWithoutExt = fileName.substring(0, fileName.lastIndexOf('.'))
    info.title = nameWithoutExt.replace(/[_-]/g, ' ')
    
    // GP files typically have 6 strings (guitar)
    info.tracks = 1
    
  } catch (error) {
    console.warn('Error parsing Guitar Pro metadata:', error)
  }
  
  return info
}

/**
 * Main parsing function
 */
export async function parseMusicalFile(file: File): Promise<MusicFileInfo> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    
    reader.onload = (event) => {
      const content = event.target?.result
      if (!content) {
        reject(new Error('Failed to read file'))
        return
      }
      
      const fileType = detectFileType(content, file.name)
      let info: Partial<MusicFileInfo> = { fileType }
      
      try {
        switch (fileType) {
          case 'musicxml':
            if (typeof content === 'string') {
              info = { ...info, ...parseMusicXMLMetadata(content) }
            }
            break
            
          case 'guitarpro':
            if (content instanceof ArrayBuffer) {
              info = { ...info, ...parseGuitarProMetadata(content, file.name) }
            }
            break
            
          default:
            info = {
              fileType: 'unknown',
              title: file.name
            }
        }
        
        resolve(info as MusicFileInfo)
      } catch (error) {
        reject(error)
      }
    }
    
    reader.onerror = () => {
      reject(new Error('Failed to read file'))
    }
    
    // Read as text for XML files, as binary for GP files
    const extension = file.name.toLowerCase().substring(file.name.lastIndexOf('.'))
    if (['.musicxml', '.xml'].includes(extension)) {
      reader.readAsText(file)
    } else {
      reader.readAsArrayBuffer(file)
    }
  })
}

/**
 * Convert fifths to key signature name
 */
function getKeyFromFifths(fifths: number): string {
  const majorKeys = [
    'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#',
    'F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb'
  ]
  
  if (fifths >= 0 && fifths <= 7) {
    return majorKeys[fifths] + ' major'
  } else if (fifths >= -7 && fifths <= -1) {
    return majorKeys[8 + Math.abs(fifths) - 1] + ' major'
  }
  
  return 'Unknown'
}

/**
 * Validate if content is a valid music file
 */
export function isValidMusicFile(content: string | ArrayBuffer, fileName: string): boolean {
  const fileType = detectFileType(content, fileName)
  return fileType !== 'unknown'
}

/**
 * Get human-readable file type description
 */
export function getFileTypeDescription(fileType: string): string {
  switch (fileType) {
    case 'musicxml':
      return 'MusicXML Score'
    case 'guitarpro':
      return 'Guitar Pro Tab'
    default:
      return 'Unknown Format'
  }
}