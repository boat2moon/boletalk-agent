// Cloudflare Workers 不支持 @vercel/otel；保留空 register 以兼容 Next instrumentation 钩子。
export function register() {
  // no-op on Cloudflare Workers
}