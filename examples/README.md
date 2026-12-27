# Author examples once

Edit these files, run `npm run examples:build`, and commit the generated demos,
assets, and `catalog.json` too. `npm run examples:check` reports stale output
without writing it. Read [the demo guide](../demo/README.md) before changing
shared presentation or tests.

## Markup and behavior

`index.json` selects pages and ordered groups. Each example JSON references its
complete native markup, explanation, displayed sources, and behavior module.
Paths stay inside the example’s directory. Use source `include` ranges to omit
unrelated scaffolding from the displayed code.

The seven main examples need independent documents: each owns its scroll
position, language, configuration, and registration. Their `live.context` is
`"document"` and their existing demo URLs remain stable. The compiler generates
the child documents and their iframe links. These examples are explicitly
excluded from inline Storybook use; the catalog still describes them.
Their `live.footer` files are emitted outside `main`, retaining the native
page-footer landmark.

The CDN examples use inline markup and separate registration. They’re also
excluded from Storybook, which uses its own registration. Keep the complete
Refresh form and status markup in each live example. The native form reloads
the document when registration or the behavior module is unavailable.

Each behavior module exports `mount(root)` for either an element or a document.
Queries stay inside that root. Its cleanup removes listeners, cancels pending
timers, and completes an active interaction without updating disposed content.
Keep the application loading guard separate from the component’s two-second
automatic completion. Translate application feedback alongside buttons and
component messages.

## Styling and publishing

`styles.css` owns component example styling. `embedded.css` supplies the
independent documents’ presentation and is generated as the declared catalog
asset `assets/embedded.css`. Keep global full-demo layout and enhancement in the
starter’s managed shell; don’t patch consumer copies.

The package exports `./examples/catalog.json` and publishes its referenced
behavior modules and embedded stylesheet. The index’s `publicFiles` is a
separate allowlist for runtime files staged by `npm run pages:build`.
The canonical compiler and Pages builder come from the starter; don’t fork them.

The existing version hook updates the authored esm.sh registration, rebuilds
and stages generated output, and retains the existing postversion push.
Running a build does not bump a version or publish anything.
