import express from 'express';
import cors from 'cors';
const app = express();
const PORT = process.env.PORT || 3001;
app.use(cors());
app.use(express.json());
app.get('/healthz', (_req, res) => {
    res.json({ status: 'ok' });
});
app.get('/', (_req, res) => {
    res.json({
        message: 'Guitar World API',
        version: '1.0.0',
        endpoints: {
            health: '/healthz'
        }
    });
});
app.listen(PORT, () => {
    console.log(`🎸 Guitar World API running on port ${PORT}`);
});
