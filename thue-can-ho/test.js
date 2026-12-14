// Chạy: node thue-can-ho/test.js — kiểm tra hàm tách tin, link phân trang, soạn tin nhắn.
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const ctx = {}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(__dirname + '/Code.gs', 'utf8'), ctx);

const card = (id, gia, title) => `
<div class="js__card js__card-full-web pr-container" prid="${id}">
  <a class="js__product-link-for-product-id" data-product-id="${id}" href="/cho-thue-can-ho-chung-cu-vgp-pr${id}" title="${title}">
    <span class="pr-title js__card-title">${title}</span>
    <span class="re__card-config-price js__card-config-item">${gia}</span>
    <span class="re__card-config-area js__card-config-item">70 m²</span>
    <span class="re__card-config-bedroom js__card-config-item" aria-label="2 PN"><span>2</span></span>
    <div class="re__card-location"><i></i><span>Thủ Đức, Hồ Chí Minh</span></div>
    <span class="re__card-published-info-published-at" aria-label="14/12/2026">Đăng hôm nay</span>
  </a>
  <span class="js__save" data-product-id="${id}"></span>
</div>`;
const html = card('111', '12 triệu/tháng', 'Cho thuê 2PN &amp; view sông') + card('222', '9 triệu/tháng', 'Studio full nội thất');

const ds = ctx.tachTin(html);
assert.strictEqual(ds.length, 2);
assert.deepStrictEqual(JSON.parse(JSON.stringify(ds[0])), {
  id: '111', tieuDe: 'Cho thuê 2PN & view sông', gia: '12 triệu/tháng', dienTich: '70 m²',
  phongNgu: '2 PN', viTri: 'Thủ Đức, Hồ Chí Minh', ngayDang: '14/12/2026',
  link: 'https://batdongsan.com.vn/cho-thue-can-ho-chung-cu-vgp-pr111'
});
assert.strictEqual(ds[1].gia, '9 triệu/tháng');
assert.strictEqual(ctx.tachTin('<html>Cloudflare</html>').length, 0);

assert.strictEqual(ctx.linkTrang('https://x.vn/a', 1), 'https://x.vn/a');
assert.strictEqual(ctx.linkTrang('https://x.vn/a/?gia=1', 2), 'https://x.vn/a/p2?gia=1');

assert.strictEqual(ctx.soanTinNhan([], [], 'u'), '');
const msg = ctx.soanTinNhan([{ duAn: 'VGP <test>', tin: ds }], [], 'https://sheet');
assert.ok(msg.includes('2 tin cho thuê mới') && msg.includes('VGP &lt;test&gt;') && msg.includes('pr222'));
console.log('OK – tất cả test đạt');
