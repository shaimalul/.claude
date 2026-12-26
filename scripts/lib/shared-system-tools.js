/**
 * Which MCP and extension tools belong to a shared system (GitHub, Atlassian),
 * and which of them write to it. A read is a tool named for reading (get, list,
 * search, read, fetch, lookup); any other tool of those servers is a write.
 */

const GITHUB_READ = /(?:^|[_-])(?:get|list|search)_\w+$|_(?:read|get|list|search)$/;
const VSCODE_GITHUB = /^github-pull-request_/;
const VSCODE_GITHUB_READ = /fetch|search|get|list|read|active|open|render|form|suggest|status/i;
const ATLASSIAN_READ = /(?:^|[_-])(?:(?:get|list|search|lookup|fetch)[A-Z]\w*|search|fetch|discover|atlassianUserInfo|executeRead)$/;
// Context7 lives in the io.github.upstash namespace; with Claude Code's `mcp__` prefix it would read as a GitHub MCP tool
const NOT_GITHUB = /io[._-]github[._-]upstash/gi;

const isGithubMcp = toolName => {
  const named = toolName.replace(NOT_GITHUB, '');
  return /github/i.test(named) && /mcp/i.test(named);
};
const isAtlassian = toolName => /atlassian/i.test(toolName);

/** Whether the tool talks to GitHub or Atlassian, so its arguments name remote content, never local files */
function isSharedSystemTool(toolName) {
  return isGithubMcp(toolName) || VSCODE_GITHUB.test(toolName) || isAtlassian(toolName);
}

/** Which shared system an MCP or extension tool writes to, or '' for a read or an unrelated tool */
function mcpWriteTarget(toolName) {
  if (isGithubMcp(toolName) && !GITHUB_READ.test(toolName)) return 'GitHub';
  if (VSCODE_GITHUB.test(toolName) && !VSCODE_GITHUB_READ.test(toolName.slice('github-pull-request_'.length))) return 'GitHub';
  if (isAtlassian(toolName) && !ATLASSIAN_READ.test(toolName)) return 'Atlassian';
  return '';
}

module.exports = { isSharedSystemTool, mcpWriteTarget };
