import { describe, expect, it } from 'vitest';
import { Machine } from '../src/sim/machine';
import { missions } from '../src/sim/missions';
import { Incomplete, Shell } from '../src/sim/shell';

const fresh = () => new Shell(new Machine());
const out = (line: string, sh = fresh()) => sh.run(line).out;

describe('shell', () => {
  it('handles quotes, variables and substitution', () => {
    const sh = fresh();
    sh.run('name="two words"');
    expect(out('echo "$name" \'$name\' $HOME', sh)).toBe('two words $name /home/ops\n');
    expect(out('echo $(echo hi) $((2 + 3 * 4)) ${missing:-fallback}', sh)).toBe('hi 14 fallback\n');
  });
  it('pipes, sorts and counts', () => expect(out("printf 'b\\na\\nb\\n' | sort | uniq -c | sort -rn | head -1")).toBe('      2 b\n'));
  it('short-circuits', () => {
    expect(out('false && echo no || echo yes')).toBe('yes\n');
    expect(out('true || echo no; echo end')).toBe('end\n');
    expect(fresh().run('! false').code).toBe(0);
  });
  it('redirects errors', () => {
    const sh = fresh();
    expect(sh.run('cat nope 2>/dev/null')).toEqual({ out: '', err: '', code: 1 });
    sh.run('ls nope > all.txt 2>&1');
    expect(out('cat all.txt', sh)).toContain('No such file');
  });
  it('asks for more input', () => {
    for (const s of ['echo "open', 'for i in 1 2; do', "cat <<'EOF'\nx", 'echo a |', 'if true; then']) expect(() => fresh().run(s), s).toThrow(Incomplete);
  });
  it('reports syntax errors instead of crashing', () => {
    for (const s of ['| ls', 'ls )(', 'done', 'echo hi >', '&& x', ')', '$', '${', '`', 'grep [', 'echo $((1/0))']) {
      try {
        fresh().run(s);
      } catch (e) {
        expect(e, s).toBeInstanceOf(Incomplete);
      }
    }
  });
  it('runs loops and conditions', () => {
    expect(out('for i in 1 2 3; do if [ $i -gt 1 ]; then echo $i; fi; done')).toBe('2\n3\n');
    expect(out("printf 'a 1\\nb 2\\n' | while read -r k v; do echo $v$k; done")).toBe('1a\n2b\n');
  });
  it('stops endless loops', () => expect(fresh().run('while true; do echo x; done').err).toContain('endless'));
  it('applies redirects as the caller, so sudo echo fails', () => {
    const sh = fresh();
    expect(sh.run('sudo echo x > /etc/motd').err).toContain('Permission denied');
    expect(sh.run('echo x | sudo tee /etc/motd').code).toBe(0);
    expect(out('cat /etc/motd', sh)).toBe('x\n');
  });
  it('enforces permissions', () => {
    const sh = fresh();
    expect(sh.run('ls /root').err).toContain('Permission denied');
    expect(sh.run('sudo ls -a /root').code).toBe(0);
    expect(sh.run('chmod 777 /etc/hosts').err).toContain('not permitted');
    expect(sh.run('rm /etc/hosts').err).toContain('Permission denied');
  });
  it('edits with sed and expands globs', () => {
    const sh = fresh();
    sh.run("printf 'a=1\\nb=2\\n' > x.conf; cp x.conf y.conf");
    expect(out("sed 's/=/: /' x.conf", sh)).toBe('a: 1\nb: 2\n');
    sh.run("sed -i '/^a/d' x.conf");
    expect(out('cat x.conf', sh)).toBe('b=2\n');
    expect(out('echo *.conf "*.conf"', sh)).toBe('x.conf y.conf *.conf\n');
    expect(out('echo none*', sh)).toBe('none*\n');
  });
  it('runs scripts with arguments and exit codes', () => {
    const sh = fresh();
    sh.run("cat > s.sh <<'EOF'\n#!/bin/bash\necho \"$1-$#\"\nexit 3\necho never\nEOF");
    expect(sh.run('./s.sh a').err).toContain('Permission denied');
    sh.run('chmod +x s.sh');
    expect(sh.run('./s.sh a b')).toEqual({ out: 'a-2\n', err: '', code: 3 });
    expect(out('echo $?', sh)).toBe('3\n');
  });
  it('rejects unknown commands, including object property names', () => {
    for (const s of ['nope', 'constructor', 'toString']) expect(fresh().run(s).code).toBe(127);
  });
  it('needs daemon-reload before new unit files work', () => {
    const sh = fresh();
    sh.run("echo '[Service]' | sudo tee /etc/systemd/system/a.service");
    expect(sh.run('sudo systemctl start a').err).toContain('daemon-reload');
  });
});

