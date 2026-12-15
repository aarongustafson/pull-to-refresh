import defaultTranslations from './translations.json' with { type: 'json' };

const messageNames = [
	'indicator-message',
	'release-message',
	'refreshing-message',
];
const sharedConfigurations = new WeakMap();

function validateMessage(value) {
	if (typeof value !== 'string' || !value.trim())
		throw new TypeError(
			'Pull-to-refresh messages must be nonempty strings.',
		);
}

function sharedMessages(document) {
	const scripts = document.querySelectorAll('[data-pull-to-refresh-config]');
	if (scripts.length > 1)
		throw new TypeError(
			'Use only one pull-to-refresh configuration script per document.',
		);
	if (!scripts.length) return {};
	const script = scripts[0];
	if (
		script.localName !== 'script' ||
		script.type.trim().toLowerCase() !== 'application/json' ||
		script.hasAttribute('src') ||
		script.getAttribute('data-pull-to-refresh-config') !== ''
	)
		throw new TypeError(
			'Use an inline application/json script with an empty data-pull-to-refresh-config attribute.',
		);
	const text = script.textContent;
	const cached = sharedConfigurations.get(script);
	if (cached?.text === text) return cached.messages;
	const messages = JSON.parse(text);
	if (!messages || typeof messages !== 'object' || Array.isArray(messages))
		throw new TypeError('Pull-to-refresh configuration must be an object.');
	for (const [name, value] of Object.entries(messages)) {
		if (!messageNames.includes(name))
			throw new TypeError(`Unknown pull-to-refresh message: ${name}.`);
		validateMessage(value);
	}
	sharedConfigurations.set(script, { text, messages });
	return messages;
}

/**
 * PullToRefreshElement - Web component that enables pull-to-refresh functionality
 *
 * @element pull-to-refresh
 *
 * @attr {number} threshold - Distance in pixels to trigger refresh (default: 80)
 * @attr {string} indicator-text - Text shown when pulling down (default: localized "↓ Pull to refresh")
 * @attr {string} release-text - Text shown when ready to release (default: localized "↻ Release to refresh")
 * @attr {string} refreshing-text - Text shown while refreshing (default: localized "⏳ Refreshing...")
 * @attr {string} indicator-message - Complete literal message while pulling; supersedes indicator-text.
 * @attr {string} release-message - Complete literal message beyond the threshold; supersedes release-text.
 * @attr {string} refreshing-message - Complete literal message while refreshing; supersedes refreshing-text.
 * @attr {string} lang - Native language attribute used to select legacy indicator dictionaries, not to translate authored strings.
 * Lookup uses the host value, closest('[lang]') (including the host, within the same DOM tree), owner-document language, then 'en'; an empty closest match skips to the document.
 * Values are split at the first '-' without trimming, case normalization, or validation. Missing/unsupported base-language keys fall back to registered English, then bundled English.
 * Per-key precedence: instance *-message, nonempty legacy *-text, shared JSON, registered base-language key, bundled base-language key, English. Invalid message configuration retains the last working set.
 * Reread on connection/reconnection, changed host lang or message/text attributes after rendering, or refreshMessages(); ancestor/document language, shared JSON, and catalog changes are not watched.
 * Catalog APIs remain deprecated until a future major release.
 * @attr {boolean} disabled - Disables the pull-to-refresh functionality
 * @attr {boolean} disable-selection - Disables text selection during pull gesture
 *
 * @fires ptr:pull-start - Fired when pull gesture starts
 * @fires ptr:pull-move - Fired during pull gesture, contains { distance } in detail
 * @fires ptr:pull-end - Fired when pull gesture ends
 * @fires ptr:refresh - Fired when refresh is triggered
 * @fires ptr:refresh-complete - Fired when refresh completes
 *
 * @slot - Default slot for content
 * @slot indicator - Optional custom indicator element
 *
 * @cssprop --ptr-indicator-height - Height of the indicator area (default: 3.125rem)
 * @cssprop --ptr-indicator-bg - Background color of the indicator (default: ButtonFace)
 * @cssprop --ptr-indicator-color - Text color of the indicator (default: ButtonText)
 * @cssprop --ptr-indicator-font-size - Font size of the indicator text (default: 0.875rem)
 * @cssprop --ptr-transition-duration - Duration of indicator transitions (default: 0.2s)
 */
