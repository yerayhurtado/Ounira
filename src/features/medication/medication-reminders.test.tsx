import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, waitFor } from '@testing-library/react-native';

import { useFamilies } from '@/features/families/use-families';
import { useNotificationPreferences } from '@/features/notifications/use-notifications';
import { usePushPermission } from '@/features/notifications/use-push';
import i18n from '@/lib/i18n';
import { getPushToken, replaceLocalReminders } from '@/lib/notifications/device-push';

import type { Intake, Medication } from './medication-model';
import { MedicationReminders } from './medication-reminders';
import { listIntakes, listMedications, reportScheduledIntakes } from './medication-repository';

jest.mock('@/features/auth/session-provider', () => ({
  useSignedInUser: () => ({ userId: 'rosa' }),
}));
jest.mock('@/features/auth/auth-repository', () => ({ onBeforeSignOut: jest.fn(() => jest.fn()) }));
jest.mock('@/features/families/use-families', () => ({ useFamilies: jest.fn() }));
jest.mock('@/features/notifications/use-notifications', () => ({
  useNotificationPreferences: jest.fn(),
}));
jest.mock('@/features/notifications/use-push', () => ({ usePushPermission: jest.fn() }));
jest.mock('@/lib/notifications/device-push', () => ({
  getPushToken: jest.fn(),
  replaceLocalReminders: jest.fn(),
}));
jest.mock('./medication-repository', () => ({
  listMedications: jest.fn(),
  listIntakes: jest.fn(),
  reportScheduledIntakes: jest.fn(),
}));

const replace = jest.mocked(replaceLocalReminders);
const report = jest.mocked(reportScheduledIntakes);

const medicine = (userId: string): Medication => ({
  id: `sintrom-${userId}`,
  familyId: 'family',
  userId,
  name: 'Sintrom',
  dose: '1 pill',
  times: ['09:00', '21:00'],
  weekdays: [0, 1, 2, 3, 4, 5, 6],
  timezone: 'UTC',
  endsOn: null,
  outOfStockAt: null,
});

type Given = {
  kind?: 'adult' | 'child' | 'elder';
  permission?: 'granted' | 'denied';
  push?: boolean;
  medication?: boolean;
  medications?: Medication[];
  intakes?: Intake[];
};

async function start(given: Given = {}) {
  jest.mocked(useFamilies).mockReturnValue({
    data: [{ id: 'family', name: 'Casa Vila', role: 'member', kind: given.kind ?? 'elder' }],
  } as never);
  jest.mocked(usePushPermission).mockReturnValue({
    permission: given.permission ?? 'granted',
    ask: jest.fn(),
  });
  jest.mocked(useNotificationPreferences).mockReturnValue({
    data: { push: given.push ?? true, medication: given.medication ?? true },
  } as never);
  jest.mocked(listMedications).mockResolvedValue(given.medications ?? [medicine('rosa')]);
  jest.mocked(listIntakes).mockResolvedValue(given.intakes ?? []);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  await render(
    <QueryClientProvider client={client}>
      <MedicationReminders />
    </QueryClientProvider>,
  );
  await waitFor(() => expect(replace).toHaveBeenCalled());
}

/** The moments handed to the phone the last time. */
const lastSet = () => replace.mock.calls.at(-1)?.[1] ?? [];

beforeAll(async () => {
  await i18n.changeLanguage('en');
});

beforeEach(() => {
  jest.clearAllMocks();
  replace.mockImplementation((_kind, reminders) =>
    Promise.resolve(reminders.map((reminder) => reminder.at)),
  );
  jest.mocked(getPushToken).mockResolvedValue('ExponentPushToken[abcdefgh]');
  report.mockResolvedValue();
});

describe('MedicationReminders', () => {
  it("sets an elder's coming doses on the phone, and tells the server which", async () => {
    await start();

    const set = lastSet();
    // Twice a day for three days ahead.
    expect(set.length).toBeGreaterThanOrEqual(6);
    expect(replace.mock.calls.at(-1)?.[0]).toBe('medication');
    expect(set[0]).toMatchObject({
      title: 'It is time for your medication',
      body: 'Open Ounira to say whether you have taken it.',
    });
    await waitFor(() =>
      expect(report).toHaveBeenLastCalledWith(
        'ExponentPushToken[abcdefgh]',
        set.map((reminder) => reminder.at),
      ),
    );
  });

  it("names no medicine: what shows on a locked phone is the same as the server's", async () => {
    await start();

    for (const reminder of lastSet()) {
      expect(`${reminder.title} ${reminder.body}`).not.toContain('Sintrom');
    }
  });

  it("sets nothing for someone else's medicines", async () => {
    await start({ medications: [medicine('pau')] });

    expect(lastSet()).toEqual([]);
  });

  it('sets nothing for an adult or a child: only an elder is reminded of their own', async () => {
    await start({ kind: 'adult' });
    expect(lastSet()).toEqual([]);
    expect(listMedications).not.toHaveBeenCalled();
  });

  it('removes them when the person does not want this news on this phone', async () => {
    await start({ medication: false });
    expect(lastSet()).toEqual([]);
    await waitFor(() => expect(report).toHaveBeenLastCalledWith('ExponentPushToken[abcdefgh]', []));

    jest.clearAllMocks();
    await start({ push: false });
    expect(lastSet()).toEqual([]);

    jest.clearAllMocks();
    await start({ permission: 'denied' });
    expect(lastSet()).toEqual([]);
  });
});
