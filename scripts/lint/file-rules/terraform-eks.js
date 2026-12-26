/**
 * Terraform rules from aws-eks-patterns: an EKS cluster encrypts its secrets
 * with KMS and ships the api, audit, and authenticator control-plane logs, and
 * a CloudWatch log group sets how long it keeps logs.
 */

const { problem } = require('./common');

const CONTROL_PLANE_LOGS = ['api', 'audit', 'authenticator'];

function clusterProblem(block) {
  const logTypes = /enabled_cluster_log_types\s*=\s*\[([^\]]*)\]/.exec(block.body)?.[1] || '';
  const missingLogs = CONTROL_PLANE_LOGS.filter(type => !new RegExp(`"${type}"`).test(logTypes));
  const encrypted = /^\s*encryption_config\s*\{/m.test(block.body);
  if (encrypted && !missingLogs.length) return null;
  const gaps = [...(encrypted ? [] : ['an encryption_config block (KMS for secrets)']), ...(missingLogs.length ? [`the ${missingLogs.join(', ')} control-plane logs`] : [])];
  return problem('tf/eks-hardening', block.line, `EKS cluster "${block.labels[1]}" is missing ${gaps.join(' and ')}.`);
}

/** Problems of the top-level resource blocks of a .tf file */
function eksProblems(list) {
  return list.filter(block => block.kind === 'resource').map(block => {
    if (block.labels[0] === 'aws_eks_cluster') return clusterProblem(block);
    if (block.labels[0] === 'aws_cloudwatch_log_group' && !/^\s*retention_in_days\s*=/m.test(block.body)) {
      return problem('tf/log-retention', block.line, `Log group "${block.labels[1]}" keeps logs forever. Set retention_in_days.`);
    }
    return null;
  }).filter(Boolean);
}

module.exports = { eksProblems };
