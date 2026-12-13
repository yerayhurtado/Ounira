import { fireEvent, render, screen } from '@testing-library/react-native';

import { dayKey, type CalendarDay } from './calendar-dates';
import { MonthGrid } from './month-grid';

const label = (day: CalendarDay) => `day ${dayKey(day)}`;

async function show(onSelect = jest.fn()) {
  await render(
    <MonthGrid
      month={{ year: 2027, month: 3 }}
      weekStartsOn={1}
      language="en"
      selected={{ year: 2027, month: 3, day: 10 }}
      today={{ year: 2027, month: 3, day: 9 }}
      marked={new Set(['2027-03-12'])}
      dayLabel={label}
      onSelect={onSelect}
    />,
  );
  return onSelect;
}

describe('MonthGrid', () => {
  it('shows whole weeks, including the days of the next month that complete the last one', async () => {
    await show();

    expect(screen.getAllByRole('button')).toHaveLength(35);
    expect(screen.getByRole('button', { name: 'day 2027-03-01' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'day 2027-04-04' })).toBeOnTheScreen();
  });

  it('announces which day is chosen', async () => {
    await show();

    expect(screen.getByRole('button', { name: 'day 2027-03-10' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'day 2027-03-09' })).not.toBeSelected();
  });

  it('reports the day that is pressed', async () => {
    const onSelect = await show();

    await fireEvent.press(screen.getByRole('button', { name: 'day 2027-03-12' }));

    expect(onSelect).toHaveBeenCalledWith({ year: 2027, month: 3, day: 12 });
  });
});
