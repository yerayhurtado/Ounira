import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { AppError } from '@/lib/errors';
import i18n from '@/lib/i18n';

import { signIn } from './auth-repository';
import { SignInScreen } from './sign-in-screen';

jest.mock('./auth-repository', () => ({ signIn: jest.fn() }));
jest.mock('expo-router', () => ({ useRouter: () => ({ replace: jest.fn() }) }));
// The frame offers a development shortcut back to the welcome; its store needs device storage.
jest.mock('./intro-store', () => ({ replayIntro: jest.fn() }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const signInMock = jest.mocked(signIn);

async function renderScreen() {
  // No garbage-collection timers, so nothing is left running when a test ends.
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false, gcTime: Infinity } },
  });
  await render(
    <QueryClientProvider client={client}>
      <SignInScreen />
    </QueryClientProvider>,
  );
}

beforeAll(() => i18n.changeLanguage('en'));
beforeEach(() => signInMock.mockReset());

describe('SignInScreen', () => {
  it('does not call the server while the form is invalid', async () => {
    await renderScreen();

    await fireEvent.changeText(screen.getByLabelText('Email'), 'not-an-email');
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));

    expect(signInMock).not.toHaveBeenCalled();
    expect(screen.getByText('Enter a valid email address.')).toBeOnTheScreen();
    expect(screen.getByText('This field is required.')).toBeOnTheScreen();
  });

  it('signs in with the typed credentials', async () => {
    signInMock.mockResolvedValue(undefined);
    await renderScreen();

    await fireEvent.changeText(screen.getByLabelText('Email'), 'marta@example.com');
    await fireEvent.changeText(screen.getByLabelText('Password'), 'a-long-password');
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));

    expect(signInMock).toHaveBeenCalledWith('marta@example.com', 'a-long-password');
  });

  it('explains a rejected sign-in without revealing which field was wrong', async () => {
    signInMock.mockRejectedValue(new AppError('invalid_credentials'));
    await renderScreen();

    await fireEvent.changeText(screen.getByLabelText('Email'), 'marta@example.com');
    await fireEvent.changeText(screen.getByLabelText('Password'), 'wrong-password');
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('The email or password is not correct.')).toBeOnTheScreen();
  });

  it('keeps the password hidden until the person asks to see it', async () => {
    await renderScreen();

    expect(screen.getByLabelText('Password')).toHaveProp('secureTextEntry', true);
    await fireEvent.press(screen.getByRole('button', { name: 'Show password' }));
    expect(screen.getByLabelText('Password')).toHaveProp('secureTextEntry', false);
  });
});
