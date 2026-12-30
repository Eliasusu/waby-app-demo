import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'dev-dist', 'node_modules'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: { ecmaVersion: 2022, globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },
  {
    // El dominio es TS puro: se tiene que poder mover a un paquete compartido con la app mobile.
    files: ['src/domain/**/*.ts'],
    languageOptions: { globals: { ...globals.es2021 } },
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['react', 'react-*', 'react/*', 'react-dom', 'react-dom/*'], message: 'El dominio no puede depender de React.' },
            { group: ['firebase', 'firebase/*', '@firebase/*'], message: 'El dominio no puede depender de Firebase.' },
            { group: ['../*'], message: 'El dominio no importa nada de fuera de src/domain.' },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        ...['window', 'document', 'localStorage', 'sessionStorage', 'navigator', 'location', 'history'].map((name) => ({
          name,
          message: 'El dominio no puede usar APIs del navegador: tiene que correr también en React Native.',
        })),
      ],
      'no-restricted-syntax': [
        'error',
        { selector: "MetaProperty[meta.name='import'][property.name='meta']", message: 'El dominio no puede usar import.meta (es de Vite).' },
        { selector: "Identifier[name='globalThis'], Identifier[name='self']", message: 'El dominio no puede colgarse del objeto global del navegador.' },
      ],
    },
  },
);
