import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist", "node_modules", "scripts/_focus-verify/**", "scripts/_tmp-*/**"] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": [
        "warn",
        { allowConstantExport: true },
      ],
    },
  },
  {
    /*
     * This rule only protects this repo's own hot reload. Library files and the
     * sandbox providers deliberately export a component next to its hook, helper,
     * or context; splitting them would move published import paths for no gain to
     * consumers. A hot update there falls back to a full reload.
     */
    files: [
      "src/**/*.{ts,tsx}",
      "examples/sandbox/src/**/*Provider.tsx",
      "examples/sandbox/src/components/TokenList.tsx",
    ],
    rules: { "react-refresh/only-export-components": "off" },
  },
  {
    files: ["scripts/**/*.{js,mjs}"],
    languageOptions: {
      globals: globals.node,
    },
  },
);
