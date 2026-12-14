# Ounira — Design System

## 1. Brand foundations

**Name:** Ounira  
**Tagline:** Closer to what matters.

Ounira should feel human, reassuring, premium and quietly capable. It helps people care for one another and coordinate real responsibilities.

Brand attributes:
- Warm, not sentimental.
- Premium, not luxurious or exclusive.
- Minimal, not empty.
- Trustworthy, not clinical.
- Modern, not trendy.

## 2. Official logo

The supplied family symbol is the official Ounira logo asset.

Rules:
- Do not redraw, reinterpret, stretch, crop, rotate or distort it.
- Preserve the original silhouette, proportions and negative spaces.
- Primary variant: forest-green symbol on white/off-white.
- Reverse variant: white symbol on forest green.
- Monochrome variant: charcoal when necessary.
- Symbol-only for app icon and compact placements.
- A wordmark may pair the symbol with OUNIRA in a refined typeface; do not modify the symbol itself.
- Maintain clear space around the logo.
- Do not add gradients, shadows, outlines or decorative effects to the supplied mark.

Store source assets in a dedicated brand/assets directory and reference them through reusable components. Prefer vector/SVG assets for production where a faithful vector is available. Do not fabricate a vector by approximating the logo.

### Official logo assets

The original logo files are stored in `assets/brand/`.

Available variants:
- `logo-primary.jpg`: forest-green symbol on a white background.
- `logo-reverse.jpg`: white symbol on a forest-green background.
- `logo-monochrome.jpg`: charcoal symbol on a white background.

These are the official brand assets.

Always use the original supplied files. Never recreate the logo using CSS, text, icons, AI-generated approximations or alternative symbols.

If an asset is missing, ask before generating or replacing it.

What the supplied files are, as measured:
- Format: 1024 × 1024 JPEG, RGB, no transparency. Each file therefore includes its background, and a variant can only be placed on the matching surface: `primary` and `monochrome` on white (`surface`), `reverse` on forest green (`brand`).
- Content: the symbol only. There is no file that includes the name. Where the name is needed, the app sets the wordmark, "ounira" in lowercase Comfortaa Bold, next to the unmodified symbol (`Wordmark` and `LogoLockup` in `src/components/brand/logo.tsx`).
- Over photographs the wordmark is used alone, in white, on a soft shade. The symbol cannot be placed on a picture until a version with a transparent background exists: with the current files it would sit in a white or green box.
- Geometry: identical in all three. The symbol occupies x 190–832 and y 134–890 of the canvas, which leaves at least 13% clear space on every side. Using the whole canvas, uncropped, is what preserves that clear space.
- Colors: forest green `#165A2B` (reverse background; the primary symbol measures `#185B2C`, within JPEG tolerance), charcoal `#1E2422`, white `#FEFEFE`.

In the app, use `LogoSymbol` and `LogoLockup` from `src/components/brand/logo.tsx`. Do not reference the image files from anywhere else.

Still missing, and to be supplied rather than derived:
- A transparent PNG or, preferably, an SVG of the symbol. Without transparency the primary and monochrome variants cannot sit on the off-white app background, and the logo cannot be tinted or scaled cleanly.
- App icon and splash sources (PNG, 1024 × 1024) and an Android adaptive-icon foreground with its safe zone. The JPEGs are not used for these.

## 3. Color system

Use semantic tokens rather than raw color values throughout the app.

Suggested starting palette (validate against the actual supplied logo asset):
- Forest green: `#165A2B` (measured from the official logo)
- Deep forest: `#124A23`
- Soft sage: `#E5EEE7`
- Warm off-white: `#F8F8F4`
- White: `#FFFFFF`
- Charcoal: `#1E2422` (measured from the official logo)
- Secondary text: `#5E6961` (darkened from the first suggestion, `#68736B`, which fell below 4.5:1 on the muted and sage surfaces)
- Border: `#E4E8E3`
- Muted surface: `#F0F3EF`

Status colors must be semantic and accessible:
- Success: green.
- Warning: amber.
- Error: restrained red.
- Informational: blue/teal.

Do not use the brand green for every element. Use it for primary actions, selected states and important brand moments. Check text contrast in all themes and states.

The tokens live in `src/theme/colors.ts`. `src/theme/colors.test.ts` fails if an approved text or control pairing drops below WCAG AA, so add new pairings there. Only a light theme exists for now.

## 4. Typography

