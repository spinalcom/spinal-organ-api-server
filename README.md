# spinal-organ-api-server

Api server that handles most of possible queries to spinalhub.

## [Changelog](CHANGELOG.md)

## Installation

### Install `spinalcom-utils`

If you don't have `spinalcom-utils` installed, you can install it with the following command:

```bash
npm i -g https://github.com/spinalcom/spinalcom-utils.git
```

Or you can install by cloning the repository and running the following command:

```bash
git clone https://github.com/spinalcom/spinalcom-utils.git
cd spinalcom-utils
npm install
npm link
```

Explaination of the commands:

-   `npm i -g` : install the package globally for your current version of node , if you switch version of node with nvm for example, you will need to re-install the package.

-   `npm link` : create a symbolic link in the global node_modules folder to the current package. This way, you can use the package as if it was installed globally.

For more information about spinalcom-utils, visit the [documentation](https://github.com/spinalcom/spinalcom-utils/blob/master/README.md)

### Install `spinal-organ-api-server`

You can install `spinal-organ-api-server` by running the following commands:

```bash
git clone https://github.com/spinalcom/spinal-organ-api-server.git
cd spinal-organ-api-server
spinalcom-utils i
```

### Requirements

You must have a .env file at the root of the project with the following variables (`.env copy` is a template that describes every variable, its accepted values and its default) :

````bash
SPINAL_USER_ID=XXX
SPINAL_PASSWORD="XXXXXXXXXXX"
SPINALHUB_IP=XXXXXXXX
SPINALHUB_PORT=XXXXX
SPINALHUB_PROTOCOL="XXXX"                     # http or https
REQUESTS_PORT="XXXX"                          # Port on which the server will listen
SPINAL_DTWIN_PATH="xxxxxxxxxxxxxxxxx"         # Path to the digital twin exemple : /__users__/admin/SmartBuilding

ORGAN_NAME="xxxxxxxxxx"                       # Name of the organ. Used by monitoring platform and ecosystem. If possible make the name obvious which platform/client it belongs to. For exemple : ClientName-Api-Server | no need to add the port and spinalhub port in the name, as they are added automatically
ORGAN_TYPE="api-server"                       # You can keep this as is. Used by monitoring platform to categorize the organs.
PRELOAD_SCRIPT="1"                         # OPTIONAL | if set to "1"; call a preloading data script before starting to listen, fill the preload_config.js file

# /BIM/file local mode: when set to the spinalhub's `viewerForgeFiles` directory,
# BIM/viewer files are served directly from disk instead of being proxied to the
# hub (faster, offloads the hub). Files missing locally fall back to the proxy.
BIM_FILE_LOCAL_PATH="../../nerve-center/memory/viewerForgeFiles"   #OPTIONAL

# /BIM/file caching (applies to both local and proxy modes).
# A viewer folder id embeds the model path + upload timestamp, so a given URL is
# immutable (re-publishing a model creates a new id). 31536000s = 1 year +
# `immutable` means browsers never re-request cached viewer files -> big offload.
# Set BIM_FILE_CACHE_MAXAGE=0 (or remove it) to disable caching.
BIM_FILE_CACHE_MAXAGE=31536000    #OPTIONAL
# BIM_FILE_CACHE_IMMUTABLE=1   # default on when a max-age is set; set to 0 to drop `immutable`

# /api/v1/BIM/getBimObjectsProperties reads the property database of the models
# (from disk with BIM_FILE_LOCAL_PATH, from the hub otherwise) and keeps the last
# few parsed in memory: a large model can take a few hundred MB once parsed.
# BIM_PROPERTY_DB_CACHE_SIZE=5   #OPTIONAL number of models kept, default 5

#AGENT_MONITORING
ENABLE_MONITORING_API="" # accept 1 | 0 | true | false, enable/disable monitoring api routes
MONITORING_AGENT_CONFIG_PATH="" # Path of monitoring agent config file
```

you can disable monitoring by setting `DISABLE_MONITORING` to `1`, `true` or `yes` in the .env file (any other value, `false` included, keeps it enabled)

```bash
DISABLE_MONITORING="true"                     # 1 | true | yes disable monitoring, any other value keeps it
````

## Preloading and the node snapshot

`PRELOAD_SCRIPT="1"` enables preloading (fill `preload_config.js`). How an
instance preloads depends on its startup role :

-   **a single instance** (no PM2 cluster, no `STARTUP_ROLE`) : the server
    listens right away. In the background, the nodes of the last snapshot are
    loaded back progressively, a batch at a time, during the idle time between
    requests ; then the preloading script runs ; then a fresh snapshot is
    written.
-   **several instances** : see below, some instances listen right away while
    the others run the preloading script before listening.

When nodes fail to load, the run logs them grouped by reason, with a few ids
each, and writes the full list next to the snapshot
(`snapshots/nodes.failures.json`). A host that checks the rights of a profile
on load reports the nodes that profile may not read as `401 Unauthorized`, and
the nodes deleted since the snapshot was taken as `404`.

The snapshot is written automatically once the preloading script has run to
its end (not when it failed half way, the previous snapshot is kept then), so
that the next start has a fresh one to load back. Set
`SNAPSHOT_AFTER_PRELOAD="0"` to turn that off.

It can also be written on demand by `POST /api/v1/snapshot/nodes`, which walks
`FileSystem._objects` and stores the `_server_id` of every loaded node. Take one
while the organ is warm (typically at the end of a working day) and the next
restart will know what is worth loading back.

### Several instances (PM2 cluster)

Every instance of a PM2 cluster has its own cache, and PM2 only sends requests
to an instance once it listens. So the instances split the start between them,
from the index PM2 gives each one (`NODE_APP_INSTANCE`) :

-   the first `FAST_START_INSTANCES` instances (1 by default) never run the
    preloading script : they listen right away, and load the node snapshot in
    the background when there is one ;
-   the others run the preloading script, then listen ;
-   the first of those others is the only one that writes the snapshot after
    its preloading script.

The organ answers as soon as the fast instance listens, and the warmed
instances join it once their script is done. `FAST_START_INSTANCES=0` makes
every instance run the script before listening ; a value that would leave no
instance to run it makes every instance behave as a single one (listen right
away, preload in the background), and only the first writes the snapshot.

```bash
PM2_INSTANCES=3              # read to know the size of the cluster ("max" : one per cpu)
FAST_START_INSTANCES=1       # OPTIONAL | default 1 | instances that listen right away
```

After a `pm2 scale`, update `PM2_INSTANCES` in the .env too.

Without PM2 (Docker for instance, one process per container, every replica
with the same environment), set the role explicitly : it takes precedence over
the PM2 index. Run one service with `STARTUP_ROLE=fast` and one with
`STARTUP_ROLE=preload`, share the `snapshots/` folder between them (a volume),
and only route traffic to the containers that listen (a healthcheck). Every
`preload` container writes the snapshot after its script, the file is replaced
atomically.

```bash
STARTUP_ROLE=fast            # OPTIONAL | fast or preload, overrides NODE_APP_INSTANCE / FAST_START_INSTANCES
```

### Embedding the API server in another organ

An organ that mounts these routes through `runServerRest()` (bos-config) gets
the snapshot route and the idle tracking for free, but it has to start the
preloading itself. Call `runPreloading` where the blocking preloading script
used to be called, before the server listens :

```ts
import { runPreloading } from "spinal-organ-api-server";

// picks the strategy from the startup role of the instance : resolves right
// away for a single or fast instance, awaits the preloading script otherwise
await runPreloading(spinalAPIMiddleware, adminProfileId, preload_config);
```

The settings come from `spinalAPIMiddleware.config.preload`, so a host controls
the batching through its own middleware config. The profile
id matters : hosts that check the rights of a profile when loading a node must
pass the same admin profile id they pass to the preloading script, otherwise
every load is refused.

```bash
SNAPSHOT_FILE="snapshots/nodes.json"          # OPTIONAL | default snapshots/nodes.json | where the snapshot is written and read back from
SNAPSHOT_AFTER_PRELOAD="1"                    # OPTIONAL | default 1    | write the snapshot once the preloading script is done. "0" disables it
PRELOAD_IDLE_DELAY="2000"                     # OPTIONAL | default 2000 | ms without any request before the snapshot loader loads a batch. 0 disables the idle wait
PRELOAD_BATCH_SIZE="20"                       # OPTIONAL | default 20   | nodes loaded per batch. A batch that has started runs to its end, so this is also how much work can overlap with an incoming request
PRELOAD_BATCH_DELAY="50"                      # OPTIONAL | default 50   | ms between two batches
```

## Connection to the hub

`spinal-core-connectorjs` keeps the connection when the hub stops answering or
restarts : the organ waits for the hub instead of exiting, keeps answering from
memory, and once the hub is back opens a new session and loads back the models
it has in memory, keeping their instances. It needs a version of the connector
with the reconnection (see "Connection to the hub" in its README) ; older ones
exit the organ, which then loads everything again after its restart.

A request that writes (any method but `GET`, `HEAD`, `OPTIONS`) answers once the
hub took its changes. It waits for the hub at most `HUB_WRITE_TIMEOUT` seconds
(default `30`, `0` = no limit), counted once its body is read : then it answers
`504` with a message saying the change was sent and may still be applied (read
the data again before sending it again), and the organ logs it. What comes later
(the answer of the route, the confirmation or a refusal of the hub) is logged,
not sent. Reads are not limited.

On a converted hub a relation has no type: a `relationType` given to a v2 route (filter, move, removal) is ignored
there and relations match by `relationName` only; the answer reports the type the call gave (else `PtrLst`).

`GET /api/v1/hubStatus` returns the state of that connection without asking the
hub : `200` while the organ reaches the hub (`connected`, `resyncing`), `503`
otherwise (`connecting`, `disconnected`, `reconnecting`, `closed`), for an uptime
monitor. With an older connector it answers `{ "state": "unknown" }`.

A promise rejected without a handler is logged instead of exiting the organ
(node exits on it since version 15). An organ embedding the API server (bos-config)
adds the same handler to its entry point :

```ts
process.on("unhandledRejection", (reason) => console.error("unhandled rejection", reason));
```

## Running the API Server

```bash
npm run start
# or with pm2 :
pm2 start ecosystem.config.js
```

The ecosystem.config is setup to run in cluster mode with `1` instance, if you want to change the number of instances, add in the .env `PM2_INSTANCES=` a `number` or `max` to use the maximum of threads of the computer.

```bash
PM2_INSTANCES=2
```

After it's launched in pm2 you can change the number of instances via

```bash
pm2 scale <process_name_in_pm2> <number_of_instances>
# ex: pm2 scale spinal-api-server-8816-8810 3
```
