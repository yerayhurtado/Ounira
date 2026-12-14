import {
  answerEffect,
  canChangeEvent,
  canEditEvents,
  canTakeCharge,
  givesEventBack,
  isCarer,
} from './permissions';
import type { FamilyEvent } from './types';

const event = (participants: FamilyEvent['participants']): FamilyEvent => ({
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
  participants,
});

describe('who is offered the event controls', () => {
  it('lets everyone but read-only members change events', () => {
    expect(canEditEvents({ role: 'owner', kind: 'adult' })).toBe(true);
    expect(canEditEvents({ role: 'admin', kind: 'adult' })).toBe(true);
    expect(canEditEvents({ role: 'member', kind: 'adult' })).toBe(true);
    expect(canEditEvents({ role: 'viewer', kind: 'adult' })).toBe(false);
  });

  it('offers a child none of them, whatever their role', () => {
    const open = event([{ userId: 'ben', status: 'pending', isResponsible: false }]);

    expect(canEditEvents({ role: 'member', kind: 'child' })).toBe(false);
    expect(canChangeEvent(open, { role: 'member', kind: 'child' }, 'ben')).toBe(false);
    expect(canTakeCharge(open, { role: 'member', kind: 'child' })).toBe(false);
    expect(canEditEvents(undefined)).toBe(false);
  });

  it('lets an elder write events and change only those', () => {
    const elder = { role: 'member', kind: 'elder' } as const;
    const open = event([{ userId: 'ben', status: 'going', isResponsible: false }]);

    expect(canEditEvents(elder)).toBe(true);
    expect(canChangeEvent(open, elder, open.createdBy ?? '')).toBe(true);
    expect(canChangeEvent(open, elder, 'someone-else')).toBe(false);
    expect(canTakeCharge(open, elder)).toBe(false);
    expect(canChangeEvent(open, { role: 'member', kind: 'adult' }, 'someone-else')).toBe(true);
  });

  it('asks only adults for an answer, and shows only them what nobody has taken', () => {
    expect(isCarer({ role: 'viewer', kind: 'adult' })).toBe(true);
    expect(isCarer({ role: 'member', kind: 'elder' })).toBe(false);
    expect(isCarer({ role: 'member', kind: 'child' })).toBe(false);
    expect(isCarer(undefined)).toBe(false);
  });

  it('offers taking charge only while nobody is in charge', () => {
    const open = event([{ userId: 'ben', status: 'pending', isResponsible: false }]);
    const taken = event([{ userId: 'ben', status: 'going', isResponsible: true }]);

    expect(canTakeCharge(open, { role: 'member', kind: 'adult' })).toBe(true);
    expect(canTakeCharge(event([]), { role: 'owner', kind: 'adult' })).toBe(true);
    expect(canTakeCharge(taken, { role: 'member', kind: 'adult' })).toBe(false);
  });

  it('does not offer it to read-only members or to someone outside the family', () => {
    const open = event([]);

    expect(canTakeCharge(open, { role: 'viewer', kind: 'adult' })).toBe(false);
    expect(canTakeCharge(open, undefined)).toBe(false);
  });
});

describe('saying no to an event one is in charge of', () => {
  it('gives the event back when the person was alone in charge of it', () => {
    const mine = event([
      { userId: 'ben', status: 'pending', isResponsible: true },
      { userId: 'leo', status: 'going', isResponsible: false },
    ]);

    expect(givesEventBack(mine, 'ben')).toBe(true);
    expect(givesEventBack(mine, 'leo')).toBe(false);
  });

  it('does not when someone else is in charge too, or the person is not', () => {
    const shared = event([
      { userId: 'ben', status: 'pending', isResponsible: true },
      { userId: 'ana', status: 'going', isResponsible: true },
    ]);
    const open = event([{ userId: 'ben', status: 'pending', isResponsible: false }]);

    expect(givesEventBack(shared, 'ben')).toBe(false);
    expect(givesEventBack(open, 'ben')).toBe(false);
  });
});

describe('what an answer does besides being recorded', () => {
  const adult = { role: 'member', kind: 'adult' } as const;
  const declined = event([
    { userId: 'ben', status: 'not_going', isResponsible: false },
    { userId: 'leo', status: 'going', isResponsible: false },
  ]);
  const mine = event([{ userId: 'ben', status: 'pending', isResponsible: true }]);

  it('puts an adult who was not in charge in charge when they say they are going, or may', () => {
    expect(answerEffect(declined, 'going', adult, 'ben')).toBe('takesCharge');
    expect(answerEffect(declined, 'maybe', adult, 'ben')).toBe('takesCharge');
    expect(answerEffect(declined, 'not_going', adult, 'ben')).toBeNull();
  });

  it('gives the event back when the only adult in charge says no', () => {
    expect(answerEffect(mine, 'not_going', adult, 'ben')).toBe('givesBack');
    expect(answerEffect(mine, 'going', adult, 'ben')).toBeNull();
  });

  it('does nothing more for a read-only adult, a child or an elder, or someone not in the event', () => {
    expect(answerEffect(declined, 'going', { role: 'viewer', kind: 'adult' }, 'ben')).toBeNull();
    expect(answerEffect(declined, 'going', { role: 'member', kind: 'elder' }, 'leo')).toBeNull();
    expect(answerEffect(declined, 'going', adult, 'ana')).toBeNull();
  });
});
