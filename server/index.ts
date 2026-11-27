import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lanAddresses, publicUrls, startServer } from './app';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.PORT ?? 3000);

const srv = startServer({
  port,
  staticDir: path.join(root, 'dist'),
  dataDir: process.env.DATA_DIR ?? path.join(root, 'data', 'games'),
});

srv.ready.then((p) => {
  const ips = lanAddresses();
  const pub = publicUrls();
  console.log('');
  console.log('  DYKTATOR – serwer gry działa');
  console.log('');
  console.log(`  Ten laptop (Host):   http://localhost:${p}/host`);
  if (pub.length) {
    console.log('  Tablet (Zegar) – wpisz w przeglądarce:');
    for (const u of pub) console.log(`      ${u}/zegar`);
  } else if (process.env.IN_DOCKER) {
    console.log('  Uruchomiono w Dockerze – ustaw PUBLIC_URL=http://<ip-laptopa>:3000,');
    console.log('  żeby host pokazywał tabletowi poprawny adres (ipconfig / ifconfig).');
  } else if (ips.length) {
    console.log('  Tablet (Zegar) – wpisz w przeglądarce:');
    console.log(`      http://${ips[0]}:${p}/zegar`);
    if (ips.length > 1) {
      console.log('    jeśli nie działa, spróbuj (to zwykle karty wirtualne):');
      for (const ip of ips.slice(1)) console.log(`      http://${ip}:${p}/zegar`);
    }
  } else {
    console.log('  Brak sieci lokalnej – połącz laptop z Wi-Fi albo włącz hotspot.');
  }
  console.log(`  Wczytane gry: ${srv.rooms.roomCount}`);
  console.log('  Zatrzymanie: Ctrl+C');
  console.log('');
});

const shutdown = () => srv.close().then(() => process.exit(0));
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
