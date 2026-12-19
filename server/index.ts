import { createApp } from './app';
import { config } from './config';
import { initMonitoring } from './monitoring';

initMonitoring();
const app = createApp();
const server = app.listen(config.PORT, '0.0.0.0', () => {
  console.log(`SNBT Prep API siap pada port ${config.PORT} (${config.DATA_DRIVER}).`);
});

function shutdown() {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
