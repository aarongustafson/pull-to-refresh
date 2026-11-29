import eslintConfig from '@open-wc/eslint-config';
import eslintConfigPrettier from 'eslint-config-prettier';

export default [
	...eslintConfig,
	eslintConfigPrettier,
	{
		ignores: [
			'node_modules/**',
			'coverage/**',
			'demo/**',
			'test-results/**',
			'playwright-report/**',
			'test/types.ts',
		],
	},
];
