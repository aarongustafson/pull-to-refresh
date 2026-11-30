import { test, expect } from '@playwright/test';

test('indicator geometry follows custom heights and font scaling between gestures', async ({
	page,
}) => {
	await page.route('**/indicator.html', (route) =>
		route.fulfill({
			contentType: 'text/html',
			body: `<!doctype html><html lang="en"><title>Indicator geometry</title>
				<style>html { font-size: 16px; } pull-to-refresh {
					height: 300px; --ptr-indicator-height: 6rem; --ptr-transition-duration: 0s;
				}</style><pull-to-refresh threshold="400"><button>Refresh</button></pull-to-refresh>
				<script type="module" src="/define.js"></script></html>`,
		}),
	);
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/indicator.html');
	const component = page.locator('pull-to-refresh');
	await expect(page.locator('.ptr-indicator')).toBeAttached();
	for (const fontSize of [16, 32]) {
		await page.evaluate((size) => {
			document.documentElement.style.fontSize = `${size}px`;
		}, fontSize);
		const resting = await component.evaluate((element) => {
			const indicator =
				element.shadowRoot.querySelector('.ptr-indicator');
			const host = element.getBoundingClientRect();
			const rect = indicator.getBoundingClientRect();
			return {
				height: rect.height,
				exposedHeight: element.indicatorHeight,
				bottom: rect.bottom - host.top,
			};
		});

		expect(resting.height).toBe(fontSize * 6);
		expect(resting.exposedHeight).toBeCloseTo(resting.height);
		expect(resting.bottom).toBeCloseTo(0);
		const gesture = await component.evaluate((element) => {
			const indicator =
				element.shadowRoot.querySelector('.ptr-indicator');
			const before = indicator.getBoundingClientRect();
			element.dispatchEvent(
				new PointerEvent('pointerdown', { clientY: 0 }),
			);
			element.dispatchEvent(
				new PointerEvent('pointermove', {
					clientY: 60,
					cancelable: true,
				}),
			);
			const moved = indicator.getBoundingClientRect();
			element.dispatchEvent(new PointerEvent('pointerup'));
			const reset = indicator.getBoundingClientRect();
			return {
				movement: moved.top - before.top,
				reset: reset.top - before.top,
			};
		});
		expect(gesture.movement).toBeCloseTo(60);
		expect(gesture.reset).toBeCloseTo(0);
	}
});

test('scaled ancestors do not turn a downward pull into upward indicator movement', async ({
	page,
}) => {
	await page.route('**/scaled-indicator.html', (route) =>
		route.fulfill({
			contentType: 'text/html',
			body: `<!doctype html><html lang="en"><title>Scaled indicator</title>
				<div style="transform:scale(2);transform-origin:top left">
					<pull-to-refresh style="height:300px;--ptr-indicator-height:50px;--ptr-transition-duration:0s">
						<button>Refresh</button>
					</pull-to-refresh>
				</div><script type="module" src="/define.js"></script></html>`,
		}),
	);
	await page.goto('/scaled-indicator.html');
	await expect(page.locator('.ptr-indicator')).toBeAttached();
	const geometry = await page
		.locator('pull-to-refresh')
		.evaluate((element) => {
			const indicator =
				element.shadowRoot.querySelector('.ptr-indicator');
			const before = indicator.getBoundingClientRect();
			element.dispatchEvent(
				new PointerEvent('pointerdown', { clientY: 0 }),
			);
			element.dispatchEvent(
				new PointerEvent('pointermove', { clientY: 10 }),
			);
			const moved = indicator.getBoundingClientRect();
			element.dispatchEvent(new PointerEvent('pointerup'));
			const reset = indicator.getBoundingClientRect();
			return {
				rendered: element.indicatorHeight,
				localHeight: indicator.offsetHeight,
				movement: moved.top - before.top,
				reset: reset.top - before.top,
			};
		});
	expect(geometry).toEqual({
		rendered: 100,
		localHeight: 50,
		movement: 20,
		reset: 0,
	});
});
