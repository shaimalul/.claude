/**
 * Markdown helpers for the review prompt builder: read a section under a heading,
 * the body of a fenced block, and fill `{{SLOT}}` placeholders.
 */

/** The body under a markdown heading, up to the next heading of the same or a higher level */
function section(markdown, heading) {
  const out = [];
  let fence = false;
  let level = 0;
  for (const line of markdown.split('\n')) {
    const match = !fence && /^(#+) (.*)$/.exec(line);
    if (line.startsWith('```')) fence = !fence;
    if (level && match && match[1].length <= level) break;
    if (level) out.push(line);
    else if (match && match[2] === heading) level = match[1].length;
  }
  if (!level) throw new Error(`no section "${heading}"`);
  return out.join('\n').trim();
}

const optionalSection = (markdown, heading) => {
  try {
    return section(markdown, heading);
  } catch {
    return '';
  }
};

const fenced = text => {
  const match = /```[a-z]*\n([\s\S]*?)\n```/.exec(text);
  if (!match) throw new Error('no fenced block');
  return match[1];
};

/** One pass, so inserted text is never re-scanned; a slot with no value is an error */
const fill = (text, values) =>
  text.replace(/\{\{([A-Z_]+)\}\}/g, (slot, key) => {
    if (!(key in values)) throw new Error(`no value for ${slot}`);
    return values[key];
  });

const bullets = lines => lines.map(line => `- ${line}`).join('\n');

module.exports = { section, optionalSection, fenced, fill, bullets };
