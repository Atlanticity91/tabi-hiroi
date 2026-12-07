import 'fake-indexeddb/auto';
import '@testing-library/jest-dom';
import { vi } from 'vitest';

// jsdom has no WebGL: mock MapLibre and PMTiles (AGENTS.md 11).
vi.mock('maplibre-gl', () => ({
  __esModule: true,
  default: vi.fn(),
  addProtocol: vi.fn(),
}));
vi.mock('pmtiles', () => ({
  __esModule: true,
  Protocol: vi.fn(() => ({ tile: vi.fn() })),
}));

// Browser APIs not available in jsdom (AGENTS.md 4.1, 4.5, 11).
Object.defineProperty(navigator, 'geolocation', {
  value: { getCurrentPosition: vi.fn() },
  configurable: true,
});
Object.defineProperty(navigator, 'share', {
  value: vi.fn(),
  configurable: true,
});
Object.defineProperty(navigator, 'storage', {
  value: {
    persist: vi.fn(() => Promise.resolve(true)),
    estimate: vi.fn(() => Promise.resolve({ usage: 0, quota: 0 })),
  },
  configurable: true,
});
Object.defineProperty(window, 'showSaveFilePicker', {
  value: vi.fn(),
  configurable: true,
});
Object.defineProperty(window, 'showOpenFilePicker', {
  value: vi.fn(),
  configurable: true,
});