export class PullToRefreshElement extends HTMLElement {
	#pullIndicatorHeight = 0;
	#messages = { ...defaultTranslations.en };
	#refreshAction = null;

	/** @deprecated Prefer authored instance/shared messages. Removal is reserved for a future major release. */
	static customTranslations = {};

	/** @deprecated Prefer authored instance/shared messages. Removal is reserved for a future major release. */
	static registerTranslations(translations) {
		this.customTranslations = {
			...this.customTranslations,
			...translations,
		};
	}

	static get observedAttributes() {
		return [
			'threshold',
			'refresh-timeout',
			'indicator-text',
			'release-text',
			'refreshing-text',
			'lang',
			'disabled',
			'disable-selection',
			...messageNames,
		];
	}

	constructor() {
		super();
		this.attachShadow({ mode: 'open' });

		// State management
		this.startY = 0;
		this.currentY = 0;
		this.isPulling = false;
		this.isPullingConfirmed = false;
		/** Component interaction state. Observe only; transition through refresh commands. */
		this.isRefreshing = false;
		this.__listenersAttached = false;
		this.__refreshTimeoutId = null;
		this.__ariaLiveResetTimeoutId = null;

		// Cached DOM references (set after render)
		this._container = null;
		this._indicator = null;
		this._indicatorTextEl = null;

		// Language detection
		this.__lang = 'en';

		this.__pointerDownOptions = { passive: true };
		this.__pointerMoveOptions = { passive: false };
		this.__pointerUpOptions = { passive: true };
		this.__pointerCancelOptions = { passive: true };
		this.__scrollOptions = { passive: true };

		// Bind event handlers
		this.handleStart = this.handleStart.bind(this);
		this.handleMove = this.handleMove.bind(this);
		this.handleEnd = this.handleEnd.bind(this);
		this.handleScroll = this.handleScroll.bind(this);
	}

	connectedCallback() {
		this.__upgradeProperty('threshold');
		this.__upgradeProperty('refreshTimeout');
		this.__upgradeProperty('indicatorText');
		this.__upgradeProperty('releaseText');
		this.__upgradeProperty('refreshingText');
		this.__upgradeProperty('indicatorMessage');
		this.__upgradeProperty('releaseMessage');
		this.__upgradeProperty('refreshingMessage');
		this.__upgradeProperty('disabled');
		this.__upgradeProperty('disableSelection');
		this.__upgradeProperty('lang');
		this.__lang = this.__resolveLang();
		this.__readMessages();

		this.render();
		this.setupEventListeners();
	}

	disconnectedCallback() {
		this.removeEventListeners();
		this.__clearRefreshTimeout();
		this.__clearAriaLiveResetTimeout();
		this.#refreshAction = null;
		this.isRefreshing = false;
		this.isPulling = false;
		this.isPullingConfirmed = false;
		this.currentY = 0;
		this.startY = 0;
		this.removeAttribute('pulling');
	}

