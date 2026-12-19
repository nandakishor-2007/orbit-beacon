IMAGE                     ID             DISK USAGE   CONTENT SIZE   EXTRA
beacon-api:a5fa8d5        6dc12bdfb7e2        261MB         64.1MB
beacon-api:baef585        6c2f7f037d79        261MB         64.1MB    U
beacon-api:dev            e8ed9fd21948        261MB         64.1MB
beacon-frontend:a5fa8d5   f6209219a608       91.1MB         25.9MB
beacon-frontend:baef585   cf8ca41d777e       91.1MB         25.9MB    U
beacon-frontend:dev       f7008ec37a0b       91.1MB         25.9MB    U
beacon-nginx:baef585      6f2529cbe4b9       91.1MB         25.9MB    U
beacon-nginx:dev          25fb556af65b       91.1MB         25.9MB
beacon-worker:a5fa8d5     0d4e5ef86b89        250MB         63.1MB    U
beacon-worker:baef585     8c3369b4c63e        250MB         63.1MB    U
beacon-worker:dev         9789a7a9d4a1        250MB         63.1MB    U





Most of the size of API and worker is due to the base image. We used alpine linux as the distro for docker, due to it's compact size.

Same way, most of the size of frontend is from nginx. The files of frontend itself occupies very little space.
