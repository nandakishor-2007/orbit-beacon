FROM jenkins/jenkins:lts-jdk21

COPY --from=docker:28-cli /usr/local/bin/docker /usr/local/bin/docker

COPY --from=node:24.23.0-bookworm-slim /usr/local/bin/node /usr/local/bin/node
COPY --from=node:24.23.0-bookworm-slim /usr/local/lib/node_modules /usr/local/lib/node_modules

USER root
RUN ln -s /usr/local/lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
 && ln -s /usr/local/lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx
USER jenkins
