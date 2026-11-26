exports.Minimatch = class {
	constructor(pattern) {
		this.pattern = pattern;
	}

	match() {
		return true;
	}
};
