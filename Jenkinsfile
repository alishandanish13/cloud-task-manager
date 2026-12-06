// Jenkins CI/CD pipeline for the Cloud Task Manager.
//
// Needs in Jenkins:
//   Credentials: dockerhub (username + access token),
//                azure-client-id, azure-client-secret, azure-tenant-id, azure-subscription-id
//   Global environment variables: AZURE_RESOURCE_GROUP, AZURE_WEBAPP_NAME

pipeline {
    agent any

    options {
        skipDefaultCheckout()
        disableConcurrentBuilds()
        timestamps()
        timeout(time: 30, unit: 'MINUTES')
        buildDiscarder(logRotator(numToKeepStr: '30'))
    }

    triggers {
        githubPush()            // runs when a GitHub webhook arrives
        pollSCM('H/2 * * * *')  // backup: asks GitHub for changes every 2 minutes
    }

    parameters {
        booleanParam(name: 'DEPLOY', defaultValue: true,
            description: 'Deploy to Azure after the image is published')
        string(name: 'ROLLBACK_TAG', defaultValue: '',
            description: 'Recovery: redeploy an existing image tag, for example jenkins-1a2b3c4')
    }

    environment {
        APP_NAME = 'cloud-task-manager'
        // Keep Docker and Azure sign-in files in a temporary folder of this job.
        DOCKER_CONFIG = "${env.WORKSPACE}@tmp/docker"
        AZURE_CONFIG_DIR = "${env.WORKSPACE}@tmp/azure"
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
                script {
                    env.GIT_SHA = sh(script: 'git rev-parse HEAD | cut -c1-7', returnStdout: true).trim()
                    def rollback = params.ROLLBACK_TAG?.trim()
                    if (rollback && !(rollback ==~ /[A-Za-z0-9_.-]+/)) {
                        error('ROLLBACK_TAG contains characters that are not allowed')
                    }
                    env.IS_ROLLBACK = rollback ? 'true' : 'false'
                    env.IMAGE_TAG = rollback ?: "jenkins-${env.GIT_SHA}"
                    // The part after the last "-" is the version the app reports.
                    env.EXPECTED_VERSION = env.IMAGE_TAG.tokenize('-').last()
                    currentBuild.description = env.IMAGE_TAG
                }
            }
        }

        stage('Install dependencies') {
            when { environment name: 'IS_ROLLBACK', value: 'false' }
            steps {
                sh 'npm ci'
            }
        }

        stage('Build') {
            when { environment name: 'IS_ROLLBACK', value: 'false' }
            steps {
                sh 'npm run build'
            }
        }

        stage('Test') {
            when { environment name: 'IS_ROLLBACK', value: 'false' }
            steps {
                sh 'npm run test:ci'
            }
            post {
                always {
                    junit 'reports/junit.xml'
                }
            }
        }

        stage('Docker build') {
            when { environment name: 'IS_ROLLBACK', value: 'false' }
            steps {
                withCredentials([usernamePassword(credentialsId: 'dockerhub',
                        usernameVariable: 'DOCKERHUB_USERNAME', passwordVariable: 'DOCKERHUB_TOKEN')]) {
                    sh '''
                        image="$DOCKERHUB_USERNAME/$APP_NAME"
                        docker build \
                          --build-arg APP_VERSION="$GIT_SHA" \
                          --build-arg BUILT_BY=jenkins \
                          --tag "$image:$IMAGE_TAG" \
                          --tag "$image:latest" .
                        bash scripts/smoke-test.sh "$image:$IMAGE_TAG" "$GIT_SHA"
                    '''
                }
            }
        }

        stage('Publish image') {
            when { environment name: 'IS_ROLLBACK', value: 'false' }
            steps {
                withCredentials([usernamePassword(credentialsId: 'dockerhub',
                        usernameVariable: 'DOCKERHUB_USERNAME', passwordVariable: 'DOCKERHUB_TOKEN')]) {
                    sh '''
                        echo "$DOCKERHUB_TOKEN" | docker login --username "$DOCKERHUB_USERNAME" --password-stdin
                        docker push "$DOCKERHUB_USERNAME/$APP_NAME:$IMAGE_TAG"
                        docker push "$DOCKERHUB_USERNAME/$APP_NAME:latest"
                    '''
                }
            }
        }

        stage('Deploy to Azure') {
            when { expression { params.DEPLOY } }
            steps {
                withCredentials([
                    usernamePassword(credentialsId: 'dockerhub',
                        usernameVariable: 'DOCKERHUB_USERNAME', passwordVariable: 'DOCKERHUB_TOKEN'),
                    string(credentialsId: 'azure-client-id', variable: 'AZURE_CLIENT_ID'),
                    string(credentialsId: 'azure-client-secret', variable: 'AZURE_CLIENT_SECRET'),
                    string(credentialsId: 'azure-tenant-id', variable: 'AZURE_TENANT_ID'),
                    string(credentialsId: 'azure-subscription-id', variable: 'AZURE_SUBSCRIPTION_ID')
                ]) {
                    sh '''
                        az login --service-principal \
                          --username "$AZURE_CLIENT_ID" \
                          --password="$AZURE_CLIENT_SECRET" \
                          --tenant "$AZURE_TENANT_ID" --output none
                        az account set --subscription "$AZURE_SUBSCRIPTION_ID"
                        bash scripts/azure-deploy.sh "$DOCKERHUB_USERNAME/$APP_NAME:$IMAGE_TAG"
                    '''
                }
            }
        }

        stage('Verify deployment') {
            when { expression { params.DEPLOY } }
            steps {
                sh '''
                    host="$(az webapp show --name "$AZURE_WEBAPP_NAME" \
                      --resource-group "$AZURE_RESOURCE_GROUP" \
                      --query defaultHostName --output tsv)"
                    bash scripts/verify-deployment.sh "https://$host" "$EXPECTED_VERSION"
                '''
            }
        }
    }

    post {
        success {
            echo "Pipeline succeeded for image tag ${env.IMAGE_TAG}"
        }
        failure {
            echo 'Pipeline failed. Open the red stage and read its log.'
        }
        always {
            sh 'docker logout || true; az logout 2>/dev/null || true'
        }
    }
}
