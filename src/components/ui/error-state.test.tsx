import { fireEvent, render, screen } from '@testing-library/react-native';

import { AppError } from '@/lib/errors';
import i18n from '@/lib/i18n';

import { ErrorState } from './error-state';

beforeAll(() => i18n.changeLanguage('en'));

describe('ErrorState', () => {
  it('tells a lost connection apart and says what to check', async () => {
    await render(<ErrorState error={new AppError('network')} onRetry={jest.fn()} />);

    expect(screen.getByRole('header', { name: 'No connection' })).toBeOnTheScreen();
    expect(screen.getByText('Check that you have Wi-Fi or mobile data.')).toBeOnTheScreen();
    expect(screen.queryByText(/Problem code/)).toBeNull();
  });

  it('says when the app and the service are on different versions, with the code to quote', async () => {
    const error = new AppError('out_of_date', {
      code: 'PGRST202',
      message: 'Could not find the function public.get_family_members',
    });
    await render(<ErrorState error={error} onRetry={jest.fn()} />);

    expect(
      screen.getByRole('header', { name: 'The app and the service do not match' }),
    ).toBeOnTheScreen();
    expect(screen.getByText('Problem code: PGRST202')).toBeOnTheScreen();
    // Jest runs as a development build, where the raw message is shown to whoever builds the app.
    expect(
      screen.getByText('Could not find the function public.get_family_members'),
    ).toBeOnTheScreen();
  });

  it('admits when it does not know, and never shows a raw error as the explanation', async () => {
    await render(<ErrorState error={new Error('boom')} onRetry={jest.fn()} />);

    expect(screen.getByRole('header', { name: 'Something did not go well' })).toBeOnTheScreen();
    expect(screen.getByText(/You did nothing wrong/)).toBeOnTheScreen();
  });

  it('explains a failure that has no page of its own with its one-line message', async () => {
    await render(<ErrorState error={new AppError('owner_cannot_leave')} />);

    expect(
      screen.getByText('The person who created the family cannot leave it for now.'),
    ).toBeOnTheScreen();
    expect(screen.queryByText('What you can do')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('asks again, and shows that it is asking', async () => {
    const onRetry = jest.fn();
    const view = await render(<ErrorState error={new AppError('unknown')} onRetry={onRetry} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    await view.rerender(<ErrorState error={new AppError('unknown')} onRetry={onRetry} retrying />);
    expect(screen.getByRole('button', { name: 'Try again' })).toBeDisabled();
  });

  it('is one quiet block when only a part of the screen failed', async () => {
    await render(
      <ErrorState compact error={new AppError('service_unavailable')} onRetry={jest.fn()} />,
    );

    expect(screen.getByText('Ounira is not responding right now')).toBeOnTheScreen();
    expect(screen.queryByText('What you can do')).toBeNull();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeOnTheScreen();
  });

  it('says that the screen itself broke when told so', async () => {
    await render(
      <ErrorState kind="crash" error={new TypeError('x is undefined')} onRetry={jest.fn()} />,
    );

    expect(screen.getByRole('header', { name: 'Ounira stopped on this screen' })).toBeOnTheScreen();
    expect(screen.getByText('Problem code: TypeError')).toBeOnTheScreen();
  });
});
