# Local Tab Import Guide

This guide covers importing your alphatab dataset into the sserafy guitar learning platform.

## Overview

The local tab import system allows you to:
- Import 15,000+ alphatab (.tex) files from artist-organized folders
- Create a searchable database with full-text search capabilities
- Auto-categorize tabs by genre based on artist recognition
- Serve tabs through your existing Redis-cached architecture

## File Structure

Your alphatab files should be organized by artist in folders:

```
your-tabs.zip
├── Metallica/
│   ├── Enter Sandman.tex
│   ├── Master of Puppets.tex
│   └── One.tex
├── Led Zeppelin/
│   ├── Stairway to Heaven.tex
│   ├── Black Dog.tex
│   └── Kashmir.tex
├── The Beatles/
│   ├── Here Comes the Sun.tex
│   ├── Yesterday.tex
│   └── Come Together.tex
└── ... (more artists)
```

## Import Process

### Step 1: Extract Your Archive

Extract your zip file to a local directory:

```bash
unzip your-guitar-tabs.zip -d extracted-tabs/
```

### Step 2: Upload to S3

Choose one of these methods to upload to S3:

#### Option A: AWS CLI (Recommended for 15,000+ files)

```bash
# Configure AWS CLI with your credentials
aws configure

# Upload preserving folder structure (fastest method)
aws s3 sync extracted-tabs/ s3://your-bucket-name/tabs/import/ \
  --include "*.tex" --include "*.TEX" \
  --exclude "*" \
  --storage-class STANDARD_IA
```

#### Option B: Custom Upload Script

```bash
# From your API directory
cd apps/api
pnpm run upload-tabs /path/to/extracted-tabs
```

The custom script provides:
- Progress tracking with ETA
- Batch processing (10 files concurrently)
- Error handling and retry logic
- Detailed logging

### Step 3: Import Metadata to Database

Once files are in S3, import the metadata:

```bash
cd apps/api
pnpm run import-tabs
```

Or for custom settings:
```bash
pnpm run import-tabs tabs/import/ 50  # custom prefix and batch size
```

## What Happens During Import

### Artist & Title Detection

The import process intelligently extracts metadata:

1. **Artist from folder name**: `Led Zeppelin/` → `artist: "Led Zeppelin"`
2. **Title from filename**: `Stairway to Heaven.tex` → `title: "Stairway to Heaven"`
3. **Artist-Title format**: `Artist - Song.tex` → splits into artist and title
4. **Alphatab headers**: Parses `\title`, `\artist`, `\tempo`, etc. from file content

### Genre Classification

Automatic genre detection based on artist names:

- **Metal**: Metallica, Iron Maiden, Black Sabbath, Megadeth, Slayer
- **Rock**: Led Zeppelin, The Beatles, Rolling Stones, Pink Floyd, Queen  
- **Blues**: BB King, Muddy Waters, Robert Johnson, Eric Clapton
- **Country**: Johnny Cash, Willie Nelson, Hank Williams, Dolly Parton
- **Punk**: Ramones, Sex Pistols, The Clash, Dead Kennedys
- **Alternative**: Nirvana, Radiohead, Pearl Jam, Soundgarden
- **Classical**: Bach, Mozart, Beethoven, Chopin
- **Jazz**: Miles Davis, John Coltrane, Duke Ellington
- **Default**: Unknown artists → "Guitar"

### Metadata Extraction

From alphatab files, the system extracts:
- **Title & Artist** (from `\title` and `\artist` tags)
- **Tempo** (from `\tempo` tag)
- **Key signature** (from `\key` tag) 
- **Time signature** (from `\time` tag)
- **Tuning** (from `\tuning` tag)
- **Difficulty** (estimated from tab complexity)
- **Measures** (counted from measure separators)
- **Duration** (estimated from measures and tempo)

## Database Schema

Imported tabs are stored in the `local_tabs` table:

