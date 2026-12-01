# @civitai/components-react

React bindings for the `<civitai-*>` custom elements published by
[`@civitai/components`](../civitai-components).

The custom elements **are** the design system. This package is strictly
downstream of them: every export is an [`@lit/react`](https://lit.dev/docs/frameworks/react/)
wrapper generated from an element class, so props and their types come from the
element, refs point at the element itself, and values are assigned as
**properties** — which is what React 19 gets wrong on its own, and why these
exist at all. There is no second implementation to drift against.

Presentational only; this is **not** a replacement for `@civitai/blocks-react`
(which stays the home of the transport hooks + block-authoring components).

```tsx
import { CivitaiButton, CivitaiCard, CivitaiTextInput } from '@civitai/components-react';

<CivitaiCard withBorder padding="lg">
  <CivitaiTextInput label="Prompt" description="What to generate" />
  <CivitaiButton variant="filled" onClick={onGenerate}>Generate</CivitaiButton>
</CivitaiCard>
```

Zero setup: the elements are self-styling (shadow DOM, `:host` rules reading
`--civitai-*`) and inject the `@civitai/theme` tokens into the document
themselves on first mount. No stylesheet to import, no provider to mount.

Handlers receive the **DOM event**, not an extracted value —
`onChange={(e) => e.currentTarget.value}`, `onVote={(e) => e.detail}`. Field
elements re-dispatch the native `change`, which commits on blur/Enter exactly
as a native input does.

The `detail` types those events carry are exported alongside the bindings, so
naming one does not mean adding `@civitai/components` as a second dependency:

```tsx
import {
  CivitaiMenu,
  CivitaiMenuItem,
  CivitaiMenuLabel,
  type MenuSelectDetail,
} from '@civitai/components-react';

function onPick(detail: MenuSelectDetail) {
  console.log(detail.value);
}

<CivitaiMenu label="Contribute" onSelect={(e) => onPick(e.detail)}>
  <button slot="trigger" type="button">Contribute</button>
  <CivitaiMenuLabel>Add to the benchmark</CivitaiMenuLabel>
  <CivitaiMenuItem value="combination">Submit a combination</CivitaiMenuItem>
  <CivitaiMenuItem value="prompt">Submit a prompt</CivitaiMenuItem>
</CivitaiMenu>;
```

`MenuSelectDetail`, `ReactionDetail` and `TagVoteDetail` are the three today —
whichever `detail` types the event props are typed with, from both the root and
the single-binding path. `test/entry-points.test.ts` fails if one of them stops
being reachable.

## Entry points

The root barrel re-exports every **presentational** binding, and importing it
registers all of them. Import a single binding by path when bundle size
matters — that pulls in its element and nothing else:

```tsx
import { CivitaiButton } from '@civitai/components-react/elements/civitai-button';
import { CivitaiTag } from '@civitai/components-react/elements/civitai-tag';
```

Two bindings act as the viewer through `@civitai/sdk` and are deliberately
**out of the barrel**, so that dependency never enters the graph implicitly.
Import them by path:

```tsx
import { CivitaiSignInButton } from '@civitai/components-react/elements/civitai-sign-in-button';
import { CivitaiWorkflowButton } from '@civitai/components-react/elements/civitai-workflow-button';
```

`CivitaiSignInButton` signs the viewer in; `CivitaiWorkflowButton` prices a
workflow, runs it on the viewer's Buzz and reports its progress, so an app does
not rebuild submit, watch and cancel around every generate button.

`CivitaiResourcePicker` is out of the barrel for the same reason — it calls the
Civitai catalog as the viewer, with the block token — though it needs no
`@civitai/sdk`. Pass its `source` as a prop; `onPick` receives the pick in
`event.detail`, and `onDismiss` fires when the viewer closes it without one:

```tsx
import { useMemo, useRef } from 'react';
import { CivitaiResourcePicker } from '@civitai/components-react/elements/civitai-resource-picker';
import { blockTokenSource } from '@civitai/components/civitai-resource-picker';

export function Picker({ origin, token }: { origin: string; token: string }) {
  // Read through a ref, so a refreshed token is sent without building a new
  // source — which would make the open picker search again.
  const current = useRef(token);
  current.current = token;
  const source = useMemo(() => blockTokenSource({ origin, getToken: () => current.current }), [origin]);
  return (
    <CivitaiResourcePicker
      open
      types="Workflows ComfyWorkflows"
      noun="workflow"
      source={source}
      onPick={(event) => console.log(event.detail.modelVersionId)}
    />
  );
}
```

In a block on `@civitai/blocks-react`, `WorkflowPicker` from its `/ui` subpath
does this wiring for you.

The bindings are generated from the elements manifest. A parity test fails if a
committed file stops matching a fresh generation, two more fail if the event map
names an event no element fires or misses one an element does, and a further
guard fails if anything that is not a generated binding appears under `src/`.

## Server rendering

**Best-effort.** `@lit/react` assigns props as properties from effects, which do
not run on the server, so a wrapper emits a bare tag and the element fills in
after hydration. Where server output matters, write the `<civitai-*>` tag
directly in JSX — attributes survive server-side and the elements reflect them
— or keep SEO-critical copy in ordinary HTML.

This is the accepted cost of collapsing the React layer onto the elements; it
is why the `next-app` starter marks its demo `'use client'` and keeps its
headings in plain markup.

## Tests

- `pnpm --filter @civitai/components-react test` — node suite: generation
  parity, the event map, entry-point shape, and the guard that keeps this
  package downstream (nothing but generated bindings under `src/`).
- `pnpm --filter @civitai/components-react test:browser` — real headless
  Chromium: the binding mechanics (property assignment, refs, typed custom
  events, shadow-root `change` retargeting). The axe a11y sweep lives in
  `@civitai/components`, which owns the elements — a sweep here would have
  re-tested the same DOM, since these wrappers add no markup of their own.

On NixOS, point Playwright at a system Chromium:
`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=$(nix-shell -p chromium --run 'command -v chromium') pnpm --filter @civitai/components-react test:browser`.
