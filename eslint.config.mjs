import js from "@eslint/js"
import globals from "globals"
import tseslint from "typescript-eslint"
import eslintPluginVue from "eslint-plugin-vue"
import vueParser from "vue-eslint-parser"

// `describeError` shows only a TranslatedError's message; the text of any other
// error is taken for developers' English and hidden behind a general one.
const translatedError = {
  selector: "NewExpression[callee.name='Error'] > CallExpression.arguments[callee.name=/^(t|translate)$/]",
  message: "Use TranslatedError (@/lib/translated-error) for a message in the reader's language",
}

// Markup in a string is where an unescaped name becomes script. The one helper escapes every value.
const rawMarkup = {
  selector: "AssignmentExpression[left.property.name=/^(innerHTML|outerHTML|srcdoc)$/], CallExpression[callee.property.name=/^(insertAdjacentHTML|createContextualFragment)$/]",
  message: "Build markup with html`…` and hand it over with setHtml (src/lib/html.ts).",
}

/** The compiler's knowledge of a file, from the tsconfig project it belongs to. */
const typeAware = {
  projectService: true,
  tsconfigRootDir: import.meta.dirname,
  extraFileExtensions: [".vue"],
}

// A promise nobody waits for hides its error and lets an assertion pass that never ran.
const asyncRules = {
  "@typescript-eslint/no-floating-promises": "error",
  "@typescript-eslint/no-misused-promises": "error",
}

export default [
  {
    ignores: ["dist/**", "coverage/**", "public/**", "src/modules/music-library/wasm/**", "src/modules/costumes/vendor/**"],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...eslintPluginVue.configs["flat/essential"],
  {
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    rules: {
      "no-empty": ["error", { allowEmptyCatch: true }],
      "no-unused-vars": "off", // @typescript-eslint/no-unused-vars does it
      "no-restricted-syntax": ["error", translatedError, rawMarkup],
    },
  },
  {
    files: ["**/*.ts"],
    languageOptions: { parserOptions: typeAware },
    rules: asyncRules,
  },
  {
    files: ["src/**/*.vue"],
    languageOptions: {
      parser: vueParser,
      parserOptions: { parser: tseslint.parser, ...typeAware },
    },
    rules: {
      ...asyncRules,
      "vue/multi-word-component-names": "off",
      "vue/no-v-html": "error",
      // Without the attribute a picture is asked for with the login cookie, and its answer cannot be read.
      "vue/no-restricted-syntax": ["error", {
        selector: "VElement[name='img']:has(VAttribute[directive=true][key.argument.name='src']):not(:has(VAttribute[directive=true][key.argument.name='crossorigin']))",
        message: "Use SekaiImage, or bind :crossorigin=\"imageCrossOrigin(url)\" in front of :src.",
      }, {
        // The TypeScript rules read only the script of a component.
        selector: "TSAnyKeyword",
        message: "Give the value its type, in a template too.",
      }],
    },
  },
  {
    files: ["tests/e2e/**/*.e2e.ts"],
    rules: {
      "no-restricted-imports": ["error", {
        name: "@playwright/test",
        message: "Import from ./test: its test also fails when something in the page threw.",
      }],
    },
  },
  {
    // html.ts is that helper. The chart renderer's own SVG, which is not built
    // here, goes into its shadow root as it comes.
    files: ["src/lib/html.ts", "src/modules/music-library/components/ChartPreview.vue"],
    rules: { "no-restricted-syntax": ["error", translatedError] },
  },
]
