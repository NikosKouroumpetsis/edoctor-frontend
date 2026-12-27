# The two plugins of the texts' compiler

`project.inlang/settings.json` names them by path in `modules`. They used to come from `cdn.jsdelivr.net` on every compile,
as `@4` and `@2`: another file on another day, and without a network a site with no texts, with exit code 0.

They are the published `dist/index.js` of each npm package, byte for byte. Never edit or format them: Prettier and ESLint skip
this folder, and `tests/architecture/i18n-plugins.test.ts` compares each file with the sum below.

| File | npm package | Licence | SHA-256 |
| --- | --- | --- | --- |
| `plugin-message-format-4.6.0.js` | `@inlang/plugin-message-format` 4.6.0 | MIT, Copyright (c) 2024 Opral US Inc. | `e075989468c5ce0820ac0030044a645a3c979987348b1657b8af6d716b6ad704` |
| `plugin-m-function-matcher-2.4.6.js` | `@inlang/plugin-m-function-matcher` 2.4.6 | MIT, Copyright (c) 2026 General Translation, Inc. | `0c15be7f8f267e645bc82d2f81cd0371efabd2908cb5a04140da6345f06a2d65` |

- The first reads `messages/{locale}.json`. The second serves the editor's extension only (Sherlock); the compile takes nothing
  from it.
- They stay out of `project.inlang/`: inlang writes a `.gitignore` there that leaves out everything but `settings.json`.
- A new version: take `dist/index.js` from the npm package, name the file by its version, and change `modules`, this table and
  nothing else. `bun run check` must leave the same texts.

## MIT License (both)

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation
files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy,
modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software
is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES
OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR
IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
