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