	attributeChangedCallback(name, oldValue, newValue) {
		if (oldValue === newValue) {
			return;
		}

		switch (name) {
			case 'refresh-timeout':
				if (
					newValue !== null &&
					(newValue.trim() === '' ||
						!Number.isInteger(Number(newValue)) ||
						Number(newValue) < 0 ||
						Number(newValue) > 2147483647)
				) {
					console.error(
						'pull-to-refresh: refresh-timeout must be an integer from 0 to 2147483647 milliseconds.',
					);
					this.removeAttribute('refresh-timeout');
				}
				break;
			case 'lang':
			case 'indicator-text':
			case 'release-text':
			case 'refreshing-text':
			case 'indicator-message':
			case 'release-message':
			case 'refreshing-message':
				if (this._indicatorTextEl && this.__readMessages())
					this.updateIndicatorText({ force: true });
				break;
			case 'threshold': {
				if (newValue !== null) {
					const numericValue = Number(newValue);
					if (!Number.isFinite(numericValue) || numericValue < 0) {
						this.removeAttribute('threshold');
						break;
					}
				}
				this.updateIndicatorText({ force: true });
				break;
			}
			case 'disabled':
				if (this.disabled) {
					this.removeEventListeners();
					this.resetIndicator();
				} else {
					this.setupEventListeners();
					this.updateIndicatorText({ force: true });
				}
				break;
			case 'disable-selection':
				if (!this.disableSelection) {
					this.removeAttribute('pulling');
				}
				break;
			default:
				break;
		}
	}

	__getTranslations() {
		// Get base language code (e.g., 'en-US' -> 'en')
		const langCode = this.__lang.split('-')[0];
		return {
			...defaultTranslations.en,
			...this.constructor.customTranslations.en,
			...defaultTranslations[langCode],
			...this.constructor.customTranslations[langCode],
		};
	}

	__readMessages() {
		try {
			const shared = sharedMessages(this.ownerDocument);
			this.__lang = this.__resolveLang();
			const translations = this.__getTranslations();
			const messages = {};
			for (const name of messageNames) {
				const key = name.replace('-message', '');
				const value =
					this.getAttribute(name) ??
					(this.getAttribute(`${key}-text`) ||
						shared[name] ||
						translations[key]);
				validateMessage(value);
				messages[key] = value;
			}
			this.#messages = messages;
			return true;
		} catch (error) {
			console.error('pull-to-refresh could not refresh messages:', error);
			return false;
		}
	}

	refreshMessages() {
		if (!this.isConnected) return false;
		if (!this.__readMessages()) return false;
		this.updateIndicatorText({ force: true });
		return true;
	}

	setupEventListeners() {
		if (this.disabled || this.__listenersAttached) {
			return;
		}

		this.addEventListener(
			'pointerdown',
			this.handleStart,
			this.__pointerDownOptions,
		);
		this.addEventListener(
			'pointermove',
			this.handleMove,
			this.__pointerMoveOptions,
		);
		this.addEventListener(
			'pointerup',
			this.handleEnd,
			this.__pointerUpOptions,
		);
		this.addEventListener(
			'pointercancel',
			this.handleEnd,
			this.__pointerCancelOptions,
		);

		if (!this._container) {
			this._container = this.shadowRoot.querySelector('.ptr-container');
		}
		if (this._container) {
			this._container.addEventListener(
				'scroll',
				this.handleScroll,
				this.__scrollOptions,
			);
		}

		this.__listenersAttached = true;
	}

	removeEventListeners() {
		if (!this.__listenersAttached) {
			return;
		}

		this.removeEventListener(
			'pointerdown',
			this.handleStart,
			this.__pointerDownOptions,
		);
		this.removeEventListener(
			'pointermove',
			this.handleMove,
			this.__pointerMoveOptions,
		);
		this.removeEventListener(
			'pointerup',
			this.handleEnd,
			this.__pointerUpOptions,
		);
		this.removeEventListener(
			'pointercancel',
			this.handleEnd,
			this.__pointerCancelOptions,
		);

		if (this._container) {
			this._container.removeEventListener(
				'scroll',
				this.handleScroll,
				this.__scrollOptions,
			);
		}

		this.__listenersAttached = false;
	}

