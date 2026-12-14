import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { FeedbackProvider } from '@/components/ui';
import i18n from '@/lib/i18n';

import type { DailyCheckIn } from './check-in-model';
import { answerCheckIn, startCheckIn } from './check-in-repository';
import { OwnCheckInCard } from './own-check-in-card';

// Only the calls under test; the real module would bring the Supabase client with it.
jest.mock('./check-in-repository', () => ({
  answerCheckIn: jest.fn(),
  startCheckIn: jest.fn(),
  stopCheckIn: jest.fn(),
  listFamilyCheckIns: jest.fn(),
}));
jest.mock('@/lib/i18n/device', () => ({
  ...jest.requireActual('@/lib/i18n/device'),
  getDeviceTimezone: () => 'Europe/Madrid',
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const answer = jest.mocked(answerCheckIn);
const start = jest.mocked(startCheckIn);

const now = new Date('2027-03-10T09:00:00.000Z');
const on: DailyCheckIn = {
  familyId: 'family',
  userId: 'rosa',
  timezone: 'Europe/Madrid',
  answer: null,
};
const saidOkay: DailyCheckIn = {
  ...on,
  answer: { mood: 'okay', day: '2027-03-10', answeredAt: '2027-03-10T07:00:00.000Z' },
};

function show(checkIn: DailyCheckIn | undefined) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  });
  return render(
    <QueryClientProvider client={client}>
      <FeedbackProvider>
        <OwnCheckInCard familyId="family" familyName="Casa Vila" checkIn={checkIn} now={now} />
      </FeedbackProvider>
    </QueryClientProvider>,
  );
}

const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

beforeAll(async () => {
  await i18n.changeLanguage('en');
});

beforeEach(() => {
  jest.clearAllMocks();
  answer.mockResolvedValue();
  start.mockResolvedValue();
});

describe('OwnCheckInCard', () => {
  it('says who will see it before anything is sent, and starts only when asked', async () => {
    await show(undefined);

    expect(screen.getByText(/Only the adults in Casa Vila see it/)).toBeOnTheScreen();
    expect(screen.getByText(/Only today's answer is kept/)).toBeOnTheScreen();
    expect(screen.getByText(/You can stop whenever you like from your account/)).toBeOnTheScreen();
    expect(screen.queryByRole('radio')).toBeNull();
    expect(start).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Start' }));
    await settle();
    expect(start).toHaveBeenCalledWith('family', 'Europe/Madrid');
  });

  it('asks with three answers, each said in words', async () => {
    await show(on);

    expect(screen.getByRole('header', { name: 'How are you today?' })).toBeOnTheScreen();
    for (const name of ['Good', 'So-so', 'Not well']) {
      expect(screen.getByRole('radio', { name })).not.toBeChecked();
    }
    expect(screen.getByText('The adults in Casa Vila will see it.')).toBeOnTheScreen();
  });

  it('sends the answer with one tap, on the clock of this phone', async () => {
    await show(on);

    await fireEvent.press(screen.getByRole('radio', { name: 'Good' }));
    await settle();
    expect(answer).toHaveBeenCalledWith('good', 'Europe/Madrid');
    expect(screen.getByText('Answer saved')).toBeOnTheScreen();
    expect(screen.getByText('We will ask you again tomorrow.')).toBeOnTheScreen();
  });

  it('leaves Home once answered, until the next day', async () => {
    await show(saidOkay);

    expect(screen.queryByText('How are you today?')).toBeNull();
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('thanks someone who is not well and says what happens next, without promising a rescue', async () => {
    await show(on);

    await fireEvent.press(screen.getByRole('radio', { name: 'Not well' }));
    await settle();
    expect(answer).toHaveBeenCalledWith('bad', 'Europe/Madrid');
    expect(screen.getByText('Thank you for saying so')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Your family can see it now. If you need help now, call them or call emergency services.',
      ),
    ).toBeOnTheScreen();
  });

  it("asks again when the answer on file is yesterday's", async () => {
    await show({
      ...on,
      answer: { mood: 'bad', day: '2027-03-09', answeredAt: '2027-03-09T18:00:00.000Z' },
    });

    expect(screen.getByRole('radio', { name: 'Not well' })).not.toBeChecked();
    expect(screen.getByText('The adults in Casa Vila will see it.')).toBeOnTheScreen();
  });

  it('says so when the answer could not be sent, and goes on asking', async () => {
    answer.mockRejectedValue(new Error('offline'));
    await show(on);

    await fireEvent.press(screen.getByRole('radio', { name: 'Good' }));
    await settle();
    expect(screen.getByText('Something went wrong. Please try again.')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Good' })).not.toBeChecked();
  });
});
