/**
 * Downloads the PMTiles basemap into Origin Private File System (OPFS) storage
 * once, then serves map tiles from that local File via pmtiles' FileSource.
 *
 * Reference: PMTiles OPFS pattern (FileSource + Protocol.add).
 */

import { FileSource, PMTiles, Protocol } from 'pmtiles';

export const PMTILES_FILENAME = 'japan.pmtiles';

// LFS media URL serves the actual PMTiles binary with Range + CORS headers.
// GitHub Pages serves the LFS pointer text instead, so never fetch from Pages.
const DEFAULT_PMTILES_URL =
  'https://media.githubusercontent.com/media/Atlanticity91/tabi-hiroi/main/map/japan.pmtiles';

/** Singleton PMTiles protocol shared by the MapLibre style and local file source. */
export const pmtilesProtocol = new Protocol();

export interface PmtilesDownloadProgress {
  loaded: number;
  total: number;
  done: boolean;
}

type ProgressListener = (progress: PmtilesDownloadProgress) => void;

const progressListeners = new Set<ProgressListener>();
let inFlight: Promise<File> | null = null;

export function subscribePmtilesProgress(listener: ProgressListener): () => void {
  progressListeners.add(listener);
  return () => progressListeners.delete(listener);
}

function emitProgress(progress: PmtilesDownloadProgress): void {
  progressListeners.forEach((listener) => listener(progress));
}

function mediaUrlFromGithubPages(): string | null {
  if (typeof window === 'undefined') return null;
  const hostMatch = /^([^.]+)\.github\.io$/i.exec(window.location.hostname);
  if (!hostMatch) return null;
  const owner = hostMatch[1];
  const base = import.meta.env.BASE_URL.replace(/^\/+|\/+$/g, '');
  const repo = base.split('/')[0];
  if (!repo) return null;
  return `https://media.githubusercontent.com/media/${owner}/${repo}/main/map/${PMTILES_FILENAME}`;
}

export function getPmtilesDownloadUrl(): string {
  const configured = (import.meta.env.VITE_MAP_PMTILES_URL as string | undefined)?.trim();
  return configured || mediaUrlFromGithubPages() || DEFAULT_PMTILES_URL;
}

async function isValidPmtiles(file: File): Promise<boolean> {
  if (file.size < 7) return false;
  const header = new Uint8Array(await file.slice(0, 7).arrayBuffer());
  return new TextDecoder().decode(header) === 'PMTiles';
}

async function loadOrDownloadPmtiles(): Promise<File> {
  const storage = navigator.storage;
  if (!storage?.getDirectory) {
    throw new Error('OPFS is not supported in this browser');
  }

  const root = await storage.getDirectory();

  try {
    const handle = await root.getFileHandle(PMTILES_FILENAME);
    const file = await handle.getFile();
    if (file.size > 0 && (await isValidPmtiles(file))) {
      pmtilesProtocol.add(new PMTiles(new FileSource(file)));
      emitProgress({ loaded: file.size, total: file.size, done: true });
      return file;
    }
    await root.removeEntry(PMTILES_FILENAME).catch(() => undefined);
  } catch {
    // No valid cached file yet.
  }

  // Ask the browser to keep the downloaded archive across storage pressure.
  void storage.persist?.().catch(() => undefined);

  const url = getPmtilesDownloadUrl();
  const response = await fetch(url);
  if (!response.ok || !response.body) {
    throw new Error(`PMTiles download failed: ${response.status}`);
  }

  const total = Number(response.headers.get('content-length')) || 0;
  const handle = await root.getFileHandle(PMTILES_FILENAME, { create: true });
  const writable = await handle.createWritable();
  const reader = response.body.getReader();

  let loaded = 0;
  let lastEmit = 0;
  let lastPercent = -1;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      await writable.write(value);
      loaded += value.byteLength;

      const percent = total > 0 ? Math.floor((loaded / total) * 100) : -1;
      const now = Date.now();
      if (now - lastEmit >= 250 || percent >= lastPercent + 5) {
        emitProgress({ loaded, total, done: false });
        lastEmit = now;
        lastPercent = percent;
      }
    }
    await writable.close();
  } catch (error) {
    await reader.cancel().catch(() => undefined);
    await writable.abort().catch(() => undefined);
    await root.removeEntry(PMTILES_FILENAME).catch(() => undefined);
    throw error;
  }

  const file = await handle.getFile();
  if (!(await isValidPmtiles(file))) {
    await root.removeEntry(PMTILES_FILENAME).catch(() => undefined);
    throw new Error('Downloaded PMTiles archive has an invalid header');
  }

  pmtilesProtocol.add(new PMTiles(new FileSource(file)));
  emitProgress({ loaded: file.size, total: file.size, done: true });
  return file;
}

export function ensureLocalPmtiles(): Promise<File> {
  if (!inFlight) {
    inFlight = loadOrDownloadPmtiles().finally(() => {
      inFlight = null;
    });
  }
  return inFlight;
}
