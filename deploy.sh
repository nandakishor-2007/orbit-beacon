#!/bin/bash
# Blue-green deploy on the VM. Jenkins runs it over SSH.
#   deploy.sh deploy <app_tag> <nginx_tree>   put a new version on the idle colour, test it, switch to it
#   deploy.sh rollback                        switch back to the previous colour
set -euo pipefail

cd "$HOME/beacon"
ACTIVE_DIR="${ACTIVE_DIR:-/opt/beacon/active}"
CHECK_TRIES="${CHECK_TRIES:-30}"
CHECK_SLEEP="${CHECK_SLEEP:-2}"
DC="docker compose"

# update (or add) KEY=VALUE in .env
set_env() {
    if grep -q "^$1=" .env; then
        sed -i "s|^$1=.*|$1=$2|" .env
    else
        echo "$1=$2" >> .env
    fi
}

# print the value of KEY from .env (empty if missing)
get_env() {
    grep "^$1=" .env | cut -d= -f2- || true
}

# ask a colour's api directly (not through nginx): healthy, and running this version?
check_colour() {
    local c=$1 tag=$2 health version i
    for i in $(seq 1 "$CHECK_TRIES"); do
        health=$($DC --profile "$c" exec -T "api-$c" node -e "fetch('http://127.0.0.1:3000/health').then(r=>r.text()).then(console.log)" 2>/dev/null || true)
        version=$($DC --profile "$c" exec -T "api-$c" node -e "fetch('http://127.0.0.1:3000/version').then(r=>r.text()).then(console.log)" 2>/dev/null || true)
        if echo "$health" | grep -Eq 'status.{1,4}ok' && echo "$version" | grep -Eq "commit.{1,4}$tag"; then
            return 0
        fi
        sleep "$CHECK_SLEEP"
    done
    return 1
}

# point nginx at a colour and reload it. If nginx rejects the config, put the old one back.
switch_to() {
    local c=$1
    cp "$ACTIVE_DIR/upstream.conf" "$ACTIVE_DIR/upstream.conf.bak"
    printf 'upstream frontend_backend { server frontend-%s:8080; }\nupstream api_backend { server api-%s:3000; }\n' "$c" "$c" > "$ACTIVE_DIR/upstream.conf.new"
    mv "$ACTIVE_DIR/upstream.conf.new" "$ACTIVE_DIR/upstream.conf"
    if $DC exec -T nginx nginx -t && $DC exec -T nginx nginx -s reload; then
        echo "$c" > "$ACTIVE_DIR/color"
    else
        echo "nginx rejected the new config, keeping the old one"
        mv "$ACTIVE_DIR/upstream.conf.bak" "$ACTIVE_DIR/upstream.conf"
        return 1
    fi
}

# only the live colour runs a worker
start_worker() { $DC --profile "$1-worker" up -d "worker-$1"; }
stop_worker()  { $DC --profile "$1-worker" stop "worker-$1" || true; }

stop_colour() { $DC --profile "$1" stop "api-$1" "frontend-$1" || true; }

rollback() {
    local live prev
    live=$(cat "$ACTIVE_DIR/color" 2>/dev/null || echo none)
    prev=$(cat "$ACTIVE_DIR/previous" 2>/dev/null || echo none)
    if [ "$prev" = none ]; then
        echo "No previous colour to roll back to"
        exit 1
    fi
    echo "Rolling back: $live -> $prev"
    $DC --profile "$prev" up -d --wait "api-$prev" "frontend-$prev"
    switch_to "$prev"
    stop_worker "$live"
    start_worker "$prev"
    echo none > "$ACTIVE_DIR/previous"
    echo "Rolled back to $prev"
}

deploy() {
    local app_tag=$1 nginx_tree=$2 live idle idle_var first_run nginx_tag
    live=$(cat "$ACTIVE_DIR/color" 2>/dev/null || echo none)

    # first run on this VM: no colour has ever been deployed
    first_run=no
    if [ -z "$(get_env BLUE_TAG)" ] && [ -z "$(get_env GREEN_TAG)" ]; then
        first_run=yes
        live=none
    fi

    if [ "$live" = blue ]; then idle=green; else idle=blue; fi
    idle_var="$(echo "$idle" | tr 'a-z' 'A-Z')_TAG"
    echo "live=$live idle=$idle version=$app_tag"

    # nginx only changes when the nginx/ folder changed. Otherwise keep the running one.
    nginx_tag=$(get_env NGINX_TAG)
    if [ "$(get_env NGINX_TREE)" != "$nginx_tree" ]; then
        nginx_tag=$app_tag
    fi

    # tags for this run (saved to .env only once they have been proven)
    export NGINX_TAG="$nginx_tag" DEPLOY_TAG="$app_tag"
    export "$idle_var=$app_tag"

    # 1. download everything first. If the registry is down we stop here and nothing has changed.
    $DC --profile tools --profile "$idle" --profile "$idle-worker" pull

    # 2. shared parts (on the very first run this also clears out the old, non-colour containers)
    if [ "$first_run" = yes ]; then
        $DC up -d --remove-orphans --wait postgres redis
    else
        $DC up -d --wait postgres redis
    fi

    # 3. database migrations (the live colour keeps running on the same database)
    $DC --profile tools run --rm migrate

    # 4. start the idle colour and test it directly, before any user can reach it
    if ! $DC --profile "$idle" up -d --wait --wait-timeout 120 "api-$idle" "frontend-$idle"; then
        echo "The $idle colour did not become healthy. Nothing was switched."
        stop_colour "$idle"
        exit 1
    fi
    if ! check_colour "$idle" "$app_tag"; then
        echo "The $idle colour failed its check. Nothing was switched."
        stop_colour "$idle"
        exit 1
    fi
    set_env "$idle_var" "$app_tag"

    # 5. switch. nginx is only recreated if its tag changed, then it is told to reload.
    $DC up -d nginx
    if ! switch_to "$idle"; then
        stop_colour "$idle"
        exit 1
    fi
    set_env NGINX_TAG "$nginx_tag"
    set_env NGINX_TREE "$nginx_tree"

    # 6. move the worker over
    if [ "$live" != none ]; then stop_worker "$live"; fi
    if ! start_worker "$idle"; then
        echo "The new worker did not start, rolling back"
        echo "$live" > "$ACTIVE_DIR/previous"
        rollback
        exit 1
    fi
    echo "$live" > "$ACTIVE_DIR/previous"
    echo "Switched: $live -> $idle (version $app_tag)"
}

case "${1:-}" in
    deploy)   deploy "${2:?app tag missing}" "${3:?nginx tree missing}" ;;
    rollback) rollback ;;
    *)        echo "usage: deploy.sh deploy <app_tag> <nginx_tree> | deploy.sh rollback"; exit 2 ;;
esac
