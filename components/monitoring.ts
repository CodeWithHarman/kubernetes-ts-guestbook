import * as k8s from "@pulumi/kubernetes";
import * as pulumi from "@pulumi/pulumi";

export const monitoring = new k8s.helm.v3.Release(
    "kube-prometheus-stack",
    {
        chart: "kube-prometheus-stack",
        repositoryOpts: {
            repo: "https://prometheus-community.github.io/helm-charts",
        },
        namespace: "monitoring",
        createNamespace: true,
        timeout: 900,
        skipAwait: false,

        values: {
            grafana: {
                service: {
                    type: "LoadBalancer",
                },

                adminPassword: "admin123",
            },

            nodeExporter: {
                enabled: false,
            },

            prometheus: {
                prometheusSpec: {
                    serviceMonitorSelectorNilUsesHelmValues: false,
                },
            },
        },
    }
);

// ServiceMonitor for the frontend service to scrape metrics
export const frontendServiceMonitor = new k8s.apiextensions.CustomResource(
    "frontend-service-monitor",
    {
        apiVersion: "monitoring.coreos.com/v1",
        kind: "ServiceMonitor",
        metadata: {
            name: "frontend-monitor",
            namespace: "default",
            labels: { release: "kube-prometheus-stack" },
        },
        spec: {
            selector: {
                matchLabels: { app: "frontend" },
            },
            endpoints: [
                {
                    port: "80",
                    interval: "30s",
                },
            ],
        },
    }
);

//  ServiceMonitor for Redis Leader
export const redisLeaderServiceMonitor = new k8s.apiextensions.CustomResource(
    "redis-leader-service-monitor",
    {
        apiVersion: "monitoring.coreos.com/v1",
        kind: "ServiceMonitor",
        metadata: {
            name: "redis-leader-monitor",
            namespace: "default",
            labels: { release: "kube-prometheus-stack" },
        },
        spec: {
            selector: {
                matchLabels: { app: "redis-leader" },
            },
            endpoints: [
                {
                    port: "6379",
                    interval: "30s",
                },
            ],
        },
    }
);

// ServiceMonitor for Redis Replica
export const redisReplicaServiceMonitor = new k8s.apiextensions.CustomResource(
    "redis-replica-service-monitor",
    {
        apiVersion: "monitoring.coreos.com/v1",
        kind: "ServiceMonitor",
        metadata: {
            name: "redis-replica-monitor",
            namespace: "default",
            labels: { release: "kube-prometheus-stack" },
        },
        spec: {
            selector: {
                matchLabels: { app: "redis-replica" },
            },
            endpoints: [
                {
                    port: "6379",
                    interval: "30s",
                },
            ],
        },
    }
);

// Grafana dashboard for Guestbook metrics
const dashboardJson = JSON.stringify({
    dashboard: {
        title: "Guestbook Application Dashboard",
        description: "Monitoring dashboard for Kubernetes Guestbook application",
        tags: ["guestbook", "kubernetes"],
        timezone: "browser",
        panels: [
            {
                title: "Pod CPU Usage",
                targets: [
                    {
                        expr: 'sum(rate(container_cpu_usage_seconds_total{pod=~"frontend-.*|redis-.*"}[5m])) by (pod)',
                        refId: "A",
                    },
                ],
                type: "graph",
                gridPos: { h: 8, w: 12, x: 0, y: 0 },
            },
            {
                title: "Pod Memory Usage",
                targets: [
                    {
                        expr: 'sum(container_memory_usage_bytes{pod=~"frontend-.*|redis-.*"}) by (pod) / 1024 / 1024',
                        refId: "A",
                    },
                ],
                type: "graph",
                gridPos: { h: 8, w: 12, x: 12, y: 0 },
            },
            {
                title: "Pod Restart Count",
                targets: [
                    {
                        expr: 'kube_pod_container_status_restarts_total{pod=~"frontend-.*|redis-.*"}',
                        refId: "A",
                    },
                ],
                type: "stat",
                gridPos: { h: 4, w: 6, x: 0, y: 8 },
            },
            {
                title: "Running Pods",
                targets: [
                    {
                        expr: 'count(kube_pod_status_phase{namespace="default",pod=~"frontend-.*|redis-.*",phase="Running"})',
                        refId: "A",
                    },
                ],
                type: "stat",
                gridPos: { h: 4, w: 6, x: 6, y: 8 },
            },
        ],
        schemaVersion: 27,
        version: 0,
        refresh: "30s",
    },
});

export const grafanaDashboard = new k8s.core.v1.ConfigMap(
    "guestbook-dashboard",
    {
        metadata: {
            name: "guestbook-dashboard",
            namespace: "monitoring",
            labels: { grafana_dashboard: "1" },
        },
        data: {
            "guestbook-dashboard.json": dashboardJson,
        },
    },
    { dependsOn: monitoring }
);

// Grafana LoadBalancer service to extract the external IP
export const grafanaService = k8s.core.v1.Service.get(
    "grafana-service",
    pulumi.interpolate`monitoring/kube-prometheus-stack-grafana`
);

export const grafanaUrl = grafanaService.status.loadBalancer.ingress[0].ip.apply(
    (ip) => `http://${ip}:3000`
);

export const grafanaAdminPassword = "admin123";