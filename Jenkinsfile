// Declarative Pipeline syntax: Jenkins will run the stages defined below.
pipeline {

    // Run the pipeline on any available Jenkins agent.
    agent any

    // Define environment variables available to the pipeline.
    environment {
        // Docker Hub account/namespace where the images will be published.
        DOCKERHUB_USER = 'rushikesh6022'

        // Version tag applied to each image, alongside the latest tag.
        IMAGE_TAG = '1.0.0'
    }

    // The pipeline runs these stages in order.
    stages {

        // Stage 1: Get the source code from the repository configured in Jenkins.
        stage('Checkout') {
            steps {
                // Checks out the revision Jenkins selected for this build.
                // This requires the Jenkins job to be configured with your GitHub repository.
                checkout scm
            }
        }

        // Stage 2: Check that every service has the Dockerfile this pipeline expects.
        stage('Validate Dockerfiles') {
            steps {
                // Run these shell commands on the Jenkins agent.
                sh '''
                    # Stop the script if a command fails or a variable is missing.
                    set -eu

                    # Check each service directory for its Dockerfile.
                    for service in catalogue user cart shipping web; do
                        # Fail the stage with a clear message if a Dockerfile is missing.
                        test -f "$service/Dockerfile" || {
                            echo "Missing Dockerfile: $service/Dockerfile"
                            exit 1
                        }
                    done
                '''
            }
        }

        // Stage 3: Log in to Docker Hub, build the images, and push them.
        stage('Build and Push Images') {
            steps {

                // Temporarily expose the saved Jenkins credential as environment variables.
                // The secret value is not written into this Jenkinsfile.
                withCredentials([
                    usernamePassword(
                        // Exact credential ID created earlier in Jenkins.
                        credentialsId: 'dockerhub-creds',

                        // Jenkins places the stored Docker Hub username in this variable.
                        usernameVariable: 'DH_USER',

                        // Jenkins places the stored token/password in this variable.
                        passwordVariable: 'DH_TOKEN'
                    )
                ]) {
                    // Run the Docker commands using the credential variables above.
                    sh '''
                        # Stop on errors and on references to missing variables.
                        set -eu

                        # Send the token to Docker login through stdin, not as a command argument.
                        echo "$DH_TOKEN" | docker login \
                            --username "$DH_USER" \
                            --password-stdin

                        # Build and publish one image for each service.
                        for service in catalogue user cart shipping web; do

                            # Set the full Docker Hub image name for this service.
                            image="$DOCKERHUB_USER/robotshop-$service"

                            # Build the image using that service's Dockerfile and folder as build context.
                            # Apply both a version tag and the latest tag.
                            docker build \
                                -t "$image:$IMAGE_TAG" \
                                -t "$image:latest" \
                                "$service"

                            # Push the versioned image to Docker Hub.
                            docker push "$image:$IMAGE_TAG"

                            # Push the latest-tagged image to Docker Hub.
                            docker push "$image:latest"
                        done

                        # Log out of Docker Hub after all images have been pushed.
                        docker logout
                    '''
                }
            }
        }
    }
}
