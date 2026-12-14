import { fireEvent, render, screen } from '@testing-library/react-native';

import type { FamilyMember } from '@/features/families/types';
import i18n from '@/lib/i18n';

import { EventForm } from './event-form';
import { newEventForm } from './event-form-model';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

// Nobody here has a photo, and fetching one needs the signed-in session.
jest.mock('@/features/profile/avatar-photo', () => ({ AvatarPhoto: () => null }));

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
  {
    userId: 'leo',
    displayName: 'Leo',
    role: 'member',
    kind: 'child',
    joinedAt: '2027-01-01T00:00:00Z',
    avatarPath: null,
  },
  {
    userId: 'rosa',
    displayName: 'Rosa',
    role: 'member',
    kind: 'elder',
    joinedAt: '2027-01-01T00:00:00Z',
    avatarPath: null,
  },
];

const initial = newEventForm({ year: 2027, month: 3, day: 10 }, new Date(2027, 2, 9, 15, 20), {
  userId: 'ana',
  kind: 'adult',
});

async function show(onSubmit = jest.fn(), people = members) {
  await render(
    <EventForm
      initial={initial}
      members={people}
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

  it('sends the event with the adult who creates it in charge by default', async () => {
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

  it('asks whose the event is among the children and elders only', async () => {
    await show();

    const choices = screen.getAllByRole('checkbox', { name: /^For / });
    expect(choices.map((choice) => choice.props.accessibilityLabel)).toEqual([
      'For Leo',
      'For Rosa',
    ]);
    expect(screen.getByText('Child')).toBeOnTheScreen();
    expect(screen.getByText('Older person')).toBeOnTheScreen();
  });

  it('asks who is in charge among the adults only, the signed-in person first', async () => {
    await show();

    const choices = screen.getAllByRole('checkbox', { name: /is in charge$/ });
    expect(choices.map((choice) => choice.props.accessibilityLabel)).toEqual([
      'Ana (you) is in charge',
      'Ben is in charge',
    ]);
    expect(choices[0]).toBeChecked();
    expect(choices[1]).not.toBeChecked();
  });

  it('sends the person the event is for as taking part, and the adults chosen as responsible', async () => {
    const onSubmit = await show();

    await fireEvent.changeText(screen.getByLabelText('Title'), 'Dentist');
    await fireEvent.press(screen.getByRole('checkbox', { name: 'For Leo' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Ben is in charge' }));

    expect(screen.getByRole('checkbox', { name: 'For Leo' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'For Rosa' })).not.toBeChecked();

    await fireEvent.press(screen.getByRole('button', { name: 'Create event' }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        participantIds: ['leo', 'ana', 'ben'],
        responsibleIds: ['ana', 'ben'],
      }),
    );
  });

  it('says what happens when no adult is in charge', async () => {
    const onSubmit = await show();
    const note = 'If you choose nobody, the event waits for an adult to take charge of it.';

    expect(screen.queryByText(note)).not.toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Title'), 'Dentist');
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Ana (you) is in charge' }));

    expect(screen.getByText(note)).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Create event' }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ participantIds: [], responsibleIds: [] }),
    );
  });

  it('does not ask whose the event is in a family of adults', async () => {
    await show(
      jest.fn(),
      members.filter((member) => member.kind === 'adult'),
    );

    expect(screen.queryByText('Who is this event for?')).not.toBeOnTheScreen();
    expect(screen.getByText('Who is in charge?')).toBeOnTheScreen();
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
