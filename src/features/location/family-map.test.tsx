import { fireEvent, render, screen } from '@testing-library/react-native';

import { FamilyMap, type MapPerson } from './family-map';

const mockAnimateToRegion = jest.fn();

// The real map is native. These stand in for it and keep what it was asked to draw.
jest.mock('react-native-maps', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  type MockProps = Record<string, unknown> & { children?: React.ReactNode };
  const MapView = React.forwardRef<unknown, MockProps>(function MapView(props, ref) {
    React.useImperativeHandle(ref, () => ({ animateToRegion: mockAnimateToRegion }));
    return <View testID="map" {...props} />;
  });
  return {
    __esModule: true,
    default: MapView,
    Marker: ({
      onPress,
      title,
      children,
    }: MockProps & { onPress?: () => void; title?: string }) => (
      <View accessibilityRole="button" accessibilityLabel={title} onTouchEnd={onPress}>
        {children}
      </View>
    ),
    Circle: (props: MockProps) => <View testID="accuracy" {...props} />,
  };
});

const leo: MapPerson = {
  id: 'leo',
  name: 'Leo',
  latitude: 41.4036,
  longitude: 2.1744,
  accuracyMeters: 9,
};
const rosa: MapPerson = {
  id: 'rosa',
  name: 'Rosa',
  latitude: 41.3874,
  longitude: 2.1686,
  accuracyMeters: null,
};

beforeEach(() => mockAnimateToRegion.mockReset());

describe('FamilyMap', () => {
  it('draws one mark per person and never shows where this phone is', async () => {
    await render(<FamilyMap people={[leo, rosa]} />);

    expect(screen.getByLabelText('Leo')).toBeOnTheScreen();
    expect(screen.getByLabelText('Rosa')).toBeOnTheScreen();
    expect(screen.getByTestId('map').props.showsUserLocation).toBe(false);
  });

  it('opens on the selected person, with the area their position may be in', async () => {
    await render(<FamilyMap people={[leo, rosa]} selectedId="leo" />);

    expect(screen.getByTestId('map').props.initialRegion).toMatchObject({
      latitude: 41.4036,
      longitude: 2.1744,
    });
    expect(screen.getByTestId('accuracy').props.radius).toBe(9);
  });

  it('tells who was tapped', async () => {
    const onSelect = jest.fn();
    await render(<FamilyMap people={[leo, rosa]} selectedId="leo" onSelect={onSelect} />);

    await fireEvent(screen.getByLabelText('Rosa'), 'touchEnd');

    expect(onSelect).toHaveBeenCalledWith('rosa');
  });

  it('moves to someone newly selected, but not when the same person only moves', async () => {
    const view = await render(<FamilyMap people={[leo, rosa]} selectedId="leo" />);

    await view.rerender(
      <FamilyMap people={[{ ...leo, latitude: 41.41 }, rosa]} selectedId="leo" />,
    );
    expect(mockAnimateToRegion).not.toHaveBeenCalled();

    await view.rerender(<FamilyMap people={[leo, rosa]} selectedId="rosa" />);
    expect(mockAnimateToRegion).toHaveBeenCalledWith(
      expect.objectContaining({ latitude: 41.3874, longitude: 2.1686 }),
      400,
    );
  });

  it('frames everyone and cannot be moved when it is a preview', async () => {
    await render(<FamilyMap people={[leo, rosa]} interactive={false} />);

    const map = screen.getByTestId('map');
    expect(map.props.scrollEnabled).toBe(false);
    expect(map.props.zoomEnabled).toBe(false);
    expect(map.props.region.latitude).toBeCloseTo(41.3955);
  });
});
