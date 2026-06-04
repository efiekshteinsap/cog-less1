const express = require("express");
const { MongoClient, ObjectId } = require("mongodb");
const Redis = require("ioredis");

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;

const APP_DB_NAME = process.env.APP_DB_NAME;
const APP_DB_USER = process.env.APP_DB_USER;
const APP_DB_PASSWORD = process.env.APP_DB_PASSWORD;
const MONGO_REPLICA_SET_NAME = process.env.MONGO_REPLICA_SET_NAME;
const MONGO_HOSTS = process.env.MONGO_HOSTS;
const MONGO_CA_FILE = process.env.MONGO_CA_FILE;

const REDIS_MASTER_NAME = process.env.REDIS_MASTER_NAME;
const REDIS_PASSWORD = process.env.REDIS_PASSWORD;
const REDIS_SENTINEL_PASSWORD = process.env.REDIS_SENTINEL_PASSWORD;
const REDIS_SENTINELS = process.env.REDIS_SENTINELS;
const CACHE_TTL_SECONDS = Number(process.env.CACHE_TTL_SECONDS || 60);

const MONGO_URL =
  `mongodb://${encodeURIComponent(APP_DB_USER)}:${encodeURIComponent(APP_DB_PASSWORD)}` +
  `@${MONGO_HOSTS}/${APP_DB_NAME}?replicaSet=${MONGO_REPLICA_SET_NAME}&authSource=${APP_DB_NAME}&tls=true`;

const ITEMS_CACHE_KEY = `${APP_DB_NAME}:items:all`;

let db;
let redisWrite;
let redisRead;

function parseSentinels(value) {
  return value.split(",").map((entry) => {
    const [host, port] = entry.trim().split(":");
    return { host, port: Number(port) };
  });
}

const sentinelNodes = parseSentinels(REDIS_SENTINELS);

async function connectToMongo() {
  const client = new MongoClient(MONGO_URL, {
    tls: true,
    tlsCAFile: MONGO_CA_FILE
  });

  await client.connect();
  db = client.db(APP_DB_NAME);
  console.log("✅ Connected securely to MongoDB replica set");
}

async function connectToRedis() {
  redisWrite = new Redis({
    sentinels: sentinelNodes,
    name: REDIS_MASTER_NAME,
    password: REDIS_PASSWORD,
    sentinelPassword: REDIS_SENTINEL_PASSWORD,
    role: "master",
    maxRetriesPerRequest: null,
    retryStrategy: (times) => Math.min(times * 200, 2000),
    sentinelRetryStrategy: (times) => Math.min(times * 200, 2000)
  });

  redisRead = new Redis({
    sentinels: sentinelNodes,
    name: REDIS_MASTER_NAME,
    password: REDIS_PASSWORD,
    sentinelPassword: REDIS_SENTINEL_PASSWORD,
    role: "slave",
    maxRetriesPerRequest: null,
    retryStrategy: (times) => Math.min(times * 200, 2000),
    sentinelRetryStrategy: (times) => Math.min(times * 200, 2000)
  });

  redisWrite.on("connect", () => console.log("✅ Redis write client connected via Sentinel"));
  redisRead.on("connect", () => console.log("✅ Redis read client connected via Sentinel"));
  redisWrite.on("error", (err) => console.error("❌ Redis write error:", err.message));
  redisRead.on("error", (err) => console.error("❌ Redis read error:", err.message));
}

async function invalidateItemsCache() {
  await redisWrite.del(ITEMS_CACHE_KEY);
}

app.get("/api/health", async (req, res) => {
  try {
    const redisPing = await redisWrite.ping();
    res.json({
      status: "ok",
      mongo: !!db,
      redis: redisPing
    });
  } catch (err) {
    res.status(500).json({ status: "error", error: err.message });
  }
});

app.get("/api/items", async (req, res) => {
  try {
    const cached = await redisRead.get(ITEMS_CACHE_KEY);

    if (cached) {
      return res.json(JSON.parse(cached));
    }

    const items = await db.collection("items").find().toArray();

    await redisWrite.set(ITEMS_CACHE_KEY, JSON.stringify(items), "EX", CACHE_TTL_SECONDS);

    res.json(items);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/items", async (req, res) => {
  try {
    const { text } = req.body;

    if (!text || !text.trim()) {
      return res.status(400).json({ error: "text is required" });
    }

    const result = await db.collection("items").insertOne({
      text: text.trim(),
      createdAt: new Date()
    });

    await invalidateItemsCache();

    const newItem = await db.collection("items").findOne({ _id: result.insertedId });
    res.status(201).json(newItem);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put("/api/items/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { text } = req.body;

    if (!text || !text.trim()) {
      return res.status(400).json({ error: "text is required" });
    }

    await db.collection("items").updateOne(
      { _id: new ObjectId(id) },
      { $set: { text: text.trim() } }
    );

    await invalidateItemsCache();

    const updated = await db.collection("items").findOne({ _id: new ObjectId(id) });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete("/api/items/:id", async (req, res) => {
  try {
    const { id } = req.params;

    await db.collection("items").deleteOne({ _id: new ObjectId(id) });

    await invalidateItemsCache();

    res.json({ message: "Item deleted" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

async function start() {
  try {
    await connectToMongo();
    await connectToRedis();

    app.listen(PORT, () => {
      console.log(`✅ Server running on port ${PORT}`);
    });
  } catch (err) {
    console.error("❌ Startup failed:", err.message);
    process.exit(1);
  }
}

start();
``