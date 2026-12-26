/**
 * Tests for scripts/lib/skill-frontmatter.js
 *
 * Run: node --test scripts/lib/tests/test-skill-frontmatter.js
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { parseFrontmatter } = require("../skill-frontmatter.js");

const parse = (text) => parseFrontmatter(text.split("\n")).fields;

describe("parseFrontmatter", () => {
  it("reads a one-line flow list as written", () => {
    assert.equal(
      parse("---\ntools: [read, edit]\n---\n").tools,
      "[read, edit]",
    );
  });

  it("joins a prettier-wrapped flow list into one line", () => {
    const fields = parse(
      "---\ntools:\n  [\n    read,\n    io.github.github/github-mcp-server/*,\n  ]\nname: x\n---\n",
    );
    assert.equal(fields.tools, "[read, io.github.github/github-mcp-server/*,]");
    assert.equal(fields.name, "x");
  });

  it("joins a flow list that opens on the key line", () => {
    const fields = parse('---\nagents: ["a",\n  "b"]\n---\n');
    assert.equal(fields.agents, '["a", "b"]');
  });

  it("still folds a block scalar", () => {
    assert.equal(
      parse("---\ndescription: >-\n  one\n  two\n---\n").description,
      "one two",
    );
  });
});
