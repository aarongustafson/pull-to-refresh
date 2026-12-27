import { expect, test } from '@playwright/test';

test('Document mounts clean up pending work and keep repeated mounts isolated', async ({
	page,
}) => {
	await page.goto('/demo/basic.html');
	await expect(page.locator('.ptr-indicator')).toHaveCount(1);
	await page.clock.install();
	await page.evaluate(async () => {
		const { mount } = await import(
			new URL('/examples/basic-usage/behavior.js', location.href).href
		);
		const root = document.createElement('section');
		root.innerHTML =
			'<pull-to-refresh><p id="random">7</p><p id="status" role="status">Ready</p><form data-refresh><button type="submit">Refresh</button></form></pull-to-refresh>';
		document.body.append(root);
		window.exampleRoot = root;
		window.exampleCompletes = 0;
		const cleanup = mount(root);
		root.querySelector('pull-to-refresh').dispatchEvent(
			new CustomEvent('ptr:refresh', {
				detail: {
					complete: () => {
						window.exampleCompletes += 1;
					},
				},
			}),
		);
		cleanup();
		window.exampleCleanup = mount(document);
	});
	await page.clock.fastForward(1500);
	await expect(page.locator('section').last().locator('#random')).toHaveText(
		'7',
	);
	expect(await page.evaluate(() => window.exampleCompletes)).toBe(1);
	await expect(page.locator('body > main #status')).toHaveText('Ready');
	await page.evaluate(() => {
		window.exampleCleanup();
		window.exampleRoot.remove();
	});
});

test('the exact copied basic example registers and supports keyboard refresh', async ({
	page,
}) => {
	await page.goto('/demo/index.html');
	const source = (
		await page.locator('#basic-usage pre code').allTextContents()
	).join('\n');
	await page.route('**/demo/copied-example.html', (route) =>
		route.fulfill({
			contentType: 'text/html',
			body: `<!doctype html><html lang="en"><title>Copied basic example</title><body>${source}</body></html>`,
		}),
	);
	await page.goto('/demo/copied-example.html');
	await expect(page.locator('.ptr-indicator')).toHaveCount(1);
	await page.clock.install();
	await page.getByRole('button', { name: 'Refresh', exact: true }).focus();
	await page.keyboard.press('Enter');
	await expect(page.locator('#status')).toHaveText('Refreshing...');
	await page.clock.fastForward(1500);
	await expect(page.locator('#status')).toContainText('Complete');
	await expect(
		page.getByRole('button', { name: 'Refresh', exact: true }),
	).toBeFocused();
});
