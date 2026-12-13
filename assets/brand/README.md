# Brand assets

The official Ounira symbol, exactly as supplied. Do not edit, re-export, crop, tint or
redraw these files.

| File                  | Content                               | Use on                |
| --------------------- | ------------------------------------- | --------------------- |
| `logo-primary.jpg`    | Forest-green symbol, white background | White surfaces        |
| `logo-reverse.jpg`    | White symbol, forest-green background | Forest-green surfaces |
| `logo-monochrome.jpg` | Charcoal symbol, white background     | White, when no color  |

All three are 1024 × 1024 JPEGs without transparency and with the same geometry.
They contain the symbol only; there is no version with the name. The name is set by
the app as a wordmark: "ounira" in lowercase Comfortaa Bold.

In the app they are used only through `src/components/brand/logo.tsx`.

The files were delivered with an uppercase `.JPG` extension and renamed to `.jpg`
because the bundler only recognizes lowercase asset extensions. The contents are
byte-for-byte the originals.

See `docs/DESIGN_SYSTEM.md`, section 2, for the rules and for what is still missing
(transparent or vector symbol, app icon and splash sources).
