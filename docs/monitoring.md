# Monitoring the live app

This guide explains how we watch the live app: its logs, its deployments, whether it is available, and what Azure Monitor shows. The log and Azure samples were taken on 6 December 2026. The availability history was read on 22 December 2026. All times are UTC.

- App: https://ctm-alishandanish.azurewebsites.net
- Resource group: `rg-cloud-task-manager`

## 1. Application logs

The app writes one line for each request: method, address, status and time in milliseconds. Azure keeps these lines because the script `azure/01-create-resources.sh` turns on container logging.

Watch the log live, or download it:

```bash
az webapp log tail -n ctm-alishandanish -g rg-cloud-task-manager
az webapp log download -n ctm-alishandanish -g rg-cloud-task-manager --log-file logs.zip
```

This is part of the log after some test requests. It shows two good requests, one missing page (404) and one bad request (400):

```text
2026-12-06T08:55:38Z GET /health 200 2ms
2026-12-06T08:55:39Z GET /api/dashboard 200 1ms
2026-12-06T08:55:41Z GET /nothing-here 404 3ms
2026-12-06T08:55:42Z POST /api/tasks 400 11ms
```

In the Azure portal: web app, Monitoring, **Log stream**.

## 2. Deployment logs

There are three kinds:

| Log | Where to find it | What it shows |
|---|---|---|
| Pipeline log | GitHub Actions run page, or the Jenkins build console | Every stage, the test results, and the deploy and verify steps |
| Azure activity log | Portal: web app, **Activity log**. Command: `az monitor activity-log list` | Changes made to the web app. Each deployment appears as two entries |
| App Service platform log | In the downloaded zip, the file ending in `_docker.log` | Image pull, container start and start-up check |

Two deployments in the activity log:

```text
08:41:08 Update web sites config   Succeeded
08:41:13 Restart Web App           Succeeded
08:47:46 Update web sites config   Succeeded
08:47:49 Restart Web App           Succeeded
```

A healthy start in the platform log:

```text
Pulling image: docker.io/alishandanish/cloud-task-manager:jenkins-d9f6496.
Starting container: b3c4a0c91258_ctm-alishandanish.
Container is running.
Site startup probe succeeded after 1.03 seconds.
```

## 3. Availability check

"Available" means that the app answers. The address `/health` returns `{"status":"ok", ...}` together with the version that is running.

The workflow `.github/workflows/availability.yml` calls `/health` and fails if it does not get a healthy answer. GitHub can email a notification when a run fails.

What the runs showed from 6 to 22 December 2026:

| Period | Result |
|---|---|
| 6 to 8 December (morning) | Passed. The first run was [started by hand](https://github.com/alishandanish13/cloud-task-manager/actions/runs/47630546149) |
| 8 December 19:27 to 21 December 12:11 | All 37 runs failed. `/health` returned HTTP 403, for example in [this run](https://github.com/alishandanish13/cloud-task-manager/actions/runs/49747939183) |
| From 21 December 21:14 | Passed again |

What we learned:

- The check found a real problem that lasted about 13 days. The failed runs show the 403 answer, but not its cause. The next place to look is the web app's status and quotas in the Azure portal.
- The schedule asks for a run every 30 minutes, but GitHub started one only every few hours. A short outage could be missed.

Not set up: Application Insights availability tests. Our script turns on the App Service health check only for paid plans, and we use the free plan.

## 4. Deployment errors we met

| Error | Where we saw it | Cause and fix |
|---|---|---|
| `AADSTS7000215: Invalid client secret provided` | Jenkins build 1, Deploy stage | The Azure password saved in Jenkins was wrong. Create a new one and update the Jenkins credential |
| Test failure | GitHub Actions and Jenkins build 3 | A test failed, so the pipeline stopped before the Docker and deploy stages. Fix the test |
| `Container pull image interrupted` and `SiteStartupCancelled` | Platform log, 08:47:58 | Two pipelines deployed within seconds of each other. The second cancelled the start-up of the first |
| `ContainerStartupFailure: The container did not complete startup successfully` | Platform log, 08:49:18 | Caused by the same overlap. The app recovered when the last deployment finished |

We did **not** test these errors: a wrong port (`WEBSITES_PORT`), an image tag that does not exist, or a private Docker Hub image without credentials.

## 5. Azure Monitor

- **Activity log:** shows who changed the web app and when (see section 2).
- **Metrics:** for our app on the free plan, Azure offered only `MemoryWorkingSet`, `AverageMemoryWorkingSet` and `InstanceCount`. `AverageMemoryWorkingSet` was between about 17 MB and 39 MB. We were not offered request or response-time metrics.

In the Azure portal: web app, Monitoring, **Metrics**, and web app, **Activity log**.

## 6. Performance monitoring

Application performance monitoring (APM) measures how fast an app answers, which requests fail, and where each request spends its time. Azure's tool for this is **Application Insights**. We have not set it up. We use the response time on each log line (all under 20 ms in our 6 December samples) and the memory metric above.

## 7. Not set up

Application Insights, Azure alert rules and a dashboard. They need new Azure resources and may use student credit.
