import type { FamilyMember } from '@/features/families/types';

import {
  answeredBy,
  awaitsAnswer,
  canWriteMedication,
  caredFor,
  familyToBuy,
  formFromMedication,
  hasEnded,
  intakeState,
  intakesToday,
  invalidFields,
  medicationBoard,
  newMedicationForm,
  nextTime,
  ownToBuy,
  summarize,
  toMedicationDraft,
  toggleWeekday,
  weekOrder,
  withTime,
  withoutTime,
  type Intake,
  type Medication,
} from './medication-model';

const member = (userId: string, kind: FamilyMember['kind']): FamilyMember => ({
  userId,
  displayName: userId,
  role: 'member',
  kind,
  joinedAt: '2027-01-01T00:00:00.000Z',
  avatarPath: null,
});

const medication = (id: string, userId: string, extra: Partial<Medication> = {}): Medication => ({
  id,
  familyId: 'family',
  userId,
  name: id,
  dose: '1 pill',
  times: ['09:00'],
  weekdays: [0, 1, 2, 3, 4, 5, 6],
  timezone: 'UTC',
  endsOn: null,
  outOfStockAt: null,
  ...extra,
});

// Local times, so that "today" is the same day wherever the tests run.
const at = (hours: number, minutes = 0) => new Date(2027, 2, 10, hours, minutes).toISOString();

const intake = (
  id: string,
  userId: string,
  dueAt: string,
  status: Intake['status'] = null,
): Intake => ({
  id,
  familyId: 'family',
  userId,
  dueAt,
  items: [{ id: 'sintrom', name: 'Sintrom', dose: '1 pill' }],
  status,
});

const now = new Date(2027, 2, 10, 10, 0);

describe('intakeState', () => {
  it('is to come before its time, due from then, and late after an hour of silence', () => {
    expect(intakeState(intake('a', 'rosa', at(11)), now)).toBe('upcoming');
    expect(intakeState(intake('a', 'rosa', at(10)), now)).toBe('due');
    expect(intakeState(intake('a', 'rosa', at(9, 30)), now)).toBe('due');
    expect(intakeState(intake('a', 'rosa', at(9)), now)).toBe('late');
  });

  it('is the answer once there is one', () => {
    expect(intakeState(intake('a', 'rosa', at(8), 'taken'), now)).toBe('taken');
    expect(intakeState(intake('a', 'rosa', at(8), 'skipped'), now)).toBe('skipped');
  });

  it('waits for an answer only once its time has come', () => {
    expect(awaitsAnswer(intake('a', 'rosa', at(11)), now)).toBe(false);
    expect(awaitsAnswer(intake('a', 'rosa', at(9, 45)), now)).toBe(true);
    expect(awaitsAnswer(intake('a', 'rosa', at(8)), now)).toBe(true);
    expect(awaitsAnswer(intake('a', 'rosa', at(8), 'taken'), now)).toBe(false);
  });
});

describe('who answers', () => {
  it('is the elder for themselves, and the adults for a child', () => {
    expect(answeredBy('elder')).toBe('self');
    expect(answeredBy('child')).toBe('adults');
  });
});

describe('intakesToday', () => {
  it("keeps one person's intakes of today, in the order of the day", () => {
    const all = [
      intake('evening', 'rosa', at(21)),
      intake('morning', 'rosa', at(9)),
      intake('other', 'leo', at(9)),
      intake('tomorrow', 'rosa', new Date(2027, 2, 11, 9).toISOString()),
    ];
    expect(intakesToday(all, 'rosa', now).map((item) => item.id)).toEqual(['morning', 'evening']);
  });
});

