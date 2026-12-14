import i18n from '@/lib/i18n';

import {
  ageOf,
  categoriesFor,
  categoryOf,
  destinationOf,
  notificationTypes,
  readFacts,
  type AppNotification,
} from './notification-model';
import { describeAge, describeNotification } from './notification-text';

const notification = (
  type: AppNotification['type'],
  data: Record<string, unknown> = {},
): AppNotification => ({
  id: 'n1',
  familyId: 'f1',
  type,
  facts: readFacts(data),
  readAt: null,
  createdAt: '2027-03-01T10:00:00Z',
});

const event = {
  event_id: 'e1',
  title: 'School pickup',
  starts_at: '2027-03-04T16:30:00Z',
  all_day: false,
  actor_name: 'Alice',
};

beforeAll(() => i18n.changeLanguage('en'));

describe('readFacts', () => {
  it('keeps only what it understands', () => {
    expect(readFacts({ ...event, status: 'dancing', role: 'emperor', extra: 1 })).toEqual({
      eventId: 'e1',
      title: 'School pickup',
      startsAt: '2027-03-04T16:30:00Z',
      allDay: false,
      actorName: 'Alice',
    });
  });

  it('survives anything the database could hold', () => {
    expect(readFacts(null)).toEqual({});
    expect(readFacts('text')).toEqual({});
    expect(readFacts({ title: 7, all_day: 'yes' })).toEqual({});
  });
});

describe('describeNotification', () => {
  it('has a sentence for every kind of news, in every language', async () => {
    for (const language of ['en', 'es', 'ca']) {
      await i18n.changeLanguage(language);
      for (const type of notificationTypes) {
        const { title } = describeNotification(
          i18n.t,
          notification(type, { ...event, name: 'Gran', role: 'admin', kind: 'elder' }),
          language,
        );
        expect(title.length).toBeGreaterThan(5);
        expect(title).not.toContain('notifications.');
        expect(title).not.toContain('{{');
      }
    }
    await i18n.changeLanguage('en');
  });

  it('says who did what to which event, and when it is', () => {
    const { title, detail } = describeNotification(
      i18n.t,
      notification('event_added', event),
      'en',
    );

    expect(title).toBe('Alice added you to “School pickup”');
    expect(detail).toContain('Mar');
  });

  it('tells the three answers apart', () => {
    const say = (status: string) =>
      describeNotification(i18n.t, notification('event_response', { ...event, status }), 'en')
        .title;

    expect(say('going')).toBe('Alice is going to “School pickup”');
    expect(say('not_going')).toBe('Alice is not going to “School pickup”');
    expect(say('maybe')).toBe('Alice may go to “School pickup”');
  });

  it('still reads well when the person who did it no longer has an account', () => {
    const { title } = describeNotification(
      i18n.t,
      notification('event_added', { ...event, actor_name: null }),
      'en',
    );

    expect(title).toBe('Someone added you to “School pickup”');
  });

  it('keeps an all-day event on its own day, whatever the time zone of the phone', () => {
    const { detail } = describeNotification(
      i18n.t,
      notification('event_cancelled', {
        ...event,
        starts_at: '2027-03-04T00:00:00Z',
        all_day: true,
      }),
      'en',
    );

    expect(detail).toBe('It was: Thu, Mar 4');
  });

  it("names the role in the reader's language", () => {
    const { title } = describeNotification(
      i18n.t,
      notification('role_changed', { role: 'admin', actor_name: 'Alice' }),
      'en',
    );

    expect(title).toBe('Alice changed your role to Admin');
  });
});

describe('destinationOf', () => {
  it('leads to what the news is about', () => {
    expect(destinationOf(notification('event_changed', event))).toEqual({
      screen: 'event',
      eventId: 'e1',
    });
    expect(destinationOf(notification('location_paused', { user_id: 'u1' }))).toEqual({
      screen: 'location',
    });
    expect(destinationOf(notification('member_joined', { user_id: 'u1' }))).toEqual({
      screen: 'member',
      userId: 'u1',
    });
    expect(destinationOf(notification('kind_changed', { kind: 'elder' }))).toEqual({
      screen: 'family',
    });
  });

  it('leads nowhere for an event that no longer exists', () => {
    expect(destinationOf(notification('event_cancelled', event))).toBeNull();
  });
});

