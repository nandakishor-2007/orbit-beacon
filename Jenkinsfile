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

    stages {
        stage('Secret scan') {
            steps {
                sh 'gitleaks git --redact --no-banner --exit-code 1 .'
            }
        }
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


        stage('Image scan') {
            steps {
                sh '''
                    rc=0
                    for img in api worker frontend nginx; do
                        trivy image --scanners vuln --severity HIGH,CRITICAL \
                            --exit-code 1 --no-progress beacon-$img:$GIT_SHA || rc=1
                    done
                    exit $rc
                '''
            }
        }

        stage('Push images') {
            steps {
                withCredentials([usernamePassword(credentialsId: 'dockerhub',
                                                  usernameVariable: 'DH_USER',
                                                  passwordVariable: 'DH_TOKEN')]) {
                    sh '''
                        trap 'docker logout' EXIT
                        echo "$DH_TOKEN" | docker login -u "$DH_USER" --password-stdin
                        for svc in api worker frontend nginx; do
                            docker tag beacon-$svc:$GIT_SHA $DH_USER/beacon-$svc:$GIT_SHA
                            docker push $DH_USER/beacon-$svc:$GIT_SHA
                        done
                    '''
                }
            }
        }

        stage('Deploy') {
            steps {
                withCredentials([string(credentialsId: 'vm-host', variable: 'VM_HOST')]) {
                    sshagent(credentials: ['vm-deploy']) {
                        sh '''
                            SSH_OPTS="-o StrictHostKeyChecking=accept-new"
                            scp $SSH_OPTS docker-compose.prod.yml deploy@$VM_HOST:beacon/docker-compose.yml
                            ssh $SSH_OPTS deploy@$VM_HOST "cd beacon && TAG=$GIT_SHA docker compose pull && TAG=$GIT_SHA docker compose up -d"
                        '''
                    }
                }
            }
        }
    }
}
