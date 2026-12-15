// Chạy: node thue-can-ho/test.js — kiểm tra phần máy chủ (Node) và bookmarklet (Chromium thật qua Playwright).
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const src = fs.readFileSync(__dirname + '/Code.gs', 'utf8');
const ctx = {}; vm.createContext(ctx); vm.runInContext(src, ctx);
const plain = (x) => JSON.parse(JSON.stringify(x));

// 1. chuanHoa: chặn dữ liệu xấu từ trình duyệt
assert.throws(() => ctx.chuanHoa({}), /không hợp lệ/);
const sach = ctx.chuanHoa({ duAn: 'X', tin: [
  { id: '123456', tieuDe: 'a'.repeat(999), link: 'https://batdongsan.com.vn/abc-pr123456' },
  { id: '12; DROP', tieuDe: 'xấu' },
  { id: '654321', link: 'javascript:alert(1)' }] });
assert.strictEqual(sach.tin.length, 2);
assert.strictEqual(sach.tin[0].tieuDe.length, 300);
assert.strictEqual(sach.tin[1].link, '');

// 2. locTinMoi: bỏ tin đã có và tin trùng trong cùng lần gửi
assert.deepStrictEqual(plain(ctx.locTinMoi([{ id: '1' }, { id: '2' }, { id: '2' }, { id: '3' }], ['1'])).map(t => t.id), ['2', '3']);

// 3. soanTinNhan: thoát ký tự HTML
const msg = ctx.soanTinNhan('VGP <x>', [{ id: '1', gia: '12 triệu/tháng', dienTich: '70 m²', phongNgu: '2 PN', tieuDe: 'A & B', link: 'https://batdongsan.com.vn/a-pr1' }], 'https://sheet');
assert.ok(msg.includes('VGP &lt;x&gt;') && msg.includes('A &amp; B') && msg.includes('12 triệu/tháng · 70 m² · 2 PN'));

// 4. chuanHoaChiTiet: chỉ giữ ảnh từ máy chủ batdongsan
assert.throws(() => ctx.chuanHoaChiTiet({ id: 'x' }), /Thiếu mã tin/);
const ct = ctx.chuanHoaChiTiet({ id: '44000001', link: 'https://evil.com/a', anh: [
  'https://file4.batdongsan.com.vn/2026/12/01/a.jpg', 'https://evil.com/x.jpg', 'http://file4.batdongsan.com.vn/b.jpg',
  'https://file4.batdongsan.com.vn.evil.com/c.jpg'] });
assert.deepStrictEqual(plain(ct.anh), ['https://file4.batdongsan.com.vn/2026/12/01/a.jpg']);
assert.strictEqual(ct.link, '');

// 5. Bookmarklet chạy thật trong Chromium
const card = (id, gia) => `<div class="js__card js__card-full-web">
  <a class="js__product-link-for-product-id" data-product-id="${id}" href="https://batdongsan.com.vn/cho-thue-can-ho-chung-cu-sunshine-sky-city/can-${id}-pr${id}?utm=x" title="Tin ${id}">
  <span class="pr-title js__card-title">Cho thuê căn ${id}</span>
  <span class="re__card-config-price js__card-config-item">${gia}</span>
  <span class="re__card-config-area js__card-config-item">70 m²</span>
  <span class="re__card-config-bedroom js__card-config-item" aria-label="2 PN"><span>2</span></span>
  <div class="re__card-location"><span>Quận 7, Hồ Chí Minh</span></div>
  <span class="re__card-published-info-published-at" aria-label="14/12/2026">Hôm nay</span></a></div>`;
const page = `<h1>Cho thuê căn hộ Sunshine Sky City</h1>${card('44000001', '13 triệu/tháng')}${card('44000002', '18 triệu/tháng')}
  <aside><a href="https://batdongsan.com.vn/khac-pr99999999">tin gợi ý ngoài danh sách</a></aside>`;

