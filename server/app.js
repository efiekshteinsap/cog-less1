const express = require("express");
const { MongoClient, ObjectId } = require("mongodb");

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;

const APP_DB_NAME = process.env.APP_DB_NAME;
const APP_DB_USER = process.env.APP_DB_USER;
const APP_DB_PASSWORD = process.env.APP_DB_PASSWORD;
const MONGO_REPLICA_SET_NAME = process.env.MONGO_REPLICA_SET_NAME;
const MONGO_HOSTS = process.env.MONGO_HOSTS;
const MONGO_CA_FILE = process.env.MONGO_CA_FILE;

const MONGO_URL =
  `mongodb://${encodeURIComponent(APP_DB_USER)}:${encodeURIComponent(APP_DB_PASSWORD)}` +
  `@${MONGO_HOSTS}/${APP_DB_NAME}?replicaSet=${MONGO_REPLICA_SET_NAME}&authSource=${APP_DB_NAME}&tls=true`;

let db;

async function connectToMongo() {
  try {
    const client = new MongoClient(MONGO_URL, {
      tls: true,
      tlsCAFile: MONGO_CA_FILE
    });

    await client.connect();
    db = client.db(APP_DB_NAME);
    console.log("✅ Connected securely to MongoDB replica set");
  } catch (err) {
    console.error("❌ Mongo connection failed:", err.message);
    process.exit(1);
  }
}

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

app.get("/api/items", async (req, res) => {
  try {
    const items = await db.collection("items").find().toArray();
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
    res.json({ message: "Item deleted" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

connectToMongo().then(() => {
  app.listen(PORT, () => {
    console.log(`✅ Server running on port ${PORT}`);
  });
});