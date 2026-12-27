# Azure for Students · Ubuntu 24.04 amd64

Developer preflight confirmed 2 CPUs, 7.7 GiB RAM, AVX, synchronized time and 60 GiB free on the root filesystem. Only SSH was listening externally. UFW was inactive. Check Azure effective inbound rules separately. Keep 4000 and 27017 private. Verify credit runway, spending limit and auto-shutdown before launch.

On the fresh VM paste the contents of [install-azure.sh](install-azure.sh) into Bash. It installs a patched Node 22 within package.json constraints, MongoDB Community 8.0 and stable Caddy. Both services remain masked across reboots. Unmask each separately only after configuring it. Use /var/lib/mongodb on the persistent OS disk.

Operator reported Node 22.24.0, npm 10.9.9, MongoDB 8.0.40, mongosh 2.14.4 and Caddy 2.11.9 installed with both services masked and inactive.

## Stage 3 · Fresh database only

Keep Caddy masked. Preserve the stock mongod.conf and its loopback binding. Add replication.replSetName rs0 and security.keyFile /etc/mongod.key with authorization enabled. Generate the key once on the VM, owned by mongodb with mode 0400. Never regenerate it on restart. Enable mongod and initiate a single localhost:27017 member. Wait for primary before creating the first administrator using the [localhost exception](https://www.mongodb.com/docs/manual/core/localhost-exception/). Use passwordPrompt() and a separate krikbuzz_app user with readWrite on krikbuzz only. Keep both passwords outside Git. Use authSource=krikbuzz&replicaSet=rs0 in the application URI.

Verify loopback-only listening, anonymous access denial and a majority transaction as the app user. A persistent single member supports transactions but has no failover. Reboot and backup recovery checks remain pending.

Operator confirmed anonymous rejection, app login, transaction commit, cleanup and enabled loopback-only mongod.

## Stage 4 · First installation

Transfer reviewed workspace sources, manifests, lockfile and deployment files without local secrets. Extract under /srv/krikbuzz and run npm ci --include=dev and npm run build as the deployment user. Run sudo bash deploy/configure-env.sh with the Azure DNS label's full hostname and the application password. The script checks the current VM address, creates a root-only environment once and leaves AI off. Update the address check if the public IP changes. Keep the simulator stopped until systemd takes ownership.

## Stages 5 and 6 · Service and public listener

The operator confirmed both build outputs and the root-only environment. After correcting MongoDB authentication, krikbuzz.service was active and enabled, local health returned ok and lastSeq advanced from 18 to 21 in six seconds. Both Node and MongoDB listened only on loopback. Restart after reboot remains unverified.

Install deploy/Caddyfile at /etc/caddy/Caddyfile. Set Environment=MATCH_HOST=krikbuzz-live.malaysiawest.cloudapp.azure.com under [Service] in /etc/systemd/system/caddy.service.d/host.conf. Validate as caddy with the same MATCH_HOST and check index.html readability before starting. Permit inbound TCP 80 and 443 for Caddy only. Keep 4000, 27017 and 2019 private. Verify HTTPS and a sequenced WSS delivery externally before claiming public access.

Public check on 27 December 2026 after Caddy obtained its certificate succeeded. The root, health and matches routes returned HTTP 200. From snapshot 246 a WSS subscription with since=244 received 245 through 248 in order. This covers one connection only.

## Release checklist

1. Confirm a non-AWS host, an existing public DNS name, inbound TCP 80/443, outbound access to Cloudflare, persistent storage, backups and uptime through 31 January 2027. Reject a sleeping service. Verify the CPU supports the selected MongoDB version.
2. Supply a private authenticated MongoDB replica set with a writable primary and persistent disks. Use a dedicated database user, verify majority transactions and test restore. Keep database ports private. Do not run a standalone database or expose the disposable test cluster.
3. Build in /srv/krikbuzz with the Node version in .nvmrc using npm ci and npm run build. Provide /usr/bin/node and a dedicated unprivileged krikbuzz user. Run exactly one API process per database. The systemd unit restarts the simulator after exit.
4. Put server settings from .env.example in a root-only /etc/krikbuzz/server.env outside the checkout. Set PORT=4000, TRUST_LOCAL_PROXY=true, CLIENT_ORIGIN to the exact HTTPS origin without trailing slash, a fresh secret and the private replica set URI. Keep AI disabled until activation is separately approved and outstanding jobs and remaining quota are checked.
5. Set MATCH_HOST in Caddy's environment to the bare DNS hostname. Caddy must be the direct public listener. Allow it to read only the compiled client and persist its certificate storage. Validate with caddy validate --config /etc/caddy/Caddyfile and systemd-analyze verify /etc/systemd/system/krikbuzz.service before enabling. Verify TLS renewal, /api/health, same-origin secure cookie rotation, /ws upgrade and replay.
6. Gate submission on deployed contract checks, 50-client latency and reconnect, incognito navigation, unattended cadence and restart recovery. Track disk growth, free transfer, daily neurons, AI jobs and provider suspension risk. A single host has no failover.