Use a highly legible modern sans-serif such as Inter, Geist or Manrope, subject to platform and licensing compatibility.

The app currently uses Manrope (SIL Open Font License) in three weights: regular, medium and semibold. The choice is isolated in `src/theme/typography.ts` and the root layout.

The wordmark is the one exception: the product name is set in Comfortaa Bold (SIL Open Font License), lowercase. That typeface is never used for interface text.

Hierarchy:
- Display/page title: confident, clear, not oversized.
- Section title: medium or semibold.
- Body: comfortable line height.
- Metadata: smaller but readable; never too faint.
- Numeric/date information: use tabular figures where helpful.

Avoid excessive font weights and all-caps labels.

## 5. Layout and spacing

- Use a consistent spacing scale.
- Prefer generous whitespace and clear grouping.
- Align content to predictable grids.
- Keep touch targets comfortable.
- Avoid cards nested inside cards.
- Use borders and subtle surface differences before adding shadows.
- Do not make every container heavily rounded.
- Ensure layouts adapt to small mobile screens and larger text settings.

## 6. Shape, elevation and motion

- Use modest corner radii with a consistent scale.
- Use shadows sparingly and only to communicate elevation.
- Motion should clarify state changes, navigation and feedback.
- Avoid decorative animation loops.
- Respect reduced-motion preferences.

As built for the welcome and sign-in screens:
- Things arrive from below: a panel slides up into place, then its content fades in while rising a short distance, one block shortly after the other. Durations and curves come from `src/theme/motion.ts`; the shared pieces are in `src/lib/motion/entrance.ts`.
- A photograph fades in while easing back from very slightly enlarged.
- On the welcome screens the text follows the swipe: it rises into place as its slide arrives and leaves upwards.
- With reduced motion on, everything fades in together and nothing moves.
- These screens are laid out to fit the screen exactly: the photograph takes the height the content leaves free. Scrolling only switches on when it is the one way to reach a field (keyboard up, very large text, or a very short screen).
- Panel edges: the green welcome panel fades into its photograph; the form panel on the sign-in screens keeps a defined rounded edge, because a form reads better on a clear surface and a pale fade washes out the picture.

## 7. Component principles

Create reusable components for:
- Buttons: primary, secondary, tertiary, destructive.
- Inputs, selectors and date/time controls.
- Avatars and member lists.
- Family selector.
- Event rows/cards.
- Task rows/cards.
- Attendance controls.
- Status indicators.
- Sheets and dialogs.
- Toasts and inline feedback.
- Empty, loading and error states.

Components must support disabled, loading, pressed, focused and error states where relevant.

## 8. Navigation

Primary destinations:
- Home
- Calendar
- Location
- Family

Use a mobile navigation pattern optimized for one-handed use. Keep the active family context visible and easy to change. Avoid placing destructive actions in primary navigation.

As built (`src/components/navigation/app-tab-bar.tsx`):
- A solid bar that floats above the content, rounded, with a soft shadow. Four destinations split two and two around one middle button: Home, Calendar, add, Location, Family.
- The middle button is the one primary action of the bar. It does not navigate: it opens a short menu of what can be added to the family. Only what the person's role allows is offered.
- The current destination is shown by a filled icon, green instead of grey, and a heavier label, so it never depends on color alone. There is no shape behind it: a background that covers icon and label was tried and left no room around the longest labels on narrow phones. Every destination keeps its label; icons are never used alone.
- The bar is solid on purpose. Translucent and glass bars were tried and rejected: over Ounira's light surfaces they look the same as a solid bar, and over photographs or colored content they put unpredictable color behind small labels, so contrast can no longer be guaranteed. They would also need a blur library and look different on iOS and Android.
- Content scrolls underneath and dissolves into the page color. Screens inside the tabs leave room for the bar through `Screen`, which reads the bar's height.
- The bar steps aside while the keyboard is open.
- At the larger size of an elder's profile the bar grows too: taller, with larger icons. Its labels grow less than other text, because five things share its width.
- The labels are never cut. All of them are drawn at one size: the largest at which the longest ("Calendario") fits the width of a tab on that phone, in that language and at that print size. On most phones that is their full size; on a narrow one they shrink together.

