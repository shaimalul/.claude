/**
 * The page contract for canvas figures: a scene file beside the fragment, a title and a caption,
 * a scene the vendored architecture-canvas validator passes, and a map too big for an ordinary figure.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { leafBlocks, attr, textOf, elements, problem } = require('./html-scan');
const { VENDOR } = require('./canvas');

const VALIDATE = path.join(VENDOR, 'scripts', 'validate.js');
const MIN_BOXES = 13;
const MAX_BOXES = 30;
const SCENE_NAME = /^[\w.-]+\.js$/;

/** The validator's ERROR lines and box count for one scene file */
function validateScene(file) {
  const { stdout } = spawnSync(process.execPath, [VALIDATE, file], { encoding: 'utf8' });
  const errors = stdout.split('\n').filter(line => line.startsWith('ERROR ')).map(line => line.slice(6));
  const boxes = Number(/(\d+) boxes/.exec(stdout)?.[1] ?? 0);
  return { errors, boxes };
}

function sceneProblems(file) {
  const { errors, boxes } = validateScene(file);
  if (errors.length) return errors.slice(0, 5).map(e => problem('hr/canvas-scene', `${path.basename(file)}: ${e}`));
  return boxes >= MIN_BOXES && boxes <= MAX_BOXES ? [] : [problem('hr/canvas-size',
    `${path.basename(file)} has ${boxes} boxes: a canvas holds ${MIN_BOXES} to ${MAX_BOXES}. Draw 12 or fewer as a figure (FIGURES.md), and split a bigger map into two canvases`)];
}

/** Every canvas problem in a fragment whose scene files sit in `dir` */
function canvasProblems(content, dir) {
  return leafBlocks(content, 'figure', 'canvas').flatMap(({ open, inner }) => {
    const scene = attr(open, 'data-scene') || '';
    const file = path.join(dir, scene);
    const framed = attr(open, 'data-title')?.trim() && textOf(elements(inner, 'figcaption')[0]?.inner || '');
    if (!SCENE_NAME.test(scene) || !fs.existsSync(file) || !framed) {
      return [problem('hr/canvas', 'a canvas is <figure class="canvas" data-scene="name.scene.js" data-title="…"> with a <figcaption>, and its scene file sits beside the fragment')];
    }
    return sceneProblems(file);
  });
}

module.exports = { canvasProblems };
