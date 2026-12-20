require('./environment')
const express = require("express");
const cors    = require("cors");

// Import Routes
const authRoutes     = require("./Routes/auth");
const adminRoutes    = require("./Routes/admin");
const artistRoutes   = require("./Routes/artist");
const songRoutes     = require("./Routes/songs");
const stripeRoutes   = require("./Routes/stripe");
const aiRoutes       = require("./Routes/ai");


const albumRoutes    = require("./Routes/albums");
const playlistRoutes = require("./Routes/playlist");
const libraryRoutes  = require("./Routes/library");

const app  = express();
const storageConfig = require('./environment').storage
if (storageConfig) app.locals.synithStorage = require('./cloud')(storageConfig)


// 1. CORS Configuration
app.use(cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    methods: ["GET","POST","PUT","DELETE"],
    credentials: true
}));

// 2. Stripe Webhook (MUST come before express.json)
app.use("/api/stripe/webhook", express.raw({ type: "application/json" }));

// 3. Standard Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
for (const folder of ['covers','avatars']) {
  app.get("/uploads/"+folder+"/:filename",require("./media").serve(folder))
}


app.get('/api/catalog', async (req,res,next) => {
  try {
    const {User,Song} = require('./models')
    const artists = await User.findAll({
      where:{role:'artist',artistStatus:'approved'}, attributes:['id','username','avatarPath'],
      order:[['username','ASC']]
    })
    const songs = await Song.findAll({
      where:{status:'approved'}, attributes:['id','artistId','title','genre','coverPath'],
      order:[['createdAt','DESC']]
    })
    res.json({artists,songs})
  } catch(error) { next(error) }
})

// 4. Route Wiring
app.use("/api/auth",     authRoutes);
app.use("/api/admin",    adminRoutes);
app.use("/api/artist",   artistRoutes);
app.use("/api/songs",    songRoutes);
app.use("/api/stripe",   stripeRoutes);
app.use("/api/ai",       aiRoutes);
app.use("/api/albums",   albumRoutes);
app.use("/api/playlist", playlistRoutes);
app.use("/api/library",  libraryRoutes);

app.get('/api/services', (_,res) => res.json({
  ...require('./environment').services,
  storage: app.locals.synithStorage ? 'neon' : 'disk'
}))

app.get("/api/health", (_, res) => res.json({ status: "ok" }));


// Optional same-origin deployment. Vite continues to serve local development.
if (process.env.SERVE_CLIENT === 'true') {
  const path = require('node:path')
  const dist = path.resolve(__dirname, '../client/dist')
  const index = path.join(dist, 'index.html')
  require('node:fs').accessSync(index)
  app.use(express.static(dist, {index: false, redirect: false}))
  app.get('*', (req, res, next) => {
    if (/^\/(api|uploads|assets)(\/|$)/i.test(req.path) ||
        req.path.split('/').some(segment => segment.startsWith('.')) ||
        path.extname(req.path) || !req.accepts('html')) return next()
    res.set('Cache-Control', 'no-cache')
    res.sendFile(index)
  })
}

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err)
  if (err.name === 'MulterError' || err.status === 400) return res.status(400).json({message:'Check the file format and size or request body.'})
  if (err.status === 404) return res.sendStatus(404)
  console.error('Request failed',err.name)
  res.status(500).json({message:'Server error.'})
})
module.exports = app
