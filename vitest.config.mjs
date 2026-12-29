import { fileURLToPath } from 'node:url';

const here = p => fileURLToPath(new URL(p, import.meta.url));
export default {
  resolve: { alias: { '@': here('.'), 'server-only': here('tests/mocks/empty.js') } },
  test: { include: ['tests/unit/**/*.test.js'], environment: 'node' },
};
