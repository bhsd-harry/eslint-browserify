module.exports = (value, message = 'Assertion failed.') => {
	if (!value) {
		throw new Error(message);
	}
};
