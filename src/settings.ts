// Where the web app runs and keeps its data, read from environment variables.

const DEFAULT_PORT = 3000;

type Environment = Record<string, string | undefined>;

export type Settings = {
  port: number;
  // The address people open, used to write full links.
  publicUrl: string;
  databasePath: string;
  // What whoever runs the app should fix, said when it starts.
  warnings: string[];
};

export function settingsOf(environment: Environment): Settings {
  const port = Number(environment.PORT ?? DEFAULT_PORT);
  const localUrl = `http://localhost:${port}`;
  return {
    port,
    publicUrl: environment.PUBLIC_URL ?? localUrl,
    databasePath: environment.DATABASE_PATH ?? 'data/tavolino.sqlite',
    warnings:
      environment.PUBLIC_URL === undefined
        ? [
            `PUBLIC_URL is not set: the links given to people start with ${localUrl}, which opens only on this machine. Set it to the address people open, such as https://tavolino.example.org.`,
          ]
        : [],
  };
}

export const settings = settingsOf(process.env);
