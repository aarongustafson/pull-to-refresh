import { test, expect } from '@playwright/test';

test('manual completion preserves focus and ignores stale callbacks after reconnection', async ({
	page,
}) => {
	await page.route('**/completion.html', (route) =>
		route.fulfill({
			contentType: 'text/html',
			body: `<!doctype html><html lang="en"><title>Refresh completion</title>
				<pull-to-refresh refresh-timeout="0" style="height:300px">
					<button type="button">Refresh content</button><p>Keep existing content</p>
				</pull-to-refresh>
				<script type="module">
					import '/define.js';
					const component = document.querySelector('pull-to-refresh');
					window.completions = [];
					window.finished = 0;
					component.addEventListener('ptr:refresh', (event) => window.completions.push(event.detail.complete));
					component.addEventListener('ptr:refresh-complete', () => window.finished++);
					component.querySelector('button').addEventListener('click', () => component.triggerRefresh());
				</script></html>`,
		}),
	);
	await page.goto('/completion.html');
	const button = page.getByRole('button', { name: 'Refresh content' });
	await expect(page.locator('.ptr-indicator-text')).toHaveText(
		'↓ Pull to refresh',
	);
	await button.focus();
	await button.press('Enter');
	await expect(page.locator('.ptr-indicator-text')).toHaveText(
		'⏳ Refreshing...',
	);
	await expect(button).toBeFocused();
	await expect(page.locator('pull-to-refresh > p')).toHaveText(
		'Keep existing content',
	);
	const state = await page.evaluate(() => {
		const component = document.querySelector('pull-to-refresh');
		window.completions[0]();
		window.completions[0]();
		component.triggerRefresh();
		component.remove();
		document.body.append(component);
		component.triggerRefresh();
		window.completions[1]();
		return {
			refreshing: component.isRefreshing,
			finished: window.finished,
		};
	});
	expect(state).toEqual({ refreshing: true, finished: 1 });
	await expect(page.locator('.ptr-indicator-text')).toHaveText(
		'⏳ Refreshing...',
	);
	await page.evaluate(() => window.completions[2]());
	await expect(page.locator('.ptr-indicator-text')).toHaveText(
		'↓ Pull to refresh',
	);
});
