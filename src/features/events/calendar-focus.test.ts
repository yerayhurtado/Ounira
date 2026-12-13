import { requestCalendarDay, takeCalendarDay } from './calendar-focus';

const day = { year: 2027, month: 3, day: 10 };

describe('asking the calendar to show a day', () => {
  afterEach(() => jest.useRealTimers());

  it('hands the day over once', () => {
    requestCalendarDay(day);

    expect(takeCalendarDay()).toEqual(day);
    expect(takeCalendarDay()).toBeNull();
  });

  it('drops a request nobody took soon', () => {
    jest.useFakeTimers();
    requestCalendarDay(day);
    jest.advanceTimersByTime(3 * 60_000);

    expect(takeCalendarDay()).toBeNull();
  });
});
