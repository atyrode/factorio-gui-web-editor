# Hosting

Labtorio is a React/Vite browser app served as static files. The repository
provides an app container that builds the React bundle and serves it on
Docker-only port `8080`; it does not bind public host ports.

Use one neutral edge proxy on the host for public HTTP and HTTPS. That proxy is
the only container that should bind host ports `80` and `443`.

## Access Posture

The app has no application login, app-side access logging, analytics, or
telemetry layer. Access for `labtorio.tyrode.dev` is controlled by the shared
Tyrode platform: Traefik routes the public host to Pomerium, Pomerium uses
Keycloak for login and owner-only authorization, and authorized traffic is then
proxied to `http://labtorio:8080`.

Keep any future private credentials out of this repository. Use ignored local
environment files or the deployment platform's secret store only when a future
feature genuinely needs secrets.

## One-Time Host Setup

Create a shared Docker network:

```sh
docker network create web
```

Run Labtorio from this repository:

```sh
docker compose up -d --build
```

The app service is then reachable to other containers on the `web` network as:

```text
http://labtorio:8080
```

## Shared Edge Proxy

The current platform direction is the shared `tyrode-infra` Traefik edge. This
repository only exposes the internal `labtorio:8080` service on the external
Docker network named `web`; it does not declare the public route itself.

`tyrode-infra` owns the public `labtorio.tyrode.dev` router and Pomerium policy:

The Traefik route is equivalent to:

```text
Host(`labtorio.tyrode.dev`) -> Pomerium -> labtorio:8080
```

The old `/home/alex/edge-proxy` Caddy route was only a migration rollback path.
Do not reintroduce Caddy Basic Auth in this repository; use the shared
Keycloak/Pomerium setup in `tyrode-infra` instead.

## Hot Reload Development

For visible styling work, the same public domain can be switched to Vite dev
mode without changing the edge proxy route:

```sh
docker compose -f compose.yaml -f compose.dev.yaml up -d
```

The override runs `node:24-trixie-slim`, mounts the repository at `/app`, and
serves Vite on internal port `8080`. It keeps `/app/node_modules` and Vite's
cache in Docker named volumes, while `vite.config.js` defaults local dev cache
to a per-UID directory under `/tmp`. That prevents the dev container or local
tooling from leaving root-owned or remapped Vite cache files in the host
checkout. The override sets `LABTORIO_HMR_HOST` to `labtorio.tyrode.dev`,
`LABTORIO_HMR_CLIENT_PORT` to `443`, and `LABTORIO_HMR_PATH` to `/@vite-hmr`, so
browser HMR uses the public HTTPS route.

Stop using the override and rebuild the static container before treating the
service as production again:

```sh
docker compose up -d --build
```

## Coexisting Projects

Any other project-level edge container on the same host cannot keep binding host
ports `80` and `443` if the neutral Traefik edge owns those ports. Migrate other
projects behind the edge proxy once:

- attach the other stack to the external `web` network;
- remove public host port bindings from the other stack;
- route the other project's public domain from `tyrode-infra` to that stack's
  internal service and port, with Pomerium policy where shared auth is required.

That keeps the application repositories separate while making one explicit
network boundary responsible for public traffic.
