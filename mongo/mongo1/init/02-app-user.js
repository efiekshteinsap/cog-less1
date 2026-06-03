const appDbName = process.env.APP_DB_NAME;
const appDbUser = process.env.APP_DB_USER;
const appDbPassword = process.env.APP_DB_PASSWORD;

db = db.getSiblingDB(appDbName);

db.createUser({
  user: appDbUser,
  pwd: appDbPassword,
  roles: [
    { role: "readWrite", db: appDbName }
  ]
});