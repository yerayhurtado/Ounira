# Photography

Real photographs used in the app. Every file here must be listed below with its
source and license before it is committed.

## Authentication screens (`auth/`)

| File                | Used on         | Title on Pexels                                | Photographer      | Source                                                                               |
| ------------------- | --------------- | ---------------------------------------------- | ----------------- | ------------------------------------------------------------------------------------ |
| `auth/sign-in.jpg`  | Sign in         | A Family Sitting at the Table                  | cottonbro studio  | https://www.pexels.com/photo/a-family-sitting-at-the-table-5959750/                  |
| `auth/sign-up.jpg`  | Create account  | Parents Playing with Their Daughter in Bedroom | Pavel Danilyuk    | https://www.pexels.com/photo/parents-playing-with-their-daughter-in-bedroom-7220523/ |
| `auth/recovery.jpg` | Forgot password | Woman Hugging her Mom                          | Kampus Production | https://www.pexels.com/photo/woman-hugging-her-mom-8829202/                          |

## Welcome screens (`onboarding/`)

| File                          | Used on                    | Title on Pexels                                  | Photographer        | Source                                                                                 |
| ----------------------------- | -------------------------- | ------------------------------------------------ | ------------------- | -------------------------------------------------------------------------------------- |
| `onboarding/care.jpg`         | Welcome 1, caring together | Elderly Woman and Man Walking Together           | Liliana Drew        | https://www.pexels.com/photo/elderly-woman-and-man-walking-together-8498153/           |
| `onboarding/coordination.jpg` | Welcome 2, who goes where  | Woman Holding Backpack for a Girl in Plaid Skirt | Tiger Lily          | https://www.pexels.com/photo/woman-holding-backpack-for-a-girl-in-plaid-skirt-8260484/ |
| `onboarding/everyday.jpg`     | Welcome 3, everyday life   | Family Preparing Food in the Kitchen             | August de Richelieu | https://www.pexels.com/photo/family-preparing-food-in-the-kitchen-4262010/             |

All six photographs were downloaded on 2026-12-13.

## License

All six are under the [Pexels License](https://www.pexels.com/license/): free to
use, including in apps and commercially; attribution is not required; modification
is allowed. The license forbids showing identifiable people in a bad light, implying
that the people shown endorse the product, selling unaltered copies, and using the
photos as part of a trademark.

## What was changed

Each photo was downloaded at reduced size and cropped so the people stay in frame:
the authentication photos to 1440 × 1080 (4:3) for a wide, short picture area, the
welcome photos to 1200 × 1200 (square) for a picture area that goes from tall on
large phones to wide on small ones. Nothing else was edited: no retouching, no color
grading. On screen the app lays a faint charcoal tint over the picture so the status
bar stays readable.

The welcome screens also record where the faces are in each photo (`focus` in
`src/features/auth/welcome-screen.tsx`). If a file is replaced or cropped again,
update that point.

## Before a public release

- The Pexels License does not say whether the people photographed signed a model
  release. For a product launched commercially, decide whether stock photographs of
  identifiable people are acceptable or whether to commission photographs with
  releases.
- Keep the photos as atmosphere. Do not caption them or place them in a way that
  suggests these people use or recommend Ounira.

## Adding a photograph

1. Use a source whose license allows use in an app (Pexels, Unsplash free photos;
   not Unsplash+).
2. Save it here at no more than about 1440 px on the long side.
3. Add a row to the matching table above with the title, photographer and source address.
