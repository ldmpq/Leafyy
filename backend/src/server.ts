const startServer = async () => {
  let phase: 'import' | 'probe' | 'bind' = 'import';
  try {
    // Load in order inside the error boundary. The database constructs its client on import.
    const { env }: typeof import('./config/env') = require('./config/env');
    const { db }: typeof import('./config/database') = require('./config/database');
    const { default: app }: typeof import('./app') = require('./app');

    phase = 'probe';
    await db.execute('SELECT 1');
    phase = 'bind';
    await new Promise<void>((resolve, reject) => {
      app.listen(env.PORT, (error?: Error) => error ? reject() : resolve());
    });
    console.log('startup ready');
  } catch {
    console.error('startup failure', phase);
    process.exit(1);
  }
};

void startServer();
