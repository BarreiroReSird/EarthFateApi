const express = require('express');

const router = express.Router();

// Keep this minimal: no version, uptime or database details.
router.get('/', (req, res) => {
    res.status(200).json({ status: 'ok' });
});

module.exports = router;
