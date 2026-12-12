const createApp = require('./app');
const { validateConfig } = require('./config/config');
const { connectDB, disconnectDB } = require('./DB/database');

const startServer = async () => {
    const config = validateConfig();
    await connectDB(config.DB_URL);

    const app = createApp(config);
    const server = await new Promise((resolve, reject) => {
        const httpServer = app.listen(config.PORT);
        httpServer.once('listening', () => resolve(httpServer));
        httpServer.once('error', reject);
    });

    console.info(`RedFriends API listening on port ${config.PORT}`);
    let shuttingDown = false;
    const shutdown = async (signal) => {
        if (shuttingDown) return;
        shuttingDown = true;
        console.info(`Received ${signal}; shutting down`);
        server.close(async () => {
            try {
                await disconnectDB();
                process.exitCode = 0;
            } catch {
                console.error('Database shutdown failed');
                process.exitCode = 1;
            }
        });
    };

    process.once('SIGINT', () => shutdown('SIGINT'));
    process.once('SIGTERM', () => shutdown('SIGTERM'));
    return server;
};

if (require.main === module) {
    startServer().catch(async (error) => {
        console.error(error.code === 'EADDRINUSE'
            ? 'Server startup failed: the configured port is already in use'
            : 'Server startup failed; verify configuration and database availability');
        try {
            await disconnectDB();
        } catch {
            console.error('Database cleanup failed');
        }
        process.exitCode = 1;
    });
}

module.exports = { startServer };
