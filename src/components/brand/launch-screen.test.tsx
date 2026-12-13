import { act, render, screen } from '@testing-library/react-native';

import { LaunchScreen } from './launch-screen';

const advance = (ms: number) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });

async function renderLaunch(done: boolean) {
  const onFinished = jest.fn();
  const element = (isDone: boolean) => (
    <LaunchScreen
      nameReady
      done={isDone}
      label="Loading"
      onShown={jest.fn()}
      onFinished={onFinished}
    />
  );
  const view = await render(element(done));
  return { onFinished, finishLoading: () => view.rerender(element(true)) };
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('LaunchScreen', () => {
  it('shows the brand and says the app is loading', async () => {
    await renderLaunch(false);

    expect(screen.getByRole('progressbar', { name: 'Loading' })).toBeOnTheScreen();
    expect(screen.getByText('ounira')).toBeOnTheScreen();
  });

  it('stays up for as long as the app is not ready', async () => {
    const { onFinished } = await renderLaunch(false);

    await advance(5000);

    expect(onFinished).not.toHaveBeenCalled();
  });

  it('leaves once the app is ready', async () => {
    const { onFinished, finishLoading } = await renderLaunch(false);
    await advance(2000);

    await finishLoading();
    await advance(1000);

    expect(onFinished).toHaveBeenCalledTimes(1);
  });

  it('does not flash by when the app is ready at once', async () => {
    const { onFinished } = await renderLaunch(true);

    await advance(300);
    expect(onFinished).not.toHaveBeenCalled();

    // The minimum time passes, then the fade plays.
    await advance(1000);
    await advance(1000);
    expect(onFinished).toHaveBeenCalledTimes(1);
  });
});
