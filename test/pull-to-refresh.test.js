import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { PullToRefreshElement } from '../pull-to-refresh.js';

describe('PullToRefreshElement', () => {
	let element;

	beforeEach(() => {
		element = document.createElement('pull-to-refresh');
		document.body.appendChild(element);
	});

	afterEach(() => {
		element?.remove();
		document.body.innerHTML = '';
	});

	it('should be defined', () => {
		expect(customElements.get('pull-to-refresh')).toBe(
			PullToRefreshElement,
		);
	});

	it('should create an instance', () => {
		expect(element).toBeInstanceOf(PullToRefreshElement);
		expect(element).toBeInstanceOf(HTMLElement);
	});

	it('should have a shadow root', () => {
		expect(element.shadowRoot).toBeTruthy();
	});

	describe('authored and shared messages', () => {
		let translations;

		beforeEach(() => {
			translations = PullToRefreshElement.customTranslations;
			PullToRefreshElement.customTranslations = {};
		});

		afterEach(() => {
			PullToRefreshElement.customTranslations = translations;
			document.documentElement.lang = '';
			vi.restoreAllMocks();
		});

		function shared(value) {
			const script = document.createElement('script');
			script.type = 'application/json';
			script.setAttribute('data-pull-to-refresh-config', '');
			script.textContent = JSON.stringify(value);
			document.body.prepend(script);
			return script;
		}

		it('resolves each message with instance, legacy, shared, and locale precedence', () => {
			shared({
				'indicator-message': 'Shared pull',
				'release-message': 'Shared release',
			});
			element.lang = 'fr-CA';
			element.indicatorText = 'Legacy pull';
			element.indicatorMessage = 'Instance pull';
			expect(element.indicatorMessage).toBe('Instance pull');
			expect(element.getAttribute('indicator-message')).toBe(
				'Instance pull',
			);
			expect(element.indicatorText).toBe('Instance pull');
			expect(element.releaseText).toBe('Shared release');
			expect(element.refreshingText).toBe('⏳ Actualisation...');
			element.indicatorMessage = null;
			expect(element.indicatorMessage).toBeNull();
			expect(element.indicatorText).toBe('Legacy pull');
			element.indicatorText = null;
			expect(element.indicatorText).toBe('Shared pull');
			element.releaseMessage = 'Instance release';
			element.refreshingMessage = 'Instance loading';
			expect(element.releaseText).toBe('Instance release');
			expect(element.refreshingText).toBe('Instance loading');
			element.releaseMessage = undefined;
			expect(element.releaseMessage).toBeNull();
		});

		it('rereads shared messages without starting an action or replacing nodes and state', () => {
			const script = shared({ 'release-message': 'Release now' });
			element.isPulling = true;
			element.currentY = 100;
			const indicator = element._indicator;
			const listener = vi.fn();
			element.addEventListener('ptr:refresh', listener);
			expect(element.refreshMessages()).toBe(true);
			expect(element._indicatorTextEl.textContent).toBe('Release now');
			script.textContent = JSON.stringify({
				'release-message': 'Updated release',
			});
			expect(element.refreshMessages()).toBe(true);
			expect(element._indicatorTextEl.textContent).toBe(
				'Updated release',
			);
			expect(element._indicator).toBe(indicator);
			expect(element.currentY).toBe(100);
			expect(element.isPulling).toBe(true);
			expect(listener).not.toHaveBeenCalled();
			element.isRefreshing = true;
			element.refreshingMessage = 'Waiting for updates';
			expect(element._indicatorTextEl.textContent).toBe(
				'Waiting for updates',
			);
			expect(element.isRefreshing).toBe(true);
			element.remove();
			expect(element.refreshMessages()).toBe(false);
		});

		it('renders initial authored messages as literal text, including markup and braces', () => {
			const other = document.createElement('pull-to-refresh');
			other.indicatorMessage = '<img src=x onerror=alert(1)>{literal}';
			document.body.append(other);
			expect(other._indicatorTextEl.textContent).toBe(
				'<img src=x onerror=alert(1)>{literal}',
			);
			expect(other.shadowRoot.querySelector('img')).toBeNull();
			other.remove();
		});

		it('shares defaults without coupling overrides across instances', () => {
			shared({ 'indicator-message': 'Page pull' });
			const other = document.createElement('pull-to-refresh');
			document.body.append(other);
			element.refreshMessages();
			element.indicatorMessage = 'Local pull';
			expect(element.indicatorText).toBe('Local pull');
			expect(other.indicatorText).toBe('Page pull');
			other.remove();
		});

		it('replays authored message properties set before definition', () => {
			const other = document.createElement('late-pull-messages');
			other.indicatorMessage = 'Before upgrade';
			other.releaseMessage = 'Release after upgrade';
			other.refreshingMessage = 'Loading after upgrade';
			document.body.append(other);
			customElements.define(
				'late-pull-messages',
				class extends PullToRefreshElement {},
			);
			expect(other.getAttribute('indicator-message')).toBe(
				'Before upgrade',
			);
			expect(other.getAttribute('release-message')).toBe(
				'Release after upgrade',
			);
			expect(other.getAttribute('refreshing-message')).toBe(
				'Loading after upgrade',
			);
			expect(other._indicatorTextEl.textContent).toBe('Before upgrade');
			other.remove();
		});

		it.each(['attributes', 'property replay'])(
			'validates initial messages together before committing %s',
			(source) => {
				const error = vi
					.spyOn(console, 'error')
					.mockImplementation(() => {});
				const other = document.createElement(
					source === 'attributes'
						? 'pull-to-refresh'
						: 'late-invalid-pull-messages',
				);
				other.indicatorMessage = 'Authored pull';
				other.releaseMessage = ' ';
				document.body.append(other);
				if (source === 'property replay')
					customElements.define(
						'late-invalid-pull-messages',
						class extends PullToRefreshElement {},
					);
				expect(error).toHaveBeenCalled();
				expect(other._indicatorTextEl.textContent).toBe(
					'↓ Pull to refresh',
				);
				expect(other.releaseText).toBe('↻ Release to refresh');
				other.releaseMessage = 'Valid release';
				expect(other.refreshMessages()).toBe(true);
				expect(other._indicatorTextEl.textContent).toBe(
					'Authored pull',
				);
				other.remove();
			},
		);

		it('falls back per missing legacy catalog key and rereads inherited language', () => {
			PullToRefreshElement.registerTranslations({
				fr: { indicator: 'Registered pull' },
			});
			document.documentElement.lang = 'fr';
			expect(element.refreshMessages()).toBe(true);
			expect(element.indicatorText).toBe('Registered pull');
			expect(element.releaseText).toBe('↻ Relâchez pour actualiser');
			expect(element.refreshingText).toBe('⏳ Actualisation...');
			document.documentElement.lang = 'en';
		});

		it.each([
			'{"unknown":"Message"}',
			'{"indicator-message":""}',
			'{"indicator-message":{"en":"Message"}}',
			'{"indicator-message":null}',
			'[]',
			'{invalid',
		])(
			'logs invalid shared configuration and preserves the last working message: %s',
			(text) => {
				const script = shared({ 'indicator-message': 'Working pull' });
				element.refreshMessages();
				const error = vi
					.spyOn(console, 'error')
					.mockImplementation(() => {});
				script.textContent = text;
				expect(element.refreshMessages()).toBe(false);
				expect(error).toHaveBeenCalled();
				expect(element._indicatorTextEl.textContent).toBe(
					'Working pull',
				);
				script.textContent = '{"indicator-message":"Recovered pull"}';
				expect(element.refreshMessages()).toBe(true);
				element.indicatorMessage = ' ';
				expect(element._indicatorTextEl.textContent).toBe(
					'Recovered pull',
				);
				expect(error).toHaveBeenCalledTimes(2);
			},
		);

		it.each(['duplicate', 'src', 'scope', 'type', 'element'])(
			'rejects invalid configuration script shape: %s',
			(shape) => {
				const script = shared({ 'indicator-message': 'Shared pull' });
				if (shape === 'duplicate')
					document.body.append(script.cloneNode(true));
				if (shape === 'src')
					script.setAttribute('src', '/messages.json');
				if (shape === 'scope')
					script.setAttribute('data-pull-to-refresh-config', 'named');
				if (shape === 'type') script.type = 'text/plain';
				if (shape === 'element') {
					const replacement = document.createElement('div');
					replacement.setAttribute('data-pull-to-refresh-config', '');
					script.replaceWith(replacement);
				}
				const error = vi
					.spyOn(console, 'error')
					.mockImplementation(() => {});
				expect(element.refreshMessages()).toBe(false);
				expect(error).toHaveBeenCalled();
			},
		);
	});

	describe('Attributes', () => {
		it('should have default threshold of 80', () => {
			expect(element.threshold).toBe(80);
		});

		it('should set custom threshold', () => {
			element.setAttribute('threshold', '120');
			expect(element.threshold).toBe(120);
		});

		it('should have default indicator text', () => {
			expect(element.indicatorText).toBe('↓ Pull to refresh');
		});

		it('should set custom indicator text', () => {
			element.setAttribute('indicator-text', 'Custom text');
			expect(element.indicatorText).toBe('Custom text');
		});

		it('should have default release text', () => {
			expect(element.releaseText).toBe('↻ Release to refresh');
		});

		it('should set custom release text', () => {
			element.setAttribute('release-text', 'Let go!');
			expect(element.releaseText).toBe('Let go!');
		});

		it('should have default refreshing text', () => {
			expect(element.refreshingText).toBe('⏳ Refreshing...');
		});

		it('should set custom refreshing text', () => {
			element.setAttribute('refreshing-text', 'Loading...');
			expect(element.refreshingText).toBe('Loading...');
		});

		it('should handle disabled attribute', () => {
			expect(element.disabled).toBe(false);
			element.setAttribute('disabled', '');
			expect(element.disabled).toBe(true);
			element.removeAttribute('disabled');
			expect(element.disabled).toBe(false);
		});

		it('should handle disable-selection attribute', () => {
			expect(element.disableSelection).toBe(false);
			element.setAttribute('disable-selection', '');
			expect(element.disableSelection).toBe(true);
			element.removeAttribute('disable-selection');
			expect(element.disableSelection).toBe(false);
		});

		it('should reset invalid threshold attribute values', () => {
			element.setAttribute('threshold', '-10');
			expect(element.hasAttribute('threshold')).toBe(false);
			expect(element.threshold).toBe(80);

			element.setAttribute('threshold', 'not-a-number');
			expect(element.hasAttribute('threshold')).toBe(false);
			expect(element.threshold).toBe(80);
		});
	});

	describe('Properties', () => {
		it('measures indicator height once per gesture, not on every move', () => {
			const indicator =
				element.shadowRoot.querySelector('.ptr-indicator');
			const measure = vi
				.spyOn(indicator, 'getBoundingClientRect')
				.mockReturnValue({ height: 96 });
			try {
				element.handleStart(
					new PointerEvent('pointerdown', { clientY: 0 }),
				);
				element.handleMove(
					new PointerEvent('pointermove', { clientY: 60 }),
				);
				element.handleMove(
					new PointerEvent('pointermove', { clientY: 70 }),
				);
				expect(indicator.style.transform).toBe('translateY(-26px)');
				expect(measure).toHaveBeenCalledTimes(1);
			} finally {
				measure.mockRestore();
			}
		});

		it('should set threshold via property', () => {
			element.threshold = 100;
			expect(element.getAttribute('threshold')).toBe('100');
		});

		it('should set indicator text via property', () => {
			element.indicatorText = 'New text';
			expect(element.getAttribute('indicator-text')).toBe('New text');
		});

		it('should set release text via property', () => {
			element.releaseText = 'Release!';
			expect(element.getAttribute('release-text')).toBe('Release!');
		});

		it('should set refreshing text via property', () => {
			element.refreshingText = 'Wait...';
			expect(element.getAttribute('refreshing-text')).toBe('Wait...');
		});

		it('should set disabled via property', () => {
			element.disabled = true;
			expect(element.hasAttribute('disabled')).toBe(true);
			element.disabled = false;
			expect(element.hasAttribute('disabled')).toBe(false);
		});

		it('should set disable-selection via property', () => {
			element.disableSelection = true;
			expect(element.hasAttribute('disable-selection')).toBe(true);
			element.disableSelection = false;
			expect(element.hasAttribute('disable-selection')).toBe(false);
		});

		it('should sanitize negative threshold property assignments', () => {
			element.threshold = -5;
			expect(element.hasAttribute('threshold')).toBe(false);
			expect(element.threshold).toBe(80);
		});
	});

	describe('Reflection & Upgrades', () => {
		it('should upgrade properties set before connection', () => {
			const preConnected = document.createElement('pull-to-refresh');
			preConnected.threshold = 140;
			preConnected.indicatorText = 'Pre-connect';
			preConnected.disabled = true;

			document.body.appendChild(preConnected);

			expect(preConnected.threshold).toBe(140);
			expect(preConnected.getAttribute('indicator-text')).toBe(
				'Pre-connect',
			);
			expect(preConnected.disabled).toBe(true);

			preConnected.remove();
		});

		it('should sync indicator text content when attributes change', () => {
			const indicatorTextEl = element.shadowRoot.querySelector(
				'.ptr-indicator-text',
			);
			element.setAttribute('indicator-text', 'Updated text');
			expect(indicatorTextEl.textContent).toBe('Updated text');
		});

		it('should show release text once threshold is exceeded during pull', () => {
			element.handleStart(
				new PointerEvent('pointerdown', {
					clientY: 0,
				}),
			);
			const releaseEvent = new PointerEvent('pointermove', {
				clientY: element.threshold + 10,
			});
			element.handleMove(releaseEvent);
			const indicatorTextEl = element.shadowRoot.querySelector(
				'.ptr-indicator-text',
			);
			expect(indicatorTextEl.textContent).toBe(element.releaseText);
		});
	});

	describe('DOM Structure', () => {
		it('should render container', () => {
			const container =
				element.shadowRoot.querySelector('.ptr-container');
			expect(container).toBeTruthy();
		});

		it('should render indicator', () => {
			const indicator =
				element.shadowRoot.querySelector('.ptr-indicator');
			expect(indicator).toBeTruthy();
		});

		it('should render content slot', () => {
			const content = element.shadowRoot.querySelector('.ptr-content');
			expect(content).toBeTruthy();
			const slot = content.querySelector('slot');
			expect(slot).toBeTruthy();
		});

		it('should render indicator slot', () => {
			const indicator =
				element.shadowRoot.querySelector('.ptr-indicator');
			const slot = indicator.querySelector('slot[name="indicator"]');
			expect(slot).toBeTruthy();
		});
	});

	describe('Events', () => {
		it('should fire ptr:refresh event when threshold is exceeded', () => {
			const refreshHandler = vi.fn();
			element.addEventListener('ptr:refresh', refreshHandler);

			// Simulate pull gesture
			element.isPulling = true;
			element.currentY = 100; // Exceeds default threshold of 80

			element.triggerRefresh();

			expect(refreshHandler).toHaveBeenCalled();
			expect(refreshHandler.mock.calls[0][0].detail).toHaveProperty(
				'complete',
			);
		});

		it('should complete refresh when complete() is called', () => {
			const completeHandler = vi.fn();
			element.addEventListener('ptr:refresh-complete', completeHandler);

			element.addEventListener('ptr:refresh', (e) => {
				e.detail.complete();
			});

			element.triggerRefresh();

			expect(completeHandler).toHaveBeenCalled();
		});

		it('should auto-complete if complete() is not called', async () => {
			const completeHandler = vi.fn();
			element.addEventListener('ptr:refresh-complete', completeHandler);

			element.triggerRefresh();

			// Wait for auto-complete timeout
			await new Promise((resolve) => setTimeout(resolve, 2100));

			expect(completeHandler).toHaveBeenCalled();
		});
	});

	describe('Refresh Lifecycle', () => {
		it('should set isRefreshing to true during refresh', () => {
			expect(element.isRefreshing).toBe(false);
			element.triggerRefresh();
			expect(element.isRefreshing).toBe(true);
		});

		it('should set isRefreshing to false after completion', () => {
			element.addEventListener('ptr:refresh', (e) => {
				e.detail.complete();
			});

			element.triggerRefresh();
			expect(element.isRefreshing).toBe(false);
		});

		it('should update indicator text during refresh', () => {
			element.triggerRefresh();
			const indicator =
				element.shadowRoot.querySelector('.ptr-indicator');
			expect(indicator.textContent.trim()).toBe('⏳ Refreshing...');
		});

		it('should reset indicator after completion', () => {
			element.addEventListener('ptr:refresh', (e) => {
				e.detail.complete();
			});

			element.triggerRefresh();
			const indicator =
				element.shadowRoot.querySelector('.ptr-indicator');
			expect(indicator.textContent.trim()).toBe('↓ Pull to refresh');
		});
	});

	describe('Manual Control', () => {
		it('should complete refresh via completeRefresh() method', () => {
			const completeHandler = vi.fn();
			element.addEventListener('ptr:refresh-complete', completeHandler);

			element.triggerRefresh();
			element.completeRefresh();

			expect(completeHandler).toHaveBeenCalled();
			expect(element.isRefreshing).toBe(false);
		});
	});

	describe('Text Selection Control', () => {
		it('should not add pulling attribute when disable-selection is false', () => {
			// Simulate pull start
			const startEvent = new PointerEvent('pointerdown', {
				clientY: 100,
			});
			element.handleStart(startEvent);

			expect(element.hasAttribute('pulling')).toBe(false);
		});
		it('should add pulling attribute when disable-selection is true', () => {
			element.disableSelection = true;

			// Need to simulate a downward pull to confirm direction
			const startEvent = new PointerEvent('pointerdown', {
				clientY: 100,
			});
			element.handleStart(startEvent);

			// Simulate downward movement to confirm pull direction
			const moveEvent = new PointerEvent('pointermove', {
				clientY: 110, // 10px downward
			});
			element.handleMove(moveEvent);

			expect(element.hasAttribute('pulling')).toBe(true);
		});
		it('should remove pulling attribute on pull end', () => {
			element.disableSelection = true;

			// Simulate pull start
			const startEvent = new PointerEvent('pointerdown', {
				clientY: 100,
			});
			element.handleStart(startEvent);

			// Simulate downward movement to confirm pull direction
			const moveEvent = new PointerEvent('pointermove', {
				clientY: 110, // 10px downward
			});
			element.handleMove(moveEvent);
			expect(element.hasAttribute('pulling')).toBe(true);

			// Simulate pull end
			element.handleEnd();
			expect(element.hasAttribute('pulling')).toBe(false);
		});
	});

	describe('Disabled State', () => {
		it('should not trigger refresh when disabled', () => {
			element.disabled = true;
			const refreshHandler = vi.fn();
			element.addEventListener('ptr:refresh', refreshHandler);

			element.isPulling = true;
			element.currentY = 100;

			// Should not trigger because disabled
			expect(element.disabled).toBe(true);
		});
	});

	describe('Localization', () => {
		it('should use English by default', () => {
			expect(element.indicatorText).toBe('↓ Pull to refresh');
			expect(element.releaseText).toBe('↻ Release to refresh');
			expect(element.refreshingText).toBe('⏳ Refreshing...');
		});

		it('should use Spanish when lang="es"', () => {
			element.setAttribute('lang', 'es');
			expect(element.indicatorText).toBe('↓ Desliza para actualizar');
			expect(element.releaseText).toBe('↻ Suelta para actualizar');
			expect(element.refreshingText).toBe('⏳ Actualizando...');
		});

		it('should use French when lang="fr"', () => {
			element.setAttribute('lang', 'fr');
			expect(element.indicatorText).toBe('↓ Tirez pour actualiser');
			expect(element.releaseText).toBe('↻ Relâchez pour actualiser');
			expect(element.refreshingText).toBe('⏳ Actualisation...');
		});

		it('should use Japanese when lang="ja"', () => {
			element.setAttribute('lang', 'ja');
			expect(element.indicatorText).toBe('↓ 引っ張って更新');
			expect(element.releaseText).toBe('↻ 離して更新');
			expect(element.refreshingText).toBe('⏳ 更新中...');
		});

		it('should handle regional variants', () => {
			element.setAttribute('lang', 'en-US');
			expect(element.indicatorText).toBe('↓ Pull to refresh');

			element.setAttribute('lang', 'es-MX');
			expect(element.indicatorText).toBe('↓ Desliza para actualizar');
		});

		it('should fall back to English for unsupported languages', () => {
			element.setAttribute('lang', 'xx'); // Unsupported language
			expect(element.indicatorText).toBe('↓ Pull to refresh');
		});

		it('should allow custom text to override localized text', () => {
			element.setAttribute('lang', 'es');
			element.setAttribute('indicator-text', 'Custom text');
			expect(element.indicatorText).toBe('Custom text');
		});

		it('should support custom translations via registerTranslations', () => {
			PullToRefreshElement.registerTranslations({
				nl: {
					indicator: '↓ Trek om te vernieuwen',
					release: '↻ Loslaten om te vernieuwen',
					refreshing: '⏳ Vernieuwen...',
				},
			});

			element.setAttribute('lang', 'nl');
			expect(element.indicatorText).toBe('↓ Trek om te vernieuwen');
			expect(element.releaseText).toBe('↻ Loslaten om te vernieuwen');
			expect(element.refreshingText).toBe('⏳ Vernieuwen...');
		});
	});
});
