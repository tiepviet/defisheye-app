module.exports = {
  apps: [
    {
      name: 'defisheye-3000',
      cwd: __dirname,
      script: 'node_modules/vite/bin/vite.js',
      args: '--port 3000',
      env: { NODE_ENV: 'development', BROWSER: 'none' },
    },
  ],
};