Surfaces, light and depth (`src/theme/gradients.ts`, `src/theme/shadows.ts`, `Backdrop`):
- The page is off-white with a few very soft sage shapes resting in its corners (`Backdrop`, part of `Screen`). Decoration only; never strong enough to affect text.
- Cards are white, with large radii (24) and a soft green-tinted shadow instead of an outline. Two shadow strengths exist: `card` for a surface resting on the page and `raised` for the one thing that stands above the rest.
- Three gradients exist, each a short run of neighbouring tones: `brand` (the Home card, the main button, the calendar's add button, a selected person), `sage` and `warm` (the two Home tiles and the "nobody in charge" notice). Tests check that the allowed text colors stay readable on every stop. Ordinary cards stay plain.
- Buttons are pill-shaped. The main action carries the brand gradient and may show a small icon before its label.
- A screen opened over the tabs shows its title centred and a round white back control.

Location (`src/features/location`):
- The tab shows different things to different people, and says which in its first line.
- An adult sees one card per child and elder of the family: the person, their kind, how long ago their position was updated, and a wide button that opens them on the map. A fresh position has a green dot. An hour-old one is shown plainly, without alarm, because a phone that is not moving sends nothing new. Only after a long silence does the card turn to the warning color and say what may be wrong (phone off, no signal, no permission), so that an old position is never read as where the person is now.
- Above the cards, when at least one person has a position, a map shows everyone at once. It is a preview: it cannot be moved, and pressing it opens the full map.
- The full map (`/location-map`) fills the screen under the header. Each person is a round green mark with their initial; the selected one is larger and sits in a pale circle the size of the position's uncertainty. A white panel rises over the map's lower edge with who is selected, how fresh the position is, and one button, "Get directions", which hands over to the phone's maps app. With several people, a row of names above switches between them, and so does tapping a mark.
- The map is the phone's own and keeps its own look; Ounira does not restyle it. It never shows the adult's own position: nobody locates the adults.
- A card without a position is quiet (outlined, no shadow) and says why: not turned on yet on their phone, paused, or still waiting for the first position.
- A child or an elder sees one card about themselves. Before turning it on, it says who will see their location and that it works with the app closed. Once on, it is the brand's green card: "Your family can see where you are", who exactly, that no trail is kept, and when the position was last sent. An elder has a pause button; a child has a line saying that the adults decide.
- If the phone is not really sending (permission missing, or only while the app is open), the green card carries a warm notice with the one button that fixes it. The app never implies it is working when it is not.
- With nobody to locate, an adult sees what the tab is for and, if they can assign kinds, a button to the Family tab.

The person's profile (member screen, `MemberCare`):
- Opened from a person's row on Home ("How are they today?", "Today's medication") and from Family. It starts with the photo, the name, the kind in green and since when they are in the family.
- An adult then sees, one card each: for an elder, how they said they are today (the face, the word, the time; or that they have not answered, or not turned it on); for a child or an elder, the medication (today's doses with how each went and which medicines it is, then the medicines, with "Add medicine" for an adult who writes them), preceded by the card of a child's dose that is due and by "To buy" when something has run out; where they are (how fresh the position is and the way to the map, or why there is none); and for anyone, the events they are in during the coming seven days. Role, kind and "Remove from the family" come after.
- A child or an elder looking at someone else sees none of those cards: the database would not give them the data.

Member kinds (`KindChoice`, member screen):
- Under a person's role, the member screen has "Profile": adult, child, elder, each with a line saying what choosing it does, location included. Only the owner and admins can change it, and only for members and viewers.
- In the roster a child or an elder is named as such before their role. Words used: "Persona adulta", "Menor", "Persona mayor".

What each kind of person sees (decided 2026-12-14). Everyone has the same app and the same four tabs; what differs is how much of the family's life is put in front of them. What must not be seen is withheld by the database, not hidden by the screen.
- Home. An adult gets the whole panel: today, what waits for their answer, what has nobody in charge, the coming days. A child or an elder gets their own day: the next thing they have, with who goes with them ("Con Jordi"), and their own coming days. No counters, nothing to answer, nothing about who is missing.
- Calendar. One control under the title switches between "Mes" and "Lista". An elder starts on the list, which reads better in large print than a grid of small days; everyone else on the month. A child or an elder finds only their own events in either.
- Events. An adult is asked "¿Vas a ir?"; a child or an elder is not: they are in the event, and it says who is in charge. Edit and delete show only to whoever may use them: adults by role, an elder on the events they wrote, a child never. "Sin responsable" and "Me encargo" are shown to adults only.
- The form asks "¿De quién es este evento?", and says under it that a child or an elder only sees the events they are in.
- The middle button of the tab bar is not drawn for someone who can add nothing (a child, a read-only member); the four tabs then share the bar. An elder is offered "Evento" only.
- Family. A child has no "leave" button: a line says that only an adult can take them out.
- Notification preferences list only the kinds of news that can reach the person: a child has events and family; an elder also the answers to their events; an adult all four.

Larger print for elders (`src/theme/display-scale.ts`):
- When the active family is one where the person is an elder, the whole app is drawn 25% larger: every text, the height of buttons, fields and the tab bar, and the writing inside fields. Cards grow with their content.
- It is one scale for the whole app, applied in `AppText`, so no screen opts in or out. A text that sets its own size is enlarged too. The few places with no room to grow set a limit (`maxDisplayScale`).
- It adds to the text size chosen in the phone's settings; it does not replace it.
- New screens must be checked at this size on a 360-wide phone: no clipped text, no sideways scrolling.

While something loads (`Skeleton`, `src/components/ui/skeleton.tsx`):
- No spinners on a screen. While its content is on the way, a screen shows its own outline: the same cards, rows and buttons in the same places, as soft grey-green shapes, so nothing jumps when the content lands. What is already known (the header, the title, the month grid) is drawn for real; only what is missing is an outline.
- The shapes breathe together, slowly (one fade down and up in about 1.7 seconds). With "reduce motion" on they stay still. To a screen reader the whole outline is one thing that says "Loading".
- Building blocks: `Bone` (a block or a circle), `TextBone` (a line as tall as a line of that kind of text, at the person's print size), `RowBone` (a round or square mark with two lines) and `SkeletonCard` (the white card, already in place). All inside one `Skeleton`.
- Each feature keeps the outlines of its screens next to them (`home-skeleton.tsx`, `event-skeletons.tsx`, `family-skeletons.tsx`, `location-skeletons.tsx`, `profile-skeletons.tsx`). A new screen that loads data gets its outline there; when a screen's layout changes, its outline changes with it.
- A button that is working keeps its own small spinner inside (`Button loading`): that is an action in progress, not a screen loading.

When something fails (`ErrorState`, `src/components/ui/error-state.tsx`):
- A screen that could not load says what happened, whose problem it is and what to try, in that order: a mark in the page's own soft shapes with a small warm point, a title, one or two sentences, a white card "What you can do" with two or three concrete steps, and a full-width "Try again" that shows it is working while it asks.
- It tells failures apart, because they call for different things: no connection (check the network), our service not responding (wait; it is not your phone), the app and the service on different versions (update), no access, something that no longer exists, too many attempts, and the honest "we cannot tell you why". A screen that breaks while drawing has its own page (`CrashScreen`), shown in place of the whole app.
- It never blames the person and never shows a raw error. At the bottom, in small print, is the failure's own code ("Problem code: 42703") to quote when asking for help. In a development build a dashed box under it shows the raw message, for whoever is building the app; it does not exist in a release.
- When only a part of a screen failed (the pending invitations, say), `compact` draws one quiet block in its place: mark, title, sentence, "Try again". The rest of the screen keeps working.
- Screens pass the error itself (`<ErrorState error={query.error} retrying={query.isFetching} onRetry={...} />`) and write no words of their own. A new kind of failure gets its code in `src/lib/errors.ts` and its texts under `errorState` in the three languages.

Notifications (`src/features/notifications`):
- A bell next to the account button, with the count of unread news on its edge (up to 9, then "9+"). No count, no badge.
- The list shows what has not been read first ("New"), then the rest. Unread is said twice, never by colour alone: the round mark is filled and the sentence is heavier. Each row is one sentence about what happened, when the event is if it is about one, how long ago, and the family's name for someone who belongs to several.
- Tapping a row marks it as read and goes to what it is about, switching family if needed. A row that leads nowhere (a cancelled event) has no arrow.
- Few and calm: nothing is announced with a banner while the person is using the app; the bell changes. Preferences are four switches, one per kind of news, with a line saying exactly what each covers, and one for the phone.

Profile photos (`AvatarPhoto`, `src/features/profile/avatar-photo.tsx`):
- A person is a round mark with their initial; when they have a photo, the photo fills the mark. The initial stays underneath, so a photo that has not arrived yet, or fails to load, never leaves a hole.
- Photos appear where the person is the subject: the account button of the top bar, the account card, the family roster, the faces on Home, the people of an event, the Location cards and the map's panel. The small "in charge" initials on event rows, and the marks on the map itself, stay as initials.
- It is changed on the profile screen: a larger face with a small camera on its edge, a button under it ("Add a photo" / "Change photo") and one line saying who sees it. The sheet offers taking a photo, choosing one from the gallery and, if there is one, removing it. The chosen photo is shown at once, dimmed with a spinner, while it is saved.

Account (`src/features/profile`):
- Opens with the person on a green card lit with the brand gradient: their initial, name and email, and the way to edit the profile. It is the one loud element of the screen.
- Under it, three named groups, each a white card of rows: the family (leads to the Family tab), preferences, and security and help. A row is an icon in a small rounded mark, its name, and a few words about it; the language row says which language is in use.
- A row for something that is not built yet (notifications, calendar preferences, appearance, privacy and security, help) is shown greyed with a "Coming soon" tag and cannot be pressed. Nothing on the screen pretends to work.
- Language opens a sheet with the three languages; one tap saves it to the profile and closes. "About the app" opens a sheet with the official symbol on a white tile, what Ounira is, and the installed version.
- Editing the profile is its own screen: the initial changes as the name is written, the email is shown but cannot be changed there, and saving returns to the account with a short confirmation.
- Signing out sits at the bottom in the error tint and asks before doing it.

Taking charge (`TakeChargeButton`):
- An event with nobody responsible shows "I'll take it" wherever the gap is noticed: the Home card, Home's list, the calendar's event card and the event's own screen. One tap makes the person responsible and marks them as going. Shown only to roles that may edit events.

Saying "done" (`FeedbackProvider` in `src/components/ui`):
- Two strengths, matched to the size of what happened. Neither asks for a tap, and neither keeps the person on the screen they were on.
- Something the person made, such as a new event: the form closes at once, and over the place they came back to a check settles in the middle of the screen, one ring leaves it, and a line says what was created and when. It leaves by itself after a moment; a tap sends it away sooner.
- Everything else that worked (changes saved, event deleted, answer saved): a notice at the top with a small check, gone in a couple of seconds.
  - What it says fits on one line, which makes it a pill. When there is something more to tell, such as what happens next, that goes on a quieter second line and the same shape becomes a small card, at most 400 wide. A message is never one long sentence: split it into the two.
  - It stays 2.4 seconds, and longer the more its second line says (45 ms per character, at most 6 seconds).
  - It arrives from the top edge, rising slightly in size as it lands. A tap sends it away; so does pushing it up, back where it came from. While a finger is on it, it stays.
  - Only the latest one shows; they do not stack.
- With reduced motion on, both simply fade in and out, and the notice does not follow the finger.
- After creating an event the calendar shows that event's day, so it is on screen without looking for it.

Leaving a screen:
- Every screen opened over the tabs has the app's own back control in its header, in the same place on both platforms and however the screen was reached. Opened by link with nothing behind it, it goes home.

Home (`src/features/home`):
- Date and greeting, then one forest-green card lit with the brand gradient, the only loud element on the page: what is happening or comes next (today's while something is left today, otherwise the next event however far away), its day and hours, how soon it starts, and who is in charge. When nobody is, the card says so and offers "I'll take it" right there. Only when the calendar is truly empty does it offer to add something.
- Two tiles count what waits for this person and what has nobody in charge. Toned (sage, warm) while something waits; at zero they step back and show a check.
- Under them, each as white cards on soft shadows: events to answer, with the three answers in the card; events with nobody in charge, with "I'll take it"; the rest of today; and the coming days, one card per day with its events as short lines.
- A date is drawn as a small tile, weekday over number, the way a wall calendar shows it. Today's tile is green.
- Section titles carry a short green mark. The page arrives once, in three steps: the day, what waits, the rest.
- The family strip closes the page: who is in it and the way to invite.
- An elder's Home asks "How are you today?" right under the greeting (`src/features/check-in`). Until they turn it on, the card says who will see the answer and offers to start. Then it is three large choices side by side, each a drawn face over its word: good, so-so, not well. One tap answers, a notice confirms it, and the card leaves Home until the next day, so the page is quiet again. Stopping altogether is a line in the account screen, which asks first.
- The faces are drawn by the app (`MoodFace`), not emoji: an emoji looks different on every phone and reads badly aloud. A face never stands alone; the word is always next to it, and the color (green, amber, red) only repeats what the word says.
- Medication on Home (`src/features/medication`). An elder gets a card when a dose is due: what to take and how much, everything of that time together, and two buttons, "I have taken it" and "I have not taken it"; next to each medicine, a quiet "I have run out". One tap answers and the card leaves. A medicine that has run out gets its own card, "You need to buy": a cart, the name, and one button, "I have it now"; it stays until that is said. Under it, one line says what comes next and leads to their medicines. A child gets only that line: their medicine is the adults' to give. An adult's Home has "Today's medication": the same card for a child's dose that is due, in the child's name, a "To buy" card listing everything that has run out with whose it is ("For Carme") and "There is some again" for the adults who write medicines, and one line per person with the one thing worth knowing (not taken, not confirmed, run out, due now, next, all taken). Red is kept for "not taken"; amber for what is unconfirmed or has run out.
- The medicines screen (`/medication`, reached from Home and from a notification; adding one is also in the add menu). An adult sees a card per person: today's doses as short lines (an icon, the time, and in words how it went), then the medicines with how much, when and which days; a pencil opens one. A child or an elder sees their own. Both end with one sentence saying that Ounira reminds and does not replace a health professional.
- The medicine form asks only what the reminder needs: who takes it (the family's children and elders), the name, how much, the times (each a button that opens the time picker, with a way to remove it) the days as seven round toggles in the order of the person's week, and "Until when": two choices, "No end date" (the default) or "Until a day", which opens the calendar's day picker and then shows the day as a button to change it. A medicine with a last day says "Until 20 Dec" after its times and days, and "Ended on 20 Dec" once it has passed.
- An adult's Home has a section "How are they today?" above what waits for them, when the family has elders: one line per elder with what they said and when, "No answer yet today", or "Not turned on". Whoever is not well comes first. Silence is shown as silence and never colored as a warning.

Calendar and events (`src/features/events`):
- The Calendar tab opens with its name, how many events the month on screen holds, and one round green button to add an event. Under it, the month and the arrows to move share one white bar, and the days sit directly on the page: each day of the month is a white round chip, the days that only complete a week are plain grey numbers, and a dot marks the days that have something. Today is outlined; the chosen day is filled in forest green. Moving to another month chooses its first day, so the list below always belongs to a day that is on screen, and a "Today" control appears in the bar whenever the view has left today.
- Under the month, the chosen day ("Today" when it is today) and how many events it has. Each event is a white card with a colored left edge: green when someone looks after it, amber when it waits for someone. On the left a round initial of the person in charge, in the middle what it is, who is responsible and where, and on the right the start time in a green pill with the end time under it. An event with nobody responsible shows a warning mark in place of the initial, says so in words and offers "I'll take it"; one with several shows a group mark and their names. A person the event includes also sees, on a line of its own, that they are in charge or what they answered, highlighted while they have not answered. An all-day event has a pale pill that says so.
- The round initial and the pill are never the only carrier of meaning: the names and the times are always written out, and the card reads as one sentence to a screen reader.
- All-day events come first, then the rest by start time. An event that crosses midnight appears on each of its days, reading "From 22:00" and "Until 02:00".
- The event screen shows the event, the person's own answer as three buttons (going, maybe, not going), and every participant with their answer as an icon plus words, never color alone. Answering closes the event and returns the person to where they were (the list of news, Home, the calendar), or to Home when the event was opened from outside the app; the confirmation plays over that screen, and no button asks them to continue. An adult who was alone in charge and answers "not going" is told there that the other adults have been asked who can take it. An answer is changed by opening the event again: the three buttons stay, with the current answer marked. An adult who had said no and now says they are going, or may, is told they are in charge of the event. Editing and deleting are offered to the roles that may do them; deleting asks first.
- The event form is shared by creating and editing, and reads top to bottom as the event itself: what, when, whose it is, who is in charge, details.
  - The name has a field of its own at the top, white and rounded, with an outline that turns green while it is being written. It wraps instead of scrolling sideways. A new event starts with the cursor there.
  - When: one card. "All day" on top; under it the start and the end joined by a line, with how long the event lasts written between them ("1 h", "3 days"). The length is there to be checked at a glance: a slip between morning and afternoon shows up as "13 h". Day and time are round values that open their pickers. An end before the start turns the end values red and the length into the reason.
  - Who, as two separate choices, each a white card of people with a round mark on the right that fills in green with a check when chosen. They are never mixed in one list.
    - "Who is this event for?" lists only the children and elders of the family, each with their kind written under the name. It is left out in a family that has neither.
    - "Who is in charge?" lists only the adults, the signed-in person first. Every adult chosen is responsible for the event and is asked whether they can go. With nobody chosen, a line under the card says the event will wait for an adult to take it.
  - Place and notes share one quiet card. Their names stay visible above the text; they are never placeholders.
  - The button that creates or saves stays at the bottom edge while the form scrolls. If the name is missing, pressing it takes the cursor back to the name.
  - A new event starts at the next full hour, lasts an hour, and has the adult who creates it in charge; all of it can be changed. An elder who writes one starts as the person it is for, with no adult chosen. Moving the start moves the end with it.
- Days are chosen on the same month view as the calendar, in a bottom sheet; one tap chooses and closes. Times are chosen in two steps on one sheet, "Hour" then "Minutes", one grid on screen at a time: choosing the hour moves on to the minutes. Minutes are offered in fives, and a row under them, "Exact minute", gives the five minutes of that step, so any time (2:21) is three taps. Both are built from plain buttons: no native picker and no extra library, the same on both platforms, and readable by a screen reader.
- Editing an event that people have answered warns, before saving, that moving its day or time asks everyone again.
- Week starts on the day the person's region uses. Dates and times are written by the platform in the app's language; an all-day event is the same date for everyone, whatever their timezone.
- Not built yet: recurring events, filters, colors or categories, and any notification about events.

Launch screen (`LaunchScreen` in `src/components/brand`):
- While the app starts, the person sees forest green with the reverse symbol in the exact center and the wordmark arriving just under it. When the app is ready the screen fades away.
- The system splash screen (configured in `app.json`) shows the same file at the same size on the same green, so the symbol does not move when the app's own screen takes over. The system splash cannot show the wordmark: that would need a new image combining symbol and name, and the logo is only used as supplied.
- It stays for a short minimum time so it never just flashes, and for as long as the session is being restored.

Bottom sheets (`BottomSheet` in `src/components/ui`):
- Short choices open in a panel that rises from the bottom edge and covers only what it needs, never the whole screen. The page stays visible, dimmed, behind it.
- It slides in and slides back out; leaving is quicker than arriving. With reduced motion on it fades instead.
- It can be closed four ways: the close button, a tap outside, pulling it down by its top, or the system back action.
- The family switcher uses it: the family name at the top of every tab opens the person's families, with the one on screen marked, followed by creating another and joining with a code. Only the list of families scrolls, so the two actions stay in reach.
- The add menu of the navigation bar uses it too.

## 9. Content design

Use plain, supportive language. Be specific about actions and consequences.

Good:
- “Who can take Dad to the appointment?”
- “Confirm whether you can attend.”
- “Location sharing ends in 2 hours.”

Avoid:
- Guilt-inducing language.
- Assumptions about family relationships.
- Alarmist copy.
- Ambiguous labels such as “Manage” when a more specific action is possible.

## 10. Photography & Image Guidelines

Photography is an important part of Ounira's emotional identity. Images should reinforce family connection, trust, care and shared experiences.

### Art direction

Use authentic, candid and natural lifestyle photography.

Preferred subjects:
- Multigenerational families.
- Parents spending time with children.
- Grandparents and grandchildren.
- Everyday family moments.
- Shared activities and meaningful experiences.
- Different family structures and generations.

Visual characteristics:
- Natural lighting and soft shadows.
- Warm, neutral and earthy tones.
- Editorial and documentary photography.
- Authentic expressions and natural interactions.
- Minimal, uncluttered compositions.
- Consistent color grading.

Avoid:
- Artificial stock-photo poses.
- Excessively staged smiles.
- Corporate stock photography.
- Overly saturated colors.
- Images that feel childish or overly sentimental.
- Inconsistent photographic styles.

### Approved image sources

Use the following sources for decorative and demonstration photography:
- Unsplash: https://unsplash.com/
- Pexels: https://www.pexels.com/

Verify the applicable license before incorporating assets into production.

Prefer downloading approved images and storing them locally rather than relying on fragile external image URLs.

### Image usage by product area

- Onboarding: meaningful family moments that communicate connection and care.
- Home: occasional contextual photography, used sparingly.
- Family profiles: member avatars and user-uploaded profile pictures.
- Empty states: subtle illustrations or carefully selected photography.
- Calendar and medication: prioritize clarity and information density over decorative imagery.
- What the family looks after (`care-choices.tsx`): three rows in one card, each with an icon, a name and one line of what it brings, and a round check. They are checkboxes, not a choice of one: a family is not asked to be of a kind.
- Custody (`/custody`). Nobody is asked to think in cycles. The screen first asks "How do you share it?", one card of four choices with a line each: a week each, the same days every week, weekdays with one adult and weekends in turns, or another arrangement. Then only what that choice needs: who has them now and which day they change; a row per day of the week with the adults' names to touch; who has the weekdays and who this weekend. With two adults the other turn is never asked. Under the questions, "This is how it looks": a card per week, Monday first, each day with the adult's initial on that adult's tone and the same said in words below ("Nora: Mon, Tue"), because a colour and a letter alone do not say who. The first week is always "This week", with its dates. "Another arrangement" is the only place where days are marked one by one (pick who, touch their days) and where the cycle is chosen among 1, 2 and 4 weeks. A family that has written nothing starts on "a week each" beginning with whoever is looking, one tap from saved; a written one opens on the way of sharing it is. Below: who changed it last, and what custody does and does not change. Home shows the adults one line, "The children are with Pol today", which opens it.
- Custody on the calendar. Where custody is shared, each day of the adults' month has a short mark under it in the tone of the adult who has the children, in place of the empty space where the dot of a day with events goes; a day with events has both, mark and dot. The tones are the ones of the custody screen (`custody-tones.ts`), and the first two are forest and amber, as far apart as the palette allows, because the mark is a few points wide. A colour alone says nothing, so a line under the month names each ("Who the children are with: Nora, Pol") and opens the custody; the chosen day says "The children are with Pol" under its date, and a screen reader hears it with each day. Days are not filled with colour: the day chosen and today already use the fill and the ring.
- Deleting a family (`/delete-family`). A quiet red button at the end of the Family tab, under "Leave", only for the owner. It opens a screen, not a dialog: what is deleted, as a list with a red mark each; what stays; and a field where the family's name is written. "Delete for good" is the solid red button and stays off until the name matches.
- Repetition in the event form: a card under the event's day and time, "No / Every week / Every two weeks"; when it repeats, the days of the week as round toggles in the order the person's week runs, and "No end date / Until a day". One line under the card says it back in words. Where custody is shared, "Who is in charge?" gains a first row, "Whoever has the children that day", which replaces choosing adults one by one. An event that repeats says so under its time; "Edit" and "Delete" then ask "Only this day" or "All of them" in a sheet.

Do not force photography into every screen.

### Asset organization

Organize image assets consistently:

- `assets/images/onboarding/`
- `assets/images/auth/`
- `assets/images/demo/`
- `assets/images/empty-states/`
- `assets/images/avatars/`

Keep official brand assets separate from general photography.

Every photograph in `assets/images/` is listed in `assets/images/README.md` with its
source, photographer and license. Add the entry before committing a new file.

### User-uploaded photos and privacy

Real family photos must be treated as private user content.

- Store user-uploaded images separately from public demo assets.
- Use private Supabase Storage buckets.
- Apply appropriate access policies.
- Never expose private image URLs publicly by default.
- Respect consent and deletion requests.
- Take particular care with photographs of minors.

Never use stock-photo subjects to imply they are actual Ounira users.

### Image quality checklist

Before adding an image:
- Does it reinforce Ounira's brand identity?
- Does it feel authentic and natural?
- Is its color palette consistent with the product?
- Does it have a clear purpose?
- Is its license suitable for the intended use?
- Is it optimized for mobile performance?

## 11. Accessibility

- Meet WCAG contrast expectations where applicable.
- Do not communicate status through color alone.
- Provide accessible labels for icon-only buttons.
- Support screen readers and dynamic text. An elder's profile enlarges the whole interface by 25% on top of the phone's own text size (section 8).
- Respect reduced motion.
- Ensure touch targets are large enough.
- Test keyboard/focus behavior where relevant.

## 12. Design quality checklist

Before considering a screen complete:
- Is the primary action obvious?
- Can the user understand responsibility and status at a glance?
- Are loading, empty, error and permission-denied states handled?
- Does the screen work at small widths and larger text sizes?
- Are spacing, typography, color and icon usage consistent?
- Does the design feel calm rather than crowded?
