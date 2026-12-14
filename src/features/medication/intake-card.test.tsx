import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { FeedbackProvider } from '@/components/ui';
import i18n from '@/lib/i18n';

import { IntakeCard, type IntakeCardProps } from './intake-card';
import type { Intake, Medication } from './medication-model';
import { answerIntake, setMedicationStock } from './medication-repository';

// Only the calls under test; the real module would bring the Supabase client with it.
jest.mock('./medication-repository', () => ({
  answerIntake: jest.fn(),
  setMedicationStock: jest.fn(),
  listMedications: jest.fn(),
  listIntakes: jest.fn(),
  saveMedication: jest.fn(),
  deleteMedication: jest.fn(),
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const answer = jest.mocked(answerIntake);
const stock = jest.mocked(setMedicationStock);

const medicine = (id: string, name: string, outOfStockAt: string | null = null): Medication => ({
  id,
  familyId: 'family',
  userId: 'rosa',
  name,
  dose: '1 pill',
  times: ['09:00'],
  weekdays: [0, 1, 2, 3, 4, 5, 6],
  timezone: 'UTC',
  endsOn: null,
  outOfStockAt,
});

const intake: Intake = {
  id: 'intake',
  familyId: 'family',
  userId: 'rosa',
  dueAt: new Date(2027, 2, 10, 9, 0).toISOString(),
  items: [
    { id: 'omeprazole', name: 'Omeprazole', dose: '1 capsule' },
    { id: 'sintrom', name: 'Sintrom', dose: '1 pill' },
  ],
  status: null,
};

const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

async function show(props: Partial<IntakeCardProps> = {}) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  });
  await render(
    <QueryClientProvider client={client}>
      <FeedbackProvider>
        <IntakeCard
          intake={intake}
          audience="own"
          medications={[medicine('omeprazole', 'Omeprazole'), medicine('sintrom', 'Sintrom')]}
          {...props}
        />
      </FeedbackProvider>
    </QueryClientProvider>,
  );
}

beforeAll(async () => {
  await i18n.changeLanguage('en');
});

beforeEach(() => {
  jest.clearAllMocks();
  answer.mockResolvedValue();
  stock.mockResolvedValue();
});

describe('IntakeCard', () => {
  it('shows everything due at that time together, with how much of each', async () => {
    await show();

    expect(
      screen.getByRole('header', { name: 'It is time for your medication' }),
    ).toBeOnTheScreen();
    expect(screen.getByText('At 9:00 AM')).toBeOnTheScreen();
    expect(screen.getByText('Omeprazole')).toBeOnTheScreen();
    expect(screen.getByText('1 capsule')).toBeOnTheScreen();
    expect(screen.getByText('Sintrom')).toBeOnTheScreen();
    expect(screen.getByText('1 pill')).toBeOnTheScreen();
  });

  it('takes the answer with one tap', async () => {
    await show();

    await fireEvent.press(screen.getByRole('button', { name: 'I have taken it' }));
    await settle();
    expect(answer).toHaveBeenCalledWith('intake', 'taken');
    expect(screen.getByText('Noted')).toBeOnTheScreen();
  });

  it('tells someone who has not taken it that their family can see it', async () => {
    await show();

    await fireEvent.press(screen.getByRole('button', { name: 'I have not taken it' }));
    await settle();
    expect(answer).toHaveBeenCalledWith('intake', 'skipped');
    expect(screen.getByText('Your family can see it now.')).toBeOnTheScreen();
  });

  it('lets the person say which medicine has run out', async () => {
    await show();

    await fireEvent.press(screen.getByRole('button', { name: 'I have run out of Sintrom' }));
    await settle();
    expect(stock).toHaveBeenCalledWith('sintrom', true);
    expect(answer).not.toHaveBeenCalled();
  });

  it('shows a medicine already known to have run out as such', async () => {
    await show({
      medications: [
        medicine('omeprazole', 'Omeprazole'),
        medicine('sintrom', 'Sintrom', '2027-03-10T08:00:00.000Z'),
      ],
    });

    expect(screen.getByText('Run out')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'I have run out of Sintrom' })).toBeNull();
  });

  it("asks an adult about a child's medicine in the child's name", async () => {
    await show({ audience: 'family', personName: 'Leo' });

    expect(screen.getByRole('header', { name: "Leo's medication" })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'It has not been taken' }));
    await settle();
    expect(answer).toHaveBeenCalledWith('intake', 'skipped');
    expect(screen.queryByText('Your family can see it now.')).toBeNull();
  });

  it('says so when the answer could not be sent', async () => {
    answer.mockRejectedValue(new Error('offline'));
    await show();

    await fireEvent.press(screen.getByRole('button', { name: 'I have taken it' }));
    await settle();
    expect(screen.getByText('Something went wrong. Please try again.')).toBeOnTheScreen();
  });
});
