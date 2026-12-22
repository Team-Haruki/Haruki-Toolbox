import js from "@eslint/js"
import globals from "globals"
import tseslint from "typescript-eslint"
import eslintPluginVue from "eslint-plugin-vue"
import vueParser from "vue-eslint-parser"

// `describeError` shows only a TranslatedError's message; the text of any other
// error is taken for developers' English and hidden behind a general one.
const translatedErrorRule = ["error", {
  selector: "NewExpression[callee.name='Error'] > CallExpression.arguments[callee.name=/^(t|translate)$/]",
  message: "Use TranslatedError (@/lib/translated-error) for a message in the reader's language",
}]

export default [
  {
    ignores: ["dist/**", "node_modules/**", "coverage/**", "src/modules/music-library/wasm/**", "src/modules/costumes/vendor/**"],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...eslintPluginVue.configs["flat/essential"],
  {
    files: ["src/**/*.{ts,tsx,mts,cts}", "scripts/**/*.{ts,mjs,js}", "vite.config.ts"],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        sourceType: "module",
        ecmaVersion: "latest",
      },
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    rules: {
      "no-console": "off",
      "no-empty": "off",
      "no-unsafe-finally": "off",
      "no-unused-vars": "off",
      "no-restricted-syntax": translatedErrorRule,
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-empty-object-type": "off",
    },
  },
  {
    files: ["src/**/*.vue"],
    languageOptions: {
      parser: vueParser,
      parserOptions: {
        parser: tseslint.parser,
        sourceType: "module",
        ecmaVersion: "latest",
        extraFileExtensions: [".vue"],
      },
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    rules: {
      "no-console": "off",
      "no-empty": "off",
      "no-unsafe-finally": "off",
      "no-unused-vars": "off",
      "no-restricted-syntax": translatedErrorRule,
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-empty-object-type": "off",
      "vue/multi-word-component-names": "off",
      "vue/no-mutating-props": "off",
    },
  },
]
