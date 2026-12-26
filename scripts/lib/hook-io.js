/**
 * Hook stdin and stderr I/O, per the hook contract at https://code.claude.com/docs/en/hooks
 */


/**
 * Read JSON from stdin (for hook input)
 */
async function readStdinJson() {
  return new Promise((resolve, reject) => {
    let data = '';

    process.stdin.setEncoding('utf8');
    process.stdin.on('data', chunk => {
      data += chunk;
    });

    process.stdin.on('end', () => {
      try {
        if (data.trim()) {
          resolve(JSON.parse(data));
        } else {
          resolve({});
        }
      } catch (err) {
        reject(err);
      }
    });

    process.stdin.on('error', reject);
  });
}

/**
 * Log to stderr (visible to the user)
 */
function log(message) {
  console.error(message);
}

/**
 * Write a hook decision to stdout, where the host reads it as JSON
 */
function output(data) {
  console.log(typeof data === 'object' ? JSON.stringify(data) : data);
}

module.exports = {
  readStdinJson,
  log,
  output
};
