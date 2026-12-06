export default function (express, bodyParser, createReadStream, crypto, http, MongoClient) {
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