	handleStart(e) {
		if (!this._container) {
			this._container = this.shadowRoot.querySelector('.ptr-container');
		}
		if (
			this._container &&
			this._container.scrollTop === 0 &&
			!this.isRefreshing &&
			!this.disabled
		) {
			this.#pullIndicatorHeight = this._indicator?.offsetHeight ?? 0;
			this.isPulling = true;
			this.isPullingConfirmed = false;
			this.startY = e.clientY;
			this.currentY = 0;
		}
	}

	handleMove(e) {
		if (!this.isPulling) return;

		const deltaY = e.clientY - this.startY;

		// If direction not yet confirmed, check if user is pulling down
		if (!this.isPullingConfirmed) {
			// Need some movement to determine direction (at least 5px)
			if (Math.abs(deltaY) > 5) {
				if (deltaY < 0) {
					// Upward pull - cancel the gesture
					this.isPulling = false;
					return;
				} else {
					// Downward pull - confirm and proceed
					this.isPullingConfirmed = true;

					// Prevent text selection during pull if disable-selection is set
					if (this.disableSelection) {
						this.setAttribute('pulling', '');
					}

					this.dispatchEvent(
						new CustomEvent('ptr:pull-start', {
							bubbles: true,
							composed: true,
						}),
					);
					if (!this.isConnected || !this.isPulling) return;
				}
			} else {
				// Not enough movement yet
				return;
			}
		}

		this.currentY = deltaY;

		if (this.currentY > 0) {
			if (e.cancelable) {
				e.preventDefault(); // Prevent scroll bounce
			}

			const indicatorHeight = this.#pullIndicatorHeight;
			const translateY = Math.min(
				this.currentY - indicatorHeight,
				indicatorHeight,
			);

			if (this._indicator) {
				this._indicator.style.transform = `translateY(${translateY}px)`;
				if (this.currentY > this.threshold) {
					this._indicator.classList.add('active');
				} else {
					this._indicator.classList.remove('active');
				}
			}
			this.__updateIndicatorTextForState();

			this.dispatchEvent(
				new CustomEvent('ptr:pull-move', {
					bubbles: true,
					composed: true,
					detail: { distance: this.currentY },
				}),
			);
		}
	}

	handleEnd(e) {
		if (!this.isPulling) return;

		this.isPulling = false;
		this.isPullingConfirmed = false;

		// Re-enable text selection if it was disabled
		this.removeAttribute('pulling');

		this.dispatchEvent(
			new CustomEvent('ptr:pull-end', {
				bubbles: true,
				composed: true,
			}),
		);
		if (!this.isConnected) return;

		if (
			e?.type !== 'pointercancel' &&
			this.currentY > 0 &&
			this.currentY > this.threshold
		) {
			this.triggerRefresh();
		} else {
			this.resetIndicator();
		}

		// Reset currentY after handling the gesture
		this.currentY = 0;
	}

	handleScroll() {
		if (this._container.scrollTop > 0 && !this.isRefreshing) {
			this.resetIndicator();
		}
	}

	async triggerRefresh() {
		if (!this.isConnected || this.isRefreshing) {
			return;
		}
		const action = {};
		const timeout = this.refreshTimeout;
		this.#refreshAction = action;
		this.isRefreshing = true;
		this.__updateIndicatorTextForState();
		if (this._indicator) {
			this._indicator.classList.add('active');
		}

		const refreshEvent = new CustomEvent('ptr:refresh', {
			bubbles: true,
			composed: true,
			detail: {
				complete: () => this.__completeRefresh(action),
			},
		});

		this.dispatchEvent(refreshEvent);

		if (timeout > 0 && this.#refreshAction === action) {
			this.__refreshTimeoutId = setTimeout(
				() => this.__completeRefresh(action),
				timeout,
			);
		}
	}

