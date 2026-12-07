export default function (express, bodyParser, createReadStream, crypto, http, MongoClient, puppeteer, pug) {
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
      res.status(500).type('text/plain').send(error.message);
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

    // Имитация WordPress

  const wordpressPost = {
    id: 1,
    date: "2026-12-07T10:00:00",
    date_gmt: "2026-12-07T10:00:00",
    slug: "elyaroman",
    status: "publish",
    type: "post",
    link: "/wordpress/elyaroman/",
    title: {
      rendered: "elyaroman"
    },
    content: {
      rendered: "",
      protected: false
    },
    excerpt: {
      rendered: "",
      protected: false
    },
    author: 1,
    featured_media: 0,
    comment_status: "closed",
    ping_status: "closed",
    sticky: false,
    format: "standard",
    categories: [],
    tags: []
  };

  // Главная страница WordPress
  app.get('/wordpress/', (req, res) => {
    res.type('html').send(`
      <!DOCTYPE html>
      <html lang="ru">
        <head>
          <meta charset="UTF-8">
          <title>elyaroman</title>
        </head>
        <body>
          <h1>elyaroman</h1>
        </body>
      </html>
    `);
  });

  // Корень WordPress REST API
  app.get('/wordpress/wp-json/wp/v2/', (req, res) => {
    res.json({
      name: "elyaroman",
      description: "",
      url: "/wordpress/",
      namespaces: ["wp/v2"]
    });
  });

  // Получение всех записей
  app.get('/wordpress/wp-json/wp/v2/posts/', (req, res) => {
    res.json([wordpressPost]);
  });

  // Получение записи по ID
  app.get('/wordpress/wp-json/wp/v2/posts/:id/', (req, res) => {
    if (req.params.id === '1') {
      return res.json(wordpressPost);
    }

    res.status(404).json({
      code: "rest_post_invalid_id",
      message: "Invalid post ID.",
      data: {
        status: 404
      }
    });
  });

    // Рендер Pug-шаблона

  app.post('/render/', async (req, res) => {
    const addr = req.query.addr;
    const { random2, random3 } = req.body;

    if (!addr || random2 === undefined || random3 === undefined) {
      return res.status(400).send('Missing parameters');
    }

    let templateUrl;

    try {
      templateUrl = new URL(addr);

      if (!['http:', 'https:'].includes(templateUrl.protocol)) {
        return res.status(400).send('Invalid template URL');
      }
    } catch {
      return res.status(400).send('Invalid template URL');
    }

    try {
      const response = await fetch(templateUrl.href);

      if (!response.ok) {
        return res.status(502).send('Template loading failed');
      }

      const template = await response.text();

      const html = pug.render(template, {
        random2,
        random3
      });

      res.type('html').send(html);

    } catch (error) {
      res.status(500).send(error.message);
    }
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