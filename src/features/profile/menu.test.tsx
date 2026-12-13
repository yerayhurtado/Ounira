import { fireEvent, render, screen } from '@testing-library/react-native';

import { MenuGroup, MenuRow } from './menu';

describe('account menu', () => {
  it('opens a row that leads somewhere', async () => {
    const open = jest.fn();
    await render(
      <MenuGroup title="Preferences">
        <MenuRow icon="language-outline" label="Language" hint="English" onPress={open} />
      </MenuGroup>,
    );

    expect(screen.getByRole('header', { name: 'Preferences' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Language' }));

    expect(open).toHaveBeenCalledTimes(1);
  });

  it('says so when something is not there yet, and cannot be pressed', async () => {
    await render(
      <MenuGroup title="Preferences">
        <MenuRow
          icon="notifications-outline"
          label="Notifications"
          unavailableLabel="Coming soon"
        />
      </MenuGroup>,
    );

    const row = screen.getByRole('button', { name: 'Notifications. Coming soon' });

    expect(row).toBeDisabled();
    expect(screen.getByText('Coming soon')).toBeOnTheScreen();
  });
});
