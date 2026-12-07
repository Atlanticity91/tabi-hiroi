import { NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { House, MapPin, Box, User, ScanLine } from '@/components';

type Tab = {
  to: string;
  key: string;
  icon: React.ElementType;
  scan?: boolean;
};

const TABS: Tab[] = [
  { to: '/', key: 'tabBar.home', icon: House },
  { to: '/map', key: 'tabBar.map', icon: MapPin },
  { to: '/scan', key: 'tabBar.scan', icon: ScanLine, scan: true },
  { to: '/collection', key: 'tabBar.collection', icon: Box },
  { to: '/profile', key: 'tabBar.profile', icon: User },
];

function isCollectionRoute(pathname: string) {
  return pathname.startsWith('/collection') || pathname.startsWith('/manholes') || pathname.startsWith('/stamps');
}

export function TabBar() {
  const { t } = useTranslation();
  const location = useLocation();

  return (
    <nav className="tab-bar" aria-label="Bottom navigation">
      {TABS.map((tab) => {
        if (tab.scan) {
          return (
            <a
              key={tab.to}
              href={tab.to}
              className="tab-bar__scan"
              aria-label={t(tab.key)}
              title={t(tab.key)}
            >
              <tab.icon strokeWidth={2} size={26} aria-hidden="true" />
            </a>
          );
        }
        return (
          <NavLink
            key={tab.to}
            to={tab.to}
            className={({ isActive }) => {
              let active = isActive;
              if (tab.key === 'tabBar.collection' && isCollectionRoute(location.pathname)) {
                active = true;
              }
              return `tab-bar__item${active ? ' tab-bar__item--active' : ''}`;
            }}
            aria-label={t(tab.key)}
          >
            <tab.icon strokeWidth={2} size={22} aria-hidden="true" />
            <span className="tab-bar__label">{t(tab.key)}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}
