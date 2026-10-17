/* eslint-disable no-undef */
/* oxlint-disable no-var, no-unused-vars, no-shadow, no-implicit-globals */
var require = name => {
	if (name === 'eslint') {
		return eslint;
	} else if (Object.hasOwn(eslint.packages, name)) {
		return eslint.packages[name];
	}
	throw new RangeError(`Module not bundled: ${name}`);
};
