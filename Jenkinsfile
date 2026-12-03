
pipeline {
    agent any

    stages {

        stage('Checkout') {
            steps {
                echo 'Source code checked out from GitHub'
            }
        }

        stage('Build') {
            steps {
                echo 'Building three-tier application'
            }
        }

        stage('Test') {
            steps {
                echo 'Running application tests'
            }
        }

        stage('Code Quality') {
            steps {
                echo 'SonarQube integration will be added here'
            }
        }

        stage('Docker Build') {
            steps {
                echo 'Docker image build will be added here'
            }
        }

        stage('Deploy') {
            steps {
                echo 'Kubernetes deployment will be added here'
            }
        }
    }

    post {
        success {
            echo 'CI/CD Pipeline completed successfully!'
        }

        failure {
            echo 'CI/CD Pipeline failed!'
        }
    }
}
