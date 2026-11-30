import { it, expect } from 'vitest';
import '../define.js';

it('reports component refreshing state through gesture, command, completion and disconnect', () => {
	const element = document.createElement('pull-to-refresh');
	expect(element.isRefreshing).toBe(false);
	element.refreshTimeout = 0;
	document.body.append(element);
	try {
		element.handleStart(new PointerEvent('pointerdown', { clientY: 0 }));
		element.handleMove(new PointerEvent('pointermove', { clientY: 100 }));
		expect(element.isRefreshing).toBe(false);
		let callback;
		element.addEventListener('ptr:refresh', (event) => {
			expect(element.isRefreshing).toBe(true);
			callback = event.detail.complete;
		});
		element.handleEnd();
		expect(element.isRefreshing).toBe(true);
		callback();
		expect(element.isRefreshing).toBe(false);
		element.triggerRefresh();
		expect(element.isRefreshing).toBe(true);
		element.completeRefresh();
		expect(element.isRefreshing).toBe(false);
		element.triggerRefresh();
		element.remove();
		expect(element.isRefreshing).toBe(false);
		document.body.append(element);
		expect(element.isRefreshing).toBe(false);
	} finally {
		element.remove();
	}
});
