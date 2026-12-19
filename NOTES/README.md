# Orbit-Beacon

A food order app, with a frontend, api,  worker, Postgres and Redis, all in  Docker. This repo also has the pipeline that builds it, tests it in a number of ways and puts it on an Virtual Machine.

# ARCHITECTURE

```mermaid
flowchart LR
  U["Visitor's browser"]
  GH[("GitHub")]
  DH[("Docker Hub")]

  subgraph LAP["Developer laptop"]
    G["git push"]
    J["Jenkins (in Docker)"]
  end

  subgraph VM["Azure VM, Ubuntu 24.04, 4 GB"]
    N["Nginx<br/>:80 redirects to https<br/>:443 serves HTTPS"]
    subgraph LIVE["live colour (blue or green)"]
      F["frontend"]
      A["api"]
      W["worker"]
    end
    P[("Postgres")]
    R[("Redis")]
  end

  G --> GH
  J -->|"polls every 2 min"| GH
  J -->|"build, scan, push images"| DH
  J -->|"SSH: deploy.sh"| VM
  DH -->|"docker pull"| VM
  U -->|"https://beacon-foods.duckdns.org"| N
  N -->|"/"| F
  N -->|"/api, /health, /version"| A
  A --> P
  A --> R
  W --> R
  W --> P
```

The browser looks up beacon-foods.duckdns.org, for VM's public IP (DuckDNS provided the sub domain). Two things guard the VM: Azure's firewall and ufw on the VM itself. Both only let through 80 and 443 (and 22 for SSH).

Port 80 just redirects to HTTPS. On 443, Nginx decrypts the HTTPS to HTTP request using the Let's Encrypt certificate. 

Nginx sends `/` to the frontend container (HTML, JS, CSS), and `/api`, `/health` and `/version` to the api container. The api reads and writes Postgres, which is the main database, and puts background jobs on Redis, which handles the queue. The worker picks the jobs up from Redis and writes the results to Postgres.

For zero downtime deploys  blue-green deployment was used. Only the live colour (blue or green) gets traffic, and at deploy time Nginx is switched over to the other one.

# SETUP GUIDE

1. Run it on your laptop first. Clone the repo, copy `.env.example` to `.env` and put in your own database password. Run `./up.sh` and open http://localhost:8080.

2. Jenkins, the pipeline,  runs on the laptop, in Docker. Go to the `jenkins/` folder, put the Docker group number in a `.env` file there, and run `docker compose up -d --build`. Open http://localhost:8081, install the suggested plugins plus SSH Agent, then make a Pipeline job that reads the `Jenkinsfile` from this repo (branch `level2`).

3. The secrets in Jenkins are stored in the credentials part, there are three of them. Dockerhub(the registry used to push images to VM) username and password, the SSH key Jenkins uses to get into the VM, and VM's IP.

4. To make the VIrtual Machine, open Azure make an Ubuntu 24.04 VM with 2 vCPU and 4 GB, give it a static IP and open ports 22,  as well as 80 and 443 (HTTP and HTTPS respectively). Install Docker, add a `deploy` user with its own SSH key, make the folders `/opt/beacon/certs` and `/opt/beacon/active`, and put a `.env` with the database settings in the deploy user's `beacon` folder.

5. Then, create a subdomain for the static IP of the virtual machine. Make a free name on DuckDNS pointing at the VM's IP. Get a Let's Encrypt certificate with certbot and copy it into `/opt/beacon/certs`, for encrypt-decrypt purposes.

6. For internet security, turn on `ufw` and allow only 22, 80 and 443. SSH is keys only, not password. 

7. **Deploy.** Push the changes into git, after commiting. Jenkins sees it within 2 minutes (polling process), then builds, tests, scans, pushes and deploys. Check https://beacon-foods.duckdns.org/version to see the new commit is live.

# CI/CD FLOW

Jenkins checks GitHub every 2 minutes (`pollSCM`). If there is a new commit it runs the stages below in this order, and if one fails the rest are skipped.

