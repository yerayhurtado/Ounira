import { fireEvent, render, screen } from '@testing-library/react-native';

import i18n from '@/lib/i18n';

import { CreateSheet } from './create-sheet';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

beforeAll(() => i18n.changeLanguage('en'));

describe('CreateSheet', () => {
  it('lists tasks as coming soon, not as something that works', async () => {
    await render(<CreateSheet visible onInvite={jest.fn()} onClose={jest.fn()} />);

    expect(screen.getByRole('button', { name: 'Task. Coming soon' })).toBeDisabled();
  });

  it('offers adding an event when the role allows it', async () => {
    const onEvent = jest.fn();
    await render(<CreateSheet visible onEvent={onEvent} onClose={jest.fn()} />);

    await fireEvent.press(screen.getByRole('button', { name: /^Event/ }));

    expect(onEvent).toHaveBeenCalledTimes(1);
  });

  it('leaves events out when the role cannot add them', async () => {
    await render(<CreateSheet visible onClose={jest.fn()} />);

    expect(screen.queryByRole('button', { name: /^Event/ })).not.toBeOnTheScreen();
  });

  it('offers inviting someone when the role allows it', async () => {
    const onInvite = jest.fn();
    await render(<CreateSheet visible onInvite={onInvite} onClose={jest.fn()} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Invite someone' }));

    expect(onInvite).toHaveBeenCalledTimes(1);
  });

  it('leaves inviting out when the role does not allow it', async () => {
    await render(<CreateSheet visible onClose={jest.fn()} />);

    expect(screen.queryByRole('button', { name: 'Invite someone' })).not.toBeOnTheScreen();
  });

  it('can be closed', async () => {
    const onClose = jest.fn();
    await render(<CreateSheet visible onClose={onClose} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Close' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
