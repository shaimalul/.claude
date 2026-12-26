---
name: aws-eks-patterns
description: AWS EKS judgment for cluster access, IRSA, networking, node groups, autoscaling, add-ons, and workload manifests. Use when setting up or configuring AWS EKS clusters, node groups, IRSA, networking, cluster autoscaling, or the Kubernetes manifests that run on them.
user-invocable: false
---

# AWS EKS Patterns

Enforced by lint, so this skill does not restate them. Kubernetes manifests (any YAML with `apiVersion` and `kind`; Helm templates and patches are skipped): `k8s/image-tag`, `k8s/resources`, `k8s/readiness-probe`, `k8s/run-as-non-root`, `k8s/no-aws-keys`, `k8s/ingress-class-name`. Terraform: `tf/eks-hardening` (KMS secrets encryption, api/audit/authenticator logs), `tf/log-retention`, `tf/no-aws-auth`, and the `terraform-patterns` rules. Cluster changes are the user's to run: `git-guardrails.js` asks before `eksctl create`, `delete`, or `upgrade`, and denies `helm install` and `kubectl apply`. Reads (`eksctl get`, `aws eks update-kubeconfig`) run freely.

What follows needs judgment.

## Access

- People and CI reach the cluster through EKS access entries; pods reach AWS through IRSA or EKS Pod Identity. Give each service account its own IAM role, with a trust policy scoped to `system:serviceaccount:<namespace>:<name>`
- Keep the API endpoint private. Open the public endpoint only with `public_access_cidrs` set to known ranges

## Networking

- The AWS Load Balancer Controller finds subnets by tag: `kubernetes.io/role/elb = 1` on public subnets, `kubernetes.io/role/internal-elb = 1` on private ones, and `kubernetes.io/cluster/<name> = shared` on both
- An ALB Ingress uses `alb.ingress.kubernetes.io/target-type: ip`, an explicit `scheme` (internal unless it must face the internet), a `healthcheck-path`, and an ACM `certificate-arn` for HTTPS

## Nodes and scaling

- Use managed node groups with a launch template, and `update_config { max_unavailable_percentage = 25 }` so upgrades roll
- Scale nodes with Karpenter, or with Cluster Autoscaler through IRSA and the discovery tags `k8s.io/cluster-autoscaler/<name> = owned` and `k8s.io/cluster-autoscaler/enabled = true`

## Add-ons and workloads

- Run `coredns`, `kube-proxy`, `vpc-cni`, and `aws-ebs-csi-driver` as EKS managed add-ons; the EBS CSI driver needs its own IRSA role
- Add a `livenessProbe` only for a process that can hang without exiting. A liveness probe that fails under load restarts healthy pods
- Send metrics and logs through the `amazon-cloudwatch-observability` add-on (Container Insights) or the cluster's Prometheus stack, whichever the platform team runs
