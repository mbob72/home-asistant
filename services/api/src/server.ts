import { createApi } from './app';

const port = Number(process.env.PORT ?? '4100');
const host = process.env.HOST ?? '0.0.0.0';
const app = createApi();

await app.listen({ host, port });
console.log(`Home Service API listening on http://${host}:${port}`);

const close = async () => {
  await app.close();
  process.exit(0);
};
process.once('SIGINT', close);
process.once('SIGTERM', close);
