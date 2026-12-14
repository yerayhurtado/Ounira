import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { FeedbackProvider } from '@/components/ui';
import i18n from '@/lib/i18n';

import type { Medication } from './medication-model';
import { setMedicationStock } from './medication-repository';
import { ToBuyCard, type ToBuyCardProps } from './to-buy-card';

// Only the call under test; the real module would bring the Supabase client with it.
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

const stock = jest.mocked(setMedicationStock);

const medicine = (id: string, name: string): Medication => ({
  id,
  familyId: 'family',
  userId: 'rosa',
  name,
  dose: '1 pill',
  times: ['09:00'],
  weekdays: [0, 1, 2, 3, 4, 5, 6],
  timezone: 'UTC',
  endsOn: null,
  outOfStockAt: '2027-03-10T08:00:00.000Z',
});

const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

async function show(props: Partial<ToBuyCardProps> = {}) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  });
  await render(
    <QueryClientProvider client={client}>
      <FeedbackProvider>
        <ToBuyCard
          items={[{ medication: medicine('sintrom', 'Sintrom') }]}
          audience="own"
          mayRestock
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
  stock.mockResolvedValue();
});

describe('ToBuyCard', () => {
  it('tells an elder what they have to buy, and lets them say they have it', async () => {
    await show();

    expect(screen.getByRole('header', { name: 'You need to buy' })).toBeOnTheScreen();
    expect(screen.getByText('Sintrom')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'I have Sintrom now' }));
    await settle();
    expect(stock).toHaveBeenCalledWith('sintrom', false);
    expect(screen.getByText('Your family can see it now.')).toBeOnTheScreen();
  });

  it('shows an adult whose each medicine is', async () => {
    await show({
      audience: 'family',
      items: [
        { medication: medicine('sintrom', 'Sintrom'), personName: 'Rosa' },
        { medication: medicine('syrup', 'Syrup'), personName: 'Leo' },
      ],
    });

    expect(screen.getByRole('header', { name: 'To buy' })).toBeOnTheScreen();
    expect(screen.getByText('For Rosa')).toBeOnTheScreen();
    expect(screen.getByText('For Leo')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'There is Syrup again' }));
    await settle();
    expect(stock).toHaveBeenCalledWith('syrup', false);
  });

  it('only shows it to an adult who cannot write medicines', async () => {
    await show({
      audience: 'family',
      mayRestock: false,
      items: [{ medication: medicine('sintrom', 'Sintrom'), personName: 'Rosa' }],
    });

    expect(screen.getByText('Sintrom')).toBeOnTheScreen();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('is not there when nothing is missing', async () => {
    await show({ items: [] });

    expect(screen.queryByRole('header')).toBeNull();
  });

  it('says so when it could not be saved', async () => {
    stock.mockRejectedValue(new Error('offline'));
    await show();

    await fireEvent.press(screen.getByRole('button', { name: 'I have Sintrom now' }));
    await settle();
    expect(screen.getByText('Something went wrong. Please try again.')).toBeOnTheScreen();
  });
});