describe('summarize', () => {
  const own = [medication('sintrom', 'rosa')];

  it('puts a dose that was not taken before everything else', () => {
    const today = [intake('a', 'rosa', at(8), 'skipped'), intake('b', 'rosa', at(9))];
    expect(summarize(today, own, now)).toEqual({ kind: 'skipped', at: at(8) });
  });

  it('then one nobody has confirmed, then a medicine that has run out', () => {
    expect(summarize([intake('a', 'rosa', at(8))], own, now)).toEqual({ kind: 'late', at: at(8) });
    expect(
      summarize(
        [intake('a', 'rosa', at(8), 'taken')],
        [medication('sintrom', 'rosa', { outOfStockAt: at(8) })],
        now,
      ),
    ).toEqual({ kind: 'outOfStock', name: 'sintrom' });
  });

  it('then what is due now, and what comes next', () => {
    expect(summarize([intake('a', 'rosa', at(9, 45))], own, now)).toEqual({
      kind: 'due',
      at: at(9, 45),
    });
    expect(
      summarize([intake('a', 'rosa', at(8), 'taken'), intake('b', 'rosa', at(14))], own, now),
    ).toEqual({ kind: 'next', at: at(14) });
  });

  it('says the day is done, or that there is nothing', () => {
    expect(summarize([intake('a', 'rosa', at(8), 'taken')], own, now)).toEqual({ kind: 'done' });
    expect(summarize([], own, now)).toEqual({ kind: 'none' });
  });
});

describe('medicationBoard', () => {
  const members = [
    member('ana', 'adult'),
    member('rosa', 'elder'),
    member('leo', 'child'),
    member('pau', 'elder'),
  ];

  it('lists the people the family keeps medicines for, whoever needs attention first', () => {
    const board = medicationBoard(
      members,
      [medication('sintrom', 'rosa'), medication('syrup', 'leo')],
      [intake('a', 'rosa', at(14)), intake('b', 'leo', at(8))],
      now,
    );
    expect(board.map((row) => [row.member.userId, row.summary.kind])).toEqual([
      ['leo', 'late'],
      ['rosa', 'next'],
    ]);
  });

  it('knows who a family can keep medicines for', () => {
    expect(caredFor(members).map((item) => item.userId)).toEqual(['rosa', 'leo', 'pau']);
  });
});

describe('a medicine with a last day', () => {
  it('has ended once that day has passed, and not on the day itself', () => {
    expect(hasEnded(medication('a', 'rosa', { endsOn: '2027-03-09' }), now)).toBe(true);
    expect(hasEnded(medication('a', 'rosa', { endsOn: '2027-03-10' }), now)).toBe(false);
    expect(hasEnded(medication('a', 'rosa'), now)).toBe(false);
  });

  it('is no longer something to buy once it has ended', () => {
    const over = medication('a', 'rosa', { endsOn: '2027-03-09', outOfStockAt: at(8) });
    expect(ownToBuy([over], now)).toEqual([]);
    expect(summarize([], [over], now)).toEqual({ kind: 'none' });
  });
});

describe('what is to be bought', () => {
  const out = { outOfStockAt: at(8) };

  it('is what a person has run out of, and nothing when they have everything', () => {
    const own = [medication('sintrom', 'rosa', out), medication('omeprazole', 'rosa')];
    expect(ownToBuy(own, now).map((item) => item.medication.id)).toEqual(['sintrom']);
    expect(ownToBuy([medication('omeprazole', 'rosa')], now)).toEqual([]);
  });

  it('says whose each one is when the family is looking', () => {
    const board = medicationBoard(
      [member('rosa', 'elder'), member('leo', 'child')],
      [medication('sintrom', 'rosa', out), medication('syrup', 'leo', out)],
      [],
      now,
    );
    expect(
      familyToBuy(board, now)
        .map((item) => `${item.medication.id} for ${item.personName}`)
        .sort(),
    ).toEqual(['sintrom for rosa', 'syrup for leo']);
  });
});

describe('canWriteMedication', () => {
  it('is for the adults of the family whose role writes', () => {
    expect(canWriteMedication({ kind: 'adult', role: 'owner' })).toBe(true);
    expect(canWriteMedication({ kind: 'adult', role: 'member' })).toBe(true);
    expect(canWriteMedication({ kind: 'adult', role: 'viewer' })).toBe(false);
    expect(canWriteMedication({ kind: 'elder', role: 'member' })).toBe(false);
    expect(canWriteMedication({ kind: 'child', role: 'member' })).toBe(false);
  });
});

