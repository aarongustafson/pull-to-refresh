import { readFile } from 'node:fs/promises';
import { it, expect } from 'vitest';
import { PullToRefreshElement } from '../pull-to-refresh.js';

it('identifies the dictionary-selecting lang attribute as a native string API', async () => {
	const manifest = JSON.parse(await readFile('custom-elements.json', 'utf8'));
	const declaration = manifest.modules
		.find((module) => module.path === 'pull-to-refresh.js')
		.declarations.find((entry) => entry.name === 'PullToRefreshElement');
	const lang = declaration.attributes.find(
		(attribute) => attribute.name === 'lang',
	);

	expect(lang).toMatchObject({
		type: { text: 'string' },
		inheritedFrom: { name: 'HTMLElement', package: 'global:' },
	});
});

it('publishes discoverable registration metadata and named observed attributes', async () => {
	const manifest = JSON.parse(await readFile('custom-elements.json', 'utf8'));
	const registration = manifest.modules.find(
		(module) => module.path === 'define.js',
	);
	expect(registration).toBeDefined();
	expect(registration.exports.map((entry) => entry.name)).toContain(
		'definePullToRefresh',
	);
	const component = manifest.modules.find(
		(module) => module.path === 'pull-to-refresh.js',
	);
	const declaration = component.declarations.find(
		(entry) => entry.name === 'PullToRefreshElement',
	);
	expect(
		declaration.attributes.map((attribute) => attribute.name).sort(),
	).toEqual([...PullToRefreshElement.observedAttributes].sort());
});
