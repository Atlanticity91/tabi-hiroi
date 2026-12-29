import { useState } from 'react';
import { isRouteErrorResponse, useRouteError } from 'react-router-dom';

function describe(error: unknown) {
  if (isRouteErrorResponse(error)) {
    return {
      code: String(error.status),
      message: error.statusText || 'Request failed',
      stack: typeof error.data === 'string' ? error.data : '',
    };
  }
  if (error instanceof Error) {
    return { code: error.name, message: error.message, stack: error.stack ?? '' };
  }
  return { code: 'Error', message: String(error), stack: '' };
}

// A new deploy can leave an old cached app asking for files that no longer exist
const isStaleBuild = (message: string) =>
  /dynamically imported module|importing a module script failed|preload CSS/i.test(message);

async function hardReload() {
  // Offline, clearing the cache would leave the PWA unable to load at all
  if (navigator.onLine) {
    try {
      const regs = (await navigator.serviceWorker?.getRegistrations()) ?? [];
      await Promise.all(regs.map((r) => r.unregister()));
      if ('caches' in window) {
        const keys = await caches.keys();
        // Only remove Workbox precache, keep your own runtime caches
        await Promise.all(
          keys.filter((k) => k.includes('precache')).map((k) => caches.delete(k)),
        );
      }
    } catch {
      // Reload anyway
    }
  }
  window.location.reload();
}

export default function ErrorPage() {
  const error = useRouteError();
  const { code, message, stack } = describe(error);
  const stale = isStaleBuild(message);
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${code}: ${message}\n${stack}`);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <main className="term">
      <style>{css}</style>
      <section className="term-window" role="alert">
        <header className="term-bar">~{window.location.pathname}</header>
        <div className="term-body">
          <p className="dim">$ npm run app</p>
          <h1>
            {code === '404' ? 'Page not found' : stale ? 'This version is out of date' : 'Something crashed'}
            <span className="cursor" aria-hidden="true" />
          </h1>
          <p className="err">{code}: {message}</p>
          <p>
            {code === '404'
              ? 'Check the address, or go back to the home page.'
              : stale
                ? 'Reload to get the latest version of the app.'
                : 'Reload the app. If it happens again, copy the error and report it.'}
          </p>

          {import.meta.env.DEV && stack && (
            <details>
              <summary>Stack trace</summary>
              <pre>{stack}</pre>
            </details>
          )}

          <nav>
            <button onClick={hardReload}>Reload app</button>
            <a href={import.meta.env.BASE_URL}>Go home</a>
            <button onClick={copy}>{copied ? 'Copied' : 'Copy error'}</button>
          </nav>
        </div>
      </section>
    </main>
  );
}

const css = `
.term {
  min-height: 100dvh; display: grid; place-items: center; padding: 1rem;
  box-sizing: border-box; background: #1a1b26; color: #c0caf5;
  font: 15px/1.6 ui-monospace, "JetBrains Mono", "Cascadia Code", Menlo, monospace;
  text-align: left;
}
.term-window {
  width: min(100%, 44rem); background: #16161e;
  border: 1px solid #3b4261; border-radius: 8px; overflow: hidden;
}
.term-bar { padding: .5rem 1rem; background: #24283b; color: #9aa5ce; overflow-wrap: anywhere; }
.term-body { padding: 1.5rem; }
.term h1 { font: 700 1.6rem/1.3 inherit; font-family: inherit; color: #c0caf5; margin: 1rem 0; }
.term .dim { color: #7982a9; }
.term .err { color: #f7768e; overflow-wrap: anywhere; }
.term .cursor {
  display: inline-block; width: .6em; height: 1.1em; margin-left: .3em;
  vertical-align: text-bottom; background: #9ece6a; animation: blink 1s steps(1) infinite;
}
.term pre { max-height: 14rem; overflow: auto; color: #9aa5ce; font-size: .8rem; }
.term summary { cursor: pointer; color: #7aa2f7; }
.term nav { display: flex; flex-wrap: wrap; gap: .75rem; margin-top: 1.5rem; }
.term button, .term nav a {
  font: inherit; color: #9ece6a; background: transparent; text-decoration: none;
  border: 1px solid #9ece6a; border-radius: 4px; padding: .4rem .9rem; cursor: pointer;
}
.term button:hover, .term nav a:hover { background: #9ece6a; color: #16161e; }
.term :focus-visible { outline: 2px solid #7aa2f7; outline-offset: 2px; }
@keyframes blink { 50% { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .term .cursor { animation: none; } }
`;
