// Access review: checks role assignments against least-privilege and separation-of-duty rules.
// Control references are to NIST SP 800-53 (AC-2, AC-5, AC-6, IA-2).
(function (root) {
  const Lab = root.Lab = root.Lab || {};
  const ROLES = {
    developer: { label: 'Developer', perms: ['code.write'] },
    deployer: { label: 'Deployer', perms: ['prod.deploy'] },
    dba: { label: 'Database admin', perms: ['db.admin'], admin: true },
    auditor: { label: 'Auditor', perms: ['logs.read'] },
    logadmin: { label: 'Log admin', perms: ['logs.delete'], admin: true },
    iam: { label: 'Identity admin', perms: ['users.manage'], admin: true }
  };
  const CONFLICTS = [
    ['code.write', 'prod.deploy', 'can write code and ship it to production with no second person'],
    ['db.admin', 'logs.delete', 'can change data and erase the record of it'],
    ['logs.read', 'logs.delete', 'can audit logs and also delete them'],
    ['users.manage', 'logs.delete', 'can create accounts and hide having done so']
  ];
  const PEOPLE = [
    { name: 'Dana', roles: ['developer', 'deployer'], used: ['developer', 'deployer'], mfa: true, idle: 1 },
    { name: 'Omar', roles: ['developer'], used: ['developer'], mfa: true, idle: 0 },
    { name: 'Priya', roles: ['dba', 'logadmin'], used: ['dba'], mfa: true, idle: 2 },
    { name: 'Lee', roles: ['auditor'], used: ['auditor'], mfa: true, idle: 4 },
    { name: 'Sam', roles: ['iam'], used: ['iam'], mfa: false, idle: 3 },
    { name: 'Noor', roles: ['deployer'], used: [], mfa: true, idle: 121 }
  ];
  function review(people, { idleDays = 90 } = {}) {
    const out = [];
    for (const p of people) {
      const perms = new Set(p.roles.flatMap(r => ROLES[r].perms));
      for (const [a, b, why] of CONFLICTS) if (perms.has(a) && perms.has(b)) out.push({ who: p.name, level: 3, rule: 'Separation of duties', control: 'AC-5', text: `${p.name} ${why}.` });
      if (!p.mfa && p.roles.some(r => ROLES[r].admin)) out.push({ who: p.name, level: 3, rule: 'Admin without MFA', control: 'IA-2', text: `${p.name} holds an admin role but signs in with only a password.` });
      if (p.roles.length && p.idle > idleDays) out.push({ who: p.name, level: 2, rule: 'Inactive account', control: 'AC-2', text: `${p.name} has not signed in for ${p.idle} days. Disable the account.` });
      else for (const r of p.roles) if (!p.used.includes(r)) out.push({ who: p.name, level: 1, rule: 'Unused role', control: 'AC-6', text: `${p.name} has never used ${ROLES[r].label}. Remove it.` });
    }
    return out.sort((a, b) => b.level - a.level);
  }
  const api = { ROLES, PEOPLE, review };
  Lab.access = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
