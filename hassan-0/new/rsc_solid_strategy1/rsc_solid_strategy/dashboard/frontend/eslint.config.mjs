import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "node_modules/**",
  ]),
  {
    rules: {
      // ── TypeScript: Dynamic exchange API types are intentional ──────────────
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-unused-vars": [
        "warn",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
          destructuredArrayIgnorePattern: "^_",
        },
      ],
      "@typescript-eslint/no-unsafe-assignment": "off",
      "@typescript-eslint/no-unsafe-member-access": "off",
      "@typescript-eslint/no-unsafe-call": "off",
      "@typescript-eslint/no-unsafe-return": "off",
      "@typescript-eslint/no-unsafe-argument": "off",
      "@typescript-eslint/no-require-imports": "off",

      // ── React Compiler: experimental plugin, produces false positives ───────
      // These rules are from the experimental React Compiler ESLint plugin.
      // They flag valid patterns like usePersistentTableState and animation loops.
      "react-compiler/react-compiler": "off",

      // ── React Hooks: advisory warnings only ────────────────────────────────
      "react-hooks/exhaustive-deps": "warn",
      "react-hooks/rules-of-hooks": "error",
      // set-state-in-effect is from react-hooks v5.x (React Compiler integration)
      // Disable — calling setState in effects is valid and intentional here
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/no-mutable-values-in-callbacks": "off",
      "react-hooks/immutability": "off",
      "react-hooks/purity": "off",
      "react-hooks/preserve-manual-memoization": "off",

      // ── React JSX ──────────────────────────────────────────────────────────
      "react/no-unescaped-entities": "warn",

      // ── Code style: warn only, never block builds ──────────────────────────
      "prefer-const": "warn",

      // ── Next.js: warn only ─────────────────────────────────────────────────
      "@next/next/no-img-element": "warn",
      "@next/next/google-font-preconnect": "off",

      // ── General ────────────────────────────────────────────────────────────
      "no-console": "off",
      "no-unused-vars": "off",
    },
  },
]);

export default eslintConfig;