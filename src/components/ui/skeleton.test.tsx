import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import i18n from '@/lib/i18n';
import { comfortableScale, setDisplayScale, standardScale, typography } from '@/theme';

import { Bone, RowBone, Skeleton, TextBone } from './skeleton';

beforeAll(() => i18n.changeLanguage('en'));
afterEach(() => setDisplayScale(standardScale));

/** The height of the first shape inside the outline. */
function firstLineHeight(): unknown {
  const line = screen.getByRole('progressbar').children[0];
  return typeof line === 'object' ? StyleSheet.flatten(line.props.style).height : undefined;
}

describe('Skeleton', () => {
  it('is one thing that says "Loading" to a screen reader, however many shapes it has', async () => {
    await render(
      <Skeleton>
        <RowBone />
        <RowBone />
        <Bone height={48} />
      </Skeleton>,
    );

    expect(screen.getAllByRole('progressbar')).toHaveLength(1);
    expect(screen.getByRole('progressbar', { name: 'Loading' })).toBeOnTheScreen();
  });

  it('keeps a line of text as tall as the text that will replace it', async () => {
    await render(
      <Skeleton>
        <TextBone variant="title" />
      </Skeleton>,
    );

    expect(firstLineHeight()).toBe(typography.title.lineHeight);
  });

  it("grows with an elder's larger print", async () => {
    setDisplayScale(comfortableScale);
    await render(
      <Skeleton>
        <TextBone variant="body" />
      </Skeleton>,
    );

    expect(firstLineHeight()).toBe(typography.body.lineHeight * comfortableScale);
  });
});
