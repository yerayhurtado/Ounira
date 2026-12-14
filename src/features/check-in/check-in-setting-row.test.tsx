import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { FeedbackProvider } from '@/components/ui';
import i18n from '@/lib/i18n';

import { stopCheckIn } from './check-in-repository';
import { CheckInSettingRow } from './check-in-setting-row';

// Only the call under test; the real module would bring the Supabase client with it.
jest.mock('./check-in-repository', () => ({
  answerCheckIn: jest.fn(),
  startCheckIn: jest.fn(),
  stopCheckIn: jest.fn(),
  listFamilyCheckIns: jest.fn(),
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const stop = jest.mocked(stopCheckIn);

const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

async function show() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  });
  await render(
    <QueryClientProvider client={client}>
      <FeedbackProvider>
        <CheckInSettingRow familyId="family" familyName="Casa Vila" />
      </FeedbackProvider>
    </QueryClientProvider>,
  );
}

beforeAll(async () => {
  await i18n.changeLanguage('en');
});

beforeEach(() => {
  jest.clearAllMocks();
  stop.mockResolvedValue();
});

describe('CheckInSettingRow', () => {
  it('lets the person stop, after saying what stopping means', async () => {
    await show();

    await fireEvent.press(screen.getByRole('button', { name: 'How you are today' }));
    expect(screen.getByText('Stop saying how you are?')).toBeOnTheScreen();
    expect(
      screen.getByText(/The adults in Casa Vila will no longer see your answer/),
    ).toBeOnTheScreen();
    expect(stop).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Stop' }));
    await settle();
    expect(stop).toHaveBeenCalledWith('family');
    expect(screen.getByText('We will not ask you any more.')).toBeOnTheScreen();
  });

  it('changes nothing when the person thinks better of it', async () => {
    await show();

    await fireEvent.press(screen.getByRole('button', { name: 'How you are today' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
    expect(stop).not.toHaveBeenCalled();
  });
});
