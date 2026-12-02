/* ash-twin UI reporter — emits sentinel-prefixed lines consumed by the server
   (see ui/server/runs.ts). Keep the API narrow and the output grep-safe. */

function extractId(title) {
  const m = /^ID:\s*(\d+)/.exec(title);
  return m ? Number(m[1]) : null;
}

function projectFor(test) {
  let s = test.parent;
  while (s) {
    if (typeof s.project === 'function') {
      const p = s.project();
      if (p && p.name) return p.name;
    }
    s = s.parent;
  }
  const path = typeof test.titlePath === 'function' ? test.titlePath() : [];
  for (const seg of path) {
    if (typeof seg === 'string' && seg && !seg.includes('/') && !seg.startsWith('ID:')) return seg;
  }
  return '';
}

class AshReporter {
  onBegin(_config, suite) {
    const items = suite.allTests().map((t) => ({
      id:      extractId(t.title),
      project: projectFor(t),
      title:   t.title,
    }));
    process.stdout.write('__ASH_PLAN__ ' + JSON.stringify(items) + '\n');
  }

  onTestBegin(test) {
    process.stdout.write('__ASH_TEST__ ' + JSON.stringify({
      event:   'start',
      id:      extractId(test.title),
      project: projectFor(test),
    }) + '\n');
  }

  onTestEnd(test, result) {
    process.stdout.write('__ASH_TEST__ ' + JSON.stringify({
      event:    'end',
      id:       extractId(test.title),
      project:  projectFor(test),
      status:   result.status,
      duration: result.duration,
      error:    result.error && result.error.message ? result.error.message : null,
    }) + '\n');
  }
}

module.exports = AshReporter;
