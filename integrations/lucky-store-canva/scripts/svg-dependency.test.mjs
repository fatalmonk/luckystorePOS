import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";

const require = createRequire(import.meta.url);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><style>.icon > path[data-kind="primary"] { fill: red; } .unused { fill: blue; }</style><g class="icon"><path data-kind="primary" d="M0 0h10v10z"/></g></svg>`;

// Until SVGO supports css-what 8 upstream, exercise both actual consumer chains.
for (const consumer of ["@svgr/plugin-svgo", "postcss-svgo"]) {
  test(`${consumer} preserves matched SVG styles with the patched parser`, () => {
    const consumerRequire = createRequire(require.resolve(consumer));
    const { optimize } = consumerRequire("svgo");
    const { data } = optimize(svg, { multipass: true });
    assert.match(data, /<path\b/);
    assert.match(data, /(?:style="fill:red"|fill="red")/);
    assert.doesNotMatch(data, /\.unused|fill:blue/);
  });
}
