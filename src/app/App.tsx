import './i18n';
import { useEffect } from 'react';
import { RouterProvider } from 'react-router-dom';
import { router } from './router';
import { syncCatalogue, isCatalogueUpdateDue } from '@/services/catalogueSync';

function App() {
  useEffect(() => {
    if (navigator.onLine) {
      void (async () => {
        if (await isCatalogueUpdateDue()) {
          try {
            await syncCatalogue();
          } catch {
            // Silent failure on auto-check
          }
        }
      })();
    }
  }, []);

  return <RouterProvider router={router} />;
}

export default App;