```sql
CREATE TABLE local_tabs (
  id          TEXT PRIMARY KEY,
  title       TEXT NOT NULL,
  artist      TEXT NOT NULL,
  genre       TEXT,
  s3_key      TEXT UNIQUE NOT NULL,
  s3_url      TEXT NOT NULL,
  difficulty  INTEGER,           -- 1-5 scale
  tuning      TEXT,              -- "E A D G B E"
  tempo       INTEGER,           -- BPM
  key_signature TEXT,            -- "C major", "G minor"
  time_signature TEXT,           -- "4/4", "3/4"
  tracks      INTEGER,           -- Number of tracks
  measures    INTEGER,           -- Number of measures
  duration    INTEGER,           -- Estimated seconds
  file_size   INTEGER,           -- File size in bytes
  search_vector TEXT,            -- For full-text search
  imported_at TIMESTAMP DEFAULT NOW(),
  updated_at  TIMESTAMP DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX idx_local_tabs_title_artist ON local_tabs(title, artist);
CREATE INDEX idx_local_tabs_genre ON local_tabs(genre);
```

## Search Capabilities

Once imported, tabs are searchable through the existing API:

### Basic Search
```bash
GET /api/tabs/search?provider=local&query=metallica
GET /api/tabs/search?provider=local&query=stairway&artist=led zeppelin
```

### Browse by Genre
```bash
GET /api/local-tabs/genre/rock?page=1&limit=20
GET /api/local-tabs/genres  # Get all genres with counts
```

### Discovery Features
```bash
GET /api/local-tabs/random?limit=12      # Random tabs
GET /api/local-tabs/popular?limit=20     # Popular tabs
GET /api/local-tabs/suggest?q=met        # Search autocomplete
```

## Monitoring & Management

### Check Import Status
```bash
pnpm run import-stats  # Get database statistics
```

### Background Jobs
Large imports run as background jobs via BullMQ:

```bash
# Queue an import job
POST /api/local-tabs/import
{
  "sourcePrefix": "tabs/import/",
  "batchSize": 100
}

# Check job status
GET /api/local-tabs/import/status/{jobId}

# List recent jobs
GET /api/local-tabs/import/jobs
```

### Re-import Single File
```bash
POST /api/local-tabs/reimport
{
  "s3Key": "tabs/import/Metallica/Enter Sandman.tex"
}
```

## Performance & Caching

The system leverages your existing Redis caching:

- **Search results**: Cached 10-30 minutes (`tab:search:local:*`)
- **Tab details**: Cached 1-6 hours (`tab:detail:local:*`)
- **Signed URLs**: Generated on-demand for secure access
- **Full-text search**: PostgreSQL indexes for sub-300ms queries

## Expected Results

After importing 15,000 tabs, you'll have:

- **Searchable database** with artist, title, and genre filters
- **Auto-categorized genres** for easy browsing
- **Practice integration** via existing AlphaTab.js frontend
- **Fast API responses** with Redis caching
- **Secure file access** via S3 signed URLs

## Troubleshooting

### Common Issues

**Files not found during import:**
- Verify S3 prefix matches import command
- Check AWS credentials and bucket permissions

**Missing metadata:**
- Files without alphatab headers use filename parsing
- Folder names become artist names as fallback

**Slow import:**
- Reduce batch size: `pnpm run import-tabs tabs/import/ 25`
- Use background jobs for large datasets

**Search not working:**
- Verify database migration completed: `pnpm db:migrate`
- Check PostgreSQL indexes are created

### Logs

Import logs are written to console and application logs:
```bash
# View detailed import logs
cd apps/api
pnpm run import-tabs 2>&1 | tee import.log
```

## Next Steps

After successful import:

1. **Update frontend** to use local provider in search filters
2. **Test search functionality** with various queries
3. **Monitor performance** with Redis cache hit rates
4. **Consider preview generation** for visual tab browsing
5. **Set up regular re-imports** for new tab additions

The imported tabs integrate seamlessly with your existing tab service architecture, providing a fast, searchable library of guitar tabs for your learning platform.