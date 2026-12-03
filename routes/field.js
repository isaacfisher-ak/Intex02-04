const express = require('express');

module.exports = (requireStaff) => {
  const router = express.Router();

  router.get('/', requireStaff, (req, res) => {
    res.render('field/index');
  });

  router.post('/api/sync', requireStaff, (req, res) => {
    // TODO: handle incoming synced field entries.
    res.status(501).json({ message: 'Not implemented yet' });
  });

  return router;
};
