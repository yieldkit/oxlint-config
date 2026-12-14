import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RuleTester } from 'vite-plus/lint/plugins-dev';
import { describe, expect, it } from 'vite-plus/test';

import { noLineDocComments } from './no-line-doc-comments.ts';

RuleTester.describe = describe;
RuleTester.it = it;

const ruleTester = new RuleTester({
  languageOptions: {
    parserOptions: {
      lang: 'tsx',
    },
  },
});

ruleTester.run('no-line-doc-comments', noLineDocComments, {
  valid: [
    {
      name: 'allows a multiline JSDoc block on a declaration',
      code: `/**
 * Parses a date.
 */
export const parseDate = (raw: string): string => raw;`,
    },
    {
      name: 'allows a why-comment on a step inside a function body',
      code: `export const run = (): number => {
  // The API counts from one, not zero.
  const offset = 1;
  return offset;
};`,
    },
    {
      name: 'allows a comment above a nested function and class inside a function',
      code: `export function outer(): number {
  // Local helper, kept here because nothing else needs it.
  const helper = (): number => 1;
  // A throwaway class for the closure.
  class Local {
    // Counter shared by calls.
    count = 0;
  }
  return helper() + new Local().count;
}`,
    },
    {
      name: 'allows a comment inside a method body',
      code: `export class Store {
  /**
   * Saves the value.
   */
  save(): void {
    // Flush first so the write is ordered.
    this.flush();
  }

  /**
   * Flushes pending writes.
   */
  flush(): void {}
}`,
    },
    {
      name: 'allows a trailing same-line comment',
      code: `import { x } from './x.ts';
export const y = x; // derived from x
export const z = 2; // the second value`,
    },
    {
      name: 'allows a comment separated from the declaration by a blank line',
      code: `import { x } from './x.ts';

// The values below are read by the build script.

export const y = x;`,
    },
    {
      name: 'allows a comment above a non-declaration statement',
      code: `import { app } from './app.ts';

// Health checks hit this before the router loads.
app.get('/health', () => 'ok');`,
    },
    {
      name: 'allows why-comments on configuration entries in a default export',
      code: `export default {
  rules: {
    // The upstream rule misreads Effect's data-first form.
    'promise/valid-params': 'off',
  },
};`,
    },
    {
      name: 'allows comments above array elements in a top-level constant',
      code: `/**
 * Paths to ignore.
 */
export const PATTERNS = [
  // Build output.
  '**/dist/**',
];`,
    },
    {
      name: 'allows comments above properties of a nested object literal',
      code: `/**
 * Settings.
 */
export const settings = {
  /**
   * Nested options.
   */
  nested: {
    // Off because the default is too slow.
    cache: false,
  },
};`,
    },
    {
      name: 'allows tool directives above a declaration',
      code: `import { x } from './x.ts';
// @ts-expect-error -- the library types omit this overload
export const a: number = x;
// eslint-disable-next-line no-console
export const b = 1;
// oxlint-disable-next-line no-console
export const c = 1;
// biome-ignore lint: reason
export const d = 1;
// prettier-ignore
export const e = [1,2];
// istanbul ignore next
export const f = 1;
// c8 ignore next
export const g = 1;`,
    },
    {
      name: 'allows a why-comment that justifies a directive',
      code: `import { x } from './x.ts';
// The vendor types are wrong about the return value.
// @ts-expect-error -- the library types omit this overload
export const a: number = x;`,
    },
    {
      name: 'allows a shebang and triple-slash references at the top',
      code: `#!/usr/bin/env node
/// <reference types="node" />
import { run } from './run.ts';
run();`,
    },
    {
      name: 'allows pragmas at the top of a module',
      code: `// @refresh reset
// @jsxImportSource preact
import { render } from './render.ts';
render();`,
    },
    {
      name: 'allows license and copyright headers',
      code: `// Copyright (c) 2026 Example Inc.
// Licensed under the MIT license.
import { x } from './x.ts';
x();`,
    },
    {
      name: 'allows a license header whose copyright line is not the first',
      code: `// MIT License
//
// Copyright (c) 2026 Example Inc.
import { x } from './x.ts';
x();`,
    },
    {
      name: 'allows a why-comment above a directive at the top of a file',
      code: `// Polyfills must load before anything else.
// oxlint-disable-next-line import/no-unassigned-import
import './polyfill.ts';`,
    },
    {
      name: 'allows an SPDX header',
      code: `// SPDX-License-Identifier: MIT
export const x = 1;`,
    },
    {
      name: 'allows a @license header',
      code: `// @license MIT
export const x = 1;`,
    },
    {
      name: 'allows generated-file markers',
      code: `// This file was automatically generated by the router plugin.
// You should NOT make any changes in this file.
export const routes = [];`,
    },
    {
      name: 'allows an @generated marker',
      code: `// @generated
export const routes = [];`,
    },
    {
      name: 'allows a "Generated by" header',
      code: `// Generated by Wrangler by running \`wrangler types\`
interface Env {
  /**
   * The bucket.
   */
  BUCKET: string;
}`,
    },
    {
      name: 'leaves TODO and FIXME notes to other rules',
      code: `import { x } from './x.ts';
// TODO: replace with the batch API.
export const a = x;
// FIXME handle the empty case
export const b = x;`,
    },
    {
      name: 'leaves folding markers to slop/no-banner-comments',
      code: `import { x } from './x.ts';
// #region Helpers
export const a = x;
// #endregion`,
    },
    {
      name: 'allows block comments that are not JSDoc',
      code: `import { x } from './x.ts';
/* plain block comment */
export const a = x;`,
    },
    {
      name: 'allows a comment inside JSX in a component body',
      code: `/**
 * Page header.
 */
export function Header() {
  return (
    <div>
      {
        // The logo is decorative.
        null
      }
    </div>
  );
}`,
    },
    {
      name: 'skips declarations when checkDeclarations is false',
      options: [{ checkDeclarations: false }],
      code: `import { x } from './x.ts';
// Shared fixture for the suite.
const fixture = x;
fixture();`,
    },
    {
      name: 'skips module headers when checkModuleHeader is false',
      options: [{ checkModuleHeader: false }],
      code: `// Helpers for the result slot.

export const x = 1;`,
    },
    {
      name: 'allows an empty file',
      code: '',
    },
  ],
  invalid: [
    {
      name: 'reports a module overview comment and offers no fix',
      code: `// Pure helpers for the SDK's answer to the host page: the shape of the \`adentify:result\` detail,
// the URL it is fetched from, and the once-only slot behind \`Adentify.result()\`. They touch no
// globals, so they run under Node in unit tests.

import { x } from './x.ts';
export const y = x;`,
      output: null,
      errors: [{ messageId: 'moduleHeader', line: 1, endLine: 3 }],
    },
    {
      name: 'reports a one-line header directly above an import',
      code: `// Result helpers.
import { x } from './x.ts';
x();`,
      errors: [{ messageId: 'moduleHeader' }],
    },
    {
      name: 'reports a header after a shebang and a license',
      code: `#!/usr/bin/env node
// SPDX-License-Identifier: MIT

// Command-line entry point for the importer.
import { run } from './run.ts';
run();`,
      errors: [{ messageId: 'moduleHeader', line: 4 }],
    },
    {
      name: 'reports a header before a directive prologue',
      code: `// Client component for the cart.
'use client';
export const x = 1;`,
      errors: [{ messageId: 'moduleHeader' }],
    },
    {
      name: 'reports a header in a file with no statements',
      code: `// Nothing lives here yet.`,
      errors: [{ messageId: 'moduleHeader' }],
    },
    {
      name: 'treats a block touching a first-statement declaration as its documentation',
      code: `// Parses the config file.
export const parse = (raw: string): string => raw;`,
      output: `/**
 * Parses the config file.
 */
export const parse = (raw: string): string => raw;`,
      errors: [{ messageId: 'declaration' }],
    },
    {
      name: 'reports a header when declarations are not checked',
      options: [{ checkDeclarations: false }],
      code: `// Parses the config file.
export const parse = (raw: string): string => raw;`,
      errors: [{ messageId: 'moduleHeader' }],
    },
    {
      name: 'converts a multi-line block above an exported function',
      code: `import { x } from './x.ts';

// Reads the slot once and caches it.
//
// Later calls return the cached value.
export function read(): number {
  return x;
}`,
      output: `import { x } from './x.ts';

/**
 * Reads the slot once and caches it.
 *
 * Later calls return the cached value.
 */
export function read(): number {
  return x;
}`,
      errors: [{ messageId: 'declaration', line: 3, endLine: 5 }],
    },
    {
      name: 'converts comments above every kind of module-level declaration',
      code: `import { x } from './x.ts';
// A constant.
const a = x;
// A mutable counter.
let b = 0;
// A function.
function c(): void {}
// A class.
class D {}
// An alias.
type E = string;
// An interface.
interface F {}
// An enum.
enum G {}
// A namespace.
namespace H {}
// A default export.
export default a;
// A declared function.
declare function i(): void;

b += 1;
c();
export { D, type E, type F, G, H, i };`,
      output: `import { x } from './x.ts';
/**
 * A constant.
 */
const a = x;
/**
 * A mutable counter.
 */
let b = 0;
/**
 * A function.
 */
function c(): void {}
/**
 * A class.
 */
class D {}
/**
 * An alias.
 */
type E = string;
/**
 * An interface.
 */
interface F {}
/**
 * An enum.
 */
enum G {}
/**
 * A namespace.
 */
namespace H {}
/**
 * A default export.
 */
export default a;
/**
 * A declared function.
 */
declare function i(): void;

b += 1;
c();
export { D, type E, type F, G, H, i };`,
      errors: Array.from({ length: 10 }, () => ({ messageId: 'declaration' })),
    },
    {
      name: 'converts comments above nested members with their indentation',
      code: `/**
 * Options.
 */
export interface Options {
  // Timeout in milliseconds.
  readonly timeout: number;
  // Called on each retry.
  onRetry: (attempt: number) => void;
}

/**
 * A store.
 */
export class Store {
  // Cached entries by key.
  private readonly cache = new Map<string, number>();

  // Reads one entry.
  get(key: string): number | undefined {
    return this.cache.get(key);
  }
}

/**
 * Colors.
 */
export enum Color {
  // The default.
  Red,
}

/**
 * A config shape.
 */
export type Config = {
  // Where to write.
  out: string;
};`,
      output: `/**
 * Options.
 */
export interface Options {
  /**
   * Timeout in milliseconds.
   */
  readonly timeout: number;
  /**
   * Called on each retry.
   */
  onRetry: (attempt: number) => void;
}

/**
 * A store.
 */
export class Store {
  /**
   * Cached entries by key.
   */
  private readonly cache = new Map<string, number>();

  /**
   * Reads one entry.
   */
  get(key: string): number | undefined {
    return this.cache.get(key);
  }
}

/**
 * Colors.
 */
export enum Color {
  /**
   * The default.
   */
  Red,
}

/**
 * A config shape.
 */
export type Config = {
  /**
   * Where to write.
   */
  out: string;
};`,
      errors: Array.from({ length: 6 }, () => ({ messageId: 'declaration' })),
    },
    {
      name: 'converts comments above properties and accessors of a top-level constant object',
      code: `/**
 * Limits.
 */
export const LIMITS = {
  // Maximum upload size in bytes.
  maxBytes: 1024,

  // Maximum upload size in kibibytes.
  get maxKiB() { return this.maxBytes / 1024; },
};`,
      output: `/**
 * Limits.
 */
export const LIMITS = {
  /**
   * Maximum upload size in bytes.
   */
  maxBytes: 1024,

  /**
   * Maximum upload size in kibibytes.
   */
  get maxKiB() { return this.maxBytes / 1024; },
};`,
      errors: [{ messageId: 'declaration' }, { messageId: 'declaration' }],
    },
    {
      name: 'converts comments above Effect Schema fields',
      code: `import { Schema } from 'effect';

/**
 * A user.
 */
export const User = Schema.Struct({
  // Stable identifier.
  id: Schema.String,
});`,
      output: `import { Schema } from 'effect';

/**
 * A user.
 */
export const User = Schema.Struct({
  /**
   * Stable identifier.
   */
  id: Schema.String,
});`,
      errors: [{ messageId: 'declaration' }],
    },
    {
      name: 'places the JSDoc above decorators',
      code: `import { decorate } from './decorators.ts';
// A decorated class.
@decorate
export class Example {}`,
      output: `import { decorate } from './decorators.ts';
/**
 * A decorated class.
 */
@decorate
export class Example {}`,
      errors: [{ messageId: 'declaration' }],
    },
    {
      name: 'keeps CRLF line breaks in the fix',
      code: "import { x } from './x.ts';\r\n// First line.\r\n// Second line.\r\nexport const y = x;\r\n",
      output:
        "import { x } from './x.ts';\r\n/**\r\n * First line.\r\n * Second line.\r\n */\r\nexport const y = x;\r\n",
      errors: [{ messageId: 'declaration' }],
    },
    {
      name: 'reports a CRLF module header',
      code: "// Overview line one.\r\n// Overview line two.\r\n\r\nimport { x } from './x.ts';\r\nx();\r\n",
      errors: [{ messageId: 'moduleHeader', line: 1, endLine: 2 }],
    },
    {
      name: 'converts a comment above a JSX component',
      code: `import { useState } from 'react';
// Renders the counter.
export function Counter() {
  const [count] = useState(0);
  return <span>{count}</span>;
}`,
      output: `import { useState } from 'react';
/**
 * Renders the counter.
 */
export function Counter() {
  const [count] = useState(0);
  return <span>{count}</span>;
}`,
      errors: [{ messageId: 'declaration' }],
    },
    {
      name: 'reports the prose part of a block split by a directive and keeps the directive',
      code: `import { x } from './x.ts';
// Describes y.
export const y = x;
// Explains the suppression below.
// eslint-disable-next-line no-console
export const z = x;`,
      output: `import { x } from './x.ts';
/**
 * Describes y.
 */
export const y = x;
// Explains the suppression below.
// eslint-disable-next-line no-console
export const z = x;`,
      errors: [{ messageId: 'declaration', line: 2 }],
    },
    {
      name: 'reports without a fix when the declaration already has JSDoc',
      code: `import { x } from './x.ts';
/**
 * Describes y.
 */
// And one more thing.
export const y = x;`,
      output: null,
      errors: [{ messageId: 'declaration' }],
    },
    {
      name: 'reports without a fix when the text would close the JSDoc early',
      code: `import { x } from './x.ts';
// Matches **/*.test.ts files.
export const y = x;`,
      output: null,
      errors: [{ messageId: 'declaration' }],
    },
    {
      name: 'reports commented-out code without a fix',
      code: `import { x } from './x.ts';
// const old = x;
export const y = x;`,
      output: null,
      errors: [{ messageId: 'declaration' }],
    },
    {
      name: 'reports a header and a declaration comment in the same file',
      code: `// Helpers for the result slot.

import { x } from './x.ts';

// The slot value.
export const y = x;`,
      output: `// Helpers for the result slot.

import { x } from './x.ts';

/**
 * The slot value.
 */
export const y = x;`,
      errors: [{ messageId: 'moduleHeader' }, { messageId: 'declaration' }],
    },
    {
      name: 'reports prose that starts with a tool name',
      code: `import { x } from './x.ts';
// Prettier formats this table; globals stay untouched.
export const y = x;`,
      output: `import { x } from './x.ts';
/**
 * Prettier formats this table; globals stay untouched.
 */
export const y = x;`,
      errors: [{ messageId: 'declaration' }],
    },
    {
      name: 'reports prose that mentions generated values or licenses mid-sentence',
      code: `import { x } from './x.ts';
// IDs generated by the server are opaque; the license key is checked elsewhere.
export const y = x;`,
      output: `import { x } from './x.ts';
/**
 * IDs generated by the server are opaque; the license key is checked elsewhere.
 */
export const y = x;`,
      errors: [{ messageId: 'declaration' }],
    },
    {
      name: 'reports a comment above a run of declarations without a fix',
      code: `import { x } from './x.ts';
// Taken at load, because host pages may replace these later.
const nativeFetch = x;
const nativePromise = x;
export { nativeFetch, nativePromise };`,
      output: null,
      errors: [{ messageId: 'declaration' }],
    },
  ],
});

