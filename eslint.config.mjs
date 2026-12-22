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
      "vue/no-v-html": "error",
      // Without the attribute a picture is asked for with the login cookie, and its answer cannot be read.
      "vue/no-restricted-syntax": ["error", {
        selector: "VElement[name='img']:has(VAttribute[directive=true][key.argument.name='src']):not(:has(VAttribute[directive=true][key.argument.name='crossorigin']))",
        message: "Use SekaiImage, or bind :crossorigin=\"imageCrossOrigin(url)\" in front of :src.",
      }],
    },
  },
  {
    // Markup in a string is where an unescaped name becomes script. The one
    // helper escapes every value; the chart renderer's own SVG, which is not
    // built here, goes into its shadow root as it comes.
    files: ["src/**/*.{ts,vue}"],
    ignores: ["src/lib/html.ts", "src/modules/music-library/components/ChartPreview.vue"],
    rules: {
      "no-restricted-syntax": ["error", {
        selector: "AssignmentExpression[left.property.name=/^(innerHTML|outerHTML|srcdoc)$/], CallExpression[callee.property.name=/^(insertAdjacentHTML|createContextualFragment)$/]",
        message: "Build markup with html`…` and hand it over with setHtml (src/lib/html.ts).",
      }],
    },
  },
]
