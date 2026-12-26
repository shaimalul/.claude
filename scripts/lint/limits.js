/**
 * The size limits the lint enforces: lines per file, per function, per React
 * component, per class, and the deepest block nesting.
 */

const LIMITS = { fileLines: 150, functionLines: 30, componentLines: 100, classLines: 200, depth: 3 };

module.exports = { LIMITS };
