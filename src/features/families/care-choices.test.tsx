import { fireEvent, render, screen } from '@testing-library/react-native';

import i18n from '@/lib/i18n';

import { CareChoices } from './care-choices';
import { sharesCustody, toCareKinds } from './types';

beforeAll(() => i18n.changeLanguage('en'));

describe('CareChoices', () => {
  it('lets a family say several things at once, in a fixed order', async () => {
    const onChange = jest.fn();
    await render(<CareChoices value={['shared_custody']} onChange={onChange} />);

    expect(screen.getByRole('checkbox', { name: 'Shared custody' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Older people' })).not.toBeChecked();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Children' }));

    expect(onChange).toHaveBeenCalledWith(['children', 'shared_custody']);
  });

  it('lets it take one back, down to none', async () => {
    const onChange = jest.fn();
    await render(<CareChoices value={['elders']} onChange={onChange} />);

    await fireEvent.press(screen.getByRole('checkbox', { name: 'Older people' }));

    expect(onChange).toHaveBeenCalledWith([]);
  });

  it('keeps only what it knows of what the database holds', () => {
    expect(toCareKinds(['shared_custody', 'pets', 'children'])).toEqual([
      'children',
      'shared_custody',
    ]);
    expect(sharesCustody({ caresFor: ['children'] })).toBe(false);
    expect(sharesCustody({ caresFor: ['shared_custody'] })).toBe(true);
  });
});
