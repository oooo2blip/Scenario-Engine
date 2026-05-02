const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const { initDatabase } = require('./database');

const scenariosRouter = require('./routes/scenarios');
const pathsRouter = require('./routes/paths');
const eventsRouter = require('./routes/events');
const gameRouter = require('./routes/game');
const leaderboardRouter = require('./routes/leaderboard');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

app.use('/api/scenarios', scenariosRouter);
app.use('/api/paths', pathsRouter);
app.use('/api/events', eventsRouter);
app.use('/api/game', gameRouter);
app.use('/api/leaderboard', leaderboardRouter);

app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', message: 'Scenario Engine API is running' });
});

async function startServer() {
    try {
        await initDatabase();
        console.log('Database initialized successfully');
        
        app.listen(PORT, () => {
            console.log(`Server is running on port ${PORT}`);
            console.log(`API endpoints: http://localhost:${PORT}/api/`);
        });
    } catch (error) {
        console.error('Failed to initialize database:', error);
        process.exit(1);
    }
}

startServer();
