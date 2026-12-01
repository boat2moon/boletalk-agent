import postgres from "postgres";
import { getCloudflareContext } from "@opennextjs/cloudflare";

// Cloudflare Workers 不允许任意 raw TCP 出站；通过 Hyperdrive 连接池访问 Neon。
// 懒加载：在请求上下文内读取 HYPERDRIVE binding，避免模块初始化期访问上下文。
let _sql: ReturnType<typeof postgres> | undefined;
let _sqlIsHd = false;

function getSql(): ReturnType<typeof postgres> {
  let hdCs: string | undefined;
  try {
    const { env } = getCloudflareContext();
    hdCs = (env as unknown as { HYPERDRIVE?: { connectionString?: string } }).HYPERDRIVE?.connectionString;
  } catch {
    // 非 Workers 环境（本地 dev/脚本/模块初始化期）无请求上下文
  }
  if (hdCs) {
    if (_sql && _sqlIsHd) return _sql;
    _sql = postgres(hdCs, { max: 5, fetch_types: false });
    _sqlIsHd = true;
    return _sql;
  }
  // 无 Hyperdrive 上下文时不缓存，避免把回退连接固化
  return postgres(process.env.POSTGRES_URL as string, { max: 5, fetch_types: false });
}

type Sql = ReturnType<typeof postgres>;

export const sql = new Proxy(function () {} as unknown as Sql, {
  apply(_t, _this, args) {
    return (getSql() as unknown as (...a: unknown[]) => unknown)(...args);
  },
  get(_t, prop) {
    const s = getSql() as unknown as Record<string | symbol, unknown>;
    const v = s[prop];
    return typeof v === "function" ? (v as (...a: unknown[]) => unknown).bind(s) : v;
  },
}) as Sql;

export default sql;