1. **Checkout** gets the code.
2. **Secret scan** (gitleaks) fails the build if a password or token is in the repo.
3. **Install lint tools** and **Lint** (ESLint) catches silly mistakes early.
4. **Test api / worker / frontend**. Each service has its own tests, so broken code never turns into an image.
5. **Build images** builds the four images and tags them with the short commit id, so each image tells you which code it came from. Nginx is built with its HTTPS config.
6. **Image scan** (Trivy) fails on any HIGH or CRITICAL vulnerability, so a known hole doesn't get to the server.
7. **Push images** uploads them to Docker Hub, so the VM downloads exactly these.
8. **Deploy** copies the compose file and `deploy.sh` to the VM and runs it. The script starts the new version on the idle colour, waits until it's healthy, and then switches Nginx over.
9. **Smoke test** asks the live site over HTTPS for `/health` and `/version`. The version has to match the commit just built. If it doesn't, Jenkins switches back to the old colour and fails the build.
10. **Cleanup** deletes this build's images from the laptop. Jenkins only keeps the last 15 builds, stops a build after 20 minutes, and never runs two at once.

# RISK TABLE

| #   | Problem                                                                       | Severity | How I found it                                              | What I did                                                                                                                                       |
| --- | ----------------------------------------------------------------------------- | -------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | SQL injection: API glues the typed status into the SQL                        | High     | typed `x' OR customer='Meena` as status, got Meena's orders | **Fixed.** status now sent separately as a parameter (`$1`)                                                                                      |
| 2   | XSS: page shows order text as HTML, so code typed as a name runs for everyone | High     | typed `<h1>BIG NAME</h1>` as a name                         | **Fixed.** text now shown as plain text                                                                                                          |
| 3   | API crashes when Postgres stops                                               | High     | stopped the Postgres container                              | **Fixed.** added an error listener on the DB connection (API and worker)                                                                         |
| 4   | `/health` always says ok                                                      | High     | stopped Redis, health still said ok                         | **Fixed.** now checks Postgres and Redis, 503 if down                                                                                            |
| 5   | Order request hangs when Redis is down                                        | High     | stopped Redis, placed an order, no reply                    | **Fixed.** after 3s replies 202 (saved, processing delayed)                                                                                      |
| 6   | Path traversal in the frontend server                                         | High     | `/../../api/.env.production` returned the secrets           | **Fixed.** server refuses paths outside the site folder (403)                                                                                    |
| 7   | Secrets committed in the repo (`api/.env.production`)                         | High     | gitleaks, `git ls-files`                                    | **Mostly fixed.** stopped tracking it, added `.gitignore` rules and `.env.example`. The old token is still in git history (see below the table)  |
| 8   | Password written in the code, and config printed at startup                   | High     | `git grep`, DB_PASSWORD was ignored                         | **Fixed.** API and worker read `DB_PASSWORD` from the environment, config no longer printed, unused JWT secret removed                           |
| 9   | `npm run migrate` fails the second time                                       | High     | ran it twice                                                | **Fixed.** applied files recorded in `schema_migrations` and skipped next time                                                                   |
| 10  | Worker memory leak                                                            | High     | memory kept growing while I sent 300 orders                 | **Fixed.** list replaced by a counter                                                                                                            |
| 11  | Frontend calls `localhost:3000`                                               | High     | read `app.js`                                               | **Fixed in Level 1.** Nginx now routes `/api` to the API, so the page uses the same address as the site                                          |
| 12  | Vulnerable packages in the API                                                | High     | `npm audit`                                                 | **Fixed.** upgraded express and lodash, audit now shows 0. The pipeline also scans images with Trivy on every build                              |
| 13  | Error replies leak stack traces                                               | Medium   | called `/api/orders/abc`                                    | **Fixed.** details go to the log, user only sees "internal error"                                                                                |
| 14  | Worker test fails at random (limit is 16, delivery time can be 17)            | Medium   | read the code                                               | **Fixed in Level 2.** changed the one number so the test can't fail at random, and the pipeline runs it on every build                           |
| 15  | Worker removes the job before processing, so a failure loses it               | Medium   | read the code                                               | **Not fixed.** listed in known gaps                                                                                                              |
| 16  | No clean shutdown (SIGTERM)                                                   | Medium   | searched the code                                           | **Not fixed.** listed in known gaps. Blue-green deploys keep the old version running until the new one is ready, which hides most of the problem |
| 17  | CORS open, no login, no length limit on name and item                         | Medium   | read the code                                               | **Not fixed.** listed in known gaps                                                                                                              |
| 18  | Lint only prints a message                                                    | Low      | ran `npm run lint`                                          | **Fixed in Level 2.** a real linter (ESLint) now runs in the pipeline and fails the build on errors                                              |
| 19  | Frontend has no test, API allows Node 18 (no longer updated)                  | Low      | read `package.json`                                         | **Fixed in Levels 1 and 2.** Dockerfiles pin the Node version, and the pipeline now runs a frontend test                                         |
| 20  | Sample orders added by the migration                                          | Low      | read `003_seed.sql`                                         | **Not fixed.** listed in known gaps                                                                                                              |

