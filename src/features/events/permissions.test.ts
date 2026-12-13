import { canEditEvents, canTakeCharge } from './permissions';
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
  participants,
});

describe('who is offered the event controls', () => {
  it('lets everyone but read-only members change events', () => {
    expect(canEditEvents('owner')).toBe(true);
    expect(canEditEvents('admin')).toBe(true);
    expect(canEditEvents('member')).toBe(true);
    expect(canEditEvents('viewer')).toBe(false);
  });

  it('offers taking charge only while nobody is in charge', () => {
    const open = event([{ userId: 'ben', status: 'pending', isResponsible: false }]);
    const taken = event([{ userId: 'ben', status: 'going', isResponsible: true }]);

    expect(canTakeCharge(open, 'member')).toBe(true);
    expect(canTakeCharge(event([]), 'owner')).toBe(true);
    expect(canTakeCharge(taken, 'member')).toBe(false);
  });

  it('does not offer it to read-only members or to someone outside the family', () => {
    const open = event([]);

    expect(canTakeCharge(open, 'viewer')).toBe(false);
    expect(canTakeCharge(open, undefined)).toBe(false);
  });
});
