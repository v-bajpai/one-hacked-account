// The same rules as access.py, so the page can recalculate as you review.
export function spread(company, start, removed = new Set()) {
  const systems = new Map(company.systems.map((s) => [s.id, s]));
  const seen = new Set([start]), queue = [start], steps = [];
  while (queue.length) {
    const account = queue.shift();
    for (const grant of company.grants) {
      if (grant.who !== account || removed.has(grant.id)) continue;
      if (!seen.has(grant.system)) { seen.add(grant.system); steps.push([account, grant.system]); }
      if (grant.level !== "admin") continue;
      for (const other of systems.get(grant.system).opens ?? []) {
        if (!seen.has(other)) { seen.add(other); queue.push(other); steps.push([grant.system, other]); }
      }
    }
  }
  return steps;
}

export function damage(company, start, removed) {
  const reached = new Set(spread(company, start, removed).map(([, to]) => to));
  return {
    records: company.systems.filter((s) => reached.has(s.id)).reduce((sum, s) => sum + s.records, 0),
    accounts: company.accounts.filter((a) => reached.has(a.id)).length,
  };
}

export const total = (company) => company.systems.reduce((sum, s) => sum + s.records, 0);
export const averageExposure = (company, removed) =>
  company.accounts.reduce((sum, a) => sum + damage(company, a.id, removed).records, 0) / total(company) / company.accounts.length;
