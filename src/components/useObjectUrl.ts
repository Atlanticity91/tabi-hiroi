import { useState, useEffect } from 'react';

/**
 * Creates an object URL for a blob and revokes it on unmount.
 * Falls back gracefully in tests/jsdom (URL.createObjectURL may be undefined).
 * Uses state for the returned URL so it is safe to read during render.
 * setState inside the effect is intentional: object URL creation is a side effect.
 */
export function useObjectUrl(blob: Blob | null | undefined): string | undefined {
  const [url, setUrl] = useState<string | undefined>(undefined);

  useEffect(() => {
    let created: string | undefined;
    if (blob && typeof URL.createObjectURL === 'function') {
      created = URL.createObjectURL(blob);
    }
    // setState inside effect is intentional: object URL creation is a side effect
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUrl(created);

    return () => {
      if (created && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(created);
      }
      setUrl(undefined);
    };
  }, [blob]);

  return url;
}

export function isBlobUrl(value: string | undefined): boolean {
  return Boolean(value && /^blob:/.test(value));
}
