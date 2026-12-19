



pipeline, after L2.3,,,,, SECRET SCAN



Skip to content
Jenkins

    beacon
    #6

Search
Manage Jenkins
Nandakishor Sathya
Status
Changes
Console Output
Delete build ‘#6’
Git Build Data
Pipeline Overview
Edit build information
Restart from Stage
Replay
Pipeline Steps
Workspaces
Previous Build
Console
Download
Copy
View as plain text

Started by user Nandakishor Sathya
Obtained Jenkinsfile from git 
https://github.com/nandakishor-2007/orbit-beacon.git
[Pipeline] Start of Pipeline
[Pipeline] node
Running on Jenkins in /var/jenkins_home/workspace/beacon
[Pipeline] {
[Pipeline] stage
[Pipeline] { (Declarative: Checkout SCM)
[Pipeline] checkout
Selected Git installation does not exist. Using Default
The recommended git tool is: NONE
No credentials specified

> git rev-parse --resolve-git-dir /var/jenkins_home/workspace/beacon/.git # timeout=10
> Fetching changes from the remote Git repository
> git config remote.origin.url https://github.com/nandakishor-2007/orbit-beacon.git # timeout=10
> Fetching upstream changes from https://github.com/nandakishor-2007/orbit-beacon.git
> git --version # timeout=10
> git --version # 'git version 2.47.3'
> git fetch --tags --force --progress -- https://github.com/nandakishor-2007/orbit-beacon.git +refs/heads/*:refs/remotes/origin/* # timeout=10
> git rev-parse refs/remotes/origin/level2^{commit} # timeout=10
> Checking out Revision feab642e1fde771fe7f51ab406985c3270f9918f (refs/remotes/origin/level2)
> git config core.sparsecheckout # timeout=10
> git checkout -f feab642e1fde771fe7f51ab406985c3270f9918f # timeout=10
> Commit message: "L2.2: Jenkins runs lint and tests"
> git rev-list --no-walk feab642e1fde771fe7f51ab406985c3270f9918f # timeout=10
> [Pipeline] }
> [Pipeline] // stage
> [Pipeline] withEnv
> [Pipeline] {
> [Pipeline] timeout
> Timeout set to expire in 10 min
> [Pipeline] {
> [Pipeline] stage
> [Pipeline] { (Install lint tools)
> [Pipeline] sh

+ npm ci

added 78 packages, and audited 79 packages in 968ms

18 packages are looking for funding
  run `npm fund` for details

found 0 vulnerabilities
[Pipeline] }
[Pipeline] // stage
[Pipeline] stage
[Pipeline] { (Lint)
[Pipeline] sh

+ npm run lint

> lint
> eslint services

[Pipeline] }
[Pipeline] // stage
[Pipeline] stage
[Pipeline] { (Test api)
[Pipeline] dir
Running in /var/jenkins_home/workspace/beacon/services/api
[Pipeline] {
[Pipeline] sh

+ npm test

> beacon-api@1.0.0 test
> node --test

✔ validateOrder accepts a good order (0.603693ms)
✔ validateOrder rejects a missing customer (0.095162ms)
✔ validateOrder rejects an empty item (0.091705ms)
✔ formatOrder adds eta text (0.106212ms)
ℹ tests 4
ℹ suites 0
ℹ pass 4
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 48.97442
[Pipeline] }
[Pipeline] // dir
[Pipeline] }
[Pipeline] // stage
[Pipeline] stage
[Pipeline] { (Test worker)
[Pipeline] dir
Running in /var/jenkins_home/workspace/beacon/services/worker
[Pipeline] {
[Pipeline] sh

+ npm test

> beacon-worker@1.0.0 test
> node --test

✔ nextStatus moves an order forward (0.568616ms)
✔ nextStatus stays on delivered (0.094581ms)
✔ nextStatus throws on a bad status (0.175134ms)
✔ eta for a 2km order is between 14 and 17 minutes (0.184222ms)
ℹ tests 4
ℹ suites 0
ℹ pass 4
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 52.256687
[Pipeline] }
[Pipeline] // dir
[Pipeline] }
[Pipeline] // stage
[Pipeline] stage
[Pipeline] { (Test frontend)
[Pipeline] dir
Running in /var/jenkins_home/workspace/beacon/services/frontend
[Pipeline] {
[Pipeline] sh

+ npm test

> beacon-frontend@1.0.0 test
> node --test

✔ build copies the site into dist (24.160862ms)
✔ the app calls the API through nginx, not localhost:3000 (0.155768ms)
ℹ tests 2
ℹ suites 0
ℹ pass 2
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 76.718905
[Pipeline] }
[Pipeline] // dir
[Pipeline] }
[Pipeline] // stage
[Pipeline] }
[Pipeline] // timeout
[Pipeline] }
[Pipeline] // withEnv
[Pipeline] }
[Pipeline] // node
[Pipeline] End of Pipeline
Finished: SUCCESS

Jenkins 2.580.3
