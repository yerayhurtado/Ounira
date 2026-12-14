import { fireEvent, render, screen } from '@testing-library/react-native';

import i18n from '@/lib/i18n';

import { FamilySwitcherSheet } from './family-switcher-sheet';
import type { Family } from './types';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const families: Family[] = [
  { id: 'home', name: 'Casa Vila', role: 'admin', kind: 'adult', caresFor: [] },
  { id: 'care', name: 'Caring for Mum', role: 'member', kind: 'adult', caresFor: [] },
];

async function renderSheet() {
  const handlers = {
    onSelect: jest.fn(),
    onCreate: jest.fn(),
    onJoin: jest.fn(),
    onClose: jest.fn(),
  };
  await render(
    <FamilySwitcherSheet visible families={families} activeFamilyId="home" {...handlers} />,
  );
  return handlers;
}

beforeAll(() => i18n.changeLanguage('en'));

describe('FamilySwitcherSheet', () => {
  it('lists every family and marks the one on screen', async () => {
    await renderSheet();

    expect(screen.getByRole('radio', { name: /Casa Vila/ })).toBeChecked();
    expect(screen.getByRole('radio', { name: /Caring for Mum/ })).not.toBeChecked();
    expect(screen.getByText('Your role: Member')).toBeOnTheScreen();
  });

  it('switches to the family that is pressed', async () => {
    const { onSelect } = await renderSheet();

    await fireEvent.press(screen.getByRole('radio', { name: /Caring for Mum/ }));

    expect(onSelect).toHaveBeenCalledWith('care');
  });

  it('offers creating another family and joining one with a code', async () => {
    const { onCreate, onJoin } = await renderSheet();

    await fireEvent.press(screen.getByRole('button', { name: 'Create another family' }));
    await fireEvent.press(screen.getByRole('button', { name: 'I have an invitation code' }));

    expect(onCreate).toHaveBeenCalledTimes(1);
    expect(onJoin).toHaveBeenCalledTimes(1);
  });
});
