const express = require("express");
const { MongoClient, ObjectId } = require("mongodb");

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;
const MONGO_URL = process.env.MONGO_URL;
const MONGO_CA_FILE = process.env.MONGO_CA_FILE;

let db;

async function connectToMongo() {
  try {
    const client = new MongoClient(MONGO_URL, {
      tls: true,
      tlsCAFile: MONGO_CA_FILE
    });

    await client.connect();
    db = client.db("appdb");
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