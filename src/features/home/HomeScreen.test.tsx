import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HomeScreen } from './HomeScreen';

// Initialize i18n for useTranslation in components (AGENTS.md 8.4).
import '@/app/i18n';

// jsdom window is tall enough for 2 rows; simulate a narrow screen so
// the Home shows 1 row (3 cards) by default.
Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 600 });

describe('HomeScreen', () => {
  it('renders the app title, tagline, and progress card', () => {
    render(
      <MemoryRouter initialEntries={['/tabi-hiroi/']}>
        <HomeScreen />
      </MemoryRouter>,
    );
    expect(screen.getByText('TabiHiroi')).toBeDefined();
    expect(
      screen.getByText('Collect Japanese manhole covers and stamps'),
    ).toBeDefined();
    expect(screen.getByText('Overall Progress')).toBeDefined();
    // 'Manhole Covers' appears as both a count label and a category name;
    // target the category heading specifically.
    expect(screen.getByText('Manhole Covers', { selector: 'h2' })).toBeDefined();
    expect(screen.getByText('Stamps', { selector: 'h2' })).toBeDefined();
  });

  it('renders Recently Collected with 3 cards on a narrow screen', () => {
    render(
      <MemoryRouter initialEntries={['/tabi-hiroi/']}>
        <HomeScreen />
      </MemoryRouter>,
    );
    const cells = screen.getAllByTestId('recent-cell');
    expect(cells).toHaveLength(3);
  });
});
