
pipeline {
    agent any

    environment {
        DOCKERHUB_USER = 'rushikesh6022'
        IMAGE_TAG = '1.0.0'
    }

    stages {

        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Validate Dockerfiles') {
            steps {
                sh '''
                    set -eu

                    for service in catalogue user cart shipping web; do
                        test -f "$service/Dockerfile" || {
                            echo "Missing Dockerfile: $service/Dockerfile"
                            exit 1
                        }
                    done

                    echo "All five Dockerfiles validated."
                '''
            }
        }

        stage('Build and Push Images') {
            steps {
                withCredentials([
                    usernamePassword(
                        credentialsId: 'dockerhub-creds',
                        usernameVariable: 'DH_USER',
                        passwordVariable: 'DH_TOKEN'
                    )
                ]) {
                    sh '''
                        set -eu

                        echo "$DH_TOKEN" | docker login \
                            --username "$DH_USER" \
                            --password-stdin

                        for service in catalogue user cart shipping web; do
                            image="$DOCKERHUB_USER/robotshop-$service"

                            docker build \
                                -t "$image:$IMAGE_TAG" \
                                -t "$image:latest" \
                                "$service"

                            docker push "$image:$IMAGE_TAG"
                            docker push "$image:latest"
                        done

                        docker logout
                    '''
                }
            }
        }

        stage('Deploy to Kubernetes') {
            steps {
                withCredentials([
                    file(
                        credentialsId: 'k3s-kubeconfig',
                        variable: 'KUBECONFIG'
                    )
                ]) {
                    sh '''
                        set -eu

                        echo "Connecting to K3s..."
                        kubectl --kubeconfig="$KUBECONFIG" get deployments -n robotshop

                        echo "Deploying RobotShop applications..."
                        kubectl --kubeconfig="$KUBECONFIG" apply -R -f applications/

                        echo "Restarting web deployment to load the updated image..."
                        kubectl --kubeconfig="$KUBECONFIG" rollout restart deployment/web -n robotshop

                        echo "Kubernetes manifests applied successfully."
                    '''
                }
            }
        }

        stage('Verify Deployments') {
            steps {
                withCredentials([
                    file(
                        credentialsId: 'k3s-kubeconfig',
                        variable: 'KUBECONFIG'
                    )
                ]) {
                    sh '''
                        set -eu

                        for service in catalogue user cart shipping web; do
                            echo "Checking deployment: $service"

                            kubectl --kubeconfig="$KUBECONFIG" \
                                rollout status deployment/"$service" \
                                -n robotshop \
                                --timeout=180s
                        done

                        echo "Final deployment status:"
                        kubectl --kubeconfig="$KUBECONFIG" get deployments -n robotshop

                        echo "Final pod status:"
                        kubectl --kubeconfig="$KUBECONFIG" get pods -n robotshop
                    '''
                }
            }
        }
    }
}

