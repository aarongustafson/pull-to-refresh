import { test, expect } from '@playwright/test';

async function open(page) {
	await page.route('**/messages.html', (route) =>
		route.fulfill({
			contentType: 'text/html',
			body: `<!doctype html><html lang="fr"><title>Authored messages</title><body>
				<script type="application/json" data-pull-to-refresh-config>{"indicator-message":"Page pull","release-message":"Page release"}</script>
				<pull-to-refresh style="height:300px"><button type="button">Refresh content</button><p>Existing content</p></pull-to-refresh>
				<script type="module" src="/define.js"></script>
			</body></html>`,
		}),
	);
	await page.goto('/messages.html');
	await expect(page.locator('.ptr-indicator-text')).toHaveText('Page pull');
}

test('message updates preserve native focus, live content, and refreshing state', async ({
	page,
}) => {
	await open(page);
	const button = page.getByRole('button', { name: 'Refresh content' });
	await button.focus();
	const result = await page.locator('pull-to-refresh').evaluate((element) => {
		const indicator = element.shadowRoot.querySelector('.ptr-indicator');
		const button = element.querySelector('button');
		let actions = 0;
		element.addEventListener('ptr:refresh', () => actions++);
		element.triggerRefresh();
		element.refreshingMessage = 'Chargement <img src=x> {literal}';
		const updated = element.refreshMessages();
		return {
			updated,
			actions,
			refreshing: element.isRefreshing,
			sameIndicator:
				indicator ===
				element.shadowRoot.querySelector('.ptr-indicator'),
			sameButton: button === element.querySelector('button'),
			message: element.shadowRoot.querySelector('.ptr-indicator-text')
				.textContent,
			markup: element.shadowRoot.querySelectorAll('img').length,
		};
	});
	expect(result).toEqual({
		updated: true,
		actions: 1,
		refreshing: true,
		sameIndicator: true,
		sameButton: true,
		message: 'Chargement <img src=x> {literal}',
		markup: 0,
	});
	await expect(button).toBeFocused();
	await expect(page.locator('pull-to-refresh > p')).toHaveText(
		'Existing content',
	);
	await page
		.locator('pull-to-refresh')
		.evaluate((element) => element.completeRefresh());
	await expect(page.locator('.ptr-indicator-text')).toHaveText('Page pull');
});

test('invalid shared messages report failure, keep working text, and recover explicitly', async ({
	page,
}) => {
	await open(page);
	const errors = [];
	page.on('console', (message) => {
		if (message.type() === 'error') errors.push(message.text());
	});
	const result = await page.locator('pull-to-refresh').evaluate((element) => {
		const script = document.querySelector('[data-pull-to-refresh-config]');
		script.textContent = '{"indicator-message":{}}';
		return element.refreshMessages();
	});
	expect(result).toBe(false);
	await expect(page.locator('.ptr-indicator-text')).toHaveText('Page pull');
	expect(
		errors.some((message) =>
			message.includes('could not refresh messages'),
		),
	).toBe(true);
	await page.locator('pull-to-refresh').evaluate((element) => {
		document.querySelector('[data-pull-to-refresh-config]').textContent =
			'{"indicator-message":"Recovered pull"}';
		element.refreshMessages();
	});
	await expect(page.locator('.ptr-indicator-text')).toHaveText(
		'Recovered pull',
	);
});