	completeRefresh() {
		this.__completeRefresh(this.#refreshAction);
	}

	__completeRefresh(action) {
		if (action === null || this.#refreshAction !== action) return;
		this.#refreshAction = null;
		this.isRefreshing = false;
		this.resetIndicator();
		this.__clearRefreshTimeout();

		this.dispatchEvent(
			new CustomEvent('ptr:refresh-complete', {
				bubbles: true,
				composed: true,
			}),
		);
	}

	resetIndicator() {
		if (!this._indicator) return;

		// Temporarily disable announcements during reset
		this._indicator.setAttribute('aria-live', 'off');

		this._indicator.style.transform = 'translateY(-100%)';
		this._indicator.classList.remove('active');
		this.__updateIndicatorTextForState();

		// Re-enable announcements after text is updated
		// Use setTimeout to ensure the text change happens first
		this.__clearAriaLiveResetTimeout();
		this.__ariaLiveResetTimeoutId = setTimeout(() => {
			if (this._indicator) {
				this._indicator.setAttribute('aria-live', 'assertive');
			}
			this.__ariaLiveResetTimeoutId = null;
		}, 0);
	}

	updateIndicatorText({ force = false } = {}) {
		if (this.isPulling && !force && !this.isRefreshing) {
			return;
		}

		this.__updateIndicatorTextForState();
	}

	get threshold() {
		const attrValue = this.getAttribute('threshold');
		const parsed = parseInt(attrValue ?? '', 10);
		return Number.isFinite(parsed) ? parsed : 80;
	}

	/** Automatic completion delay in milliseconds; zero requires explicit completion. */
	get refreshTimeout() {
		return Number(this.getAttribute('refresh-timeout') ?? 2000);
	}

	set refreshTimeout(value) {
		if (value === null || value === undefined) {
			this.removeAttribute('refresh-timeout');
			return;
		}
		if (!Number.isInteger(value) || value < 0 || value > 2147483647) {
			throw new RangeError(
				'refreshTimeout must be an integer from 0 to 2147483647 milliseconds.',
			);
		}
		this.setAttribute('refresh-timeout', String(value));
	}

	set threshold(value) {
		if (value === null || value === undefined || value === '') {
			this.removeAttribute('threshold');
			return;
		}
		const numericValue = Number(value);
		if (!Number.isFinite(numericValue) || numericValue < 0) {
			this.removeAttribute('threshold');
			return;
		}
		this.setAttribute('threshold', String(Math.round(numericValue)));
	}

	get indicatorMessage() {
		return this.getAttribute('indicator-message');
	}

	set indicatorMessage(value) {
		if (value == null) this.removeAttribute('indicator-message');
		else this.setAttribute('indicator-message', value);
	}

	get releaseMessage() {
		return this.getAttribute('release-message');
	}

	set releaseMessage(value) {
		if (value == null) this.removeAttribute('release-message');
		else this.setAttribute('release-message', value);
	}

	get refreshingMessage() {
		return this.getAttribute('refreshing-message');
	}

	set refreshingMessage(value) {
		if (value == null) this.removeAttribute('refreshing-message');
		else this.setAttribute('refreshing-message', value);
	}

	/** @deprecated Use indicatorMessage or shared JSON messages. */
	get indicatorText() {
		return this.#messages.indicator;
	}

	set indicatorText(value) {
		if (value === null || value === undefined) {
			this.removeAttribute('indicator-text');
			return;
		}
		this.setAttribute('indicator-text', value);
	}

	/** @deprecated Use releaseMessage or shared JSON messages. */
	get releaseText() {
		return this.#messages.release;
	}

	set releaseText(value) {
		if (value === null || value === undefined) {
			this.removeAttribute('release-text');
			return;
		}
		this.setAttribute('release-text', value);
	}

	/** @deprecated Use refreshingMessage or shared JSON messages. */
	get refreshingText() {
		return this.#messages.refreshing;
	}

	set refreshingText(value) {
		if (value === null || value === undefined) {
			this.removeAttribute('refreshing-text');
			return;
		}
		this.setAttribute('refreshing-text', value);
	}

	get disabled() {
		return this.hasAttribute('disabled');
	}

	set disabled(value) {
		if (value) {
			this.setAttribute('disabled', '');
		} else {
			this.removeAttribute('disabled');
		}
	}

	get disableSelection() {
		return this.hasAttribute('disable-selection');
	}

	set disableSelection(value) {
		if (value) {
			this.setAttribute('disable-selection', '');
		} else {
			this.removeAttribute('disable-selection');
		}
	}

	get indicatorHeight() {
		return this._indicator?.getBoundingClientRect().height ?? 0;
	}

	static styles = `
		:host {
			display: block;
			position: relative;
			height: 100vh;
			overflow: hidden;
		}

		:host([pulling][disable-selection]) ::slotted(*) {
			user-select: none;
			-webkit-user-select: none;
		}

		.ptr-container {
			height: 100%;
			overflow-y: auto;
			-webkit-overflow-scrolling: touch;
			position: relative;
		}

		.ptr-indicator {
			position: absolute;
			top: 0;
			left: 0;
			right: 0;
			height: var(--ptr-indicator-height, 3.125rem);
			display: flex;
			align-items: center;
			justify-content: center;
			background: var(--ptr-indicator-bg, ButtonFace);
			color: var(--ptr-indicator-color, ButtonText);
			font-size: var(--ptr-indicator-font-size, 0.875rem);
			transform: translateY(-100%);
			transition: transform var(--ptr-transition-duration, 0.2s) ease;
			z-index: 1000;
			user-select: none;
			-webkit-user-select: none;
		}

		.ptr-indicator.active {
			/* Active state can be styled via CSS parts or custom properties */
		}

		.ptr-content {
			position: relative;
		}

		:host([disabled]) .ptr-container {
			touch-action: auto;
		}
	`;

	render() {
		this.shadowRoot.innerHTML = `
			<style>${PullToRefreshElement.styles}</style>
			<div class="ptr-container">
				<div class="ptr-indicator" role="status" aria-live="assertive">
					<slot name="indicator">
						<span class="ptr-indicator-text"></span>
					</slot>
				</div>
				<div class="ptr-content">
					<slot></slot>
				</div>
			</div>
		`;

		// Cache DOM references for efficiency
		this._container = this.shadowRoot.querySelector('.ptr-container');
		this._indicator = this.shadowRoot.querySelector('.ptr-indicator');
		this._indicatorTextEl = this.shadowRoot.querySelector(
			'.ptr-indicator-text',
		);
		this.__updateIndicatorTextForState();
	}

	__resolveLang() {
		return (
			this.getAttribute('lang') ||
			this.closest('[lang]')?.getAttribute('lang') ||
			this.ownerDocument.documentElement.lang ||
			'en'
		);
	}

	__setIndicatorText(text) {
		if (!this._indicatorTextEl) {
			return;
		}
		this._indicatorTextEl.textContent = text;
	}

	__updateIndicatorTextForState() {
		if (!this._indicatorTextEl) {
			return;
		}

		if (this.isRefreshing) {
			this.__setIndicatorText(this.refreshingText);
			return;
		}

		if (this.isPulling) {
			if (this.currentY > this.threshold) {
				this.__setIndicatorText(this.releaseText);
			} else {
				this.__setIndicatorText(this.indicatorText);
			}
			return;
		}

		this.__setIndicatorText(this.indicatorText);
	}

	__clearRefreshTimeout() {
		if (this.__refreshTimeoutId !== null) {
			clearTimeout(this.__refreshTimeoutId);
			this.__refreshTimeoutId = null;
		}
	}

	__clearAriaLiveResetTimeout() {
		if (this.__ariaLiveResetTimeoutId !== null) {
			clearTimeout(this.__ariaLiveResetTimeoutId);
			this.__ariaLiveResetTimeoutId = null;
		}
	}

	__upgradeProperty(prop) {
		if (Object.prototype.hasOwnProperty.call(this, prop)) {
			const value = this[prop];
			delete this[prop];
			this[prop] = value;
		}
	}
}
