pipeline {
    agent any

    options {
        timeout(time: 10, unit: 'MINUTES')
        disableConcurrentBuilds()
    }

    stages {
        stage('Hello') {
            steps {
                sh 'echo hello from jenkins'
                sh 'git log --oneline -1'
                sh 'docker ps'
            }
        }
    }
}
