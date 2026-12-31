#!/usr/bin/env bash
node --run build && node --run lint && node --run test
if [[ $? -eq 0 ]]
then
	gsed -i -E "s/\"version\": \".+\"/\"version\": \"$1\"/" package.json
	git add -A
	git commit -m "$1"
	git push
	git tag "$1"
	git push origin "$1"
	npm publish --tag "${2-latest}"
fi
