import { fireEvent, render, screen } from '@testing-library/react-native';

import i18n from '@/lib/i18n';

import { useActiveFamily } from './active-family-provider';
import { DeleteFamilyScreen } from './delete-family-screen';
import type { Family } from './types';
import { useDeleteFamily } from './use-families';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
// Named with the prefix Jest lets a mock reach for.
const mockDismissTo = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ dismissTo: mockDismissTo }) }));
jest.mock('./active-family-provider', () => ({ useActiveFamily: jest.fn() }));
jest.mock('./use-families', () => ({ useDeleteFamily: jest.fn() }));
jest.mock('@/components/ui', () => ({
  ...jest.requireActual('@/components/ui'),
  useFeedback: () => ({ notify: jest.fn(), celebrate: jest.fn() }),
}));

const family = (overrides: Partial<Family> = {}): Family => ({
  id: 'family',
  name: 'Casa Vila',
  role: 'owner',
  kind: 'adult',
  caresFor: [],
  ...overrides,
});

const remove = jest.fn();

function given(active: Family, families: Family[] = [active]) {
  jest
    .mocked(useActiveFamily)
    .mockReturnValue({ activeFamily: active, families, selectFamily: jest.fn() });
  jest
    .mocked(useDeleteFamily)
    .mockReturnValue({ mutate: remove, isPending: false, isError: false, error: null } as never);
}

beforeAll(() => i18n.changeLanguage('en'));
beforeEach(() => jest.clearAllMocks());

describe('DeleteFamilyScreen', () => {
  it('says what goes, and does nothing until the name of the family is written', async () => {
    given(family());
    await render(<DeleteFamilyScreen />);

    expect(screen.getByText('Delete Casa Vila?')).toBeOnTheScreen();
    expect(screen.getByText(/Their phones stop sharing it with this family/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Delete for good' })).toBeDisabled();

    await fireEvent.changeText(
      screen.getByLabelText('Write the name of the family to confirm'),
      'Casa',
    );
    expect(screen.getByRole('button', { name: 'Delete for good' })).toBeDisabled();
    expect(remove).not.toHaveBeenCalled();
  });

  it('deletes it once the name is written, and goes to a family that is left', async () => {
    given(family(), [family(), family({ id: 'other', name: 'Caring for Mum' })]);
    remove.mockImplementation((_name, options) => options.onSuccess());
    await render(<DeleteFamilyScreen />);

    await fireEvent.changeText(
      screen.getByLabelText('Write the name of the family to confirm'),
      'casa vila',
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Delete for good' }));

    expect(remove).toHaveBeenCalledWith('casa vila', expect.anything());
    expect(mockDismissTo).toHaveBeenCalledWith('/');
  });

  it('leaves the app to go back to its start when it was the only family', async () => {
    given(family());
    remove.mockImplementation((_name, options) => options.onSuccess());
    await render(<DeleteFamilyScreen />);

    await fireEvent.changeText(
      screen.getByLabelText('Write the name of the family to confirm'),
      'Casa Vila',
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Delete for good' }));

    expect(remove).toHaveBeenCalled();
    expect(mockDismissTo).not.toHaveBeenCalled();
  });

  it('is not offered to anyone but the owner', async () => {
    given(family({ role: 'admin' }));
    await render(<DeleteFamilyScreen />);

    expect(screen.getByText('Only the owner can delete the family.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Delete for good' })).toBeNull();
  });
});
