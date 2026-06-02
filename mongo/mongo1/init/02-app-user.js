db = db.getSiblingDB("appdb");

db.createUser({
  user: "appuser",
  pwd: "appsecret",
  roles: [
    { role: "readWrite", db: "appdb" }
  ]
});