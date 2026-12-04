import mongoose from 'mongoose';
import { DATABASE_NAME } from '../src/db/databaseName.js';

// Fill in both URLs, then run from backend with: node scripts/copy-test-db.js
const SOURCE_MONGODB_URL = 'PASTE_SOURCE_MONGODB_URL_HERE';
const DESTINATION_MONGODB_URL = 'PASTE_DESTINATION_MONGODB_URL_HERE';
const SOURCE_DATABASE = 'test';
const DESTINATION_DATABASE = DATABASE_NAME;
const BATCH_SIZE = 100;

if (
  SOURCE_MONGODB_URL === 'PASTE_SOURCE_MONGODB_URL_HERE' ||
  DESTINATION_MONGODB_URL === 'PASTE_DESTINATION_MONGODB_URL_HERE'
) {
  throw new Error('Replace both MongoDB URL placeholders before running this script.');
}

async function copyCollection(sourceDb, destinationDb, collectionInfo) {
  await destinationDb.createCollection(
    collectionInfo.name,
    collectionInfo.options || {},
  );

  const sourceCollection = sourceDb.collection(collectionInfo.name);
  const destinationCollection = destinationDb.collection(collectionInfo.name);
  const cursor = sourceCollection.find({});
  let batch = [];
  let copiedCount = 0;

  for await (const document of cursor) {
    batch.push(document);

    if (batch.length === BATCH_SIZE) {
      await destinationCollection.insertMany(batch);
      copiedCount += batch.length;
      batch = [];
    }
  }

  if (batch.length > 0) {
    await destinationCollection.insertMany(batch);
    copiedCount += batch.length;
  }

  const indexes = await sourceCollection.listIndexes().toArray();
  const indexesToCreate = indexes
    .filter((index) => index.name !== '_id_')
    .map((index) => {
      const options = { ...index };
      delete options.ns;
      delete options.v;

      const { key, name, ...indexOptions } = options;
      return { key, name, ...indexOptions };
    });

  if (indexesToCreate.length > 0) {
    await destinationCollection.createIndexes(indexesToCreate);
  }

  console.log(`Copied ${collectionInfo.name}: ${copiedCount} documents`);
}

async function copyDatabase() {
  let sourceConnection;
  let destinationConnection;

  try {
    sourceConnection = await mongoose
      .createConnection(SOURCE_MONGODB_URL, { dbName: SOURCE_DATABASE })
      .asPromise();
    destinationConnection = await mongoose
      .createConnection(DESTINATION_MONGODB_URL, { dbName: DESTINATION_DATABASE })
      .asPromise();

    const sourceDb = sourceConnection.db;
    const destinationDb = destinationConnection.db;
    const destinationCollections = await destinationDb
      .listCollections({}, { nameOnly: true })
      .toArray();

    if (destinationCollections.length > 0) {
      throw new Error(
        `Destination database "${DESTINATION_DATABASE}" already contains collections. ` +
          'No data was copied; empty the destination manually if you want to retry.',
      );
    }

    const sourceCollections = await sourceDb
      .listCollections({}, { nameOnly: false })
      .toArray();
    const unsupportedCollections = sourceCollections.filter(
      (collection) =>
        collection.type !== 'collection' || collection.name.startsWith('system.'),
    );

    if (unsupportedCollections.length > 0) {
      const names = unsupportedCollections.map((collection) => collection.name).join(', ');
      throw new Error(
        `Cannot safely copy non-standard collections: ${names}. No data was copied.`,
      );
    }

    console.log(
      `Copying ${sourceCollections.length} collections from "${SOURCE_DATABASE}" ` +
        `to "${DESTINATION_DATABASE}"...`,
    );

    for (const collectionInfo of sourceCollections) {
      await copyCollection(sourceDb, destinationDb, collectionInfo);
    }

    console.log('Database copy completed.');
  } finally {
    await Promise.all([
      sourceConnection?.close(),
      destinationConnection?.close(),
    ]);
  }
}

copyDatabase().catch((error) => {
  console.error('Database copy failed:', error.message);
  process.exitCode = 1;
});
