server_tokens off;
client_max_body_size 16k;

# compression
gzip on;
gzip_vary on;
gzip_min_length 256;
gzip_types text/plain text/css text/javascript application/javascript application/json image/svg+xml;

# security headers
add_header Strict-Transport-Security "max-age=31536000" always;
add_header X-Content-Type-Options "nosniff" always;
add_header X-Frame-Options "DENY" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'" always;

# details passed on to every proxied service
proxy_set_header Host $host;
proxy_set_header X-Real-IP $remote_addr;
proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
proxy_set_header X-Forwarded-Proto $scheme;

# custom error page
limit_req_status 429;
error_page 404 429 502 503 504 /error.html;
location = /error.html {
    root /usr/share/nginx/errors;
    internal;
}

location = /nginx-health {
    access_log off;
    return 200 'ok';
}

location ^~ /api/ {
    limit_req zone=api_limit burst=20 nodelay;
    proxy_pass http://api_backend;
}

location = /health {
    proxy_pass http://api_backend;
}

location = /version {
    proxy_pass http://api_backend;
}

location ~* \.(js|css|png|jpg|jpeg|gif|svg|ico|woff2?)$ {
    proxy_pass http://frontend_backend;
    proxy_intercept_errors on;
    expires 5m;
}

location / {
    proxy_pass http://frontend_backend;
    proxy_intercept_errors on;
    expires -1;
}
