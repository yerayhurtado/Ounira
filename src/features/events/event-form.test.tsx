import { fireEvent, render, screen } from '@testing-library/react-native';

import type { FamilyMember } from '@/features/families/types';
import i18n from '@/lib/i18n';

import { EventForm } from './event-form';
import { newEventForm } from './event-form-model';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

beforeAll(() => i18n.changeLanguage('en'));

const members: FamilyMember[] = [
  {
    userId: 'ben',
    displayName: 'Ben',
    role: 'member',
    kind: 'adult',
    joinedAt: '2027-01-01T00:00:00Z',
    avatarPath: null,
  },
  {
    userId: 'ana',
    displayName: 'Ana',
    role: 'owner',
    kind: 'adult',
    joinedAt: '2027-01-01T00:00:00Z',
    avatarPath: null,
  },
];

const initial = newEventForm(
  { year: 2027, month: 3, day: 10 },
  new Date(2027, 2, 9, 15, 20),
  'ana',
);

async function show(onSubmit = jest.fn()) {
  await render(
    <EventForm
      initial={initial}
      members={members}
      userId="ana"
      submitLabel="Create event"
      pending={false}
      error={null}
      onSubmit={onSubmit}
    />,
  );
  return onSubmit;
}

describe('EventForm', () => {
  it('does not send an event without a title, and says why', async () => {
    const onSubmit = await show();

    await fireEvent.press(screen.getByRole('button', { name: 'Create event' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('This field is required.')).toBeOnTheScreen();
  });

  it('sends the event with its creator included and responsible by default', async () => {
    const onSubmit = await show();

    await fireEvent.changeText(screen.getByLabelText('Title'), '  Dentist ');
    await fireEvent.press(screen.getByRole('button', { name: 'Create event' }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Dentist',
        allDay: false,
        startsAt: new Date(2027, 2, 10, 16, 0).toISOString(),
        endsAt: new Date(2027, 2, 10, 17, 0).toISOString(),
        participantIds: ['ana'],
        responsibleIds: ['ana'],
      }),
    );
  });

  it('includes a person when they are put in charge', async () => {
    const onSubmit = await show();

    await fireEvent.changeText(screen.getByLabelText('Title'), 'Dentist');
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Ben is in charge' }));

    expect(screen.getByRole('checkbox', { name: 'Include Ben' })).toBeChecked();

    await fireEvent.press(screen.getByRole('button', { name: 'Create event' }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ participantIds: ['ana', 'ben'], responsibleIds: ['ana', 'ben'] }),
    );
  });

  it('asks for days only when the event takes the whole day', async () => {
    const onSubmit = await show();

    await fireEvent.changeText(screen.getByLabelText('Title'), 'Holiday');
    await fireEvent(screen.getByRole('switch', { name: 'All day' }), 'valueChange', true);

    expect(screen.queryByRole('button', { name: /Start time/ })).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /Start day/ })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Create event' }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        allDay: true,
        startsAt: '2027-03-10T00:00:00.000Z',
        endsAt: '2027-03-11T00:00:00.000Z',
      }),
    );
  });

  it('lists the signed-in person first, marked as themselves', async () => {
    await show();

    const included = screen.getAllByRole('checkbox', { name: /^Include/ });
    expect(included[0]).toHaveProp('accessibilityLabel', 'Include Ana (you)');
  });

  it('shows why the last attempt failed', async () => {
    await render(
      <EventForm
        initial={initial}
        members={members}
        userId="ana"
        submitLabel="Create event"
        pending={false}
        error={new Error('boom')}
        onSubmit={jest.fn()}
      />,
    );

    expect(screen.getByText('Something went wrong. Please try again.')).toBeOnTheScreen();
  });
});
