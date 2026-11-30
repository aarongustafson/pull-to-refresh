import { test, expect } from '@playwright/test';

test('ptr events retain their payloads, ordering and noncancelable shadow-boundary delegation', async ({
	page,
}) => {
	await page.route('**/events.html', (route) =>
		route.fulfill({
			contentType: 'text/html',
			body: '<!doctype html><html lang="en"><title>Event contract</title><body><script type="module" src="/define.js"></script></body></html>',
		}),
	);
	await page.goto('/events.html');
	const events = await page.evaluate(async () => {
		await customElements.whenDefined('pull-to-refresh');
		const wrapper = document.createElement('div');
		const root = wrapper.attachShadow({ mode: 'open' });
		const component = document.createElement('pull-to-refresh');
		component.style.height = '300px';
		root.append(component);
		document.body.append(wrapper);
		const names = [
			'ptr:pull-start',
			'ptr:pull-move',
			'ptr:pull-end',
			'ptr:refresh',
			'ptr:refresh-complete',
		];
		const records = [];
		const listeners = new AbortController();
		for (const name of names) {
			document.addEventListener(
				name,
				(event) => {
					if (event.composedPath()[0] !== component) return;
					event.preventDefault();
					records.push({
						name: event.type,
						bubbles: event.bubbles,
						composed: event.composed,
						cancelable: event.cancelable,
						prevented: event.defaultPrevented,
						detail:
							name === 'ptr:refresh'
								? typeof event.detail.complete
								: event.detail,
						refreshing: component.isRefreshing,
						pulling: component.isPulling,
						text: component.shadowRoot.querySelector(
							'.ptr-indicator-text',
						).textContent,
					});
				},
				{ signal: listeners.signal },
			);
		}
		component.dispatchEvent(
			new PointerEvent('pointerdown', { clientY: 0 }),
		);
		component.dispatchEvent(
			new PointerEvent('pointermove', { clientY: 20 }),
		);
		component.dispatchEvent(
			new PointerEvent('pointermove', { clientY: 100 }),
		);
		component.dispatchEvent(new PointerEvent('pointerup'));
		component.completeRefresh();
		listeners.abort();
		wrapper.remove();
		return records;
	});
	expect(events.map((event) => event.name)).toEqual([
		'ptr:pull-start',
		'ptr:pull-move',
		'ptr:pull-move',
		'ptr:pull-end',
		'ptr:refresh',
		'ptr:refresh-complete',
	]);
	for (const event of events) {
		expect(event).toMatchObject({
			bubbles: true,
			composed: true,
			cancelable: false,
			prevented: false,
		});
	}
	expect(events[0]).toMatchObject({ detail: null, pulling: true });
	expect(events[1]).toMatchObject({
		detail: { distance: 20 },
		text: '↓ Pull to refresh',
	});
	expect(events[2]).toMatchObject({
		detail: { distance: 100 },
		text: '↻ Release to refresh',
	});
	expect(events[3]).toMatchObject({
		detail: null,
		pulling: false,
		refreshing: false,
	});
	expect(events[4]).toMatchObject({
		detail: 'function',
		refreshing: true,
		text: '⏳ Refreshing...',
	});
	expect(events[5]).toMatchObject({
		detail: null,
		refreshing: false,
		text: '↓ Pull to refresh',
	});
});

test('pointer cancellation restores the indicator and selection without refreshing or moving focus', async ({
	page,
}) => {
	await page.route('**/cancellation.html', (route) =>
		route.fulfill({
			contentType: 'text/html',
			body: `<!doctype html><html lang="en"><title>Pointer cancellation</title>
				<pull-to-refresh disable-selection style="height:300px;--ptr-transition-duration:0s">
					<button type="button">Refresh content</button><p>Keep existing content</p>
				</pull-to-refresh><script type="module" src="/define.js"></script></html>`,
		}),
	);
	await page.goto('/cancellation.html');
	await expect(page.locator('.ptr-indicator-text')).toHaveText(
		'↓ Pull to refresh',
	);
	const component = page.locator('pull-to-refresh');
	const button = page.getByRole('button', { name: 'Refresh content' });
	await button.focus();
	const result = await component.evaluate((element) => {
		const events = [];
		for (const name of [
			'ptr:pull-end',
			'ptr:refresh',
			'ptr:refresh-complete',
		]) {
			element.addEventListener(name, () => events.push(name));
		}
		element.dispatchEvent(
			new PointerEvent('pointerdown', {
				clientY: 0,
				pointerType: 'touch',
			}),
		);
		element.dispatchEvent(
			new PointerEvent('pointermove', {
				clientY: 120,
				pointerType: 'touch',
				cancelable: true,
			}),
		);
		const selectionDuringPull = getComputedStyle(
			element.querySelector('p'),
		).userSelect;
		element.dispatchEvent(
			new PointerEvent('pointercancel', { pointerType: 'touch' }),
		);
		element.dispatchEvent(
			new PointerEvent('pointerup', { pointerType: 'touch' }),
		);
		const indicator = element.shadowRoot.querySelector('.ptr-indicator');
		const hostRect = element.getBoundingClientRect();
		const rect = indicator.getBoundingClientRect();
		return {
			events,
			selectionDuringPull,
			selectionAfterCancel: getComputedStyle(element.querySelector('p'))
				.userSelect,
			pulling: element.hasAttribute('pulling'),
			refreshing: element.isRefreshing,
			active: indicator.classList.contains('active'),
			hiddenBottom: rect.bottom - hostRect.top,
		};
	});
	expect(result).toMatchObject({
		events: ['ptr:pull-end'],
		selectionDuringPull: 'none',
		pulling: false,
		refreshing: false,
		active: false,
	});
	expect(result.selectionAfterCancel).not.toBe('none');
	expect(result.hiddenBottom).toBeCloseTo(0);
	await expect(button).toBeFocused();
	await expect(page.locator('.ptr-indicator-text')).toHaveText(
		'↓ Pull to refresh',
	);
	await expect(component.locator('p')).toHaveText('Keep existing content');
	const recovery = await component.evaluate((element) => {
		let refreshes = 0;
		let completions = 0;
		element.addEventListener('ptr:refresh', () => refreshes++);
		element.addEventListener('ptr:refresh-complete', () => completions++);
		element.dispatchEvent(new PointerEvent('pointerdown', { clientY: 0 }));
		element.dispatchEvent(
			new PointerEvent('pointermove', { clientY: 120 }),
		);
		element.dispatchEvent(new PointerEvent('pointerup'));
		element.dispatchEvent(new PointerEvent('pointercancel'));
		const refreshing = element.isRefreshing;
		element.completeRefresh();
		return { refreshes, completions, refreshing };
	});
	expect(recovery).toEqual({
		refreshes: 1,
		completions: 1,
		refreshing: true,
	});
	await expect(button).toBeFocused();
});
