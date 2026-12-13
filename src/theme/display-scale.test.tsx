import { act, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { AppText } from '@/components/ui';

import { comfortableScale, setDisplayScale, standardScale } from './display-scale';

afterEach(() => act(() => setDisplayScale(standardScale)));

const sizeOf = (text: string) => {
  const { fontSize, lineHeight } = StyleSheet.flatten(screen.getByText(text).props.style);
  return { fontSize, lineHeight };
};

describe('display scale', () => {
  it('draws text at its standard size by default', async () => {
    await render(<AppText>Hello</AppText>);

    expect(sizeOf('Hello')).toEqual({ fontSize: 16, lineHeight: 24 });
  });

  it('enlarges every text in proportion at the comfortable size, as soon as it is set', async () => {
    await render(
      <>
        <AppText>Hello</AppText>
        <AppText variant="caption">Small print</AppText>
        <AppText style={{ fontSize: 20, lineHeight: 24 }}>Custom</AppText>
      </>,
    );

    await act(() => setDisplayScale(comfortableScale));

    expect(sizeOf('Hello')).toEqual({ fontSize: 20, lineHeight: 30 });
    expect(sizeOf('Small print')).toEqual({ fontSize: 16.25, lineHeight: 22.5 });
    expect(sizeOf('Custom')).toEqual({ fontSize: 25, lineHeight: 30 });
  });

  it('respects a limit where there is no room to grow', async () => {
    await act(() => setDisplayScale(comfortableScale));
    await render(
      <AppText maxDisplayScale={1.1} style={{ fontSize: 10, lineHeight: 20 }}>
        Tab
      </AppText>,
    );

    expect(sizeOf('Tab')).toEqual({ fontSize: 11, lineHeight: 22 });
  });
});
