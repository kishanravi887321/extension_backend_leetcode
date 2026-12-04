// import { MongoClient,ServerApiVersion } from "mongodb";
import mongoose from "mongoose";
import dotenv from "dotenv";
import path from "path";
import {fileURLToPath} from "url";
import { DATABASE_NAME } from "./databaseName.js";

const filename= fileURLToPath(import.meta.url);
const dirname= path.dirname(filename);


// console.log("DATABASE_NAME:", DATABASE_NAME); // Log the database name to verify it's being read correctly
dotenv.config({path:path.resolve(dirname,"../../../.env")});

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URL, { dbName: DATABASE_NAME });
    console.log("MongoDB connected");
  } catch (error) {
    console.error("DB connection failed:", error.message);
    process.exit(1);
  }
};

export default connectDB;
