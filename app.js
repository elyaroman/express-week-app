export default function (express, bodyParser, createReadStream, crypto, http, MongoClient, puppeteer) {
  const app = express();

  app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,OPTIONS,DELETE');
    res.setHeader('Access-Control-Allow-Headers', 'ngrok-skip-browser-warning, Content-Type');

    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }

    if (req.path !== '/' && !req.path.endsWith('/')) {
      return res.redirect(308, req.path + '/' + req.url.slice(req.path.length));
    }

    next();
  });

  app.use(bodyParser.urlencoded({ extended: false }));
  app.use(bodyParser.json());
  app.post('/insert/', async (req, res) => {
    const { login, password, URL } = req.body;

    if (!login || !password || !URL) {
      return res.status(400).send('Missing required fields');
    }

    let client;

    try {
      client = new MongoClient(URL);
      await client.connect();

      const db = client.db();
      await db.collection('users').insertOne({
        login: login,
        password: password
      });

      res.status(201).send('Document inserted');
    } catch (error) {
      res.status(500).send('Database error');
    } finally {
      if (client) {
        await client.close();
      }
    }
  });



  app.get('/test/', async (req, res) => {
    const target = req.query.URL;

    if (!target) {
      return res.status(400).type('text/plain').send('URL is required');
    }

    let targetUrl;

    try {
      targetUrl = new URL(target);

      if (!['http:', 'https:'].includes(targetUrl.protocol)) {
        return res.status(400).type('text/plain').send('Invalid URL');
      }
    } catch {
      return res.status(400).type('text/plain').send('Invalid URL');
    }

    let browser;

    try {
      browser = await puppeteer.launch({
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage'
        ]
      });

      const page = await browser.newPage();

      await page.goto(targetUrl.href, {
        waitUntil: 'domcontentloaded',
        timeout: 30000
      });

      await page.click('#bt');

      await page.waitForFunction(() => {
        const input = document.querySelector('#inp');
        return input && input.value.trim() !== '';
      }, { timeout: 15000 });

      const result = await page.$eval('#inp', input => input.value);

      res.type('text/plain').send(result);
    } catch (error) {
      res.status(500).type('text/plain').send('Browser automation failed');
    } finally {
      if (browser) {
        await browser.close();
      }
    }
  });

  app.get('/login/', (req, res) => {
    res.send('elyaroman');
  });

  app.get('/code/', (req, res) => {
    const stream = createReadStream(import.meta.url.substring(7));

    stream.on('error', () => {
      if (!res.headersSent) {
        res.sendStatus(500);
      }
    });

    stream.pipe(res);
  });

  app.get('/sha1/:input/', (req, res) => {
    const hash = crypto
      .createHash('sha1')
      .update(req.params.input)
      .digest('hex');

    res.send(hash);
  });

  app.route('/req/')
    .get((req, res) => {
      fetchResource(req.query.addr, res);
    })
    .post((req, res) => {
      fetchResource(req.body.addr, res);
    });

  function fetchResource(addr, res) {
    if (!addr || !addr.startsWith('http://')) {
      return res.status(400).send('Invalid address');
    }

    http.get(addr, (response) => {
      let data = '';

      response.setEncoding('utf8');

      response.on('data', (chunk) => {
        data += chunk;
      });

      response.on('end', () => {
        res.type('text/plain').send(data);
      });
    }).on('error', () => {
      if (!res.headersSent) {
        res.status(502).send('Request failed');
      }
    });
  }

  app.all(/.*/, (req, res) => {
    res.send('elyaroman');
  });

  return app;
}