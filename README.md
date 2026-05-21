[![Deploy this example with Pulumi](https://www.pulumi.com/images/deploy-with-pulumi/dark.svg)](https://app.pulumi.com/new?template=https://github.com/pulumi/examples/tree/master/kubernetes-ts-guestbook/components#gh-light-mode-only)
[![Deploy this example with Pulumi](https://get.pulumi.com/new/button-light.svg)](https://app.pulumi.com/new?template=https://github.com/pulumi/examples/tree/master/kubernetes-ts-guestbook/components#gh-dark-mode-only)

# Kubernetes Guestbook Application with Monitoring

A port of the standard [Kubernetes Guestbook](https://kubernetes.io/docs/tutorials/stateless-application/guestbook/)
to Pulumi with integrated monitoring using Prometheus and Grafana. This example shows you how to build and deploy a simple, multi-tier web application using Kubernetes and Docker, and consists of three components:

* A single-instance Redis master to store guestbook entries
* Multiple replicated Redis instances to serve reads
* Multiple web frontend instances
* **Prometheus** for metrics collection
* **Grafana** for visualization and dashboards

There is an [interactive Tutorial available](https://www.pulumi.com/docs/tutorials/kubernetes/guestbook/) for
this example. If this is your first time using Pulumi for Kubernetes, we recommend starting there.

In this directory, you will find two variants of the Guestbook:

1. [simple/](./simple) is a straight port of the original YAML.
2. [components](./components) demonstrates benefits of using a real language, namely eliminating boilerplate through
   the use of real component abstractions.

Both examples provision the exact same Kubernetes Guestbook application, but showcase different aspects of Pulumi.

## Components Directory with Monitoring

The `components` directory includes integrated monitoring capabilities:

### Features
- **Kubernetes Guestbook Application**: Multi-tier web application with Redis backend
- **Prometheus**: Collects metrics from Guestbook services via ServiceMonitor resources
- **Grafana**: Provides visualization dashboards with LoadBalancer access
- **ServiceMonitors**: Configured to scrape metrics from frontend and Redis services
- **Pre-built Dashboard**: Displays pod CPU usage, memory usage, restart counts, and pod status

## Prerequisites

1. Install [Pulumi](https://www.pulumi.com/docs/get-started/install/)
2. Install [Node.js](https://nodejs.org/en/)
3. Have a Kubernetes cluster running (local or cloud-based):
   - **Minikube**: `minikube start`
   - **Docker Desktop**: Enable Kubernetes in settings
   - **Cloud**: EKS, GKE, or AKS clusters work as well
4. Configure `kubeconfig` to point to your cluster: `kubectl config use-context <your-cluster>`

## Deployment Instructions

### Step 1: Navigate to the Components Directory
```bash
cd components
```

### Step 2: Install Node.js Dependencies
```bash
npm install
```

### Step 3: Create a Pulumi Stack
```bash
pulumi stack init dev
```

### Step 4: Configure for Your Environment
If using **Minikube**, set the configuration:
```bash
pulumi config set isMinikube true
```

If using a cloud Kubernetes cluster (EKS, GKE, AKS), set:
```bash
pulumi config set isMinikube false
```

### Step 5: Deploy the Application and Monitoring
```bash
pulumi up
```

This will:
- Deploy the Guestbook application (Redis and frontend)
- Deploy Prometheus and Grafana via Helm chart
- Create ServiceMonitor resources for metric scraping
- Create Grafana dashboards
- Output the Grafana access URL and credentials

### Step 6: Review the Outputs
After deployment completes, you'll see stack outputs including:
```
Outputs:
  frontendIp                : <IP_ADDRESS>          (Guestbook frontend IP)
  grafanaAdminPassword      : admin123
  grafanaAdminUsername      : admin
  grafanaUrl                : http://<GRAFANA_IP>:3000
```

## Accessing Grafana

Once deployment is complete, access Grafana using the output URL:

### For Cloud Clusters (LoadBalancer)
1. Note the `grafanaUrl` from the Pulumi outputs
2. Open the URL in your browser: `http://<GRAFANA_IP>:3000`
3. Log in with:
   - **Username**: `admin`
   - **Password**: `admin123`

### For Minikube (Port Forwarding)
```bash
kubectl port-forward -n monitoring svc/kube-prometheus-stack-grafana 3000:80 &
```
Then access: `http://localhost:3000`

## Verifying Guestbook Metrics Scraping

### Method 1: Using Prometheus UI
1. Port-forward to Prometheus:
   ```bash
   kubectl port-forward -n monitoring svc/kube-prometheus-stack-prometheus 9090:9090 &
   ```

2. Open `http://localhost:9090` in your browser

3. Go to **Status** > **Targets**

4. Verify that the following targets are listed and showing state **UP**:
   - `frontend-monitor`
   - `redis-leader-monitor`
   - `redis-replica-monitor`

### Method 2: Using kubectl to Check ServiceMonitors
```bash
# List all ServiceMonitor resources
kubectl get servicemonitor -n default

# Verify ServiceMonitor details
kubectl describe servicemonitor frontend-monitor -n default
kubectl describe servicemonitor redis-leader-monitor -n default
kubectl describe servicemonitor redis-replica-monitor -n default
```

### Method 3: Checking Prometheus Scrape Config
```bash
# Port-forward to Prometheus
kubectl port-forward -n monitoring svc/kube-prometheus-stack-prometheus 9090:9090

# In the Prometheus UI, go to Status > Configuration to see all scrape configs
```

### Method 4: Viewing Grafana Dashboard
1. Access Grafana (see Accessing Grafana section above)
2. On the Grafana home page, click **Dashboards** > **Browse**
3. Select **"Guestbook Application Dashboard"**
4. View the four panels:
   - **Pod CPU Usage**: CPU consumption over time for all Guestbook pods
   - **Pod Memory Usage**: Memory consumption (in MB) for all pods
   - **Pod Restart Count**: Number of times each pod has restarted
   - **Running Pods**: Count of currently running pods

## Accessing the Guestbook Application

1. Retrieve the frontend IP from the Pulumi outputs (`frontendIp`)
2. For cloud clusters: Open `http://<FRONTEND_IP>` in your browser
3. For Minikube: Port-forward with:
   ```bash
   kubectl port-forward svc/frontend 8080:80 &
   ```
   Then access: `http://localhost:8080`

## Monitoring Architecture

The monitoring stack includes:

- **Prometheus**: Scrapes metrics from ServiceMonitor resources configured for:
  - Frontend service (Port 80)
  - Redis Leader service (Port 6379)
  - Redis Replica service (Port 6379)
  - Kubernetes system components (node exporter is disabled to reduce overhead)

- **Grafana**: 
  - Pre-configured data source pointing to Prometheus
  - Pre-built dashboard with key Guestbook metrics
  - LoadBalancer service for external access

- **Service Monitors**: 
  - `frontend-monitor`: Scrapes frontend service metrics every 30 seconds
  - `redis-leader-monitor`: Scrapes Redis leader metrics every 30 seconds
  - `redis-replica-monitor`: Scrapes Redis replica metrics every 30 seconds

## Cleanup

To destroy all resources and avoid incurring costs:

```bash
pulumi destroy
```

You'll be prompted to confirm deletion of all Kubernetes resources.

## Project Structure

```
components/
├── index.ts              # Main Pulumi program - deploys Guestbook + exports URLs
├── k8sjs.ts             # ServiceDeployment component for Kubernetes resources
├── monitoring.ts        # Prometheus/Grafana deployment, ServiceMonitors, dashboards
├── Pulumi.yaml          # Pulumi project configuration
├── Pulumi.dev.yaml      # Stack-specific configuration
├── package.json         # Node.js dependencies
├── tsconfig.json        # TypeScript configuration
└── README.md            # This file
```

## Troubleshooting

### Grafana URL is Pending
If the Grafana URL shows as pending, the LoadBalancer service may still be provisioning:
```bash
# Check service status
kubectl get svc -n monitoring kube-prometheus-stack-grafana

# Wait for external IP to be assigned
kubectl get svc -n monitoring kube-prometheus-stack-grafana -w
```

### ServiceMonitors Not Being Picked Up
Ensure the label selector in Prometheus matches the ServiceMonitor labels:
```bash
# Verify Prometheus configuration
kubectl get prometheus -n monitoring -o yaml | grep -A 10 serviceMonitorSelector
```

### Metrics Not Appearing in Grafana
1. Verify pods are running:
   ```bash
   kubectl get pods -n default
   kubectl get pods -n monitoring
   ```

2. Check Prometheus targets are **UP**:
   ```bash
   kubectl port-forward -n monitoring svc/kube-prometheus-stack-prometheus 9090:9090
   # Visit http://localhost:9090/targets
   ```

3. Verify the guestbook services expose metrics endpoints (may require application modifications)

## Additional Resources

- [Pulumi Kubernetes Documentation](https://www.pulumi.com/docs/reference/pkg/kubernetes/)
- [kube-prometheus-stack Helm Chart](https://github.com/prometheus-community/helm-charts/tree/main/charts/kube-prometheus-stack)
- [Prometheus ServiceMonitor Documentation](https://prometheus-operator.dev/docs/operator/api/#monitoring.coreos.com/v1.ServiceMonitor)
- [Grafana Dashboard Documentation](https://grafana.com/docs/grafana/latest/dashboards/)

