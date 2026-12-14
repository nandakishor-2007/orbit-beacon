pipeline {
    agent any

    options {
        timeout(time: 20, unit: 'MINUTES')
        disableConcurrentBuilds()
    }

    environment {
            GIT_SHA = sh(script: 'git rev-parse --short HEAD', returnStdout: true).trim()
            GITHUB_USER = 'nandakishor-2007'
        }

    stage('Secret scan') {
        steps {
            sh 'gitleaks git --redact --no-banner --exit-code 1 .'
        }
    }

    stages {
        stage('Install lint tools') {
            steps {
                sh 'npm ci'
            }
        }
        stage('Lint') {
            steps {
                sh 'npm run lint'
            }
        }
        stage('Test api') {
            steps {
                dir('services/api') {
                    sh 'npm test'
                }
            }
        }
        stage('Test worker') {
            steps {
                dir('services/worker') {
                    sh 'npm test'
                }
            }
        }
        stage('Test frontend') {
            steps {
                dir('services/frontend') {
                    sh 'npm test'
                }
            }
        }
        stage('Build images') {
                    steps {
                        sh '''
                            BUILD_TIME=$(date -u +%Y-%m-%dT%H:%M:%SZ)
                            docker build -t beacon-api:$GIT_SHA \
                                --build-arg GIT_SHA=$GIT_SHA \
                                --build-arg BUILD_TIME=$BUILD_TIME \
                                --build-arg GITHUB_USER=$GITHUB_USER \
                                services/api
                            docker build -t beacon-worker:$GIT_SHA services/worker
                            docker build -t beacon-frontend:$GIT_SHA services/frontend
                            docker build -t beacon-nginx:$GIT_SHA nginx
                        '''
                    }
                }
    }
}
