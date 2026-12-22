# Third-party licenses · Licencias de terceros

Focus/Space's own code is under [AGPL-3.0](LICENSE), © 2026 Pablo Gil Diaz (envyx10). This file lists what else is in, or loaded by, the app and under which terms.
*El código propio de Focus/Space está bajo [AGPL-3.0](LICENSE), © 2026 Pablo Gil Diaz (envyx10). Este archivo lista qué más contiene o carga la app y bajo qué condiciones.*

## What ships in the production bundle · Lo que va en el paquete de producción

These 202 packages (the runtime dependencies and everything they depend on) are compiled into the files served to users. 190 are MIT, 5 OFL-1.1 (the typefaces), 2 Apache-2.0, one MIT and Zlib, one CC0-1.0, one ISC, one BSD-3-Clause and one 0BSD: all permit commercial use and redistribution, and MIT, ISC and BSD ask that their copyright notice travels with the code (each package's own `LICENSE` file, in `node_modules`, is that notice).
*Estos 202 paquetes (las dependencias de ejecución y todo aquello de lo que dependen) se compilan en los archivos que reciben los usuarios. 190 son MIT, 5 OFL-1.1 (las tipografías), 2 Apache-2.0, uno MIT y Zlib, uno CC0-1.0, uno ISC, uno BSD-3-Clause y uno 0BSD: todas permiten el uso comercial y la redistribución, y MIT, ISC y BSD piden que su aviso de copyright acompañe al código (el archivo `LICENSE` de cada paquete, en `node_modules`, es ese aviso).*

### App and sync · App y sincronización

The Supabase client and its dependencies are only bundled when `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set; without them the app is local-only and the build leaves them out.
*El cliente de Supabase y sus dependencias solo entran en el paquete si están definidas `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`; sin ellas la app funciona solo en local y el build las deja fuera.*

| Package | Version | License |
|---|---|---|
| [@supabase/auth-js](https://github.com/supabase/supabase-js) | 2.118.0 | MIT |
| [@supabase/functions-js](https://github.com/supabase/supabase-js) | 2.118.0 | MIT |
| [@supabase/phoenix](https://github.com/supabase/phoenix) | 0.4.5 | MIT |
| [@supabase/postgrest-js](https://github.com/supabase/supabase-js) | 2.118.0 | MIT |
| [@supabase/realtime-js](https://github.com/supabase/supabase-js) | 2.118.0 | MIT |
| [@supabase/storage-js](https://github.com/supabase/supabase-js) | 2.118.0 | MIT |
| [@supabase/supabase-js](https://github.com/supabase/supabase-js) | 2.118.0 | MIT |
| [iceberg-js](https://github.com/supabase/iceberg-js) | 0.8.1 | MIT |
| [react](https://github.com/facebook/react) | 19.3.1 | MIT |
| [react-dom](https://github.com/facebook/react) | 19.3.1 | MIT |
| [scheduler](https://github.com/facebook/react) | 0.28.0 | MIT |
| [three](https://github.com/mrdoob/three.js) | 0.186.1 | MIT |
| [tslib](https://github.com/microsoft/tslib) | 2.8.1 | 0BSD |

### Markdown in task descriptions · Markdown en las descripciones de tareas

react-markdown, remark-gfm and rehype-highlight, plus what they depend on. They live in a separate chunk that is only downloaded when tasks are exported as a web page (HTML).
*react-markdown, remark-gfm y rehype-highlight, más aquello de lo que dependen. Van en un archivo aparte que solo se descarga al exportar las tareas como página web (HTML).*

| Package | Version | License |
|---|---|---|
| [@ungap/structured-clone](https://github.com/ungap/structured-clone) | 1.4.0 | ISC |
| [bail](https://github.com/wooorm/bail) | 2.0.2 | MIT |
| [ccount](https://github.com/wooorm/ccount) | 2.0.1 | MIT |
| [comma-separated-tokens](https://github.com/wooorm/comma-separated-tokens) | 2.0.3 | MIT |
| [decode-named-character-reference](https://github.com/wooorm/decode-named-character-reference) | 1.3.0 | MIT |
| [devlop](https://github.com/wooorm/devlop) | 1.1.0 | MIT |
| [escape-string-regexp](https://github.com/sindresorhus/escape-string-regexp) | 5.0.0 | MIT |
| [estree-util-is-identifier-name](https://github.com/syntax-tree/estree-util-is-identifier-name) | 3.0.0 | MIT |
| [extend](https://github.com/justmoon/node-extend) | 3.0.2 | MIT |
| [hast-util-to-jsx-runtime](https://github.com/syntax-tree/hast-util-to-jsx-runtime) | 2.3.7 | MIT |
| [hast-util-to-text](https://github.com/syntax-tree/hast-util-to-text) | 4.0.3 | MIT |
| [hast-util-whitespace](https://github.com/syntax-tree/hast-util-whitespace) | 3.0.0 | MIT |
| [highlight.js](https://github.com/highlightjs/highlight.js) | 11.11.2 | BSD-3-Clause |
| [html-url-attributes](https://github.com/rehypejs/rehype-minify/tree/main/packages/html-url-attributes) | 3.0.1 | MIT |
| [inline-style-parser](https://github.com/remarkablemark/inline-style-parser) | 0.2.9 | MIT |
| [is-plain-obj](https://github.com/sindresorhus/is-plain-obj) | 4.1.0 | MIT |
| [longest-streak](https://github.com/wooorm/longest-streak) | 3.1.0 | MIT |
| [lowlight](https://github.com/wooorm/lowlight) | 3.3.0 | MIT |
| [markdown-table](https://github.com/wooorm/markdown-table) | 3.1.0 | MIT |
| [mdast-util-find-and-replace](https://github.com/syntax-tree/mdast-util-find-and-replace) | 3.0.4 | MIT |
| [mdast-util-from-markdown](https://github.com/syntax-tree/mdast-util-from-markdown) | 2.1.0 | MIT |
| [mdast-util-gfm](https://github.com/syntax-tree/mdast-util-gfm) | 3.1.0 | MIT |
| [mdast-util-gfm-autolink-literal](https://github.com/syntax-tree/mdast-util-gfm-autolink-literal) | 2.0.1 | MIT |
| [mdast-util-gfm-footnote](https://github.com/syntax-tree/mdast-util-gfm-footnote) | 2.1.0 | MIT |
| [mdast-util-gfm-strikethrough](https://github.com/syntax-tree/mdast-util-gfm-strikethrough) | 2.0.1 | MIT |
| [mdast-util-gfm-table](https://github.com/syntax-tree/mdast-util-gfm-table) | 2.0.1 | MIT |
| [mdast-util-gfm-task-list-item](https://github.com/syntax-tree/mdast-util-gfm-task-list-item) | 2.0.0 | MIT |
| [mdast-util-phrasing](https://github.com/syntax-tree/mdast-util-phrasing) | 4.1.0 | MIT |
| [mdast-util-to-hast](https://github.com/syntax-tree/mdast-util-to-hast) | 13.2.1 | MIT |
| [mdast-util-to-markdown](https://github.com/syntax-tree/mdast-util-to-markdown) | 2.2.2 | MIT |
| [mdast-util-to-string](https://github.com/syntax-tree/mdast-util-to-string) | 4.0.0 | MIT |
| [micromark](https://github.com/micromark/micromark/tree/main/packages/micromark) | 4.0.3 | MIT |
| [micromark-core-commonmark](https://github.com/micromark/micromark/tree/main/packages/micromark-core-commonmark) | 2.0.4 | MIT |
| [micromark-extension-gfm](https://github.com/micromark/micromark-extension-gfm) | 3.0.0 | MIT |
| [micromark-extension-gfm-autolink-literal](https://github.com/micromark/micromark-extension-gfm-autolink-literal) | 2.1.0 | MIT |
| [micromark-extension-gfm-footnote](https://github.com/micromark/micromark-extension-gfm-footnote) | 2.1.0 | MIT |
| [micromark-extension-gfm-strikethrough](https://github.com/micromark/micromark-extension-gfm-strikethrough) | 2.1.0 | MIT |
| [micromark-extension-gfm-table](https://github.com/micromark/micromark-extension-gfm-table) | 2.1.2 | MIT |
| [micromark-extension-gfm-task-list-item](https://github.com/micromark/micromark-extension-gfm-task-list-item) | 2.1.0 | MIT |
| [micromark-factory-destination](https://github.com/micromark/micromark/tree/main/packages/micromark-factory-destination) | 2.0.1 | MIT |
| [micromark-factory-label](https://github.com/micromark/micromark/tree/main/packages/micromark-factory-label) | 2.0.1 | MIT |
| [micromark-factory-space](https://github.com/micromark/micromark/tree/main/packages/micromark-factory-space) | 2.1.0 | MIT |
| [micromark-factory-title](https://github.com/micromark/micromark/tree/main/packages/micromark-factory-title) | 2.0.1 | MIT |
| [micromark-factory-whitespace](https://github.com/micromark/micromark/tree/main/packages/micromark-factory-whitespace) | 2.0.1 | MIT |
| [micromark-util-character](https://github.com/micromark/micromark/tree/main/packages/micromark-util-character) | 2.1.1 | MIT |
| [micromark-util-chunked](https://github.com/micromark/micromark/tree/main/packages/micromark-util-chunked) | 2.0.1 | MIT |
| [micromark-util-classify-character](https://github.com/micromark/micromark/tree/main/packages/micromark-util-classify-character) | 2.0.1 | MIT |
| [micromark-util-combine-extensions](https://github.com/micromark/micromark/tree/main/packages/micromark-util-combine-extensions) | 2.0.1 | MIT |
| [micromark-util-decode-numeric-character-reference](https://github.com/micromark/micromark/tree/main/packages/micromark-util-decode-numeric-character-reference) | 2.0.2 | MIT |
| [micromark-util-decode-string](https://github.com/micromark/micromark/tree/main/packages/micromark-util-decode-string) | 2.0.1 | MIT |
| [micromark-util-edit-map](https://github.com/micromark/micromark/tree/main/packages/micromark-util-edit-map) | 1.0.0 | MIT |
| [micromark-util-html-tag-name](https://github.com/micromark/micromark/tree/main/packages/micromark-util-html-tag-name) | 2.0.1 | MIT |
| [micromark-util-normalize-identifier](https://github.com/micromark/micromark/tree/main/packages/micromark-util-normalize-identifier) | 2.0.1 | MIT |
| [micromark-util-resolve-all](https://github.com/micromark/micromark/tree/main/packages/micromark-util-resolve-all) | 2.0.1 | MIT |
| [micromark-util-sanitize-uri](https://github.com/micromark/micromark/tree/main/packages/micromark-util-sanitize-uri) | 2.0.1 | MIT |
| [micromark-util-subtokenize](https://github.com/micromark/micromark/tree/main/packages/micromark-util-subtokenize) | 2.1.0 | MIT |
| [property-information](https://github.com/wooorm/property-information) | 7.2.0 | MIT |
| [react-markdown](https://github.com/remarkjs/react-markdown) | 10.1.0 | MIT |
| [rehype-highlight](https://github.com/rehypejs/rehype-highlight) | 7.0.2 | MIT |
| [remark-gfm](https://github.com/remarkjs/remark-gfm) | 4.0.1 | MIT |
| [remark-parse](https://github.com/remarkjs/remark/tree/main/packages/remark-parse) | 11.0.0 | MIT |
| [remark-rehype](https://github.com/remarkjs/remark-rehype) | 11.1.2 | MIT |
| [space-separated-tokens](https://github.com/wooorm/space-separated-tokens) | 2.0.2 | MIT |
| [style-to-object](https://github.com/remarkablemark/style-to-object) | 2.0.2 | MIT |
| [trim-lines](https://github.com/wooorm/trim-lines) | 3.0.1 | MIT |
| [trough](https://github.com/wooorm/trough) | 2.2.0 | MIT |
| [unified](https://github.com/unifiedjs/unified) | 11.0.5 | MIT |
| [unist-util-is](https://github.com/syntax-tree/unist-util-is) | 6.0.1 | MIT |
| [unist-util-position](https://github.com/syntax-tree/unist-util-position) | 5.0.0 | MIT |
| [unist-util-stringify-position](https://github.com/syntax-tree/unist-util-stringify-position) | 4.0.0 | MIT |
| [unist-util-visit](https://github.com/syntax-tree/unist-util-visit) | 5.2.0 | MIT |
| [unist-util-visit-parents](https://github.com/syntax-tree/unist-util-visit-parents) | 6.1.0 | MIT |
| [vfile](https://github.com/vfile/vfile) | 6.0.3 | MIT |
| [vfile-message](https://github.com/vfile/vfile-message) | 4.0.3 | MIT |

The built app serves the full text of every one of these licenses, plus ours, at `/licenses.txt` (linked from Settings → About). It is generated at build time from `node_modules`; `licenses-plugin.ts` holds the list, a test checks it matches these tables, and the build fails if the bundle contains a package that is not on it.
*La app publicada sirve el texto completo de todas estas licencias, más la nuestra, en `/licenses.txt` (enlazado desde Ajustes → Acerca de). Se genera al compilar desde `node_modules`; `licenses-plugin.ts` guarda la lista, un test comprueba que coincide con estas tablas y el build falla si el paquete contiene una dependencia que no está en ella.*

Versions are the ones in `bun.lock` when this file was written; check it for the current ones.
*Las versiones son las de `bun.lock` al escribir este archivo; consúltalo para las actuales.*

### Task description editor · Editor de las descripciones de tareas

TipTap and the ProseMirror packages it is built on, plus Floating UI for its menus and marked for reading Markdown. They live in a separate chunk that is only downloaded when a task is opened. Code blocks are coloured with lowlight and highlight.js, listed above.
*TipTap y los paquetes de ProseMirror sobre los que está hecho, más Floating UI para sus menús y marked para leer Markdown. Van en un archivo aparte que solo se descarga al abrir una tarea. Los bloques de código se colorean con lowlight y highlight.js, que ya están en la lista de arriba.*

| Package | Version | License |
|---|---|---|
| [@floating-ui/core](https://github.com/floating-ui/floating-ui) | 1.8.0 | MIT |
| [@floating-ui/dom](https://github.com/floating-ui/floating-ui) | 1.8.0 | MIT |
| [@floating-ui/utils](https://github.com/floating-ui/floating-ui) | 0.2.12 | MIT |
| [@tiptap/core](https://github.com/ueberdosis/tiptap) | 3.35.3 | MIT |
| [@tiptap/extension-blockquote](https://github.com/ueberdosis/tiptap) | 3.35.3 | MIT |
| [@tiptap/extension-bold](https://github.com/ueberdosis/tiptap) | 3.35.3 | MIT |
| [@tiptap/extension-bubble-menu](https://github.com/ueberdosis/tiptap) | 3.35.3 | MIT |
| [@tiptap/extension-code](https://github.com/ueberdosis/tiptap) | 3.35.3 | MIT |
| [@tiptap/extension-code-block](https://github.com/ueberdosis/tiptap) | 3.35.3 | MIT |
| [@tiptap/extension-code-block-lowlight](https://github.com/ueberdosis/tiptap) | 3.35.3 | MIT |
| [@tiptap/extension-document](https://github.com/ueberdosis/tiptap) | 3.35.3 | MIT |
| [@tiptap/extension-floating-menu](https://github.com/ueberdosis/tiptap) | 3.35.3 | MIT |
| [@tiptap/extension-hard-break](https://github.com/ueberdosis/tiptap) | 3.35.3 | MIT |
| [@tiptap/extension-heading](https://github.com/ueberdosis/tiptap) | 3.35.3 | MIT |
| [@tiptap/extension-horizontal-rule](https://github.com/ueberdosis/tiptap) | 3.35.3 | MIT |
| [@tiptap/extension-image](https://github.com/ueberdosis/tiptap) | 3.35.3 | MIT |
| [@tiptap/extension-italic](https://github.com/ueberdosis/tiptap) | 3.35.3 | MIT |
| [@tiptap/extension-link](https://github.com/ueberdosis/tiptap) | 3.35.3 | MIT |
| [@tiptap/extension-list](https://github.com/ueberdosis/tiptap) | 3.35.3 | MIT |
| [@tiptap/extension-paragraph](https://github.com/ueberdosis/tiptap) | 3.35.3 | MIT |
| [@tiptap/extension-strike](https://github.com/ueberdosis/tiptap) | 3.35.3 | MIT |
| [@tiptap/extension-table](https://github.com/ueberdosis/tiptap) | 3.35.3 | MIT |
| [@tiptap/extension-text](https://github.com/ueberdosis/tiptap) | 3.35.3 | MIT |
| [@tiptap/extension-underline](https://github.com/ueberdosis/tiptap) | 3.35.3 | MIT |
| [@tiptap/extensions](https://github.com/ueberdosis/tiptap) | 3.35.3 | MIT |
| [@tiptap/markdown](https://github.com/ueberdosis/tiptap) | 3.35.3 | MIT |
| [@tiptap/pm](https://github.com/ueberdosis/tiptap) | 3.35.3 | MIT |
| [@tiptap/react](https://github.com/ueberdosis/tiptap) | 3.35.3 | MIT |
| [@tiptap/starter-kit](https://github.com/ueberdosis/tiptap) | 3.35.3 | MIT |
| [fast-equals](https://github.com/planttheidea/fast-equals) | 5.4.6 | MIT |
| [linkifyjs](https://github.com/nfrasser/linkifyjs) | 4.4.0 | MIT |
| [marked](https://github.com/markedjs/marked) | 17.0.6 | MIT |
| [orderedmap](https://github.com/marijnh/orderedmap) | 2.1.1 | MIT |
| [prosemirror-commands](https://code.haverbeke.berlin/prosemirror/prosemirror-commands) | 1.7.2 | MIT |
| [prosemirror-dropcursor](https://code.haverbeke.berlin/prosemirror/prosemirror-dropcursor) | 1.8.4 | MIT |
| [prosemirror-gapcursor](https://github.com/prosemirror/prosemirror-gapcursor) | 1.4.1 | MIT |
| [prosemirror-history](https://code.haverbeke.berlin/prosemirror/prosemirror-history) | 1.5.2 | MIT |
| [prosemirror-keymap](https://github.com/prosemirror/prosemirror-keymap) | 1.2.3 | MIT |
| [prosemirror-model](https://code.haverbeke.berlin/prosemirror/prosemirror-model) | 1.25.13 | MIT |
| [prosemirror-schema-list](https://code.haverbeke.berlin/prosemirror/prosemirror-schema-list) | 1.6.1 | MIT |
| [prosemirror-state](https://github.com/prosemirror/prosemirror-state) | 1.4.4 | MIT |
| [prosemirror-tables](https://github.com/ProseMirror/prosemirror-tables) | 1.8.5 | MIT |
| [prosemirror-transform](https://code.haverbeke.berlin/prosemirror/prosemirror-transform) | 1.12.7 | MIT |
| [prosemirror-view](https://code.haverbeke.berlin/prosemirror/prosemirror-view) | 1.44.0 | MIT |
| [rope-sequence](https://github.com/marijnh/rope-sequence) | 1.3.4 | MIT |
| [use-sync-external-store](https://github.com/react/react) | 1.7.0 | MIT |
| [w3c-keyname](https://github.com/marijnh/w3c-keyname) | 2.2.8 | MIT |

### Whiteboard · Pizarra

[Excalidraw](https://excalidraw.com) and what it needs, in a chunk that only loads when a whiteboard is opened. Its Mermaid importer and its font trimming are left out.
*[Excalidraw](https://excalidraw.com) y lo que necesita, en un trozo que solo se carga al abrir una pizarra. Su importador de Mermaid y su recorte de tipografías no se incluyen.*

| Package | Version | License |
|---|---|---|
| [@babel/runtime](https://github.com/babel/babel) | 7.29.10 | MIT |
| [@braintree/sanitize-url](https://github.com/braintree/sanitize-url) | 6.0.2 | MIT |
| [@excalidraw/excalidraw](https://github.com/excalidraw/excalidraw) | 0.18.1 | MIT |
| [@excalidraw/laser-pointer](https://github.com/excalidraw/laser-pointer) | 1.3.1 | MIT |
| [@floating-ui/react-dom](https://github.com/floating-ui/floating-ui) | 2.1.10 | MIT |
| [@radix-ui/primitive](https://github.com/radix-ui/primitives) | 1.1.1 | MIT |
| [@radix-ui/react-arrow](https://github.com/radix-ui/primitives) | 1.1.2 | MIT |
| [@radix-ui/react-collection](https://github.com/radix-ui/primitives) | 1.0.1 | MIT |
| [@radix-ui/react-compose-refs](https://github.com/radix-ui/primitives) | 1.1.1 | MIT |
| [@radix-ui/react-context](https://github.com/radix-ui/primitives) | 1.1.1 | MIT |
| [@radix-ui/react-direction](https://github.com/radix-ui/primitives) | 1.0.0 | MIT |
| [@radix-ui/react-dismissable-layer](https://github.com/radix-ui/primitives) | 1.1.5 | MIT |
| [@radix-ui/react-focus-guards](https://github.com/radix-ui/primitives) | 1.1.1 | MIT |
| [@radix-ui/react-focus-scope](https://github.com/radix-ui/primitives) | 1.1.2 | MIT |
| [@radix-ui/react-id](https://github.com/radix-ui/primitives) | 1.1.0 | MIT |
| [@radix-ui/react-popover](https://github.com/radix-ui/primitives) | 1.1.6 | MIT |
| [@radix-ui/react-popper](https://github.com/radix-ui/primitives) | 1.2.2 | MIT |
| [@radix-ui/react-portal](https://github.com/radix-ui/primitives) | 1.1.4 | MIT |
| [@radix-ui/react-presence](https://github.com/radix-ui/primitives) | 1.1.2 | MIT |
| [@radix-ui/react-primitive](https://github.com/radix-ui/primitives) | 2.0.2 | MIT |
| [@radix-ui/react-roving-focus](https://github.com/radix-ui/primitives) | 1.0.2 | MIT |
| [@radix-ui/react-slot](https://github.com/radix-ui/primitives) | 1.1.2 | MIT |
| [@radix-ui/react-tabs](https://github.com/radix-ui/primitives) | 1.0.2 | MIT |
| [@radix-ui/react-use-callback-ref](https://github.com/radix-ui/primitives) | 1.1.0 | MIT |
| [@radix-ui/react-use-controllable-state](https://github.com/radix-ui/primitives) | 1.1.0 | MIT |
| [@radix-ui/react-use-escape-keydown](https://github.com/radix-ui/primitives) | 1.1.0 | MIT |
| [@radix-ui/react-use-layout-effect](https://github.com/radix-ui/primitives) | 1.1.0 | MIT |
| [@radix-ui/react-use-size](https://github.com/radix-ui/primitives) | 1.1.0 | MIT |
| [aria-hidden](https://github.com/theKashey/aria-hidden) | 1.2.6 | MIT |
| [browser-fs-access](https://github.com/GoogleChromeLabs/browser-fs-access) | 0.29.1 | Apache-2.0 |
| [canvas-roundrect-polyfill](https://github.com/Kaiido/roundRect) | 0.0.1 | MIT |
| [clsx](https://github.com/lukeed/clsx) | 1.1.1 | MIT |
| [crc-32](https://github.com/SheetJS/js-crc32) | 0.3.0 | Apache-2.0 |
| [es6-promise-pool](https://github.com/timdp/es6-promise-pool) | 2.5.0 | MIT |
| [fractional-indexing](https://github.com/rocicorp/fractional-indexing) | 3.2.0 | CC0-1.0 |
| [fuzzy](https://github.com/mattyork/fuzzy) | 0.1.3 | MIT |
| [get-nonce](https://github.com/theKashey/get-nonce) | 1.0.1 | MIT |
| [hachure-fill](https://github.com/pshihn/hachure-fill) | 0.5.2 | MIT |
| [image-blob-reduce](https://github.com/nodeca/image-blob-reduce) | 3.0.1 | MIT |
| [jotai](https://github.com/pmndrs/jotai) | 2.11.0 | MIT |
| [jotai-scope](https://github.com/jotaijs/jotai-scope) | 0.7.2 | MIT |
| [lodash.debounce](https://github.com/lodash/lodash) | 4.0.8 | MIT |
| [lodash.throttle](https://github.com/lodash/lodash) | 4.1.1 | MIT |
| [nanoid](https://github.com/ai/nanoid) | 3.3.3 | MIT |
| [open-color](https://github.com/yeun/open-color) | 1.9.1 | MIT |
| [pako](https://github.com/nodeca/pako) | 2.0.3 | MIT AND Zlib |
| [path-data-parser](https://github.com/pshihn/path-data-parser) | 0.1.0 | MIT |
| [perfect-freehand](https://github.com/steveruizok/perfect-freehand) | 1.2.0 | MIT |
| [pica](https://github.com/nodeca/pica) | 7.1.1 | MIT |
| [png-chunk-text](https://github.com/hughsk/png-chunk-text) | 1.0.0 | MIT |
| [png-chunks-encode](https://github.com/hughsk/png-chunks-encode) | 1.0.0 | MIT |
| [png-chunks-extract](https://github.com/hughsk/png-chunks-extract) | 1.0.0 | MIT |
| [points-on-curve](https://github.com/pshihn/bezier-points) | 1.0.1 | MIT |
| [points-on-path](https://github.com/pshihn/points-on-path) | 0.2.1 | MIT |
| [react-remove-scroll](https://github.com/theKashey/react-remove-scroll) | 2.7.2 | MIT |
| [react-remove-scroll-bar](https://github.com/theKashey/react-remove-scroll-bar) | 2.3.9 | MIT |
| [react-style-singleton](https://github.com/theKashey/react-style-singleton) | 2.2.3 | MIT |
| [roughjs](https://github.com/pshihn/rough) | 4.6.4 | MIT |
| [sliced](https://github.com/aheckmann/sliced) | 1.0.1 | MIT |
| [tunnel-rat](https://github.com/pmndrs/tunnel-rat) | 0.1.2 | MIT |
| [use-callback-ref](https://github.com/theKashey/use-callback-ref/) | 1.3.3 | MIT |
| [use-sidecar](https://github.com/theKashey/use-sidecar) | 1.1.3 | MIT |
| [zustand](https://github.com/pmndrs/zustand) | 4.5.7 | MIT |

## Landing page (`landing/`) · Página del producto

The landing is a separate build (`bun run build:landing`). Besides React and three.js (above), it ships one more package:
*La landing es un build aparte (`bun run build:landing`). Además de React y three.js (arriba), incluye un paquete más:*

| Package | Version | License |
|---|---|---|
| [gsap](https://gsap.com) | 3.15.1 | [Standard "no charge" license](https://gsap.com/standard-license) |

GSAP is free to use, including commercially; its license is not an open-source one and it is not part of the app's own bundle.
*GSAP es de uso gratuito, también comercial; su licencia no es de código abierto y no forma parte del paquete de la app.*

As an additional permission under section 7 of the AGPL-3.0, you may combine the landing page (`landing/`, with the app's code it imports), or a modified version of it, with GSAP and distribute the result; everything other than GSAP stays under the AGPL-3.0.
*Como permiso adicional según la sección 7 de la AGPL-3.0, puedes combinar la landing (`landing/`, con el código de la app que importa), o una versión modificada, con GSAP y distribuir el resultado; todo lo que no es GSAP sigue bajo la AGPL-3.0.*

## Self-hosted server (`server/`) · Servidor propio

The Docker image's server (accounts, through better-auth) bundles these 15 packages into `server.js`. All are MIT. None of them reaches the browser: the app talks to the server with plain `fetch`. Telemetry is switched off in `server/accounts.ts`.
*El servidor de la imagen Docker (las cuentas, con better-auth) empaqueta estos 15 paquetes en `server.js`. Todos son MIT. Ninguno llega al navegador: la app habla con el servidor con `fetch`. La telemetría está desactivada en `server/accounts.ts`.*

| Package | Version | License |
|---|---|---|
| [@better-auth/core](https://github.com/better-auth/better-auth) | 1.7.31 | MIT |
| [@better-auth/kysely-adapter](https://github.com/better-auth/better-auth) | 1.7.31 | MIT |
| [@better-auth/memory-adapter](https://github.com/better-auth/better-auth) | 1.7.31 | MIT |
| [@better-auth/telemetry](https://github.com/better-auth/better-auth) | 1.7.31 | MIT |
| [@better-auth/utils](https://github.com/better-auth/utils) | 0.5.3 | MIT |
| [@better-fetch/fetch](https://github.com/bekacru/better-fetch) | 1.3.3 | MIT |
| [@noble/ciphers](https://github.com/paulmillr/noble-ciphers) | 2.5.0 | MIT |
| [@noble/hashes](https://github.com/paulmillr/noble-hashes) | 2.5.1 | MIT |
| [better-auth](https://github.com/better-auth/better-auth) | 1.7.31 | MIT |
| [better-call](https://github.com/bekacru/better-call) | 1.4.6 | MIT |
| [defu](https://github.com/unjs/defu) | 6.1.7 | MIT |
| [jose](https://github.com/panva/jose) | 6.3.1 | MIT |
| [kysely](https://github.com/kysely-org/kysely) | 0.29.10 | MIT |
| [rou3](https://github.com/h3js/rou3) | 0.9.2 | MIT |
| [zod](https://github.com/colinhacks/zod) | 4.6.7 | MIT |

## Development tools (not shipped) · Herramientas de desarrollo (no se publican)

`@testing-library/*`, `@types/*`, `@vitejs/plugin-react`, `jsdom`, `oxlint`, `vite` and `vitest` are MIT. `typescript` and `fake-indexeddb` are Apache-2.0. They are only used to build and test the project.

## Typefaces · Tipografías

The typefaces come as npm packages from [Fontsource](https://fontsource.org) and are served by the app itself: no font service is asked for anything. All are under the [SIL Open Font License 1.1](https://openfontlicense.org), which allows free use, including commercial.
*Las tipografías llegan como paquetes npm de [Fontsource](https://fontsource.org) y las sirve la propia app: no se pide nada a ningún servicio de fuentes. Todas tienen la SIL Open Font License 1.1, que permite el uso libre, también comercial.*

| Package | Version | License |
|---|---|---|
| [@fontsource/inter-tight](https://github.com/fontsource/font-files) | 5.3.1 | OFL-1.1 |
| [@fontsource/jetbrains-mono](https://github.com/fontsource/font-files) | 5.3.1 | OFL-1.1 |
| [@fontsource/space-grotesk](https://github.com/fontsource/font-files) | 5.3.1 | OFL-1.1 |
| [@fontsource/syne](https://github.com/fontsource/font-files) | 5.3.1 | OFL-1.1 |
| [@fontsource/unbounded](https://github.com/fontsource/font-files) | 5.3.1 | OFL-1.1 |

| Typeface | Used for |
|---|---|
| Inter Tight | Interface text |
| Space Grotesk | Clock face "Grotesk" |
| Syne | Clock face "Syne" (default) |
| JetBrains Mono | Clock face "Mono" |
| Unbounded | Clock face "Unbounded" |

"Suiza" (Swiss) uses Inter Tight.

The whiteboard's typefaces come inside the Excalidraw package and are served by the app itself, only when a drawing uses them: Assistant, Cascadia Code, Excalifont, Lilita One, Nunito and Virgil are under the SIL Open Font License 1.1, and Comic Shanns is MIT. Their notices are in `licenses.txt`.
*Las tipografías de la pizarra vienen en el paquete de Excalidraw y las sirve la propia app, solo cuando un dibujo las usa: Assistant, Cascadia Code, Excalifont, Lilita One, Nunito y Virgil tienen la SIL Open Font License 1.1, y Comic Shanns es MIT. Sus avisos están en `licenses.txt`.*

## Sounds · Sonidos

All ambient sounds, the keyboard recordings and the end-of-phase chime are **CC0 1.0** recordings from [Freesound](https://freesound.org) (public domain: no attribution is required). Each file, its author and its URL are in [public/sounds/CREDITS.md](public/sounds/CREDITS.md). The keyboard files are trimmed excerpts, mixed down to mono, level-matched and looped with a short crossfade.

The migraine, frequency and spatial channels are not recordings: [`src/audio/synth.ts`](src/audio/synth.ts) generates them in the browser, so they are part of the code and under its license.
*Los canales de migraña, frecuencias y espacial no son grabaciones: [`src/audio/synth.ts`](src/audio/synth.ts) los genera en el navegador, así que forman parte del código y de su licencia.*

## Lofi radio · Radio lofi

The radio is an official YouTube embed (the IFrame Player API). The streams are not part of this repository and belong to their owners; YouTube's [Terms of Service](https://www.youtube.com/t/terms) apply. Focus/Space does not download, record or redistribute them.

## Guided meditations · Meditaciones guiadas

The Breathe view offers three short voice-guided practices per language. None of them is part of this repository, and none is CC0; the app plays them only when the user picks one, and credits them where they play.

- **English:** [UCLA Mindful](https://www.uclahealth.org/programs/marc/free-guided-meditations/guided-meditations) (Mindful Awareness Research Center, UCLA Health), recorded by Diana Winston. © The Regents of the University of California, licensed [CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/): streamed unmodified from UCLA's CDN. The NonCommercial term means they must come out if the app is ever monetised.
- **Spanish:** [UC San Diego Center for Mindfulness](https://cih.ucsd.edu/mindfulness/guided-audio-video). © The Regents of the University of California, all rights reserved: played only through SoundCloud's official embedded player, which the publisher enables, under [SoundCloud's terms](https://soundcloud.com/terms-of-use), the same arrangement the radio has with YouTube. Never downloaded or copied.

*La vista Respirar ofrece tres prácticas breves guiadas por voz en cada idioma. Ninguna forma parte del repositorio ni es CC0; la app solo las reproduce cuando el usuario elige una, y las acredita donde suenan. Inglés: UCLA Mindful, grabadas por Diana Winston, CC BY-NC-ND 4.0, desde el CDN de UCLA y sin modificar (habría que quitarlas si la app llegara a monetizarse). Español: UC San Diego Center for Mindfulness, todos los derechos reservados, reproducidas solo con el reproductor oficial de SoundCloud que el editor tiene activado, como la radio con YouTube; nunca se descargan ni se copian.*

## Logo and name · Logo y nombre

The name, logo and icons are not under the AGPL: see [TRADEMARK.md](TRADEMARK.md).
*El nombre, el logo y los iconos no están bajo la AGPL: ver [TRADEMARK.md](TRADEMARK.md).*

## Trademarks · Marcas

"Cherry MX" is a trademark of Cherry GmbH, used only to describe the recorded switches. "Pomodoro Technique" is a registered trademark of Francesco Cirillo. React, Three.js, Supabase, Vite, TypeScript, YouTube, Google Fonts and the rest are trademarks of their owners and appear only to name the technologies used. Focus/Space is independent and not affiliated with or endorsed by any of them.
