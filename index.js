const express = require('express');
const path = require('path');
const db = require('./db');

const app = express();
const port = process.env.PORT || 3000;

app.locals.db = db;
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));

const pageRoutes = [
  { path: '/', view: 'index', title: 'Home', mode: 'public', page: 'home' },
  { path: '/about', view: 'public/about', title: 'About', mode: 'public', page: 'about' },
  { path: '/work', view: 'public/work', title: 'Our Work', mode: 'public', page: 'work' },
  { path: '/impact-map', view: 'public/impact-map', title: 'Impact Map', mode: 'public', page: 'map' },
  { path: '/businesses', view: 'public/businesses', title: 'Businesses', mode: 'public', page: 'businesses' },
  { path: '/accountability', view: 'public/accountability', title: 'Accountability', mode: 'public', page: 'accountability' },
  { path: '/get-involved', view: 'public/get-involved', title: 'Get Involved', mode: 'public', page: 'involved' },
  { path: '/university', view: 'public/university', title: 'University Project Board', mode: 'public', page: 'university' },
  { path: '/contact', view: 'public/contact', title: 'Contact', mode: 'public', page: 'contact' },
  { path: '/login', view: 'login', title: 'Staff Login', mode: 'login', page: 'login' },
  { path: '/admin/crm', view: 'admin/crm', title: 'CRM', mode: 'admin', page: 'crm' },
  { path: '/admin/site/home', view: 'admin/site-home', title: 'Edit Home', mode: 'admin', page: 'edit-home' },
  { path: '/admin/site/about', view: 'admin/site-about', title: 'Edit About', mode: 'admin', page: 'edit-about' },
  { path: '/admin/site/work', view: 'admin/site-work', title: 'Edit Our Work', mode: 'admin', page: 'edit-work' },
  { path: '/admin/site/impact-map', view: 'admin/site-impact-map', title: 'Edit Impact Map', mode: 'admin', page: 'edit-map' },
  { path: '/admin/site/businesses', view: 'admin/site-businesses', title: 'Edit Businesses', mode: 'admin', page: 'edit-businesses' },
  { path: '/admin/site/accountability', view: 'admin/site-accountability', title: 'Edit Accountability', mode: 'admin', page: 'edit-accountability' },
  { path: '/admin/site/get-involved', view: 'admin/site-get-involved', title: 'Edit Get Involved', mode: 'admin', page: 'edit-involved' },
  { path: '/admin/site/university', view: 'admin/site-university', title: 'Edit University Board', mode: 'admin', page: 'edit-university' },
  { path: '/admin/site/contact', view: 'admin/site-contact', title: 'Edit Contact', mode: 'admin', page: 'edit-contact' },
  { path: '/admin/field-review', view: 'admin/field-review', title: 'Field Review', mode: 'admin', page: 'field' },
  { path: '/admin/ai-donor-updates', view: 'admin/ai-donor-updates', title: 'AI Donor Updates', mode: 'admin', page: 'ai-updates' },
];

pageRoutes.forEach(({ path: routePath, view, title, mode, page }) => {
  app.get(routePath, (req, res) => {
    res.render(view, {
      title: `${title} | SRCA`,
      initialMode: mode,
      initialPage: page,
    });
  });
});

app.listen(port, () => {
  console.log(`SRCA app listening on http://localhost:${port}`);
});
