import { fireEvent, render, screen } from '@testing-library/react-native';
import type { BottomTabBarProps } from 'expo-router/tabs';

import { AppTabBar } from './app-tab-bar';

const routes = [
  { key: 'home-key', name: 'index', title: 'Home' },
  { key: 'calendar-key', name: 'calendar', title: 'Calendar' },
  { key: 'location-key', name: 'location', title: 'Location' },
  { key: 'family-key', name: 'family', title: 'Family' },
];

async function renderBar({ prevented = false } = {}) {
  const navigateToTab = jest.fn();
  const onCreate = jest.fn();
  const emit = jest.fn(() => ({ defaultPrevented: prevented }));
  const props = {
    state: { index: 0, routes: routes.map(({ key, name }) => ({ key, name })) },
    descriptors: Object.fromEntries(routes.map(({ key, title }) => [key, { options: { title } }])),
    emitter: { emit },
    navigateToTab,
    insets: { top: 0, right: 0, bottom: 0, left: 0 },
  } as unknown as BottomTabBarProps;

  await render(<AppTabBar {...props} createLabel="Add" onCreate={onCreate} />);
  return { navigateToTab, onCreate, emit };
}

describe('AppTabBar', () => {
  it('offers every destination and marks the current one', async () => {
    await renderBar();

    expect(screen.getAllByRole('tab')).toHaveLength(4);
    expect(screen.getByRole('tab', { name: 'Home' })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'Location' })).not.toBeSelected();
  });

  it('goes to another destination when it is pressed', async () => {
    const { navigateToTab } = await renderBar();

    await fireEvent.press(screen.getByRole('tab', { name: 'Location' }));

    expect(navigateToTab).toHaveBeenCalledWith('location-key');
  });

  it('announces a press on the current destination without navigating again', async () => {
    const { navigateToTab, emit } = await renderBar();

    await fireEvent.press(screen.getByRole('tab', { name: 'Home' }));

    expect(emit).toHaveBeenCalledWith(expect.objectContaining({ type: 'tabPress' }));
    expect(navigateToTab).not.toHaveBeenCalled();
  });

  it('stays put when a screen cancels the press', async () => {
    const { navigateToTab } = await renderBar({ prevented: true });

    await fireEvent.press(screen.getByRole('tab', { name: 'Family' }));

    expect(navigateToTab).not.toHaveBeenCalled();
  });

  it('opens the add menu from the middle button instead of navigating', async () => {
    const { navigateToTab, onCreate } = await renderBar();

    await fireEvent.press(screen.getByRole('button', { name: 'Add' }));

    expect(onCreate).toHaveBeenCalledTimes(1);
    expect(navigateToTab).not.toHaveBeenCalled();
  });
});
