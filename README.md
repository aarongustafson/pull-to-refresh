# Pull to Refresh Web Component

[![npm version](https://img.shields.io/npm/v/@aarongustafson/pull-to-refresh.svg)](https://www.npmjs.com/package/@aarongustafson/pull-to-refresh)
[![CI status](https://img.shields.io/github/actions/workflow/status/aarongustafson/pull-to-refresh/ci.yml?branch=main&label=CI)](https://github.com/aarongustafson/pull-to-refresh/actions/workflows/ci.yml)
[![Minified + gzipped size](https://img.shields.io/bundlejs/size/@aarongustafson/pull-to-refresh?format=minzip&label=min%2Bgzip)](https://bundlejs.com/?q=@aarongustafson/pull-to-refresh)
[![License](https://img.shields.io/npm/l/@aarongustafson/pull-to-refresh)](https://github.com/aarongustafson/pull-to-refresh/blob/main/LICENSE)
[![Type definitions](https://img.shields.io/npm/types/@aarongustafson/pull-to-refresh)](https://github.com/aarongustafson/pull-to-refresh/blob/main/pull-to-refresh.d.ts)

`<pull-to-refresh>` adds a downward pull gesture to scrollable content. At the
top of its scroll container, pulling past the threshold and releasing fires
`ptr:refresh`. Your application loads data, updates content, and reports the
result; the component doesn’t fetch data or reload the page.

Supply a native Refresh button for keyboard use and a useful no-JavaScript
alternative. The example below uses a form that reloads the document before
enhancement or if registration fails. The component doesn’t create a button.

## Demos

- [Live demo](https://aarongustafson.github.io/pull-to-refresh/demo/) ([source](./demo/index.html))
- [esm.sh: manual registration](https://aarongustafson.github.io/pull-to-refresh/demo/esm.html) ([source](./demo/esm.html))
- [unpkg: automatic registration](https://aarongustafson.github.io/pull-to-refresh/demo/unpkg.html) ([source](./demo/unpkg.html))

The live demo covers [a basic handler](https://aarongustafson.github.io/pull-to-refresh/demo/#basic),
[failure and retry](https://aarongustafson.github.io/pull-to-refresh/demo/#custom-text),
[selection](https://aarongustafson.github.io/pull-to-refresh/demo/#disable-selection),
and [translated examples](https://aarongustafson.github.io/pull-to-refresh/demo/#localization).

## Installation and registration

```sh
npm install @aarongustafson/pull-to-refresh
```

The main import exports the class without registering an element:

```javascript
import { PullToRefreshElement } from '@aarongustafson/pull-to-refresh';

customElements.define('pull-to-refresh', PullToRefreshElement);
```

You can register the class under another tag name; update your HTML to match.

For automatic registration in a browser, import the guarded helper instead:

```javascript
import '@aarongustafson/pull-to-refresh/define.js';
```

Importing `define.js` also calls `definePullToRefresh()`. The helper skips an
already registered tag and returns `true` when a registry is available, or
`false` otherwise. Calling it explicitly doesn’t defer that initial registration:

```javascript
import { definePullToRefresh } from '@aarongustafson/pull-to-refresh/define.js';

definePullToRefresh();
```

You can also load `define.js` with a module script:

```html
<script
  type="module"
  src="./node_modules/@aarongustafson/pull-to-refresh/define.js"
></script>
```

The class is also exported from
`@aarongustafson/pull-to-refresh/pull-to-refresh.js`. Bundled
[type declarations](./pull-to-refresh.d.ts) describe the public API.

## Basic usage

This complete example generates a number locally, so it doesn’t need an API.
Serve it over HTTP with the installed package at the path shown. Replace the
delayed update with your application’s work.

```html
<pull-to-refresh id="refresh-content">
  <h2>Latest number</h2>
  <p>Number: <span id="number">0</span></p>
  <p id="refresh-status" role="status">Ready</p>
  <form id="refresh-form">
    <button type="submit">Refresh</button>
  </form>
</pull-to-refresh>

<script type="module">
  import './node_modules/@aarongustafson/pull-to-refresh/define.js';

  const component = document.getElementById('refresh-content');
  const number = document.getElementById('number');
  const status = document.getElementById('refresh-status');
  const form = document.getElementById('refresh-form');
  let pending = false;

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!pending) component.triggerRefresh();
  });

  component.addEventListener('ptr:refresh', async (event) => {
    if (pending) {
      event.detail.complete();
      return;
    }
    pending = true;
    status.textContent = 'Refreshing...';
    try {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      const nextNumber = Math.floor(Math.random() * 1000);
      number.textContent = nextNumber;
      status.textContent = 'Complete! Use Refresh or pull again.';
    } catch {
      status.textContent =
        'Refresh failed. Your previous number is unchanged. Use Refresh to try again.';
    } finally {
      pending = false;
      event.detail.complete();
    }
  });
</script>
```

The handler leaves the previous number visible while loading and on failure.
The button stays available and focus stays where the user left it. Translate
the button and application status messages alongside your content.

For a network update, check `response.ok`, validate the response, and prepare
the new content before replacing the existing data. Use `textContent` for
untrusted text. Report failures visibly and provide a retry action.

## Behavior and completion

- The host defaults to `height: 100vh`, with an internal vertical scroll
  container. Set the host’s height to fit your layout.
- A downward movement greater than 5 pixels confirms a pull. Release must
  exceed `threshold` to trigger refresh; matching it exactly isn’t enough.
- A browser `pointercancel` abandons the pull, restores selection and the
  resting indicator, and emits `ptr:pull-end`. It never starts a refresh or
  emits `ptr:refresh-complete` for the canceled gesture, even beyond threshold.
- `disabled` removes gesture listeners and resets the indicator. It doesn’t
  disable your button or prevent a direct `triggerRefresh()` call.
- `disable-selection` suppresses selection on slotted content during a
  confirmed pull. Release removes the `pulling` attribute and restores
  selection styling. Removing `disable-selection` also removes `pulling`.
- Without upgrade, authored content and forms remain ordinary HTML.
- On disconnect, the component removes its gesture/scroll listeners and
  clears its timers and interaction state. Pending completion callbacks become
  inactive, without a completion event. It doesn’t cancel your application’s
  work; cancel or guard your own pending updates when removing the component.

Call `event.detail.complete()` in `finally` for both success and failure.
Each callback belongs to the action that supplied it. Repeated calls and
callbacks from older actions do nothing. `completeRefresh()` instead completes
whichever action is current. Either path ends that action and fires
`ptr:refresh-complete` once; neither means the data update succeeded.

By default, the component schedules automatic completion **two seconds after
dispatching `ptr:refresh`**, even when a listener is still working. That timer does not wait
for a promise returned by your handler. `triggerRefresh()`’s returned promise
also doesn’t await your work. Keep application loading and outcome messages
separate from `ptr:refresh-complete`, and guard overlapping work.

Set `refresh-timeout="0"` (or `component.refreshTimeout = 0`) to keep the
interaction refreshing until explicit completion. Always call the event’s
`complete()` callback in `finally`, and provide application-owned error and
retry feedback. Removing the component also cancels its interaction, not the
underlying request. A positive `refresh-timeout` sets a different delay in
milliseconds. The component captures the delay before dispatching each refresh
event; changes apply to the next action, not an already running one.

## Attributes and properties

Property setters reflect their corresponding attributes. Pre-upgrade property
assignments are preserved.

| Attribute            | Property            | Default           | Behavior                                                                                                                                                                |
| -------------------- | ------------------- | ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `threshold`          | `threshold`         | `80`              | Pull distance in pixels. Invalid or negative values remove the attribute and restore the default. Attribute reads use integer parsing; the setter rounds valid numbers. |
| `refresh-timeout`    | `refreshTimeout`    | `2000`            | Automatic completion delay in integer milliseconds, from 0 to 2147483647. Zero requires explicit completion. Changes affect the next action.                            |
| `indicator-message`  | `indicatorMessage`  | `null`            | Authored message while pulling; a nonempty value overrides other sources.                                                                                               |
| `release-message`    | `releaseMessage`    | `null`            | Authored message beyond the threshold.                                                                                                                                  |
| `refreshing-message` | `refreshingMessage` | `null`            | Authored message while the interaction is refreshing.                                                                                                                   |
| `indicator-text`     | `indicatorText`     | Localized         | Deprecated override while pulling; retained for migration.                                                                                                              |
| `release-text`       | `releaseText`       | Localized         | Deprecated override beyond the threshold; retained for migration.                                                                                                       |
| `refreshing-text`    | `refreshingText`    | Localized         | Deprecated override while refreshing; retained for migration.                                                                                                           |
| `lang`               | `lang`              | Inherited or `en` | Language used to select indicator messages.                                                                                                                             |
| `disabled`           | `disabled`          | `false`           | Boolean attribute; presence disables gesture listeners.                                                                                                                 |
| `disable-selection`  | `disableSelection`  | `false`           | Boolean attribute; presence suppresses selection during a confirmed pull.                                                                                               |

The new message properties return the authored attribute value (`string | null`),
not the resolved message. Assigning a string reflects it to the attribute;
assigning `null` or `undefined` removes it. Supply nonempty, complete literal
strings. The component doesn’t interpolate tokens or insert data into messages;
any braces remain literal text.
Empty or whitespace-only message values are invalid; remove the attribute to
use the next source.

The legacy `indicatorText`, `releaseText`, and `refreshingText` getters return
the resolved, last-working effective messages, not their authored attributes.
Invalid configuration leaves those returned messages unchanged.
Set legacy text properties to `null` or `undefined` to remove an override.
Empty legacy text attributes also fall through. Set `threshold` to `null`,
`undefined`, or `''` to restore its default.
See [Localization](#localization-i18n) for message precedence and language selection.

`refreshTimeout` returns the effective numeric delay. Set it to `null` or
`undefined` to restore the default. Invalid property assignments throw
`RangeError` without changing the existing value. Invalid attributes, including
empty values, log an error and are removed, restoring the default.

## Interaction state

`isRefreshing` is an observation-only boolean. It starts as `false`, including
before connection, and stays false while pulling. An accepted refresh sets it
to `true` before dispatching `ptr:refresh`. Completion sets it to `false` before
`ptr:refresh-complete`; disconnect cancels the interaction and sets it to false
without a completion event. Reconnecting starts idle.

This state describes the component’s interaction, not your application’s
loading, progress, failure, or success. With automatic completion enabled, it
can become false while your request is still pending. Keep application state
and error/retry feedback separate.

TypeScript declares `isRefreshing` as `readonly`. The existing runtime field
remains writable for compatibility, but assigning it bypasses timers, indicator
updates, and events. Use `triggerRefresh()`, `completeRefresh()`, or the event’s
completion callback instead. The existing `isPulling`, `isPullingConfirmed`,
`currentY`, and `startY` fields remain untouched implementation details, not
additional supported state APIs.

## Methods and events

| Method                                                    | Behavior                                                                                                                                                                                        |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `triggerRefresh()`                                        | Starts a connected, idle interaction and dispatches `ptr:refresh`. Does nothing while disconnected or already refreshing. Works independently of `disabled`; doesn’t wait for application work. |
| `completeRefresh()`                                       | Ends the current interaction once, resets the indicator, clears the timer, and dispatches `ptr:refresh-complete`. Does nothing when idle.                                                       |
| `refreshMessages(): boolean`                              | Rereads shared configuration and resolves messages for this connected instance. Returns `false` when disconnected or when configuration is invalid. See [Localization](#localization-i18n).     |
| `PullToRefreshElement.registerTranslations(translations)` | Deprecated. Adds or replaces whole base-language entries for indicator messages.                                                                                                                |

The established `ptr:*` namespace is retained for compatibility. There are no
`pull-to-refresh:*` aliases, so one action doesn’t notify two sets of listeners.
Alternate registration tags use the same event names.

All five events are dispatched synchronously on the host with `bubbles: true`,
`composed: true`, and `cancelable: false`. They support delegation across an
enclosing shadow root. `preventDefault()` does not stop a pull or refresh.
Initialization and message/configuration changes do not emit these events.

| Event                  | Detail                     | Timing and frequency                                                                                                                                                                                                                |
| ---------------------- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ptr:pull-start`       | `null`                     | Once when downward movement greater than 5 pixels confirms a pull, before that move updates the indicator.                                                                                                                          |
| `ptr:pull-move`        | `{ distance: number }`     | On each confirmed positive-distance move, after indicator position and text update. Distance is a snapshot in CSS pixels, not a live state object.                                                                                  |
| `ptr:pull-end`         | `null`                     | When an active pointer ends or is canceled, even if the pull was unconfirmed or below threshold. Pulling is already false; refresh/reset and distance cleanup follow dispatch. Cancellation only resets; it never triggers refresh. |
| `ptr:refresh`          | `{ complete: () => void }` | A gesture or `triggerRefresh()` starts an interaction, after refreshing state and indicator text update. See [completion behavior](#behavior-and-completion).                                                                       |
| `ptr:refresh-complete` | `null`                     | Explicit or automatic completion, after refreshing state is false and the indicator has reset. This is not a data-success notification.                                                                                             |

TypeScript infers event details for `addEventListener()` and
`removeEventListener()`, including when importing only `define.js`. The exported
`PullToRefreshEventMap`, `PullToRefreshPullMoveDetail`, and
`PullToRefreshRefreshDetail` types describe the same contract. Native events
such as `keydown` retain their usual types; application-defined event names
remain supported.

`indicatorHeight` returns the indicator’s current rendered height in CSS pixels
(zero before rendering or when it has no layout). Gesture positioning measures
its untransformed layout height once at the start of each pull, not on every
move, so scaled ancestors don’t distort local CSS offsets. Height changes during a
pull apply to the next gesture; the resting position follows its CSS height
automatically, including font-size changes.

## Localization (i18n)

Use message attributes to match your application’s vocabulary before adding
translations:

```html
<pull-to-refresh
  indicator-message="↓ Pull to check for updates"
  release-message="↻ Release to check"
  refreshing-message="⏳ Checking for updates..."
>
  <!-- Your content and native Refresh form -->
</pull-to-refresh>
```

### Shared document defaults

Add one inline JSON script before the components connect to share messages
throughout that document:

```html
<script type="application/json" data-pull-to-refresh-config>
  {
    "indicator-message": "↓ Pull to check for updates",
    "release-message": "↻ Release to check",
    "refreshing-message": "⏳ Checking for updates..."
  }
</script>
```

Keep the `data-pull-to-refresh-config` marker empty. The JSON must be an object
containing only `indicator-message`, `release-message`, and
`refreshing-message`; each supplied value
must be a nonempty string. You can omit keys to use the fallback for those
messages. Don’t add language dictionaries, scopes, a `src`, or multiple
configuration scripts. Shared defaults apply regardless of an instance’s
language; each embedded document needs its own configuration.

The component resolves each message separately, in this order:

1. An instance `*-message` attribute containing a valid message
2. A nonempty legacy instance `*-text` attribute
3. A shared document JSON string
4. A registered base-language key
5. A bundled base-language key
6. A registered English key
7. The bundled English message

After changing the JSON, call `component.refreshMessages()` on each connected
instance that needs the new messages. The method returns `true` on success.
It returns `false` when the instance is disconnected. Invalid configuration
also returns `false`, reports the failure with `console.error`, and retains the
entire last valid message set without partial updates. If shared or instance
configuration is invalid on initial connection, the component logs the failure,
keeps its initial English messages, and still enhances the native content.
Correct the configuration and call `refreshMessages()` to recover.
It doesn’t start or complete a refresh, dispatch events, move focus, or change
interaction state.

### Language fallback and legacy migration

Language selection uses the first nonempty value from the element’s `lang`,
`closest('[lang]')`, the document language, and then `en`. The closest match
includes the element itself: an empty `lang` on the element or its nearest
matching ancestor falls through to the document language, not a more distant
ancestor. The closest-ancestor lookup stays within the element’s DOM tree; it
doesn’t cross a shadow root to consult its host. The `lang` attribute and property
come from `HTMLElement`; the component doesn’t override the native property.

The component resolves language on connection and reconnection. After rendering,
changing its own `lang`, `*-message`, or legacy `*-text` attributes rereads the
messages, as does `refreshMessages()` on a connected instance. Ancestor and
document language changes aren’t watched, nor are shared JSON edits or catalog
registration. Call `refreshMessages()` to apply those changes.

Regional codes such as `es-MX` use the part before the first hyphen. The component
doesn’t validate, trim, or normalize language codes: `lang="ES"` and `lang=" es "`
don’t select the bundled `es` catalog. Unknown or malformed values with no matching base key
fall back per key to registered English, then bundled English. An empty value
uses the lookup described above; whitespace isn’t empty. See
[translations.json](./translations.json) for the built-in messages and supported
codes.

The built-in catalogs, `registerTranslations()`, and the existing `*-text`
attributes and properties are deprecated but retained. They emit no deprecation
warnings; removal is reserved for a future major version. For new code, use
instance messages and shared document defaults. Rename `indicator-text`,
`release-text`, and `refreshing-text` to their `*-message` equivalents, keeping
the complete strings.

If you still use registered catalogs, register them before the elements connect:

```javascript
import { PullToRefreshElement } from '@aarongustafson/pull-to-refresh';

PullToRefreshElement.registerTranslations({
  en: {
    indicator: '↓ Pull to check for updates',
    release: '↻ Release to check',
    refreshing: '⏳ Checking for updates...',
  },
});

customElements.define('pull-to-refresh', PullToRefreshElement);
```

Registration replaces whole base-language entries; it doesn’t merge a new
entry with the previously registered one. A missing key falls back to the
bundled base-language key, then registered English, then bundled English.
Register base codes such as `pt`, not
`pt-BR`, because lookup uses the base code. Registration alone doesn’t redraw
connected indicators; call `refreshMessages()` after registering to update them.

Language selects authored dictionary entries for the indicator; it doesn’t
automatically translate strings. Instance messages and shared JSON strings take
precedence regardless of `lang`. Authors translate those strings as well as
content, buttons, loading messages, errors, and retry instructions. The
[Spanish, French, and Japanese demos](./demo/index.html#localization) show
authored instance messages and shared defaults in embedded documents.

## Styling

| Custom property             | Default      | Purpose                                                       |
| --------------------------- | ------------ | ------------------------------------------------------------- |
| `--ptr-indicator-height`    | `3.125rem`   | Indicator area height, measured at the start of each gesture. |
| `--ptr-indicator-bg`        | `ButtonFace` | Indicator background.                                         |
| `--ptr-indicator-color`     | `ButtonText` | Indicator foreground.                                         |
| `--ptr-indicator-font-size` | `0.875rem`   | Indicator text size.                                          |
| `--ptr-transition-duration` | `0.2s`       | Indicator transition duration.                                |

Set foreground and background together:

```css
pull-to-refresh {
  --ptr-indicator-bg: #102030;
  --ptr-indicator-color: #ffffff;
}

@media (prefers-reduced-motion: reduce) {
  pull-to-refresh {
    --ptr-transition-duration: 0s;
  }
}
```

Test the pair in light, dark, and user-selected palettes. Automatic forced-color
adjustment remains enabled. Messages distinguish pulling, release, and loading
without relying on color alone.

The default slot holds your content. The optional `indicator` slot replaces the
default message with authored markup and styles; your application must update
that custom indicator’s state text. There are no exposed CSS parts.

## Accessibility and compatibility

The indicator uses `role="status"` with assertive live announcements; the
component temporarily turns announcements off while resetting it. Supply a
separate visible application status, preserve existing data on failure, and
keep a native Refresh action. The gesture alone isn’t a keyboard alternative.
Test focus, announcements, touch scrolling, and browser pull-to-refresh behavior
on the devices and assistive technologies your application supports.

The runtime uses Custom Elements, Shadow DOM, modules with JSON import
attributes, and Pointer Events. If registration cannot load, the authored
content and native form remain available. Browser emulation and the recorded
palette checks aren’t proof of native high-contrast repainting or screen-reader
behavior. The browser suite tracks a known Ubuntu WebKit dark
`ButtonText`/`ButtonFace` contrast limitation as an expected failure.

## Development and testing

Follow [the development setup](CONTRIBUTING.md#development-setup) for the
required Node.js/npm versions and a clean dependency install.

Browser CI uses the official Playwright image rather than downloading browser
engines and system packages on each run. Keep its version in
`.github/workflows/ci.yml` aligned with the locked Playwright packages;
`test/browser-ci.test.js` checks that match and the suite/job timeout ordering.
CI uses one worker with a 10-minute suite limit inside a 20-minute job.
Failed tests retain traces in `test-results/`, uploaded as
`browser-failure-evidence` for seven days. Inspect a downloaded trace with
`npx playwright show-trace path/to/trace.zip`. Traces can include page and
network data, so review their contents before sharing.

```sh
npm run lint
npm run format
npm run test:run
npm run test:browser
```

`npm test` runs watch mode; `npm run test:ui` opens the Vitest UI, and
`npm run test:coverage` collects coverage. See [CONTRIBUTING.md](./CONTRIBUTING.md)
for contributor guidance and [the demo guide](./demo/README.md) for ownership.

## License

MIT — see [LICENSE](./LICENSE).
