#!/bin/bash
set -e

echo "Waiting for mongo1 root user over TLS..."
until mongosh \
  "mongodb://root:example@mongo1:27017/admin?tls=true&directConnection=true" \
  --tlsCAFile /tls/ca.crt \
  --eval "db.adminCommand({ ping: 1 })" >/dev/null 2>&1
do
  sleep 3
done

echo "Initializing replica set if needed..."
mongosh \
  "mongodb://root:example@mongo1:27017/admin?tls=true&directConnection=true" \
  --tlsCAFile /tls/ca.crt \
  --eval '
    try {
      const status = rs.status();
      print("Replica set already initialized: " + status.set);
    } catch (e) {
      rs.initiate({
        _id: "rs0",
        members: [
          { _id: 0, host: "mongo1:27017" },
          { _id: 1, host: "mongo2:27017" },
          { _id: 2, host: "mongo3:27017" }
        ]
      });
      print("Replica set initiated");
    }
  '

echo "Replica init script finished."