pipeline {
    agent any

    options {
        timeout(time: 10, unit: 'MINUTES')
        disableConcurrentBuilds()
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
    }
}