**About row 7:** the token is still in the first commit of the repo's history. I could not make it disappear without rewriting history, and the token is already dead. My secret scan (gitleaks) would flag it on every build, so I ignored that one fingerprint in `.gitleaksignore` and wrote down why. Everything else is scanned as normal.

# DECISION LOG

1. The VM I chose has limited RAM- just 4GB, so I decided to run Jenkins on my laptop, as it
   would have been difficult for the VM to run all the containers along with Jenkins.

2. I chose polling as the method of running the pipeline upon pushing rather than webhook- as my 
   pipeline runs on the laptop, I needed an external service, to act like a middleman, as git 
   could not directly access the Jenkins in my personal laptop. I tried smee.io, but there was
   some parsing error, and it kept dropping a trailing slash. I decided to opt for polling, 
   where my own device keeps asking git whether any push occured, every two minutes.

3.  SSH is key-only (no passwords), instead of being limited to my home IP, because my home IP changes and could lock me out. A key can't be guessed like a password. There are two keys: mine (user azureuser) and Jenkins' (user deploy), so Jenkins can be cut off without touching my own access.

4. For zero downtime deployment, we selected blue-green deployment. There are two color blocks 
   for api, worker, frontend, for blue and green version each, inside the production compose
   file. The database, and migration files are common to both sections. Nginx reads the current
   color from a file on the VM.

5. Rollback flips Nginx back to the previous colour, not redeploying old images. Earlier, we had
   set rollback to go back to the last error-less commit- but we had to change it to jump to the
   previous color, instead of the prvious commit. when we introduced zero downtime deployment.
   that came after it.

6. There was a starter token (sensitive information) in the git history, which gitleaks flagged. 
   Instead of changing my history, which would break my fork, I just modified gitleaks so that
   it would ignore that token as a problem. The token is treated as compromised and never used.

7. I opted to writer Jenkinsfile in the declarative format. Even though it was less flexible than
   scripted format- this is easier, as it has a clear shapes, with proper stages. Jenkins builds
   and tests, and the actual deploy actions are taken by a script, that Jenkins copies into the 
   VM.

8. I removed npm from working images of api and worker, as the security scan found an error in the
   package of npm. At that time, no fixed npm release existed yet. The npm still works in the build stage of the program, but I removed it from the run part, as it was not used anyways.

9. I used Azure for selecting a VM, witih 4 GB RAM, and an UBUNTU 24.04. The registry used is Dockerhub, DuckDNS provides with the sub domain, and the encryption of http was done with
   Let's Encrypt.

# FAILURE DRILLS

 For each drill, a loop on the device asked the live site  /health about twice a second and wrote the time and HTTP code to a file (proof/drill-*.txt).  200 means the site answered.  000 means no connection. 502  and 504 mean Nginx answered but the app behind it didn't.

