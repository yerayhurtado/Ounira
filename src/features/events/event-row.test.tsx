import { fireEvent, render, screen } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';

import i18n from '@/lib/i18n';

import { EventRow } from './event-row';
import type { FamilyEvent } from './types';

beforeAll(() => i18n.changeLanguage('en'));

const day = { year: 2027, month: 3, day: 10 };
const names = new Map([
  ['ana', 'Ana'],
  ['ben', 'Ben'],
]);

const event = (overrides: Partial<FamilyEvent>): FamilyEvent => ({
  id: 'e1',
  familyId: 'f1',
  createdBy: 'ana',
  title: 'School pickup',
  description: null,
  startsAt: new Date(2027, 2, 10, 16, 30).toISOString(),
  endsAt: new Date(2027, 2, 10, 17, 0).toISOString(),
  allDay: false,
  locationLabel: null,
  seriesId: null,
  participants: [
    { userId: 'ana', status: 'going', isResponsible: true },
    { userId: 'ben', status: 'pending', isResponsible: false },
  ],
  ...overrides,
});

const show = (shown: FamilyEvent, userId: string) =>
  render(<EventRow event={shown} day={day} names={names} userId={userId} onPress={jest.fn()} />);

describe('EventRow', () => {
  it('says who is responsible without opening the event', async () => {
    await show(event({}), 'ana');

    expect(screen.getByText('Responsible: Ana')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: /School pickup\. .*Responsible: Ana/ }),
    ).toBeOnTheScreen();
  });

  it('makes it plain when nobody is responsible', async () => {
    await show(event({ participants: [] }), 'ana');

    expect(screen.getByText('Nobody responsible')).toBeOnTheScreen();
  });

  it('reminds a participant who has not answered', async () => {
    await show(event({}), 'ben');

    expect(screen.getByText('You have not answered')).toBeOnTheScreen();
  });

  it('says nothing about attendance to someone the event does not include', async () => {
    await show(event({}), 'cleo');

    expect(screen.queryByText(/You /)).not.toBeOnTheScreen();
  });

  it('reads an all-day event as such', async () => {
    await show(
      event({
        allDay: true,
        startsAt: '2027-03-10T00:00:00.000Z',
        endsAt: '2027-03-11T00:00:00.000Z',
      }),
      'ana',
    );

    expect(screen.getByText('All day')).toBeOnTheScreen();
  });

  it('offers an action about the event without it opening the event', async () => {
    const open = jest.fn();
    const act = jest.fn();
    await render(
      <EventRow
        event={event({ participants: [] })}
        day={day}
        names={names}
        userId="ana"
        onPress={open}
        action={
          <Pressable accessibilityRole="button" onPress={act}>
            <Text>Take it</Text>
          </Pressable>
        }
      />,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Take it' }));

    expect(act).toHaveBeenCalledTimes(1);
    expect(open).not.toHaveBeenCalled();
  });

  it('spares a child or an elder what is not theirs to deal with', async () => {
    const open = event({
      participants: [{ userId: 'ben', status: 'pending', isResponsible: false }],
    });
    await render(
      <EventRow event={open} day={day} names={names} userId="ben" onPress={jest.fn()} plain />,
    );

    expect(screen.queryByText(i18n.t('events.noResponsible'))).toBeNull();
    expect(screen.queryByText(i18n.t('events.myStatus.pending'))).toBeNull();
    expect(screen.getByRole('button', { name: /^School pickup\. [^.]*$/ })).toBeOnTheScreen();
  });
});