(async () => {
  const { chromium } = require('playwright');
  const b = await chromium.launch(); const p = await b.newPage();
  await p.setContent(page);
  await p.evaluate(() => {
    window.__alerts = []; window.alert = (m) => window.__alerts.push(m);
    window.fetch = (url, o) => { window.__sent = { url, body: JSON.parse(o.body) };
      return Promise.resolve({ json: () => ({ thongBao: 'Đã lưu 1 tin mới / 2 tin trên trang.' }) }); };
  });
  // dựng đúng chuỗi javascript: như doGet tạo ra rồi chạy nó
  const js = global.js = 'javascript:' + encodeURIComponent('(' + ctx.thuThapTin_.toString() + ')(' + JSON.stringify('https://script.google.com/x/exec') + ')');
  await p.evaluate((code) => eval(decodeURIComponent(code.slice('javascript:'.length))), js);
  await p.waitForFunction(() => window.__alerts.length);
  const { sent, alerts } = await p.evaluate(() => ({ sent: window.__sent, alerts: window.__alerts }));
  assert.strictEqual(sent.url, 'https://script.google.com/x/exec');
  assert.strictEqual(sent.body.duAn, 'Cho thuê căn hộ Sunshine Sky City');
  assert.deepStrictEqual(sent.body.tin.map(t => t.id), ['44000001', '44000002']); // bỏ tin gợi ý ngoài danh sách
  assert.deepStrictEqual(sent.body.tin[0], { id: '44000001',
    link: 'https://batdongsan.com.vn/cho-thue-can-ho-chung-cu-sunshine-sky-city/can-44000001-pr44000001',
    tieuDe: 'Cho thuê căn 44000001', gia: '13 triệu/tháng', dienTich: '70 m²', phongNgu: '2 PN',
    viTri: 'Quận 7, Hồ Chí Minh', ngayDang: '14/12/2026' });
  assert.deepStrictEqual(alerts, ['Đã lưu 1 tin mới / 2 tin trên trang.']);
  // dữ liệu bookmarklet gửi phải qua được chuanHoa của máy chủ
  assert.strictEqual(ctx.chuanHoa(sent.body).tin.length, 2);

  // 6. Trang chi tiết 1 tin: copy nội dung + gửi ảnh
  const chiTiet = `<div class="re__breadcrumb"><a>Cho thuê</a><a>Sunshine Sky City</a></div>
    <h1 class="re__pr-title">Cho thuê 2PN Sunshine Sky City view sông</h1>
    <div class="re__pr-short-info-item"><span>Mức giá</span><span>13 triệu/tháng</span></div>
    <div class="re__pr-short-info-item"><span>Diện tích</span><span>70 m²</span></div>
    <div class="re__pr-specs-content-item"><span>Nội thất</span><span>Đầy đủ</span></div>
    <div class="re__section-body re__detail-content">Căn góc, tầng cao.<br>Vào ở ngay.</div>
    <div class="re__pr-media-slide"><img src="https://file4.batdongsan.com.vn/resize/1275x717/2026/12/01/a.jpg">
      <img data-src="https://file4.batdongsan.com.vn/resize/1275x717/2026/12/01/b.jpg" src="data:,">
      <img src="https://file4.batdongsan.com.vn/resize/200x200/2026/12/01/a.jpg"></div>
    <img src="https://file4.batdongsan.com.vn/avatar/u.jpg">
    <div class="js__card"><img src="https://file4.batdongsan.com.vn/2026/12/01/goiy.jpg"></div>`;
  const url = 'https://batdongsan.com.vn/cho-thue-can-ho-chung-cu-sunshine-sky-city/can-2pn-pr44000009';
  await p.route('https://file4.batdongsan.com.vn/**', (r) => r.fulfill({ status: 204 }));
  await p.route('https://batdongsan.com.vn/**', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: chiTiet }));
  await p.goto(url);
  await p.evaluate(() => {
    window.__alerts = []; window.alert = (m) => window.__alerts.push(m);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: (t) => { window.__copy = t; return Promise.resolve(); } } });
    window.fetch = (u, o) => { window.__sent = JSON.parse(o.body);
      return Promise.resolve({ json: () => ({ thongBao: 'Đã copy nội dung. Đã lưu 2/2 ảnh' }) }); };
  });
  await p.evaluate((code) => eval(decodeURIComponent(code.slice('javascript:'.length))), js);
  await p.waitForFunction(() => window.__alerts.length);
  const r2 = await p.evaluate(() => ({ sent: window.__sent, copy: window.__copy, alerts: window.__alerts }));
  assert.strictEqual(r2.sent.loai, 'chiTiet');
  assert.strictEqual(r2.sent.id, '44000009');
  assert.strictEqual(r2.sent.gia, '13 triệu/tháng');
  assert.strictEqual(r2.sent.dienTich, '70 m²');
  assert.strictEqual(r2.sent.duAn, 'Sunshine Sky City');
  assert.deepStrictEqual(r2.sent.anh, ['https://file4.batdongsan.com.vn/resize/1275x717/2026/12/01/a.jpg',
    'https://file4.batdongsan.com.vn/resize/1275x717/2026/12/01/b.jpg']); // bỏ trùng, avatar, tin gợi ý
  assert.ok(r2.copy.includes('Cho thuê 2PN Sunshine Sky City view sông') && r2.copy.includes('Mức giá: 13 triệu/tháng')
    && r2.copy.includes('Căn góc, tầng cao.\nVào ở ngay.') && r2.copy.includes('Link: ' + url));
  assert.strictEqual(r2.sent.noiDung, r2.copy);
  assert.deepStrictEqual(r2.alerts, ['Đã copy nội dung. Đã lưu 2/2 ảnh']);
  assert.strictEqual(ctx.chuanHoaChiTiet(r2.sent).anh.length, 2);
  await b.close();
  console.log('OK – tất cả test đạt (bookmarklet dài ' + js.length + ' ký tự)');
})().catch((e) => { console.error(e); process.exit(1); });