describe('categories and age', () => {
  it('puts every kind of news in one of those the person can turn off', () => {
    expect(notificationTypes.map(categoryOf)).toEqual([
      'events',
      'events',
      'events',
      'events',
      'events',
      'events',
      'responses',
      'responses',
      'events',
      'events',
      'events',
      'location',
      'location',
      'location',
      'wellbeing',
      'wellbeing',
      'medication',
      'medication',
      'medication',
      'medication',
      'medication',
      'medication',
      'medication',
      'family',
      'family',
      'family',
      'family',
      'family',
    ]);
  });

  it('says how long ago in the largest unit that fits', () => {
    const at = (iso: string) => ageOf('2027-03-01T10:00:00Z', new Date(iso));

    expect(at('2027-03-01T10:00:20Z')).toEqual({ unit: 'now', count: 0 });
    expect(at('2027-03-01T10:05:00Z')).toEqual({ unit: 'minutes', count: 5 });
    expect(at('2027-03-01T13:10:00Z')).toEqual({ unit: 'hours', count: 3 });
    expect(at('2027-03-03T11:00:00Z')).toEqual({ unit: 'days', count: 2 });
    expect(describeAge(i18n.t, '2027-03-01T10:00:00Z', new Date('2027-03-03T11:00:00Z'))).toBe(
      '2 days ago',
    );
  });
});

describe('categoriesFor', () => {
  it('offers each person the kinds of news that can reach them', () => {
    expect(categoriesFor('adult')).toEqual([
      'events',
      'responses',
      'location',
      'wellbeing',
      'medication',
      'family',
    ]);
    expect(categoriesFor('elder')).toEqual([
      'events',
      'responses',
      'wellbeing',
      'medication',
      'family',
    ]);
    expect(categoriesFor('child')).toEqual(['events', 'family']);
  });
});

describe('a reminder', () => {
  it('is news about an event, says which, and leads to it', () => {
    const reminder = notification('event_reminder', { ...event, lead: 'day' });

    expect(categoryOf('event_reminder')).toBe('events');
    expect(destinationOf(reminder)).toEqual({ screen: 'event', eventId: 'e1' });
    expect(describeNotification(i18n.t, reminder, 'en').title).toContain('Reminder');
  });
});

describe('being asked to look after an event', () => {
  it('tells an adult who gave them the event, asks for an answer, and leads to it', () => {
    const assigned = notification('event_assigned', event);

    expect(categoryOf('event_assigned')).toBe('events');
    expect(destinationOf(assigned)).toEqual({ screen: 'event', eventId: 'e1' });
    expect(describeNotification(i18n.t, assigned, 'en').title).toBe(
      'Alice put you in charge of “School pickup”. Confirm whether you can go.',
    );
  });

  it('asks the adults about an event nobody is in charge of, and leads to it', () => {
    const open = notification('event_needs_carer', event);

    expect(categoryOf('event_needs_carer')).toBe('events');
    expect(destinationOf(open)).toEqual({ screen: 'event', eventId: 'e1' });
    expect(describeNotification(i18n.t, open, 'en')).toEqual({
      title: 'Nobody is in charge of “School pickup”. Can you take it?',
      detail: expect.stringContaining('Mar'),
    });
  });
});

describe('how an elder is today', () => {
  it('tells an adult who is not well, and leads to Home, where it is shown', () => {
    const unwell = notification('check_in_bad', { user_id: 'u1', name: 'Rosa' });

    expect(categoryOf('check_in_bad')).toBe('wellbeing');
    expect(destinationOf(unwell)).toEqual({ screen: 'home' });
    expect(describeNotification(i18n.t, unwell, 'en')).toEqual({
      title: 'Rosa says they are not feeling well today',
      detail: null,
    });
  });

  it('reminds an elder to say how they are, and leads to where they say it', () => {
    const reminder = notification('check_in_reminder', {});

    expect(categoryOf('check_in_reminder')).toBe('wellbeing');
    expect(destinationOf(reminder)).toEqual({ screen: 'home' });
    expect(describeNotification(i18n.t, reminder, 'en').title).toBe(
      'How are you today? Tell your family with one tap.',
    );
  });

  it('is not something a child hears about', () => {
    expect(categoriesFor('child')).not.toContain('wellbeing');
  });
});

