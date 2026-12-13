import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';

import { FeedbackProvider, useFeedback } from './feedback';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

function Trigger() {
  const feedback = useFeedback();
  return (
    <>
      <Pressable onPress={() => feedback.celebrate('Event created', 'Tomorrow, 10:00')}>
        <Text>create</Text>
      </Pressable>
      <Pressable onPress={() => feedback.notify('Changes saved')}>
        <Text>save</Text>
      </Pressable>
    </>
  );
}

async function show() {
  await render(
    <FeedbackProvider>
      <Trigger />
    </FeedbackProvider>,
  );
  // Lets the "reduce motion" answer arrive, which is what starts the entrance.
  await act(async () => {
    await Promise.resolve();
  });
}

const advance = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
    await Promise.resolve();
  });

describe('feedback', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('marks something the person made, then leaves by itself', async () => {
    await show();

    await fireEvent.press(screen.getByText('create'));
    await advance(100);

    expect(screen.getByText('Event created')).toBeOnTheScreen();
    expect(screen.getByText('Tomorrow, 10:00')).toBeOnTheScreen();

    await advance(1600);
    await advance(400);

    expect(screen.queryByText('Event created')).not.toBeOnTheScreen();
  });

  it('says a change worked in one short line, then leaves by itself', async () => {
    await show();

    await fireEvent.press(screen.getByText('save'));
    await advance(100);

    expect(screen.getByText('Changes saved')).toBeOnTheScreen();

    await advance(2500);
    await advance(400);

    expect(screen.queryByText('Changes saved')).not.toBeOnTheScreen();
  });

  it('shows only the latest message', async () => {
    await show();

    await fireEvent.press(screen.getByText('create'));
    await advance(100);
    await fireEvent.press(screen.getByText('save'));
    await advance(100);

    expect(screen.queryByText('Event created')).not.toBeOnTheScreen();
    expect(screen.getByText('Changes saved')).toBeOnTheScreen();
  });
});
