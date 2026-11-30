# BStudio

A no-code studio: design once, publish as a private webpage and a downloadable app.

## Run it

```bash
pnpm install
pnpm dev          # opens the studio at http://localhost:5173
pnpm typecheck    # checks every package for type errors
pnpm build        # production build
```

## How it fits together

A design is a JSON **document** (like a Lightroom edit recipe). Everything else reads or writes that document.

| Folder | What it does |
|---|---|
| `packages/schema` | The document format (Zod) and pure functions that change it (`insertNode`, `moveNode`, ...) |
| `packages/renderer` | Turns a document into React UI. Shared by the editor, the exports and future apps |
| `packages/editor` | `<BStudioEditor />`, the whole studio as one embeddable component |
| `packages/templates` | 20 premade designs, built from reusable blocks (nav, hero, pricing, ...) with a palette per template |
| `packages/exporter` | Turns a document into a standalone HTML website or a project file |
| `apps/studio` | The studio web app: a thin host around the editor that autosaves to the browser |

## Embedding in another project

```tsx
import { BStudioEditor } from "@bstudio/editor";

<BStudioEditor initialDocument={savedDoc} onChange={(doc) => saveToMyDatabase(doc)} />
```

## Adding a template

Add an entry to one of the files in `packages/templates/src/` (`business.ts`, `creative.ts`, `commerce.ts`, `community.ts`).
Pick a `Palette` (colors, font, corner radius), then stack blocks: `B.nav`, `B.hero`, `B.features`, `B.cards`,
`B.gallery`, `B.pricing`, `B.testimonials`, `B.stats`, `B.list`, `B.split`, `B.cta`, `B.contact`, `B.footer`.

## Shortcuts

⌘Z undo · ⇧⌘Z redo · ⌘D duplicate · ⌫ delete · Esc deselect
