import { getParams } from '../../src/domain/params';

test('tanımlı yıl birebir döner', () => {
  const r = getParams(2026);
  expect(r.exact).toBe(true);
  expect(r.params.year).toBe(2026);
});

test('tanımsız yıl en yakın yıla düşer ve exact=false olur', () => {
  const r = getParams(2030);
  expect(r.params.year).toBe(2026);
  expect(r.exact).toBe(false);
});
