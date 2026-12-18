import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

/** Guards for the server configuration that setup.sh installs (scripts/server) and the repo's update automation. */
const ROOT = join(__dirname, '..', '..');
const SERVER = join(ROOT, 'scripts', 'server');
// LF line endings, as in CI: on Windows git may check text files out with CRLF, which the multi-line matches below miss.
const lf = (path: string) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
const readRepo = (p: string) => lf(join(ROOT, p));
const read = (p: string) => lf(join(SERVER, p));
const site = read('nginx/site.conf.template');
const wwwRedirect = read('nginx/www-redirect.conf.template');
const http = read('nginx/bp-audit-http.conf');
const setup = read('setup.sh');
const backup = read('backup.sh');

const block = (marker: string) => {
  const start = site.indexOf(marker);
  return site.slice(start, site.indexOf('\n  }', start));
};

/** The scripts run under bash on the Ubuntu server and in CI (Linux); Windows has no POSIX shell to run them with. */
const NO_POSIX_SHELL = process.platform === 'win32';
const OWNER_ONLY = 0o600;
const modeOf = (file: string) => statSync(file).mode & 0o777;
const tempDirs: string[] = [];
const tempDir = () => {
  const dir = mkdtempSync(join(tmpdir(), 'bp-server-'));
  tempDirs.push(dir);
  return dir;
};
afterAll(() => {
  for (const dir of tempDirs) rmSync(dir, { recursive: true, force: true });
});
const runScript = (script: string, env: Record<string, string>) =>
  spawnSync('bash', [join(SERVER, script)], { env: { ...process.env, ...env }, encoding: 'utf8' });

describe('nginx', () => {
  it('hides its version and answers floods with 429', () => {
    expect(http).toMatch(/^server_tokens off;/m);
    expect(http).toMatch(/^limit_req_status 429;/m);
    for (const zone of ['bp_admin_login', 'bp_site_get', 'bp_site_post', 'bp_document']) expect(http).toContain(`zone=${zone}:`);
  });
  it('closes the CMS content API, the revalidation hook and dotfiles to the internet', () => {
    expect(block('location /api/ {')).toContain('return 403');
    expect(block('location = /api/revalidate')).toContain('deny all');
    expect(site.match(/location ~ \/\\\.\(\?!well-known\/\) \{ deny all; \}/g)).toHaveLength(2);
  });
  it('rate-limits pages, the lead form and the admin login', () => {
    const pages = block('  location / {\n{{STAGING_AUTH}}');
    expect(pages).toContain('zone=bp_site_get');
    expect(pages).toContain('zone=bp_site_post');
    expect(block('location = /admin/login')).toContain('zone=bp_admin_login');
  });
  it('stops other sites from embedding uploads and resized images (hotlinking)', () => {
    for (const marker of ['location /uploads/', 'location /_next/image']) {
      expect(block(marker), marker).toContain('valid_referers none blocked server_names');
      expect(block(marker), marker).toContain('if ($invalid_referer) { return 403; }');
    }
  });
  it('passes the real visitor IP to the apps (rate limits and bot blocking rely on it)', () => {
    expect(block('  location / {\n{{STAGING_AUTH}}')).toContain('proxy_set_header X-Real-IP $remote_addr;');
  });
  it('closes Strapi\'s MCP endpoint even if it is switched on', () => {
    expect(site).toContain('location = /mcp { return 403; }');
  });
  it('limits the watermarked scans more tightly than pages (2/s, burst 20)', () => {
    expect(http).toContain('limit_req_zone $binary_remote_addr zone=bp_document:10m rate=2r/s;');
    expect(block('location /api/document/ {')).toContain('limit_req zone=bp_document burst=20 nodelay;');
    expect(block('location /api/document/ {')).toContain('proxy_set_header X-Real-IP $remote_addr;');
  });
  it('lets ADMIN_ALLOW_IPS restrict the admin and its login, and never uses basic auth there', () => {
    for (const marker of ['location = /admin/login {', 'location /admin {']) expect(block(marker), marker).toContain('{{ADMIN_ALLOW}}');
    expect(block('location /admin {')).not.toContain('auth_basic');
  });
  it('marks every staging response noindex, uploads included (their own add_header stops inheritance)', () => {
    expect(site.match(/^\{\{STAGING_NOINDEX\}\}$/gm)).toHaveLength(3);
    expect(block('location /uploads/')).toContain('{{STAGING_NOINDEX}}');
  });
  it('puts every staging location behind the password', () => {
    expect(setup).toContain('s|{{STAGING_AUTH}}|$auth|g');
  });
  it('redirects www to the main domain over HTTPS', () => {
    expect(wwwRedirect).toContain('server_name www.{{DOMAIN}};');
    expect(wwwRedirect).toContain('location / { return 301 https://{{DOMAIN}}$request_uri; }');
  });
  it('keeps the www redirect inside a location, so certbot can still answer the ACME http-01 check', () => {
    expect(wwwRedirect).not.toMatch(/^ {2}return /m);
  });
});

