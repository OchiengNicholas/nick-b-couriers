const isPostgres = (value) => /^postgres(ql)?:\/\//.test(value ?? "");

/**
 * Finds the Postgres connection string. Vercel's database integrations do not all use the same
 * variable name, and can add a prefix, so look past DATABASE_URL when it is missing.
 * @returns {string | null}
 */
export function databaseUrl() {
  const env = process.env;
  for (const name of ["DATABASE_URL", "POSTGRES_URL"]) if (env[name]) return env[name].trim();
  const other = Object.keys(env).sort()
    .find((name) => name.endsWith("_URL") && !/UNPOOLED|NON_POOLING|PRISMA|NO_SSL/.test(name) && isPostgres(env[name]));
  return other ? env[other] : null;
}
