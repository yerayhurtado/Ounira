import { canChangeEvent, canEditEvents, canTakeCharge, isCarer } from './permissions';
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
