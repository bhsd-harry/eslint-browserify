'use strict';

const path = require('path'),
	fs = require('fs'),
	{execFileSync} = require('child_process'),
	esbuild = require('esbuild'),
	{red, ReplacableString} = require('@bhsd/nodejs');

const shim = [
		'ajv',
		'ast',
		'debug-helpers',
		'flags',
		'posix',
		'serialization',
		'stats',
		'timing',
		'warning-service',
		'windows',
	],
	shimSet = new Set(shim),
	resolvePath = path.join('build', 'resolve'),
	loadPath = path.join('build', 'load');

if (!fs.existsSync(resolvePath)) {
	fs.mkdirSync(resolvePath, {recursive: true});
}
if (!fs.existsSync(loadPath)) {
	fs.mkdirSync(loadPath, {recursive: true});
}

const stringify = obj => {
	if (typeof obj === 'boolean') {
		return JSON.stringify(obj);
	}
	let str = '{\n';
	for (const key in obj) {
		str += `\t${/^[a-z_$][\w$]*$/iu.test(key) ? key : JSON.stringify(key)}: ${stringify(obj[key])},\n`;
	}
	str += '}';
	return str;
};

let min = false;

const /** @type {esbuild.Plugin} */ plugin = {
	name: 'alias',
	setup(build) {
		build.onResolve(
			// oxlint-disable-next-line require-unicode-regexp
			{filter: new RegExp(String.raw`/(?:${shim.join('|')})(?:\.c?js)?$`)},
			({path: p, resolveDir}) => {
				const {name, ext} = path.parse(p),
					file = name + (ext || '.js');
				if (min) {
					shimSet.delete(name);
					fs.copyFileSync(require.resolve(path.join(resolveDir, p)), path.resolve(resolvePath, file));
				}
				return {
					path: path.resolve('shim', file),
				};
			},
		);
		build.onLoad(
			{
				// oxlint-disable-next-line require-unicode-regexp
				filter: new RegExp(
					String.raw`/(?:(?:${[
						'api',
						'code',
						'config',
						'eslint-scope',
						'espree',
						'esrecurse',
						'estraverse',
						'flat-config-array',
						'flat-config-schema',
						'index-universal',
						'keyword',
						'lazy-loading-rule-map',
						'linter',
						'unsupported-api',
					].join('|')}|(?:${[
						'config-array/dist/cjs',
						'eslint-utils',
						'object-schema/dist/cjs',
						'plugin-kit/dist/cjs',
						'regexpp',
						'rules',
						'token-store',
						'type-check/lib',
					].join('|')})/index)\.c?js|(?:package|globals)\.json|rules/[\w-]+\.js)$`,
				),
			},
			({path: p}) => {
				let original = fs.readFileSync(p, 'utf8'),
					isRule = /\/rules\/[\w-]+\.js$/u.test(p);
				if (isRule) {
					original = original
						.replaceAll(
							/^([ \t]+)(?:schema|deprecated): (?:\{(?:$.+?^\1|[^\n]*)\}|\[(?:$.+?^\1|[^\n]*)\]),?$/gmsu,
							'',
						)
						.replace(
							/^([ \t]+)docs: (\{.+?^\1\}),?$/msu,
							(_, __, docs) => execFileSync(
								process.execPath,
								[
									'--permission',
									'-e',
									`const obj = ${docs}; console.log(obj.recommended ? 1 : '');`,
								],
								{encoding: 'utf8'},
							).trim()
								? 'docs: {recommended: true},'
								: '',
						);
					isRule = false;
				}
				const basename = path.basename(p);
				let contents = new ReplacableString(original, p),
					base;
				if (/^index\.c?js$/u.test(basename)) {
					const i = p.lastIndexOf('/');
					if (/\/cjs\/index\.c?js$/u.test(p)) {
						const j = p.lastIndexOf('/', i - 1);
						base = path.basename(p.slice(0, p.lastIndexOf('/', j - 1)));
					} else {
						base = path.basename(p.slice(0, i));
					}
				} else {
					base = basename.slice(0, basename.lastIndexOf('.'));
				}
				switch (base) {
					case 'api':
						contents
							.replace(
								/(?<=^module\.exports = \{$).+?(?=^\};$)/msu,
								'Linter, SourceCode',
							)
							.replaceAll(
								/^const \{ (?:ESLint|RuleTester) \} = require\(.+/gmu,
								'',
								2,
							);
						break;
					case 'code':
						contents.replaceAll(
							/^([ \t]+)(?:NON_ASCII_WHITESPACES = [\s\S]+?\1\];|function is(?!Identifier)\w+\([\s\S]+?\1\})$|^[ \t]+(is(?!Identifier)\w+): \2,$/gmu,
							'',
							11,
						);
						break;
					case 'config':
						contents
							.replace(
								/(?<=^([ \t]+)validateRulesConfig\().+?^\1\}$/msu,
								') {}',
							)
							.replaceAll(
								/^(?:([ \t]+)(?:toJSON|static getRuleOptionsSchema)\(.+?^\1\}|const noOptionsSchema = .+?^\}\);)$/gmsu,
								'',
								3,
							);
						break;
					case 'config-array':
						contents
							.replace(
								/(?<=^function getPathImpl\().+?^\}$/msu,
								') { return require("node:path") }',
							)
							.replaceAll(
								/(?<=^([ \t]+)isDirectoryIgnored\().+?^\1\}$|(?<=^function (?:shouldIgnorePath|matchesIgnores)\().+?^\}$/gmsu,
								') { return false; }',
								3,
							)
							.replace(
								/(?<=^function pathMatchesFiles\().+?^\}$/msu,
								') { return true; }',
							)
							.replaceAll(
								/^([ \t]+)(?:(?:(?:async normalize|is(?:File)?Ignored|getConfigStatus|get (?:files|ignores))\(|if \((?:universalFiles\.length|config\.basePath|[ \t\n]+shouldIgnorePath\([\s\S]+?^\1)\) \{$)[\s\S]+?^\1\}|\w+\.validate\(.+;|dataCache\.set\([\s\S]+?^\1\}\);|validate\(\w+\) \{$[\s\S]+?^\1\},)$|^const (?:FILES_AND_IGNORES_SCHEMA = .+|filesAndIgnoresSchema = [\s\S]+?^\}\));$/gmu,
								'',
								14,
							)
							.replaceAll(
								/(?<=^function (?:normalizeConfigPatterns|toRelativePath)\((\w+)(?=[,)])).+?^\}$/gmsu,
								') { return $1 }',
								2,
							);
						break;
					case 'eslint-scope':
						contents.replaceAll(
							/^([ \t]+)(?:JSX\w+|__isClosed|resolve|is(?:UsedName|Static|(?:This|Arguments)Materialized))\([\s\S]+?^\1\}$|^exports\.(?!(?:analyze|Reference|Variable) )\w+ = .+$/gmu,
							'',
							22,
						);
						break;
					case 'eslint-utils':
						contents
							.replace(
								/(?<=^class PatternMatcher \{$).+?^\}$/msu,
								'}',
							)
							.replaceAll(
								/(?<=^function (?:getFunction(?:NameWithKind|HeadLocation)|hasSideEffect|is(?:Colon|Comma)Token)\().+?^\}$/gmsu,
								') {}',
								5,
							)
							.replaceAll(
								/^([ \t]+)\*iteratePropertyReferences\b[\s\S]+?^\1\}$|^const (?:(?:visitor|typeConversionBinaryOps) = [\s\S]+?^\)|typeConversionUnaryOps = .+);$/gmu,
								'',
								4,
							);
						break;
					case 'espree':
						contents.replace(
							/^([ \t]+)get jsx\(\) \{$.+?^\1\},$/msu,
							'',
						);
						break;
					case 'esrecurse':
						contents.replaceAll(
							/^([ \t]+)exports\.(?:version = .+|visit = [\s\S]+?^\1\};)$/gmu,
							'',
							2,
						);
						break;
					case 'estraverse':
						contents.replaceAll(
							/^([ \t]+)(?:function \w+\([\s\S]+?^\1\}|(?:\w+\.prototype(?:\.\w+|\['\w+'\])|VisitorOption) = [\s\S]+?^\1\};)$|^(?:\(function clone\(exports\) \{|\}\(exports\)\);)$|^[ \t]+(?:exports\.(?!Syntax |VisitorKeys )\w+|BREAK|SKIP|REMOVE) = .+$/gmu,
							'',
							27,
						);
						break;
					case 'flat-config-array':
						contents.replace(
							/^([ \t]+)normalize\(.+?^\1\}$/msu,
							'',
						);
						break;
					case 'flat-config-schema':
						contents.replaceAll(
							/^([ \t]+)(?:hasMethod,|validate\(\w*\) \{$.+?\1\},)$/gmsu,
							'',
							8,
						);
						break;
					case 'globals': {
						const {
							es5,
							es2015,
							browser,
							node,
							'shared-node-browser': shared,
							worker,
							serviceworker,
							commonjs,
							amd,
							jquery,
						} = JSON.parse(contents.input);
						contents = new ReplacableString(
							`module.exports = ${stringify(
								{
									es5,
									es2015,
									browser,
									worker,
									node,
									commonjs,
									amd,
									jquery,
									serviceworker,
									'shared-node-browser': shared,
								},
								null,
								'\t',
							)}`,
							p,
						);
						break;
					}
					case 'indent':
						contents.replaceAll(
							/^([ \t]+)(?:JSX\w+|"JSX\w+\[\w+\]")\(.+?^\1\},$/gmsu,
							'',
							9,
						);
						break;
					case 'index-universal':
						contents
							.replace(
								/^const Legacy = \{.+?^\};$/msu,
								'const Legacy = {environments};',
							)
							.replaceAll(
								/^import (?!environments ).+/gmu,
								'',
								3,
							);
						break;
					case 'keyword':
						contents.replaceAll(
							/^([ \t]+)(?:(is(?!IdentifierES)\w+): \2,|function isRestrictedWord\(.+?^\1\})$/gmsu,
							'',
							8,
						);
						break;
					case 'lazy-loading-rule-map':
						contents.replace(
							/(?<=^([ \t]+)super\()$.+?^\1\);$/msu,
							'loaders);',
						);
						break;
					case 'lib':
						contents.replaceAll(
							/^([ \t]+)(?:typeCheck = .+?^\1\};|(VERSION|typeCheck): \2,)$/gmsu,
							'',
							3,
						);
						break;
					case 'linter':
						contents
							.replaceAll(
								/^([ \t]+)(?:if \((?:options\.)?stats\) \{$.+?^\1\}|(?:hasFlag\(|if \(firstCall\b).+?^\1\}|flags\.forEach\(.+?^\1\}\);)$/gmsu,
								'',
								14,
							)
							.replace(
								'< MAX_AUTOFIX_PASSES',
								'< (globalThis.eslint?.MAX_AUTOFIX_PASSES || MAX_AUTOFIX_PASSES)',
							);
						break;
					case 'no-empty-function':
						contents.replace(
							/^const ALLOW_OPTIONS = .+?^\]\);$/msu,
							'',
						);
						break;
					case 'no-extra-parens':
						contents.replace(
							/^([ \t]+)if \(node\.type === "JSXElement" \|\| node\.type === "JSXFragment"\) \{.+?^\1\}$/msu,
							'',
						);
						break;
					case 'object-schema':
						contents
							.replaceAll(
								/^([ \t]+)if \(typeof definition\.validate === ".+?^\1\} else if \(.+?^\1\}$|(?<=^class ValidationStrategy \{$).+?(?=^\}$)/gmsu,
								'',
								2,
							)
							.replaceAll(
								/(?<=^([ \t]+)validate\().+?^\1(?=\},?$)/gmsu,
								') {',
								2,
							);
						break;
					case 'package':
						contents = new ReplacableString(
							`exports.version = "${JSON.parse(contents.input).version}";`,
							p,
						);
						break;
					case 'plugin-kit':
						contents.replace(
							/^exports\.TextSourceCodeBase = .+$/mu,
							'',
						);
						break;
					case 'preserve-caught-error':
						contents.replace(
							/^([ \t]+)if \(\n\1\tbuiltInGlobalError &&\n\1\terrorClassName === "AggregateError"\n\1\) \{.+?^\1\}$/msu,
							'',
						);
						break;
					case 'regexpp':
						contents.replaceAll(
							/^([ \t]+)(?:(?:parse|validate)Literal|eatRegExpBody)\([\s\S]+?^\1\}$|^exports\.(?!RegExp(?:Parser|Validator)|visitRegExpAST)\w+ = .+$/gmu,
							'',
							7,
						);
						break;
					case 'rules':
						contents.replace(
							/"jsx-quotes": .+$/mu,
							'',
						);
						break;
					case 'token-store':
						contents.replaceAll(
							/^([ \t]+)get(?:Token(?:ByRangeStart|sBefore)|(?:FirstTokens|LastTokens?)Between)\(.+?^\1\}$/gmsu,
							'',
							5,
						);
						break;
					case 'unsupported-api':
						contents.replace(
							'require("./eslint/eslint")',
							'{}',
						);
						break;
					default:
						isRule = true;
				}
				if (min && !isRule) {
					fs.copyFileSync(
						p,
						path.resolve(loadPath, (/^index\.c?js$/u.test(basename) ? `${base}-` : '') + basename),
					);
				}
				return {contents: contents.input};
			},
		);
	},
};

