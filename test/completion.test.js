import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
import '../define.js';

describe('refresh completion ownership', () => {
	let element;
	let callbacks;
	let completed;

	beforeEach(() => {
		vi.useFakeTimers();
		element = document.createElement('pull-to-refresh');
		document.body.append(element);
		callbacks = [];
		completed = vi.fn();
		element.addEventListener('ptr:refresh', (event) => {
			callbacks.push(event.detail.complete);
		});
		element.addEventListener('ptr:refresh-complete', completed);
	});

	afterEach(() => {
		element.remove();
		vi.useRealTimers();
		vi.restoreAllMocks();
	});

	it('supports slow explicit completion and makes completion idempotent', () => {
		element.refreshTimeout = 0;
		element.triggerRefresh();
		vi.advanceTimersByTime(10000);
		expect(element.isRefreshing).toBe(true);
		expect(completed).not.toHaveBeenCalled();
		callbacks[0]();
		callbacks[0]();
		element.completeRefresh();
		expect(element.isRefreshing).toBe(false);
		expect(completed).toHaveBeenCalledTimes(1);
	});

	it('does not let an old callback complete a newer action', () => {
		element.triggerRefresh();
		vi.advanceTimersByTime(2000);
		expect(completed).toHaveBeenCalledTimes(1);
		element.triggerRefresh();
		callbacks[0]();
		expect(element.isRefreshing).toBe(true);
		expect(completed).toHaveBeenCalledTimes(1);
		callbacks[1]();
		expect(completed).toHaveBeenCalledTimes(2);
	});

	it('does not schedule an old timer after synchronous completion starts a new action', () => {
		element.refreshTimeout = 10;
		element.addEventListener('ptr:refresh', (event) => {
			if (callbacks.length === 1) {
				event.detail.complete();
				element.refreshTimeout = 100;
				element.triggerRefresh();
			}
		});
		element.triggerRefresh();
		vi.advanceTimersByTime(10);
		expect(element.isRefreshing).toBe(true);
		expect(completed).toHaveBeenCalledTimes(1);
		vi.advanceTimersByTime(90);
		expect(element.isRefreshing).toBe(false);
		expect(completed).toHaveBeenCalledTimes(2);
		expect(vi.getTimerCount()).toBe(1);
		vi.runOnlyPendingTimers();
		expect(vi.getTimerCount()).toBe(0);
	});

	it('captures timeout configuration per action, including changes inside listeners', () => {
		element.refreshTimeout = 100;
		element.addEventListener('ptr:refresh', () => {
			element.refreshTimeout = 0;
		});
		element.triggerRefresh();
		vi.advanceTimersByTime(100);
		expect(completed).toHaveBeenCalledTimes(1);
		element.triggerRefresh();
		vi.advanceTimersByTime(10000);
		expect(element.isRefreshing).toBe(true);
	});

	it('cancels interaction state and callbacks on disconnect without a completion event', () => {
		element.disableSelection = true;
		element.handleStart(new PointerEvent('pointerdown', { clientY: 0 }));
		element.handleMove(new PointerEvent('pointermove', { clientY: 100 }));
		element.handleEnd();
		element.remove();
		expect(element.isRefreshing).toBe(false);
		expect(element.isPulling).toBe(false);
		expect(element.currentY).toBe(0);
		expect(element.hasAttribute('pulling')).toBe(false);
		expect(vi.getTimerCount()).toBe(0);
		element.triggerRefresh();
		expect(callbacks).toHaveLength(1);
		document.body.append(element);
		element.triggerRefresh();
		callbacks[0]();
		expect(element.isRefreshing).toBe(true);
		expect(completed).not.toHaveBeenCalled();
		vi.advanceTimersByTime(2000);
		expect(completed).toHaveBeenCalledTimes(1);
	});

	it.each(['ptr:pull-start', 'ptr:pull-end'])(
		'does not resume canceled gesture work after removal during %s',
		(name) => {
			element.addEventListener(name, () => element.remove(), {
				once: true,
			});
			element.handleStart(
				new PointerEvent('pointerdown', { clientY: 0 }),
			);
			element.handleMove(
				new PointerEvent('pointermove', { clientY: 100 }),
			);
			if (element.isConnected) element.handleEnd();
			expect(element.isConnected).toBe(false);
			expect(element.currentY).toBe(0);
			expect(vi.getTimerCount()).toBe(0);
			document.body.append(element);
			element.handleStart(
				new PointerEvent('pointerdown', { clientY: 0 }),
			);
			element.handleEnd();
			expect(callbacks).toHaveLength(0);
			expect(completed).not.toHaveBeenCalled();
		},
	);

	it.each([0, 40, 120])(
		'cancels a pull at %i pixels without refreshing and accepts the next release',
		(distance) => {
			const ended = vi.fn();
			element.addEventListener('ptr:pull-end', ended);
			element.disableSelection = true;
			element.dispatchEvent(
				new PointerEvent('pointerdown', { clientY: 0 }),
			);
			element.dispatchEvent(
				new PointerEvent('pointermove', { clientY: distance }),
			);
			element.dispatchEvent(new PointerEvent('pointercancel'));
			element.dispatchEvent(new PointerEvent('pointercancel'));
			element.dispatchEvent(new PointerEvent('pointerup'));
			expect(callbacks).toHaveLength(0);
			expect(ended).toHaveBeenCalledTimes(1);
			expect(element.isPulling).toBe(false);
			expect(element.isPullingConfirmed).toBe(false);
			expect(element.isRefreshing).toBe(false);
			expect(element.currentY).toBe(0);
			expect(element.hasAttribute('pulling')).toBe(false);
			const indicator =
				element.shadowRoot.querySelector('.ptr-indicator');
			expect(indicator.style.transform).toBe('translateY(-100%)');
			expect(indicator.classList.contains('active')).toBe(false);
			expect(indicator.textContent.trim()).toBe(element.indicatorText);
			vi.advanceTimersByTime(2500);
			expect(callbacks).toHaveLength(0);
			expect(completed).not.toHaveBeenCalled();
			element.dispatchEvent(
				new PointerEvent('pointerdown', { clientY: 0 }),
			);
			element.dispatchEvent(
				new PointerEvent('pointermove', { clientY: 120 }),
			);
			element.dispatchEvent(new PointerEvent('pointerup'));
			expect(callbacks).toHaveLength(1);
			expect(element.isRefreshing).toBe(true);
			callbacks[0]();
			expect(completed).toHaveBeenCalledTimes(1);
		},
	);

	it('validates timeout configuration and replays pre-definition properties', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		element.refreshTimeout = 25;
		expect(element.getAttribute('refresh-timeout')).toBe('25');
		for (const value of [-1, 0.5, Infinity, NaN, 2147483648]) {
			expect(() => {
				element.refreshTimeout = value;
			}).toThrow(RangeError);
			expect(element.refreshTimeout).toBe(25);
		}
		for (const value of [
			'',
			' ',
			'-1',
			'1.5',
			'Infinity',
			'2147483648',
			'bad',
		]) {
			element.setAttribute('refresh-timeout', value);
			expect(element.hasAttribute('refresh-timeout')).toBe(false);
			expect(element.refreshTimeout).toBe(2000);
		}
		expect(error).toHaveBeenCalledTimes(7);
		element.refreshTimeout = 0;
		expect(element.refreshTimeout).toBe(0);
		element.refreshTimeout = null;
		expect(element.refreshTimeout).toBe(2000);
		const late = document.createElement('late-completion-config');
		late.refreshTimeout = 0;
		document.body.append(late);
		customElements.define(
			'late-completion-config',
			class extends customElements.get('pull-to-refresh') {},
		);
		expect(Object.hasOwn(late, 'refreshTimeout')).toBe(false);
		expect(late.getAttribute('refresh-timeout')).toBe('0');
		late.remove();
	});
});