describe('setup.sh', () => {
  it('installs the security tooling, the watermark fonts and rclone', () => {
    for (const pkg of ['fail2ban', 'unattended-upgrades', 'ufw', 'fonts-dejavu-core', 'rclone']) {
      expect(setup).toMatch(new RegExp(`apt-get install -yq [^\\n]*\\b${pkg}\\b`));
    }
  });
  it('serves the website on the main domain only and appends the www redirect to production', () => {
    const start = setup.indexOf('write_prod_site() {');
    expect(setup).toContain('PROD_SITE="$DOMAIN"');
    expect(setup.slice(start, setup.indexOf('\n}', start))).toContain('nginx/www-redirect.conf.template');
  });
  it('keeps a site file that already has certbot TLS blocks unless FORCE_NGINX=1', () => {
    expect(setup).toContain(`if [ "$FORCE_NGINX" != 1 ] && [ -f "$1" ] && grep -q 'ssl_certificate' "$1"; then`);
    expect(setup).toContain('install_site /etc/nginx/sites-available/bp-audit write_prod_site');
    expect(setup).toContain('install_site /etc/nginx/sites-available/bp-audit-staging write_staging_site');
  });
  it('adds the noindex header to staging only', () => {
    const render = setup.slice(setup.indexOf('render_site() {'), setup.indexOf('\n}', setup.indexOf('render_site() {')));
    expect(render).toMatch(/if \[ "\$6" = yes \]; then[\s\S]*noindex='  add_header X-Robots-Tag "noindex, nofollow" always;'[\s\S]*\n  fi/);
    expect(setup).toContain('render_site "$1" "$PROD_SITE" "cms.$DOMAIN" 3000 1337 no');
    expect(setup).toContain('render_site "$1" "$STG_SITE" "cms-staging.$DOMAIN" 3001 1338 yes');
  });
  it('accepts only IP addresses / CIDRs in ADMIN_ALLOW_IPS and closes the rest with deny all', () => {
    expect(setup).toContain('ADMIN_ALLOW_IPS="${ADMIN_ALLOW_IPS:-}"');
    expect(setup).toContain('[[ "$ip" =~ ^[0-9A-Fa-f.:]+(/[0-9]{1,3})?$ ]] || fail');
    expect(setup).toContain('printf \'%s\' "${out}    deny all;"');
  });
  it('switches the Strapi and Next.js telemetry off in new env files', () => {
    expect(setup).toMatch(/DATABASE_FILENAME=\.tmp\/data\.db\nSTRAPI_TELEMETRY_DISABLED=true\nEOF/);
    expect(setup).toMatch(/LEAD_CONFIRMATION=true\nNEXT_TELEMETRY_DISABLED=1\nEOF/);
    expect(readRepo('cms/.env.example')).toMatch(/^STRAPI_TELEMETRY_DISABLED=true$/m);
    expect(readRepo('scripts/setup.mjs')).toContain("STRAPI_TELEMETRY_DISABLED: 'true'");
    expect(readRepo('scripts/setup.mjs')).toContain("NEXT_TELEMETRY_DISABLED: '1'");
  });
  it('makes the backup folder private to deploy', () => {
    expect(setup).toContain('install -d -m 700 -o deploy -g deploy /srv/backups');
  });
  it('creates the backup settings file once, readable by deploy, with the rclone remote commented out', () => {
    expect(setup).toContain('if [ ! -f "$BACKUP_ENV" ]; then');
    expect(setup).toContain('# BACKUP_RCLONE_REMOTE=');
    expect(setup).toContain('chown root:deploy "$BACKUP_ENV" && chmod 640 "$BACKUP_ENV"');
  });
  it('configures pm2-logrotate for deploy (10M, 14 files, gzip, daily)', () => {
    expect(setup).toContain('pm2 install pm2-logrotate');
    for (const setting of ['max_size 10M', 'retain 14', 'compress true', "rotateInterval '0 0 * * *'"]) {
      expect(setup).toContain(`sudo -u deploy -H pm2 set pm2-logrotate:${setting}`);
    }
  });
});

