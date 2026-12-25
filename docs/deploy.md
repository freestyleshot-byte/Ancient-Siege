# Single-host preview

Use Node 24 on Linux. A local run uses npm ci, npm run build, then node --import tsx server/main.ts. Open http://127.0.0.1:8787 exactly. The Vite development server alone provides practice. Browser tests use a disposable database. Never set DB_PATH=:memory: for real accounts.

For a small public pilot consider an [Oracle Always Free](https://www.oracle.com/cloud/free/faq/) compute VM with persistent boot volume if available. Capacity and idle reclamation preclude a durability guarantee. A paid fallback is a [DigitalOcean basic VM](https://www.digitalocean.com/pricing/droplets) with 1 GiB at about US$6/month before tax, backups and DNS. The smaller 512 MiB configuration leaves little headroom for two simultaneous scrypt operations and a Hard bot. Benchmark on the actual host before launch. No external service has been provisioned.

1. Point a domain at the host. Expose TCP 80 and 443, restrict SSH to operators. Install Node 24 and Caddy. Run the game as a dedicated unprivileged siege user. Keep secrets, data and backups outside checkout. Build the reviewed commit in /srv/siege with npm ci && npm test && npm run typecheck && npm run build.
2. Create /etc/systemd/system/siege.service, substituting your host and the absolute path from command -v node.

        [Unit]
        Description=Ancient Siege
        After=network.target
        [Service]
        User=siege
        WorkingDirectory=/srv/siege
        StateDirectory=siege
        UMask=0077
        Environment=ORIGIN=https://play.example.org
        Environment=DB_PATH=/var/lib/siege/players.sqlite
        ExecStart=/usr/bin/node --import tsx server/main.ts
        Restart=on-failure
        NoNewPrivileges=yes
        [Install]
        WantedBy=multi-user.target

3. Configure /etc/caddy/Caddyfile. Use the same hostname as ORIGIN. Overwrite the client IP header. Do not expose port 8787.

        play.example.org {
          reverse_proxy 127.0.0.1:8787 {
            header_up X-Real-IP {remote_host}
          }
        }

4. Run sudo systemctl daemon-reload, sudo systemctl enable --now siege and sudo systemctl reload caddy. Verify HTTPS, wss, two accounts on separate browsers, sign-out, recovery, a complete game and the same collection after service restart.
5. Before each upgrade and daily, run sqlite3 /var/lib/siege/players.sqlite ".backup '/secure/path/siege-backup.sqlite'" with private permissions. Retain encrypted off-host copies, test restores with PRAGMA integrity_check and a staging login. Stop the service before restoring. Keep one server process. Updates interrupt active rooms, not earned packs. Stage updates separately before switching the service and restarting.

## Limits

In-memory matches are intentionally unrewarded on disconnect, timeout or restart. The account IP limiter assumes a single trusted reverse proxy. Shared networks may trigger false positives. IP budgets and pairing limits discourage farming but do not prove unique people or stop coordinated account rotation. Before a broad release add load tests, monitor bot CPU and SQLite disk use, and review privacy retention. Do not log request bodies, recovery codes, cookies or player data.
