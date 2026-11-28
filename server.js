const app = require('./api/index');

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`AUREVION AI running locally at http://localhost:${PORT}`);
});
