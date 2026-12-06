# Cloud Task Manager

A small task management system for student groups and small teams. It is deployed to Microsoft Azure with two CI/CD pipelines: Jenkins and GitHub Actions.

## The real problem

In a group project, work is often agreed in chats and then lost. It is hard to see:

- who is responsible for each task,
- which tasks are late,
- how much of the project is finished.

## Our solution

One shared board that answers those three questions.

| Module | Features |
|---|---|
| Members | Add and remove team members, with an optional role |
| Tasks | Add a task, assign it, set a due date and a priority (low, medium, high), move it through To do, In progress and Done, filter by status, delete |
| Dashboard | Totals by status, overdue, unassigned and high priority tasks, percent completed, progress of each member |

## Technologies

| Area | Tool |
|---|---|
| Application | Node.js 22, Express 5, HTML, CSS, JavaScript |
| Data | One JSON file |
| Tests | Node.js built-in test runner |
| Version control | Git, GitHub |
| Containers | Docker, Docker Hub |
| CI/CD | Jenkins, GitHub Actions |
| Cloud | Microsoft Azure App Service (Linux container) |

## Run on your computer

You need Node.js 22 or newer.

```bash
npm ci
```

```bash
npm start
```

Open `http://localhost:3000`.

Run the checks and tests:

```bash
npm run build
```

```bash
npm test
```

## Run with Docker

```bash
docker build -t cloud-task-manager .
```

```bash
docker run --rm -p 3000:3000 -v ctm-data:/app/data cloud-task-manager
```

The `-v ctm-data:/app/data` part keeps your data after the container stops.

## Settings (environment variables)

| Name | Default | Meaning |
|---|---|---|
| `PORT` | `3000` | Port the app listens on |
| `DATA_FILE` | `data/tasks.json` | Where the data is saved |
| `APP_ENV` | `development` | Environment name shown in the app |
| `APP_VERSION` | `dev` | Version, set when the image is built |
| `BUILT_BY` | `local` | Which pipeline built the image |

## Web addresses (API)

| Method and path | Purpose |
|---|---|
| `GET /health` | Health, version and storage state |
| `GET /api/members`, `POST /api/members` | List or add members |
| `DELETE /api/members/:id` | Remove a member |
| `GET /api/tasks?status=done`, `POST /api/tasks` | List (filter is optional) or add tasks |
| `PATCH /api/tasks/:id`, `DELETE /api/tasks/:id` | Change or delete a task |
| `GET /api/dashboard` | Summary numbers |

## Project structure

```text
src/                 application code (one file per module in src/modules)
public/              web page
test/                automated tests
scripts/             build check, smoke test, deploy and verify
Dockerfile           container image
Jenkinsfile          Jenkins pipeline
.github/workflows/   GitHub Actions pipelines
jenkins/             runs Jenkins in Docker
azure/               creates the Azure resources and sign-ins
```

## Pipelines

Both pipelines deploy the same app to the same Azure web app.

| Pipeline | Steps | Starts when |
|---|---|---|
| Jenkins (`Jenkinsfile`) | Checkout, install, build, test, Docker build, publish, deploy, verify | A change is pushed to GitHub (webhook, or a check every 2 minutes) |
| GitHub Actions CI (`ci.yml`) | Install, build, test, Docker build check | Push to another branch, or a Pull Request to `main` |
| GitHub Actions deploy (`deploy.yml`) | CI, publish image, sign in with OpenID Connect, deploy, verify | Push to `main` |
| Availability check (`availability.yml`) | Calls `/health` | About every 30 minutes, when `APP_URL` is set |

**Recovery:** both pipelines can redeploy an earlier image. Give its tag as `ROLLBACK_TAG` (Jenkins) or `rollback_tag` (GitHub Actions).

## Settings for the pipelines

Store these in Jenkins or GitHub. Never write their values in this repository.

| Where | Names |
|---|---|
| Jenkins credentials | `dockerhub`, `azure-client-id`, `azure-client-secret`, `azure-tenant-id`, `azure-subscription-id` |
| Jenkins global variables | `AZURE_RESOURCE_GROUP`, `AZURE_WEBAPP_NAME` |
| GitHub secrets | `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN`, `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID` |
| GitHub variables | `AZURE_RESOURCE_GROUP`, `AZURE_WEBAPP_NAME`, `APP_URL`, `DEPLOY_ENABLED` (optional) |

To create the Azure parts, copy `azure/config.example.env` to `azure/config.env`, fill it in, run `az login`, then run the numbered scripts in `azure/` in order.

## Known limits

- There is no login, so do not enter private information.
- Data is kept in one file, which suits a single running copy of the app.

## Team

| Member | GitHub | Part |
|---|---|---|
| Ali Shan Danish | alishandanish13 | [part] |
| [name] | [username] | [part] |
| [name] | [username] | [part] |
| [name] | [username] | [part] |
