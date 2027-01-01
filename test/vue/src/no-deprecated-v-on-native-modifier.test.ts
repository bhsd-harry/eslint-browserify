/**
 * @author Yosuke Ota
 * See LICENSE file in root directory for full license.
 */
const rule = 'eslint-plugin-vue';
import {RuleTester} from '../../rule-tester.js';
import vueEslintParser from 'vue-eslint-parser';

const ruleTester = new RuleTester({
  languageOptions: {parser: vueEslintParser, ecmaVersion: 2015},
});

ruleTester.run('no-deprecated-v-on-native-modifier', rule, {
  valid: [
    {
      filename: 'test.vue',
      code: "<template><input v-on:keyup.enter='fire'></template>",
    },
    {
      filename: 'test.vue',
      code: "<template><input @keyup.enter='fire'></template>",
    },
    {
      filename: 'test.vue',
      code: "<template><input v-native:foo.native.foo.bar='fire'></template>",
    },
    {
      filename: 'test.vue',
      code: "<template><input @native.enter='fire'></template>",
    },
    {
      filename: 'test.vue',
      code: "<template><input :keydown.native='fire'></template>",
    },
  ],

  invalid: [
    {
      filename: 'test.vue',
      code: "<template><input v-on:keyup.native='fore'></template>",
      errors: [
        {
          message: "'.native' modifier on 'v-on' directive is deprecated.",
          line: 1,
          column: 29,
          endLine: 1,
          endColumn: 35,
        },
      ],
    },
    {
      filename: 'test.vue',
      code: "<template><input v-on:keyup.foo.native.bar='fore'></template>",
      errors: [
        {
          message: "'.native' modifier on 'v-on' directive is deprecated.",
          line: 1,
          column: 33,
          endLine: 1,
          endColumn: 39,
        },
      ],
    },
  ],
});
