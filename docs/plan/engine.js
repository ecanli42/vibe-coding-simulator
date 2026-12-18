// Limitler: dakika, USD, risk puanı, gereken kontrol puanı
const limits = [[11, .40, 5, 3], [12, .15, 5, 2], [15, .50, 1, 4]];
const tasks = [['FVM', 4000], ['Korelasyon', 3000], ['CSV', 2000]];

function calculate({model, depth, count, policy, mission}) {
  const factor = 1 + depth / 2;
  const speed = model ? 1250 : 1000;
  const setup = (1000 + count * 500) * factor;
  const start = setup / speed;
  const rows = [[['Plan', 0, start, 0]]];
  const end = [start];
  for (let i = 1; i <= count; i++) {
    rows.push([]);
    end.push(start);
  }
  // Sıradaki işi ilk boşalan alt ajana ver.
  for (const [name, tokens] of tasks) {
    let agent = count ? 1 : 0;
    for (let i = 2; i <= count; i++) {
      if (end[i] < end[agent]) agent = i;
    }
    const time = count ? tokens / 1000 : tokens * factor / speed;
    rows[agent].push([name, end[agent], time, 1]);
    end[agent] += time;
  }
  const review = setup / speed + [3, 1, 0][policy];
  const finish = Math.max(...end);
  rows[0].push(['Test', finish, review, 2]);
  const main = setup * 2 + (count ? 0 : 9000 * factor);
  const workers = count ? 9000 : 0;
  const minutes = finish + review;
  const tokens = main + workers;
  const cost = (main * (model ? 4 : 1) + workers) / 100000;
  const risk = [1, 4, 35][policy];
  const checks = 1 + model + depth;
  const [timeLimit, budget, maxRisk, minChecks] = limits[mission];
  const passed = [minutes <= timeLimit + 1e-9, cost <= budget, risk <= maxRisk, checks >= minChecks];
  return {rows, minutes, tokens, cost, risk, checks, passed, ok: passed.every(Boolean)};
}
if (typeof module !== 'undefined') module.exports = {calculate, limits};
