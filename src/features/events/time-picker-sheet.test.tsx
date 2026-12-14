import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';

import i18n from '@/lib/i18n';

import type { ClockTime } from './event-form-model';
import { TimePickerSheet, minutesAround } from './time-picker-sheet';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const onChange = jest.fn();

function Picker({ start }: { start: ClockTime }) {
  const [value, setValue] = useState(start);
  return (
    <TimePickerSheet
      visible
      title="Time"
      value={value}
      onChange={(time) => {
        onChange(time);
        setValue(time);
      }}
      onClose={() => undefined}
    />
  );
}

beforeAll(async () => {
  await i18n.changeLanguage('en-GB');
});

beforeEach(() => {
  jest.clearAllMocks();
});

describe('minutesAround', () => {
  it('gives the five minutes of the step a minute belongs to', () => {
    expect(minutesAround(21)).toEqual([20, 21, 22, 23, 24]);
    expect(minutesAround(0)).toEqual([0, 1, 2, 3, 4]);
    expect(minutesAround(59)).toEqual([55, 56, 57, 58, 59]);
  });
});

describe('TimePickerSheet', () => {
  it('asks for the hour first, then goes on to the minutes', async () => {
    await render(<Picker start={{ hours: 9, minutes: 0 }} />);

    expect(screen.getByRole('tab', { name: 'Hour' })).toBeSelected();
    await fireEvent.press(screen.getByRole('radio', { name: '14:00' }));

    expect(onChange).toHaveBeenLastCalledWith({ hours: 14, minutes: 0 });
    expect(screen.getByRole('tab', { name: 'Minutes' })).toBeSelected();
  });

  it('sets any exact minute: the five, then the minute itself', async () => {
    await render(<Picker start={{ hours: 12, minutes: 0 }} />);

    await fireEvent.press(screen.getByRole('tab', { name: 'Minutes' }));
    await fireEvent.press(screen.getByRole('radio', { name: '12:20' }));
    await fireEvent.press(screen.getByRole('radio', { name: '12:21' }));

    expect(onChange).toHaveBeenLastCalledWith({ hours: 12, minutes: 21 });
    expect(screen.getByRole('radio', { name: '12:21' })).toBeChecked();
    // Twenty is offered twice, as a step and as an exact minute, and is no longer chosen.
    for (const twenty of screen.getAllByRole('radio', { name: '12:20' })) {
      expect(twenty).not.toBeChecked();
    }
    expect(screen.getByText('12:21')).toBeOnTheScreen();
  });

  it('lets the hour be changed again', async () => {
    await render(<Picker start={{ hours: 12, minutes: 21 }} />);

    await fireEvent.press(screen.getByRole('radio', { name: '17:21' }));
    await fireEvent.press(screen.getByRole('tab', { name: 'Hour' }));
    await fireEvent.press(screen.getByRole('radio', { name: '18:21' }));

    expect(onChange).toHaveBeenLastCalledWith({ hours: 18, minutes: 21 });
  });
});
