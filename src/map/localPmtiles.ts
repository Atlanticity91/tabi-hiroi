/**
 * Downloads the compact PMTiles basemap into Origin Private File System (OPFS)
 * on first map open, then serves all tiles from that local File via pmtiles'
 * FileSource + Protocol.add. This makes the basemap available offline.
 *
 * Reference: PMTiles OPFS pattern
 * (navigator.storage.getDirectory / persist / res.body.pipeTo(createWritable()) /
 *  protocol.add(new PMTiles(new FileSource(file)))).
 */

import { FetchSource, FileSource, PMTiles, Protocol } from 'pmtiles';

/** Key used by the MapLibre style (`pmtiles://japan.pmtiles`) and FileSource. */
export const PMTILES_KEY = 'japan.pmtiles';

/** Compact same-origin archive (z0–z9, ~35 MB) shipped in public/map/. */
export const PMTILES_ASSET = 'map/japan-lite.pmtiles';

/** Singleton PMTiles protocol shared by the MapLibre style and local file source. */
export const pmtilesProtocol = new Protocol();

export interface PmtilesDownloadProgress {
  loaded: number;
  total: number;
  done: boolean;
}

type ProgressListener = (progress: PmtilesDownloadProgress) => void;

const progressListeners = new Set<ProgressListener>();
let inFlight: Promise<void> | null = null;
let sourceRegistered = false;

export function subscribePmtilesProgress(listener: ProgressListener): () => void {
  progressListeners.add(listener);
  return () => progressListeners.delete(listener);
}

function emitProgress(progress: PmtilesDownloadProgress): void {
  progressListeners.forEach((listener) => listener(progress));
}

export function getPmtilesDownloadUrl(): string {
  const configured = (import.meta.env.VITE_MAP_PMTILES_URL as string | undefined)?.trim();
  const path = configured || `${import.meta.env.BASE_URL}${PMTILES_ASSET}`;
  return new URL(path, window.location.href).href;
}

function registerSource(source: FileSource | FetchSource): void {
  pmtilesProtocol.add(new PMTiles(source));
  sourceRegistered = true;
}

async function isValidPmtiles(file: File): Promise<boolean> {
  // A full PMTiles v3 header is 127 bytes; a cached byte-range response can
  // otherwise pass a magic-only check while being too short to read tiles.
  // Do not compare with content-length: Pages may gzip the response, so the
  // header length is the compressed size while OPFS stores decompressed bytes.
  if (file.size < 127) return false;
  const header = new Uint8Array(await file.slice(0, 127).arrayBuffer());
  if (new TextDecoder().decode(header.slice(0, 7)) !== 'PMTiles') return false;
  if (header[7] > 3) return false;
  const view = new DataView(header.buffer);
  const rootOffset = Number(view.getBigUint64(8, true));
  const rootLength = Number(view.getBigUint64(16, true));
  return rootOffset >= 127 && rootLength > 0 && rootOffset + rootLength <= file.size;
}

async function loadOrDownloadPmtiles(): Promise<void> {
  const url = getPmtilesDownloadUrl();
  const storage = navigator.storage;

  if (storage?.getDirectory) {
    try {
      const root = await storage.getDirectory();
      let file: File | undefined;

      try {
        const handle = await root.getFileHandle(PMTILES_KEY);
        const cached = await handle.getFile();
        if (cached.size > 0 && (await isValidPmtiles(cached))) {
          file = cached;
        } else {
          await root.removeEntry(PMTILES_KEY).catch(() => undefined);
        }
      } catch {
        // No cached file yet.
      }

      if (!file) {
        // Ask the browser to keep the downloaded archive across storage pressure.
        void storage.persist?.().catch(() => undefined);

        // Bypass HTTP cache so a cached byte-range response cannot be stored as
        // the full archive.
        const response = await fetch(url, { cache: 'no-store' });
        if (response.status !== 200 || !response.body) {
          throw new Error(`PMTiles download failed: ${response.status}`);
        }

        const total = Number(response.headers.get('content-length')) || 0;
        const handle = await root.getFileHandle(PMTILES_KEY, { create: true });
        const writable = await handle.createWritable();

        let loaded = 0;
        let lastEmit = 0;
        let lastPercent = -1;
        const progress = new TransformStream<Uint8Array, Uint8Array>({
          transform(chunk, controller) {
            loaded += chunk.byteLength;
            const percent = total > 0 ? Math.floor((loaded / total) * 100) : -1;
            const now = Date.now();
            if (now - lastEmit >= 250 || percent >= lastPercent + 5) {
              emitProgress({ loaded, total, done: false });
              lastEmit = now;
              lastPercent = percent;
            }
            controller.enqueue(chunk);
          },
        });

        try {
          await response.body.pipeThrough(progress).pipeTo(writable);
        } catch (error) {
          await writable.abort().catch(() => undefined);
          await root.removeEntry(PMTILES_KEY).catch(() => undefined);
          throw error;
        }

        const downloaded = await handle.getFile();
        if (!(await isValidPmtiles(downloaded))) {
          await root.removeEntry(PMTILES_KEY).catch(() => undefined);
          throw new Error('Downloaded PMTiles archive has an invalid header');
        }
        file = downloaded;
      }

      registerSource(new FileSource(file));
      emitProgress({ loaded: file.size, total: file.size, done: true });
      return;
    } catch (error) {
      // OPFS unavailable or download failed: stream from same-origin URL online.
      console.warn('[map] local PMTiles unavailable, using HTTP source', error);
    }
  }

  if (!sourceRegistered) {
    registerSource(new FetchSource(url));
  }
  emitProgress({ loaded: 0, total: 0, done: true });
}

/** Ensures the pmtiles protocol has a source registered before MapLibre loads. */
export function ensureMapPmtiles(): Promise<void> {
  if (!inFlight) {
    inFlight = loadOrDownloadPmtiles().finally(() => {
      inFlight = null;
    });
  }
  return inFlight;
}