describe.skipIf(NO_POSIX_SHELL)('setup.sh RENDER_ONLY (bash)', () => {
  const render = (dir: string, force = '0') => {
    const result = runScript('setup.sh', { RENDER_ONLY: dir, DOMAIN: 'example.test', FORCE_NGINX: force });
    expect(result.status, result.stderr).toBe(0);
  };

  it('adds the www redirect to production only', () => {
    const dir = tempDir();
    render(dir);
    expect(readFileSync(join(dir, 'bp-audit.conf'), 'utf8')).toContain(
      'server_name www.example.test;\n\n  location / { return 301 https://example.test$request_uri; }',
    );
    expect(readFileSync(join(dir, 'bp-audit-staging.conf'), 'utf8')).not.toContain('www.');
  });
  it('sends X-Robots-Tag noindex from staging only', () => {
    const dir = tempDir();
    render(dir);
    const noindex = 'add_header X-Robots-Tag "noindex, nofollow" always;';
    expect(readFileSync(join(dir, 'bp-audit-staging.conf'), 'utf8').split(noindex)).toHaveLength(4);
    expect(readFileSync(join(dir, 'bp-audit.conf'), 'utf8')).not.toContain('X-Robots-Tag');
  });
  it('leaves the admin open without ADMIN_ALLOW_IPS and restricts it with the variable', () => {
    const open = tempDir();
    render(open);
    expect(readFileSync(join(open, 'bp-audit.conf'), 'utf8')).not.toMatch(/allow \d|deny all;\n\s+(limit_req|proxy_pass)/);
    const closed = tempDir();
    const result = runScript('setup.sh', { RENDER_ONLY: closed, DOMAIN: 'example.test', ADMIN_ALLOW_IPS: '203.0.113.7,2001:db8::/32' });
    expect(result.status, result.stderr).toBe(0);
    const conf = readFileSync(join(closed, 'bp-audit.conf'), 'utf8');
    expect(conf.split('    allow 203.0.113.7;\n    allow 2001:db8::/32;\n    deny all;\n')).toHaveLength(3);
  });
  it('refuses an ADMIN_ALLOW_IPS value that is not an address', () => {
    const result = runScript('setup.sh', { RENDER_ONLY: tempDir(), DOMAIN: 'example.test', ADMIN_ALLOW_IPS: '1.2.3.4;deny' });
    expect(result.status).not.toBe(0);
  });
  it('writes the telemetry switches into new env files', () => {
    const dir = tempDir();
    render(dir);
    expect(readFileSync(join(dir, 'prod', 'cms.env'), 'utf8')).toContain('STRAPI_TELEMETRY_DISABLED=true\n');
    expect(readFileSync(join(dir, 'prod', 'web.env.local'), 'utf8')).toContain('NEXT_TELEMETRY_DISABLED=1\n');
  });
  it('keeps a site file with TLS blocks', () => {
    const dir = tempDir();
    const tls = 'ssl_certificate /etc/letsencrypt/live/example.test/fullchain.pem;\n';
    writeFileSync(join(dir, 'bp-audit.conf'), tls);
    render(dir);
    expect(readFileSync(join(dir, 'bp-audit.conf'), 'utf8')).toBe(tls);
  });
  it('re-renders a site file with TLS blocks when FORCE_NGINX=1', () => {
    const dir = tempDir();
    writeFileSync(join(dir, 'bp-audit.conf'), 'ssl_certificate /x;\n');
    render(dir, '1');
    expect(readFileSync(join(dir, 'bp-audit.conf'), 'utf8')).not.toContain('ssl_certificate');
  });
});

