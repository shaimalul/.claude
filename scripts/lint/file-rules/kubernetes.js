/**
 * Kubernetes manifest rules from aws-eks-patterns: images pinned to a version,
 * resource requests and a memory limit, a readiness probe on long-running
 * workloads, a non-root user, AWS access through IRSA instead of static keys,
 * and spec.ingressClassName instead of the deprecated annotation. Any YAML
 * file comes here; only documents with apiVersion and kind are checked, and
 * Helm templates ({{ }}) and patches (containers with no image) are left alone.
 */

const { problem } = require('./common');
const { parseDocuments, LINE, KEY_LINES } = require('./yaml-lite');

const WORKLOADS = new Set(['Deployment', 'StatefulSet', 'DaemonSet', 'ReplicaSet', 'Job', 'CronJob', 'Rollout']);
const SERVING = new Set(['Deployment', 'StatefulSet', 'Rollout']);
const STATIC_KEYS = new Set(['AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY']);

function podSpecOf(doc) {
  if (doc.kind === 'Pod') return doc.spec;
  if (doc.kind === 'CronJob') return doc.spec?.jobTemplate?.spec?.template?.spec;
  return WORKLOADS.has(doc.kind) ? doc.spec?.template?.spec : null;
}

const list = value => (Array.isArray(value) ? value.filter(item => item && typeof item === 'object') : []);
const nonRoot = context => context?.runAsNonRoot === 'true' || /^[1-9]\d*$/.test(context?.runAsUser || '');

function imageProblem(container) {
  const image = container.image || '';
  const tag = /:([^:/@]+)$/.exec(image)?.[1];
  if (!image || image.includes('@') || (tag && tag !== 'latest')) return [];
  return [problem('k8s/image-tag', container[KEY_LINES].image, `${image} floats. Pin the image to a version tag or digest, never latest.`)];
}

function containerProblems(doc, container) {
  const problems = [...imageProblem(container)];
  list(container.env).filter(item => STATIC_KEYS.has(item.name)).forEach(item => {
    problems.push(problem('k8s/no-aws-keys', item[LINE], `${item.name} in the pod is a static AWS key. Grant AWS access with IRSA (eks.amazonaws.com/role-arn on the ServiceAccount) or EKS Pod Identity.`));
  });
  if (!WORKLOADS.has(doc.kind)) return problems;
  if (!container.resources?.requests || !container.resources?.limits?.memory) {
    problems.push(problem('k8s/resources', container[LINE], `Container "${container.name}" needs resources.requests (cpu, memory) and limits.memory, or the scheduler packs it blind and a leak takes the node.`));
  }
  if (SERVING.has(doc.kind) && !container.readinessProbe) {
    problems.push(problem('k8s/readiness-probe', container[LINE], `Container "${container.name}" has no readinessProbe, so it gets traffic before it can serve. Add one.`));
  }
  return problems;
}

function documentProblems(doc) {
  if (doc.kind === 'Ingress' && doc.metadata?.annotations?.['kubernetes.io/ingress.class']) {
    return [problem('k8s/ingress-class-name', doc.metadata.annotations[KEY_LINES]['kubernetes.io/ingress.class'], 'The kubernetes.io/ingress.class annotation is deprecated. Set spec.ingressClassName.')];
  }
  const pod = podSpecOf(doc);
  const containers = list(pod?.containers);
  // A container with no image is a partial spec (a kustomize patch), not a workload to judge
  if (!containers.length || !containers.every(container => container.image)) return [];
  const problems = [...list(pod.initContainers), ...containers].flatMap(container => containerProblems(doc, container));
  if (WORKLOADS.has(doc.kind) && !nonRoot(pod.securityContext) && !containers.every(container => nonRoot(container.securityContext))) {
    problems.push(problem('k8s/run-as-non-root', doc[KEY_LINES].kind, `${doc.kind} "${doc.metadata?.name}" may run as root. Set securityContext.runAsNonRoot: true on the pod or every container.`));
  }
  return problems;
}

function lintKubernetes(text) {
  if (text.includes('{{') || !/^kind:/m.test(text)) return [];
  return parseDocuments(text)
    .filter(doc => doc && typeof doc === 'object' && doc.apiVersion && doc.kind)
    .flatMap(documentProblems)
    .sort((a, b) => a.line - b.line);
}

module.exports = { lintKubernetes };
