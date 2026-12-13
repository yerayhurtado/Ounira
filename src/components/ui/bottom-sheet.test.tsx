import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { BottomSheet } from './bottom-sheet';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

describe('BottomSheet', () => {
  it('shows its title and content while open', async () => {
    await render(
      <BottomSheet visible title="Your families" closeLabel="Close" onClose={jest.fn()}>
        <Text>Inside</Text>
      </BottomSheet>,
    );

    expect(screen.getByRole('header', { name: 'Your families' })).toBeOnTheScreen();
    expect(screen.getByText('Inside')).toBeOnTheScreen();
  });

  it('shows nothing while closed', async () => {
    await render(
      <BottomSheet visible={false} title="Your families" closeLabel="Close" onClose={jest.fn()}>
        <Text>Inside</Text>
      </BottomSheet>,
    );

    expect(screen.queryByText('Inside')).not.toBeOnTheScreen();
  });

  it('asks to be closed from its close button', async () => {
    const onClose = jest.fn();
    await render(
      <BottomSheet visible title="Your families" closeLabel="Close" onClose={onClose}>
        <Text>Inside</Text>
      </BottomSheet>,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Close' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
