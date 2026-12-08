export default function requestLogger(req, res, next) {
  const started = performance.now();
  res.on('finish', () => console.log(`${req.method} ${req.path} ${res.statusCode} ${(performance.now() - started).toFixed(1)}ms`));
  next();
}
