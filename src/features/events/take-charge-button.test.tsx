import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { FeedbackProvider } from '@/components/ui';
import { AppError } from '@/lib/errors';
import i18n from '@/lib/i18n';

import { takeEventCharge } from './events-repository';
import { TakeChargeButton } from './take-charge-button';
import type { FamilyEvent } from './types';

// Only the call under test; the real module would bring the Supabase client with it.
jest.mock('./events-repository', () => ({ takeEventCharge: jest.fn() }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const takeCharge = jest.mocked(takeEventCharge);

beforeAll(() => i18n.changeLanguage('en'));
beforeEach(() => takeCharge.mockReset());

const event: FamilyEvent = {
  id: 'e1',
  familyId: 'f1',
  createdBy: 'ana',
  title: 'School pickup',
  description: null,
  startsAt: '2027-03-10T16:00:00.000Z',
  endsAt: '2027-03-10T17:00:00.000Z',
  allDay: false,
  locationLabel: null,
  seriesId: null,
  participants: [],
};

async function show() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } },
  });
  await render(
    <QueryClientProvider client={client}>
      <FeedbackProvider>
        <TakeChargeButton event={event} />
      </FeedbackProvider>
    </QueryClientProvider>,
  );
}

const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

describe('TakeChargeButton', () => {
  it('puts the person in charge with one tap and says so', async () => {
    takeCharge.mockResolvedValue(undefined);
    await show();

    await fireEvent.press(screen.getByRole('button', { name: 'Take charge of School pickup' }));
    await settle();

    expect(takeCharge).toHaveBeenCalledWith('e1');
    expect(await screen.findByText("You're in charge")).toBeOnTheScreen();
  });

  it('says why when it could not be done', async () => {
    takeCharge.mockRejectedValue(new AppError('not_authorized'));
    await show();

    await fireEvent.press(screen.getByRole('button', { name: 'Take charge of School pickup' }));
    await settle();

    expect(await screen.findByText(i18n.t('errors.not_authorized'))).toBeOnTheScreen();
    expect(screen.queryByText("You're in charge")).not.toBeOnTheScreen();
  });
});