it('converts a comment inside a namespace with its indentation', () => {
  // RuleTester 1.97.0 visits the absent TSModuleDeclaration.attributes when locating this diagnostic.
  const fixture = mkdtempSync(join(tmpdir(), 'oxlint-namespace-'));
  try {
    const plugin = new URL('../plugin.ts', import.meta.url).href;
    const vp = fileURLToPath(import.meta.resolve('vite-plus/bin'));
    const source = join(fixture, 'fixture.ts');
    writeFileSync(join(fixture, 'package.json'), '{"name":"lint-fixture","type":"module"}');
    writeFileSync(
      join(fixture, 'vite.config.ts'),
      `export default {
  lint: {
    jsPlugins: [{ name: 'slop', specifier: ${JSON.stringify(plugin)} }],
    rules: { 'slop/no-line-doc-comments': 'error' },
  },
};
`,
    );
    writeFileSync(
      source,
      `/**
 * A namespace.
 */
export namespace Inner {
  // A nested constant.
  export const value = 1;
}
`,
    );

    const args = [vp, 'lint', '--format', 'unix', 'fixture.ts'];
    const lint = spawnSync(process.execPath, args, { cwd: fixture, encoding: 'utf8' });
    assert.ifError(lint.error);
    assert.equal(lint.status, 1, lint.stderr || lint.stdout);
    expect(lint.stdout).toMatch(
      /^fixture\.ts:5:3: Line comments above a declaration .+ \[Error\/slop\(no-line-doc-comments\)\]$/m,
    );
    expect(lint.stdout).toContain('\n1 problem');

    const fix = spawnSync(process.execPath, [...args, '--fix'], { cwd: fixture, encoding: 'utf8' });
    assert.ifError(fix.error);
    assert.equal(fix.status, 0, fix.stderr || fix.stdout);
    expect(readFileSync(source, 'utf8')).toBe(`/**
 * A namespace.
 */
export namespace Inner {
  /**
   * A nested constant.
   */
  export const value = 1;
}
`);
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
});
