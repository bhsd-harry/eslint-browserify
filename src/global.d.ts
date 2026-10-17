declare interface Environment {
	globals: Record<string, boolean>;
	parserOptions?: {
		ecmaVersion?: number;
		ecmaFeatures?: Record<string, boolean>;
	};
}

declare module '../vendor/*' {
	const environments: Map<string, Environment>;
	export default environments;
}

declare module '../bundle/*' {
	export const eslint: object;
}
