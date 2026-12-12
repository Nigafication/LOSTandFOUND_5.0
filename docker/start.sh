#!/bin/sh
set -e

cd /var/www/html

mkdir -p storage/framework/cache storage/framework/sessions \
    storage/framework/views storage/logs bootstrap/cache

php artisan storage:link || true
php artisan migrate --force

chown -R www-data:www-data storage bootstrap/cache

exec apache2-foreground
