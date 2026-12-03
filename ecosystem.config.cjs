// PM2 自部署配置文件（兼容 Node.js >= 18）
// 用法：
//   1. npm run build && npm run build:server   （或 bun run build:selfhost）
//   2. 在项目根目录配置 .env（或直接在下方 env_production 中填写）
//   3. pm2 start ecosystem.config.cjs --env production
module.exports = {
  apps: [
    {
      name: 'katsuyolab',
      script: './dist-server/standalone.mjs',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_memory_restart: '300M',
      env: {
        NODE_ENV: 'development',
        PORT: 3000,
        HOST: '127.0.0.1',
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 3000,
        HOST: '0.0.0.0',
        // 若与 Podman 运行的 CPA (CLIProxyAPI) 同机部署，可将 CPA 绑定到 127.0.0.1:8317，
        // 也可直接写入根目录 .env 文件（standalone 会自动读取，且不覆盖此处已设变量）
        // AI_PROVIDER_BASE_URL: 'http://127.0.0.1:8317/v1',
        // AI_PROVIDER_API_KEY: 'your-cpa-api-key',
        // AI_DEFAULT_MODEL: 'gpt-5.3-codex',
        // AI_ALLOWED_MODELS: '',
        // AI_SITE_ACCESS_CODE: '',
      },
    },
  ],
};
