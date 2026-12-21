import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useEffect } from 'react';
import { TabBar } from './TabBar';
import { useLiveQuery } from 'dexie-react-hooks';
import { getMeta } from '@/db/db';
import { TipsScreen } from '@/features/tips/TipsScreen';
import { UpdateToast } from '@/features/pwa/UpdateToast';

export function RootLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const tipsSeen = useLiveQuery(() => getMeta('tipsSeen'));

  // First-launch: show tips when tipsSeen is not set (AGENTS.md §5, §9)
  const showTips =
    tipsSeen === undefined || tipsSeen === null || tipsSeen === 'false';

  // Mark tips as seen when the user completes/skips all tips
  useEffect(() => {
    if (!showTips && location.pathname.startsWith('/tips')) {
      navigate('/', { replace: true });
    }
  }, [showTips, location.pathname, navigate]);

  if (showTips) {
    return <TipsScreen />;
  }

  return (
    <>
      <Outlet />
      <TabBar />
      <UpdateToast />
    </>
  );
}
