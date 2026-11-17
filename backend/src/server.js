import app from './app.js';

if (!process.env.JWT_SECRET) {
  console.error('Hiányzik a JWT_SECRET a .env fájlból!');
  process.exit(1);
}

const port = Number(process.env.PORT ?? 5000);

app.listen(port, () => {
  console.log(`Backend fut: http://localhost:${port}`);
});
