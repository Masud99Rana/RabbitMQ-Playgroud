const { MongoClient } = require("mongodb");

const uri = "mongodb://localhost:27017";
const client = new MongoClient(uri);

async function run() {
  try {
    await client.connect();
    console.log("Connected to MongoDB");

    const db = client.db("playground");
    const users = db.collection("users");

    // CREATE
    const insert = await users.insertOne({ name: "Masud", age: 28 });
    console.log("Inserted:", insert.insertedId);

    // READ
    const find = await users.findOne({ name: "Masud" });
    console.log("Found:", find);

    // UPDATE
    const update = await users.updateOne(
      { name: "Masud" },
      { $set: { age: 29 } }
    );
    console.log("Updated:", update.modifiedCount);

    // DELETE
    const del = await users.deleteOne({ name: "Masud" });
    console.log("Deleted:", del.deletedCount);
  } catch (err) {
    console.error(err);
  } finally {
    await client.close();
  }
}

run();
