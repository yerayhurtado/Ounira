// What the app does with a position delivered while it is closed has to be declared
// as soon as the app's code loads. The system can start the app with no screen at all
// just to hand it a position, and then no route file, not even the root layout, is
// ever loaded: so it is declared here, before the router.
import './src/features/location/background-task';

// Always last: it registers the app.
import 'expo-router/entry';