describe('git, diff and checksums', () => {
  it('computes real SHA-256 sums', () => {
    const sh = fresh();
    sh.run("printf 'abc' > a; printf '' > b");
    expect(out('sha256sum a', sh)).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad  a\n');
    expect(out('sha256sum b', sh)).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  b\n');
  });
  it('prints diff like the real tool', () => {
    const sh = fresh();
    sh.run("printf 'a\\nb\\nc\\n' > x; printf 'a\\nB\\nc\\nd\\n' > y");
    expect(sh.run('diff x y')).toEqual({ out: '2c2\n< b\n---\n> B\n3a4\n> d\n', err: '', code: 1 });
  });
  it('commits, branches, merges and reverts', () => {
    const sh = fresh();
    for (const l of ['mkdir r', 'cd r', 'git init', 'echo one > f', 'git add .', 'git commit -m first', 'git switch -c work', 'echo two >> f', 'git commit -am second']) expect(sh.run(l).code, l).toBe(0);
    sh.run('git switch main');
    expect(out('cat f', sh)).toBe('one\n');
    expect(out('git merge work', sh)).toContain('Fast-forward');
    expect(out('cat f', sh)).toBe('one\ntwo\n');
    expect(sh.run('git revert --no-edit HEAD').code).toBe(0);
    expect(out('cat f', sh)).toBe('one\n');
    expect(out('git status', sh)).toContain('working tree clean');
    expect(out('git log --oneline', sh).split('\n').length).toBe(4);
  });
  it('ignores, unstages and keeps untracked files', () => {
    const sh = fresh();
    sh.run('mkdir r; cd r; git init; echo secret > .env; echo .env > .gitignore; git add .; git commit -m start');
    expect(out('git status', sh)).toContain('clean');
    expect(sh.run('git add .env').code).toBe(1);
    sh.run('echo x > new; git add new; git restore --staged new');
    expect(out('git status -s', sh)).toBe('?? new\n');
    expect(sh.run('cd /tmp; git status').code).toBe(128);
  });
});

describe('missions', () => {
  it('have unique ids and three interview questions', () => {
    expect(new Set(missions.map((m) => m.id)).size).toBe(missions.length);
    for (const m of missions) expect(m.interview.length, m.id).toBe(3);
  });
  const boot = (id: string) => {
    const m = new Machine();
    missions.find((x) => x.id === id)!.setup(m);
    return new Shell(m);
  };
  for (const ms of missions) {
    const failing = (sh: Shell) => ms.checks.filter((c) => !c.test(sh.m, sh)).map((c) => c.text);
    it(`${ms.id}: starts unsolved`, () => expect(failing(boot(ms.id))).not.toEqual([]));
    it(`${ms.id}: the solution passes every check, every time`, () => {
      const sh = boot(ms.id);
      for (const line of ms.solution) expect(sh.run(line).err, line).not.toMatch(/command not found|syntax error|not support/);
      for (let i = 0; i < 3; i++) expect(failing(sh)).toEqual([]);
    });
  }
  it.each([
    ['permissions', ['sudo chmod 777 /etc/payments/db.conf', 'sudo systemctl restart payments'], /Other accounts/],
    ['disk-full', ['sudo rm /var/log/orders/debug.log', 'sudo systemctl restart report-worker'], /below 50%/],
    ['ssh-hardening', ['echo "PasswordAuthentication no" | sudo tee -a /etc/ssh/sshd_config', 'sudo systemctl reload ssh'], /Password login/],
    ['user-access', ['sudo usermod -L dmarsh'], /old SSH key/],
    ['tidy-files', ['find /srv/dropbox -name "*tmp*" -delete'], /contract files/],
    ['compare-configs', ['sudo cp /etc/mail/mail.conf /etc/mail/mail.conf.bak', 'sudo cp /srv/staging/mail.conf /etc/mail/mail.conf', 'sudo systemctl restart mail-api'], /own environment/],
    ['git-first-change', ['cd ~/status-page', "sed -i 's/support@old-company.example/help@company.example/' contact.txt", 'git commit -am "Fix the address"'], /main still/],
    ['proxy-502', ["sudo sed -i 's/:3001/:3000/' /etc/nginx/conf.d/shop.conf", 'sudo systemctl restart nginx'], /never stopped/],
    ['stuck-job', ['sudo pkill -9 -f /opt/reports'], /ledger-db/],
    ['git-undo-release', ['cd /srv/shop-config', "sed -i 's/pay-v2/pay/' payments.conf", 'sudo systemctl restart checkout'], /new commit/],
    ['restore-backup', ['cd /var/backups/ledger', 'sudo cp ledger-2026-12-16.db /var/lib/ledger/ledger.db', 'sudo systemctl start ledger'], /newest good/],
    ['leaked-key', ['cd /srv/mailer', 'git rm .env', 'git commit -m "Remove .env"'], /new random key/],
    ['safe-deploy', ['sudo ln -sfn /opt/shop/releases/v43 /opt/shop/current', 'sudo systemctl restart shop'], /deploy.sh/],
  ])('%s: rejects the bad shortcut', (id, cmds, expected) => {
    const sh = boot(id);
    cmds.forEach((c) => sh.run(c));
    expect(missions.find((m) => m.id === id)!.checks.filter((c) => !c.test(sh.m, sh)).map((c) => c.text).join('|')).toMatch(expected);
  });
});