### (a) Docker Hub unreachable during a deploy

After blocking dockerhub manually, run abuild.

The build stopped at the Push images stage (dial tcp 0.0.0.0:443: connect: connection refused). The Deploy and Smoke test stages never ran. The loop shows about 715 requests over 18 minutes, all 200.
Images are pushed before anything is deployed, so a registry failure stops the pipeline before it touches the VM. The live site is never involved.
I also tested the VM-side version: when the VM could not download the images, deploy.sh failed at the download step and stopped before starting or switching
anything.

### (b) VM reboot

While the loop was running, reboot the Virtual Machine with `sudo reboot`.

The site went down for about 35 seconds. The log shows 13 requests with 000 (no connection, as the VM was off), then one 502 and one 503, and then 200 again with no intervention. Every container has restart: unless-stopped, and Docker starts when the VM boots, so everything comes back by itself. The 502 and 503 are Nginx starting up a little before the api is ready.  
The gap is that the site is fully down for those 35 seconds, as there is only one VM.

### (c) Any container crashes

While the loop was running, kill the live api container with `docker kill`.

The site stayed 200 for a short while, until one request returned 504. After that, every request was 502, and it continued until the loop was stopped manually. That is over 3 minutes of errors, and the site still hadn't come back. This drill failed.  
The likely cause is that Nginx looks up the api's address only once, when it starts, so even after Docker restarted the container, Nginx was still talking to the old address. This is the same weakness that once stopped Nginx from starting at all after a failed deploy ("host not found"). It is not proven yet.  
This is not fixed, so it is listed in Known gaps. The planned fix is to make Nginx ask Docker for the address on every request, so a restarted container is found again, and Nginx can start even when a colour isn't running.

# KNOWN GAPS

1. Have not completed bonus tasks- stopped at Level-3. I did not follow a proper sequence, for eg: I was supposed to create a webhook in level-2, but used polling instead. The way I commitedin git is not very organized.

2. Deploys and rollbacks have a few limits. A rollback only goes back one version, so after one there is nothing further back to return to, and it restores the old containers but not an older compose file. If the Docker Hub download fails, the build simply fails with no retry. The very first switch to blue-green caused a short outage, but that only happened once. Database changes (migrations) run on one shared database, so each one has to keep working with the version that is still running. Finally, the Nginx image is only rebuilt when the nginx folder changes, so its base image gets security patches late.

3. Security and history:

   - Instead of fixing the history for a built in error by another user, I ignored that using a .gitleaksignore file.
   - At the time I checked, npm package had an error, and there was no update for it. Therefore, I removed it from prepared images on the VM, but it still exists in the build stage.
   - Jenkins runs on my laptop, so it is only reachable from my home network, no public IP for Jenkins.

4. Problems from the Level 0 risk table that were not fixed: a worker that crashes while processing an order loses that order (row 15), the app does not shut down cleanly when told to stop (row 16, though blue-green deploys keep the old version running until the new one is ready, which hides that problem basically), anyone can call the API because there is no login and CORS is open (row 17), and the sample orders are still added by a migration (row 20). The other rows from 14 to 20 were fixed while doing Levels 1 to 3.

5. The Let's Encrypt certificate is valid for 90 days from 16 Dec, and automatic renewal does not work yet, because renewal needs port 80 and Nginx is using it. Fix not done: switch to webroot renewal.

6. This was found while doing the drills,, if the live colour's containers aren't running when Nginx starts, Nginx quits saying host not found,  and the whole site goes down. Not fixed yet.

7. There was not enough time to polish this README file, but I have included everything that I managed to figure out, and complete. Especially, the errors, which I had found a long while ago. I forgot most of them, and it is difficult to describe them proeprly without studying, and I don't have time before submision. Same way, I feel like I would have liked a bit more time on L3.6, as I had to rush through it, so that I couls make up time for README.

8. The proofs and other things asked, they have been added in the directory containing this file, as seperate files. The proof for the drills, as well as some of console output of the Jenkins pipeline.