describe('backup.sh', () => {
  it('archives shared/cms.env and shared/web.env.local separately, owner-only', () => {
    expect(backup).toContain('for name in cms.env web.env.local; do');
    expect(backup).toContain('tar czf "$DEST/env-$STAMP.tgz" -C "$SHARED" "${files[@]}"');
    expect(backup).toContain('chmod 600 "$DEST/env-$STAMP.tgz"');
  });
  it('prunes the env archives with the other local backups', () => {
    expect(backup).toContain("-name 'env-*.tgz'");
  });
  it('copies off-server only when BACKUP_RCLONE_REMOTE is set, after the local backup', () => {
    const skip = backup.indexOf('if [ -z "$REMOTE" ]; then');
    expect(backup).toContain('REMOTE="${BACKUP_RCLONE_REMOTE:-}"');
    expect(skip).toBeGreaterThan(backup.indexOf('\nprune_local\n'));
    expect(backup.lastIndexOf('\ncopy_off_server')).toBeGreaterThan(skip);
  });
  it('documents how to restore the database, uploads and env files and how to fetch them from the remote', () => {
    for (const step of ['data-<date>.db', 'uploads-<date>.tgz', 'env-<date>.tgz', 'rclone copy gdrive-crypt:bp-audit']) {
      expect(backup).toContain(step);
    }
  });
});

describe.skipIf(NO_POSIX_SHELL)('backup.sh (bash)', () => {
  const STAMP = new Date().toLocaleDateString('sv'); // YYYY-MM-DD in local time, like `date +%F`

  /** A fake production folder and a fake `rclone` that logs its calls and exits with `rcloneExit` for `copy`. */
  const fixture = (rcloneExit = 0) => {
    const dir = tempDir();
    mkdirSync(join(dir, 'app', 'shared', 'uploads'), { recursive: true });
    writeFileSync(join(dir, 'app', 'shared', 'cms.env'), 'APP_KEYS=test\n');
    writeFileSync(join(dir, 'app', 'shared', 'web.env.local'), 'STRAPI_WEB_TOKEN=test\n');
    writeFileSync(join(dir, 'app', 'shared', 'uploads', 'logo.png'), 'png');
    mkdirSync(join(dir, 'bin'));
    const rclone = join(dir, 'bin', 'rclone');
    const fakeRclone = `#!/bin/sh\necho "$*" >> "${dir}/rclone-calls"\n[ "$1" = copy ] && exit ${rcloneExit}\nexit 0\n`;
    writeFileSync(rclone, fakeRclone);
    chmodSync(rclone, 0o755);
    const env = {
      APP_DIR: join(dir, 'app'),
      BACKUP_DIR: join(dir, 'backups'),
      BACKUP_CONFIG: join(dir, 'bp-audit-backup.env'),
      BACKUP_RCLONE_REMOTE: '',
      PATH: `${join(dir, 'bin')}:${process.env.PATH}`,
    };
    const calls = () => (existsSync(join(dir, 'rclone-calls')) ? readFileSync(join(dir, 'rclone-calls'), 'utf8') : '');
    return { dir, env, calls, backups: env.BACKUP_DIR };
  };

  it('writes the env archive with mode 600 into a 700 folder', () => {
    const { env, backups } = fixture();
    expect(runScript('backup.sh', env).status).toBe(0);
    expect(modeOf(join(backups, `env-${STAMP}.tgz`))).toBe(OWNER_ONLY);
    expect(modeOf(backups)).toBe(0o700);
  });
  it('logs that the off-server copy is skipped when no remote is set', () => {
    const { env, calls } = fixture();
    const result = runScript('backup.sh', env);
    expect(result.stdout).toContain('Off-server copy skipped');
    expect(calls()).toBe('');
  });
  it('copies tonight\'s files to the remote from the settings file and prunes it by age', () => {
    const { env, calls } = fixture();
    writeFileSync(env.BACKUP_CONFIG, 'BACKUP_RCLONE_REMOTE=crypt:bp-audit\n');
    expect(runScript('backup.sh', env).status).toBe(0);
    expect(calls()).toContain(`copy ${env.BACKUP_DIR} crypt:bp-audit --include data-${STAMP}.db`);
    expect(calls()).toContain('delete crypt:bp-audit --min-age 30d');
  });
  it('keeps the local backups and exits non-zero when the upload fails', () => {
    const { env, backups } = fixture(3);
    const result = runScript('backup.sh', { ...env, BACKUP_RCLONE_REMOTE: 'crypt:bp-audit' });
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('Off-server copy FAILED');
    expect(existsSync(join(backups, `uploads-${STAMP}.tgz`))).toBe(true);
  });
});

