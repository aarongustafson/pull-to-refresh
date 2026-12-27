import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';

it('preserves independent document examples and publishes their catalog', async () => {
	const pkg = JSON.parse(await readFile('package.json', 'utf8'));
	const catalog = JSON.parse(await readFile('examples/catalog.json', 'utf8'));
	expect(pkg.exports['./examples/catalog.json']).toBe(
		'./examples/catalog.json',
	);
	expect(catalog.component.version).toBe(pkg.version);
	const documents = catalog.examples.filter(
		(example) => example.live.context === 'document',
	);
	expect(documents).toHaveLength(7);
	for (const example of documents) {
		expect(example.storybook).toBe(false);
		expect(example.documentPath).toMatch(/^[\w-]+\.html$/);
		const html = await readFile(`demo/${example.documentPath}`, 'utf8');
		expect(html).toContain('data-refresh');
		expect(html).toContain('role="status"');
		expect(html).toContain('<noscript');
		expect(
			example.sources.some((source) => source.file === 'behavior.js'),
		).toBe(true);
		const markup = example.sources.find(
			(source) => source.file === 'example.html',
		).code;
		expect(markup.trim().endsWith('</section>'), example.id).toBe(true);
		expect(markup, example.id).not.toContain('<footer>');
	}
	const html = await readFile('demo/index.html', 'utf8');
	expect(html).not.toContain('COMPONENT-NAME');
	expect(html).not.toContain('srcdoc');
	for (const anchor of [
		'basic',
		'basic-usage',
		'threshold',
		'longer-pull',
		'custom-text',
		'custom-messages',
		'disable-selection',
		'selection-restoration',
		'localization',
		'spanish',
		'french',
		'japanese',
	])
		expect(html).toContain(`id="${anchor}"`);
});