describe('the form', () => {
  it('starts with one time in the morning, every day', () => {
    const form = newMedicationForm('rosa');
    expect(form.times).toEqual([{ hours: 9, minutes: 0 }]);
    expect(form.weekdays).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it('keeps the times in the order of the day, each once', () => {
    let form = newMedicationForm('rosa');
    form = withTime(form, null, { hours: 21, minutes: 0 });
    form = withTime(form, null, { hours: 7, minutes: 30 });
    form = withTime(form, null, { hours: 21, minutes: 0 });
    expect(form.times).toEqual([
      { hours: 7, minutes: 30 },
      { hours: 9, minutes: 0 },
      { hours: 21, minutes: 0 },
    ]);

    form = withTime(form, 0, { hours: 22, minutes: 15 });
    expect(form.times.map((time) => time.hours)).toEqual([9, 21, 22]);
    expect(withoutTime(form, 1).times.map((time) => time.hours)).toEqual([9, 22]);
  });

  it('offers the next time a few hours after the last', () => {
    expect(nextTime(newMedicationForm('rosa'))).toEqual({ hours: 13, minutes: 0 });
    expect(nextTime({ ...newMedicationForm('rosa'), times: [] })).toEqual({ hours: 9, minutes: 0 });
  });

  it('says what is missing', () => {
    expect(invalidFields(newMedicationForm(null))).toEqual(['userId', 'name', 'dose']);
    const empty = { ...newMedicationForm('rosa'), name: ' ', dose: '1', times: [], weekdays: [] };
    expect(invalidFields(empty)).toEqual(['name', 'times', 'weekdays']);
    expect(toMedicationDraft(empty)).toBeNull();
  });

  it('turns into what is saved, trimmed and in order', () => {
    let form = { ...newMedicationForm('rosa'), name: ' Sintrom ', dose: ' 1 pill ' };
    form = withTime(form, null, { hours: 7, minutes: 5 });
    form = toggleWeekday(form, 0);
    expect(toMedicationDraft(form)).toEqual({
      userId: 'rosa',
      name: 'Sintrom',
      dose: '1 pill',
      times: ['07:05', '09:00'],
      weekdays: [1, 2, 3, 4, 5, 6],
      endsOn: null,
    });
    expect(toggleWeekday(form, 0).weekdays).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it('reads a medicine back into the form', () => {
    const form = formFromMedication(
      medication('sintrom', 'rosa', { times: ['21:00', '09:30'], weekdays: [1, 3] }),
    );
    expect(form.times).toEqual([
      { hours: 9, minutes: 30 },
      { hours: 21, minutes: 0 },
    ]);
    expect(form.weekdays).toEqual([1, 3]);
  });

  it('takes a last day, which cannot have passed already', () => {
    const today = { year: 2027, month: 3, day: 10 };
    const form = { ...newMedicationForm('rosa'), name: 'Antibiotic', dose: '1 pill' };

    expect(toMedicationDraft(form, today)?.endsOn).toBeNull();
    expect(
      toMedicationDraft({ ...form, endsOn: { year: 2027, month: 3, day: 17 } }, today)?.endsOn,
    ).toBe('2027-03-17');
    expect(invalidFields({ ...form, endsOn: today }, today)).toEqual([]);
    expect(invalidFields({ ...form, endsOn: { year: 2027, month: 3, day: 9 } }, today)).toEqual([
      'endsOn',
    ]);
    expect(formFromMedication(medication('a', 'rosa', { endsOn: '2027-03-17' })).endsOn).toEqual({
      year: 2027,
      month: 3,
      day: 17,
    });
  });

  it('orders the week from the day the calendar starts on', () => {
    expect(weekOrder(1)).toEqual([1, 2, 3, 4, 5, 6, 0]);
    expect(weekOrder(0)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
});