const /** @type {esbuild.BuildOptions} */ config = {
	entryPoints: ['src/index.ts'],
	charset: 'utf8',
	bundle: true,
	format: 'esm',
	logLevel: 'info',
	plugins: [plugin],
	alias: {
		/* eslint-disable n/no-extraneous-require */
		'@eslint-community/eslint-utils': require.resolve('@eslint-community/eslint-utils'),
		'acorn-jsx': './shim/acorn-jsx.js',
		debug: './shim/debug.js',
		'escape-string-regexp': require.resolve('escape-string-regexp'),
		'eslint-scope': require.resolve('eslint-scope'),
		'eslint-visitor-keys': require.resolve('eslint-visitor-keys'),
		espree: require.resolve('espree'),
		ignore: './shim/ignore.js',
		minimatch: './shim/minimatch.js',
		'node:path': './shim/path.js',
		'prelude-ls': './shim/prelude-ls.js',
		/* eslint-enable n/no-extraneous-require */
	},
	external: ['./eslint-plugin-vue.min.mjs'],
};

(async () => {
	await esbuild.build({
		...config,
		outfile: 'build/eslint.js',
		legalComments: 'none',
	});
	min = true;
	await esbuild.build({
		...config,
		minify: true,
		outfile: 'bundle/linter.min.js',
	});
	if (shimSet.size > 0) {
		console.error(
			red('The following shims were not used in the bundle: ') + [...shimSet].join(', '),
		);
	}
})();
