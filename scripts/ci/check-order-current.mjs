// 「当前订单」留到自提日 + 2 天过完（美西），单独加的手动订单按自提日期归组。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const root = new URL('../../', import.meta.url);
const read = (file) => readFileSync(new URL(file, root), 'utf8');
const sandbox = { Intl, Date, isFinite, String, Number, Math };
sandbox.window = sandbox;
vm.runInNewContext(read('assets/order-history.js'), sandbox);
const { isCurrent, render } = sandbox.MakkieOrderHistory;
const at = (text) => Date.parse(text);
const order = (extra) => ({ id: 1, status: 'paid', payment_status: 'paid', created_at: '2026-12-27T06:53:00.000Z', updated_at: '2026-12-27 07:08:47', group_id: 'manual-20261227-17306d70', pickup: { time: '2027-01-02 12:30 - 13:00' }, items: [], ...extra });

// 自提日 1/2：1/4 全天还在，1/5 零点（美西 = UTC 08:00）归历史
for (const status of ['pending', 'timeout_unpaid', 'paid', 'making', 'ready', 'activity']) {
  assert.equal(isCurrent(order({ status }), at('2027-01-01T00:00:00Z')), true, status);
  assert.equal(isCurrent(order({ status }), at('2027-01-05T07:59:59Z')), true, status);
  assert.equal(isCurrent(order({ status }), at('2027-01-05T08:00:00Z')), false, status);
}
// 夏令时换季：2027-03-14 拨快，自提日 3/13，3/15 过完是 3/16 零点 = UTC 07:00
const dst = order({ pickup: { time: '2027-03-13 周六 12:30 - 13:00' } });
assert.equal(isCurrent(dst, at('2027-03-16T06:59:00Z')), true);
assert.equal(isCurrent(dst, at('2027-03-16T07:00:00Z')), false);
// 完成 / 取消后再留 12 小时，但不超过期限
const done = order({ status: 'completed', updated_at: '2027-01-02 21:00:00' });
assert.equal(isCurrent(done, at('2027-01-03T08:59:00Z')), true);
assert.equal(isCurrent(done, at('2027-01-03T09:01:00Z')), false);
assert.equal(isCurrent(order({ status: 'completed', updated_at: '2027-02-01 00:00:00' }), at('2027-02-01T01:00:00Z')), false, '以后改备注不会把旧单翻回来');
const cancelled = order({ status: 'cancelled', cancelled_at: '2026-12-28 00:00:00', updated_at: '2026-12-29 00:00:00' });
assert.equal(isCurrent(cancelled, at('2026-12-28T11:00:00Z')), true);
assert.equal(isCurrent(cancelled, at('2026-12-28T13:00:00Z')), false);
// 没有自提日期的老订单：还是下单 12 小时
const old = order({ pickup: { time: '周六 14:00 - 14:30' }, created_at: '2026-08-03 20:00:00' });
assert.equal(isCurrent(old, at('2026-08-04T07:00:00Z')), true);
assert.equal(isCurrent(old, at('2026-08-04T09:00:00Z')), false);
assert.equal(isCurrent(null, 0), false);

// 历史分组
const helpers = { lang: 'zh', escapeHtml: String, formatMoney: (n) => `$${n}`, formatOrderDate: () => 'D', localizePickupTime: String, statusInfo: (o) => ({ status: o.status, label: o.status }) };
sandbox.document = { createElement: () => ({}), head: { appendChild() {} } };
const html = render([
  order({ id: 1, total_amount: 379 }),
  order({ id: 2, group_id: '20261215', total_amount: 42 }),
  order({ id: 3, group_id: '', pickup: { time: '周六 14:00' }, total_amount: 5 })
], helpers);
const titles = [...html.matchAll(/oh-group-title"><strong>([^<]*)</g)].map((match) => match[1]);
assert.deepEqual(titles, ['自提 2027/01/02', '团购 2026/12/15', '更早的订单']);

// 两个页面都要走同一条规则
for (const file of ['index.html', 'assets/shop-page.js']) {
  assert.match(read(file), /return window\.MakkieOrderHistory\.isCurrent\(order\);/, file);
}
console.log('ok current orders stay until two days after pickup');
