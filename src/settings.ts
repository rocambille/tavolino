// Where the web app runs and keeps its data, read from environment variables.

const DEFAULT_PORT = 3000;

const port = Number(process.env.PORT ?? DEFAULT_PORT);

export const settings = {
  port,
  // The address people open, used to write full links.
  publicUrl: process.env.PUBLIC_URL ?? `http://localhost:${port}`,
  databasePath: process.env.DATABASE_PATH ?? 'data/imparator.sqlite',
};
