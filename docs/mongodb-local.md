# MongoDB setup

The API is built for MongoDB Atlas. Transactions — used by the scheduling engine in
M3/M4 — require a replica set. Atlas clusters are replica sets by default.

## Atlas (recommended, production)

1. Create a free M0 cluster at <https://www.mongodb.com/atlas>.
2. Create a database user with `readWrite` on the `smartcook` database only.
3. Add your IP to the access list (or use a private endpoint / VPC peering later).
4. Copy the SRV connection string:

   ```
   mongodb+srv://<user>:<password>@<cluster-host>/smartcook?retryWrites=true&w=majority
   ```

5. Put it in `server/.env` as `MONGODB_URI`.

Production is rejected at startup if `MONGODB_URI` points at localhost, `127.0.0.1`,
or `0.0.0.0`.

## Local replica set (development and transaction tests)

Transactions fail on standalone MongoDB. Run a single-node replica set locally.
The commands below use no authentication and are for local development only.

### Option A — Docker

```bash
docker run --name smartcook-mongo \
  -p 27017:27017 \
  -d mongo:7 --replSet rs0 --bind_ip_all

docker exec -it smartcook-mongo mongosh --eval \
  'rs.initiate({_id:"rs0",members:[{_id:0,host:"127.0.0.1:27017"}]})'
```

Connection string:

```
mongodb://127.0.0.1:27017/smartcook?replicaSet=rs0
```

### Option B — Installed MongoDB

```bash
mongod --dbpath /path/to/data --replSet rs0 --bind_ip 127.0.0.1 --port 27017
mongosh --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"127.0.0.1:27017"}]})'
```

Connection string:

```
mongodb://127.0.0.1:27017/smartcook?replicaSet=rs0
```

### Confirm replica set status

```bash
mongosh --eval 'rs.status().ok'
```

`1` means the replica set is healthy.

## Notes for M0

M0 creates no business collections. Mongoose connects and `/health/ready` reports the
connection state. Indexes and collections arrive with their owning milestones.

Future concurrency tests will use an ephemeral database per test run and will require
the local replica set described above.