describe('deploy workflow', () => {
  const deploy = readRepo('.github/workflows/deploy.yml');
  const step = deploy.slice(deploy.indexOf('- name: Public check (website + CMS over HTTPS)'));

  it('checks the public website and CMS after the server health-check', () => {
    expect(deploy.indexOf('- name: Public check')).toBeGreaterThan(deploy.indexOf('- name: Build, switch, health-check'));
    expect(step).toContain('SITE_URL: ${{ vars.SITE_URL }}');
    expect(step).toContain('CMS_URL: ${{ vars.CMS_URL }}');
    expect(step).toContain('"${SITE_URL%/}/uk"');
    expect(step).toContain('"${CMS_URL%/}/_health"');
  });
  it('requires HSTS in production, accepts staging\'s basic auth and skips an empty CMS_URL', () => {
    expect(step).toContain('if [ "$DEPLOY_ENV" = production ]; then site_ok="200"; hsts="Strict-Transport-Security"; else site_ok="200 401"; hsts=""; fi');
    expect(step).toContain('::notice::CMS_URL is not set');
  });
  it('retries about 10 × 3 s and reports failures as ::error::', () => {
    expect(step).toContain('for _ in $(seq 1 10); do');
    expect(step).toContain('sleep 3');
    expect(step).toContain('echo "::error::$name: $url answered');
  });
});

describe('dependency updates', () => {
  const dependabot = readRepo('.github/dependabot.yml');
  const audit = readRepo('.github/workflows/audit.yml');

  it('updates npm in cms and web and the GitHub Actions weekly', () => {
    for (const target of ['package-ecosystem: npm\n    directory: /cms', 'package-ecosystem: npm\n    directory: /web']) {
      expect(dependabot).toContain(target);
    }
    expect(dependabot).toContain('package-ecosystem: github-actions');
    expect(dependabot.match(/interval: weekly\n\s+day: monday/g)).toHaveLength(3);
  });
  it('leaves the Strapi, Next.js and React majors to manual upgrades', () => {
    for (const name of ["'@strapi/*'", 'next', 'react', 'react-dom']) {
      expect(dependabot).toMatch(new RegExp(`dependency-name: ${name.replace(/[*/]/g, '\\$&')}\\n\\s+update-types: \\[version-update:semver-major\\]`));
    }
  });
  it('audits the production dependencies every Monday, failing only for the website', () => {
    expect(audit).toContain("cron: '0 6 * * 1'");
    expect(audit).toContain('npm audit --omit=dev --audit-level=high');
    expect(audit).toMatch(/app: cms\n\s+known-advisories: true\n\s+- app: web\n\s+known-advisories: false/);
  });
});