describe('medication', () => {
  const due = { intake_id: 'i1', starts_at: '2027-03-11T09:00:00.000Z' };

  it('tells an elder it is time, naming the medicine when there is only one', () => {
    const one = notification('intake_due', { ...due, count: 1, title: 'Sintrom' });
    const several = notification('intake_due', { ...due, count: 3 });

    expect(categoryOf('intake_due')).toBe('medication');
    expect(destinationOf(one)).toEqual({ screen: 'home' });
    expect(describeNotification(i18n.t, one, 'en').title).toBe('It is time to take “Sintrom”');
    expect(describeNotification(i18n.t, several, 'en').title).toBe(
      'It is time for your medication',
    );
  });

  it("tells the adults it is time for a child's, and leads to the medicines", () => {
    const child = notification('intake_due_child', {
      ...due,
      count: 1,
      title: 'Syrup',
      user_id: 'u1',
      name: 'Leo',
    });

    expect(destinationOf(child)).toEqual({ screen: 'medication' });
    expect(describeNotification(i18n.t, child, 'en').title).toBe('It is time to give Leo “Syrup”');
  });

  it('tells the adults when a dose was not taken, and who said so for a child', () => {
    const elder = notification('intake_skipped', { ...due, user_id: 'u1', name: 'Rosa' });
    const child = notification('intake_skipped', {
      ...due,
      user_id: 'u2',
      name: 'Leo',
      actor_name: 'Bob',
    });

    expect(describeNotification(i18n.t, elder, 'en').title).toBe(
      'Rosa says they have not taken their medication',
    );
    expect(describeNotification(i18n.t, child, 'en').title).toBe(
      'Bob says Leo has not taken their medication',
    );
  });

  it('tells the adults of a dose nobody confirmed, and of a medicine that ran out', () => {
    const silent = notification('intake_unconfirmed', { ...due, user_id: 'u1', name: 'Rosa' });
    const out = notification('medication_ran_out', {
      medication_id: 'm1',
      title: 'Sintrom',
      user_id: 'u1',
      name: 'Rosa',
    });

    expect(describeNotification(i18n.t, silent, 'en').title).toBe(
      "Not confirmed: Rosa's medication",
    );
    expect(describeNotification(i18n.t, out, 'en').title).toBe('Rosa has run out of “Sintrom”');
    expect(destinationOf(out)).toEqual({ screen: 'medication' });
  });

  it('reminds an elder to buy what they have run out of, and leads to Home', () => {
    const one = notification('medication_buy', { about: 'u1', count: 1, title: 'Sintrom' });
    const several = notification('medication_buy', { about: 'u1', count: 2 });

    expect(categoryOf('medication_buy')).toBe('medication');
    expect(destinationOf(one)).toEqual({ screen: 'home' });
    expect(describeNotification(i18n.t, one, 'en').title).toBe('Remember to buy “Sintrom”');
    expect(describeNotification(i18n.t, several, 'en').title).toBe('You have medicines to buy');
  });

  it("reminds the adults to buy a child's, and tells them when someone has it again", () => {
    const child = notification('medication_buy', {
      about: 'u2',
      count: 1,
      title: 'Syrup',
      user_id: 'u2',
      name: 'Leo',
    });
    const again = notification('medication_restocked', {
      medication_id: 'm1',
      title: 'Sintrom',
      user_id: 'u1',
      name: 'Rosa',
    });

    expect(destinationOf(child)).toEqual({ screen: 'medication' });
    expect(describeNotification(i18n.t, child, 'en').title).toBe('“Syrup” needs buying for Leo');
    expect(describeNotification(i18n.t, again, 'en').title).toBe('Rosa has “Sintrom” again');
    expect(destinationOf(again)).toEqual({ screen: 'medication' });
  });

  it('is not something a child hears about', () => {
    expect(categoriesFor('child')).not.toContain('medication');
  });
});

describe('news about a repeating event', () => {
  it('is told once about the whole of it, and leads to the next time it happens', () => {
    const added = notification('series_added', { ...event, series_id: 's1' });
    const changed = notification('series_changed', { ...event, series_id: 's1' });

    expect(categoryOf('series_added')).toBe('events');
    expect(describeNotification(i18n.t, added, 'en').title).toBe(
      'Alice added “School pickup”, which repeats',
    );
    expect(describeNotification(i18n.t, added, 'en').detail).toMatch(/^Next time: /);
    expect(describeNotification(i18n.t, changed, 'en').title).toBe(
      'Alice changed “School pickup”, which repeats',
    );
    expect(destinationOf(added)).toEqual({ screen: 'event', eventId: 'e1' });
  });

  it('leads nowhere once it is removed', () => {
    const gone = notification('series_cancelled', { title: 'School pickup', actor_name: 'Alice' });

    expect(describeNotification(i18n.t, gone, 'en')).toEqual({
      title: 'Alice removed “School pickup”, which repeated',
      detail: null,
    });
    expect(destinationOf(gone)).toBeNull();
  });
});

describe('news about custody', () => {
  it('tells the other adults who changed it, and leads to it', () => {
    const changed = notification('custody_changed', { actor_name: 'Bob' });

    expect(categoryOf('custody_changed')).toBe('family');
    expect(describeNotification(i18n.t, changed, 'en').title).toBe('Bob changed the custody');
    expect(destinationOf(changed)).toEqual({ screen: 'custody' });
  });
});

describe('news about a family that was deleted', () => {
  it('names the family, since there is nothing left to open', () => {
    const gone = notification('family_deleted', { family_name: 'Casa Vila', actor_name: 'Alice' });

    expect(describeNotification(i18n.t, gone, 'en')).toEqual({
      title: 'Alice deleted the family “Casa Vila”',
      detail: 'It no longer exists. Your account and your other families are unchanged.',
    });
    expect(destinationOf(gone)).toBeNull();
    expect(categoryOf('family_deleted')).toBe('family');
  });
});
