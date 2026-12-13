import { fireEvent, render, screen } from '@testing-library/react-native';

import { TextField } from './text-field';

describe('TextField', () => {
  it('is reachable by its label and reports typed text', async () => {
    const onChangeText = jest.fn();
    await render(<TextField label="Your name" value="" onChangeText={onChangeText} />);

    await fireEvent.changeText(screen.getByLabelText('Your name'), 'Marta');

    expect(onChangeText).toHaveBeenCalledWith('Marta');
  });

  it('shows the helper when there is no error', async () => {
    await render(<TextField label="Your name" helper="Nothing is saved." />);

    expect(screen.getByText('Nothing is saved.')).toBeOnTheScreen();
  });

  it('shows the error instead of the helper and exposes it as the hint', async () => {
    await render(<TextField label="Your name" helper="Nothing is saved." error="Enter a name." />);

    expect(screen.getByText('Enter a name.')).toBeOnTheScreen();
    expect(screen.queryByText('Nothing is saved.')).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Your name')).toHaveProp('accessibilityHint', 'Enter a name.');
  });
});
