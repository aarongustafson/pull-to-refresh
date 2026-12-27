import { execFileSync } from 'node:child_process';
import {
	cp,
	mkdtemp,
	readFile,
	rm,
	symlink,
	writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { it, expect } from 'vitest';

it('preserves the release hooks and stages authored and generated CDN version updates', async () => {
	const root = await mkdtemp(join(tmpdir(), 'pull-to-refresh-version-'));
	try {
		const pkg = JSON.parse(await readFile('package.json', 'utf8'));
		const index = JSON.parse(await readFile('examples/index.json', 'utf8'));
		expect(pkg.scripts.postversion).toBe('git push --follow-tags');
		for (const file of new Set([
			'examples',
			'scripts',
			'demo',
			'package.json',
			'.prettierrc',
			...index.publicFiles,
		]))
			await cp(file, join(root, file), { recursive: true });
		await writeFile(join(root, '.gitignore'), 'node_modules/\n');
		await symlink(resolve('node_modules'), join(root, 'node_modules'));
		const git = (...args) =>
			execFileSync('git', args, { cwd: root, encoding: 'utf8' });
		git('init', '--quiet');
		git('add', '.');
		const version = '9.8.7-review.1+fixture';
		await writeFile(
			join(root, 'package.json'),
			JSON.stringify({ ...pkg, version }),
		);
		execFileSync(process.execPath, ['--run', 'version'], { cwd: root });
		const catalog = JSON.parse(git('show', ':examples/catalog.json'));
		expect(catalog.component.version).toBe(version);
		for (const file of [
			'demo/esm.html',
			'examples/esm-manual-registration/registration.html',
		])
			expect(git('show', `:${file}`)).toContain(
				`pull-to-refresh@${version}/`,
			);
		execFileSync(
			process.execPath,
			['scripts/build-examples.js', '--check'],
			{ cwd: root },
		);
	} finally {
		await rm(root, { recursive: true, force: true });
	}
}, 15000);
