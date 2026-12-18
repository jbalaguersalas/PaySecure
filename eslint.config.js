const tseslint = require("typescript-eslint");

const nodeGlobals = {
  require: "readonly",
  __dirname: "readonly",
  process: "readonly",
  module: "readonly",
  exports: "readonly",
  console: "readonly",
  URL: "readonly",
  setTimeout: "readonly",
  clearTimeout: "readonly",
  fetch: "readonly"
};

// Same rules for the .js (tools, tests) and the .ts (src) files.
const commonRules = {
  "no-console": ["warn", { "allow": ["warn", "error"] }],
  "prefer-const": "error",
  "no-var": "error",
  "eqeqeq": ["error", "always"],
  "no-eval": "error",
  "no-implied-eval": "error",
  "no-new-func": "error",
  "no-script-url": "error",
  "no-self-compare": "error",
  "no-trailing-spaces": "error",
  "no-unneeded-ternary": "error",
  "no-unused-expressions": "error",
  "no-with": "error",
  "radix": "error",
  "yoda": "error"
};

module.exports = [
  {
    ignores: ["node_modules/**", "dist/**", "build/**", "out/**", "rules/**/*.json", "icons/**"]
  },
  {
    files: ["**/*.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "script",
      globals: nodeGlobals
    },
    rules: {
      ...commonRules,
      "no-unused-vars": ["error", { "argsIgnorePattern": "^_", "caughtErrors": "none" }],
      "no-undef": "error"
    }
  },
  ...tseslint.configs.recommended.map((config) => ({ ...config, files: ["src/**/*.ts"] })),
  {
    // The scripts share names as globals (no modules), and TypeScript already
    // reports what is not defined, so no-undef would only repeat it.
    files: ["src/**/*.ts"],
    rules: {
      ...commonRules,
      "no-undef": "off",
      "no-unused-vars": "off",
      "@typescript-eslint/no-unused-vars": ["error", { "argsIgnorePattern": "^_", "caughtErrors": "none" }],
      // Each script declares functions the others use.
      "@typescript-eslint/no-unused-expressions": "error"
    }
  },
  {
    // tools/ are terminal scripts: console output is expected.
    files: ["tools/**/*.js"],
    rules: {
      "no-console": "off"
    }
  }
];
