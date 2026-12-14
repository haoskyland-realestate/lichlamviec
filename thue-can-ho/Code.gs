/**
 * Hào Sky Land – Lưu tin cho thuê từ batdongsan.com.vn bằng bookmarklet → Google Sheet → Telegram.
 * Hào mở trang kết quả trên trình duyệt như bình thường, bấm bookmarklet: tin trên trang được gửi về đây,
 * lọc trùng theo Mã tin, ghi vào sheet "Tin thue", tin mới được nhắn Telegram.
 * Script Properties: TELEGRAM_TOKEN (bắt buộc), TELEGRAM_CHAT_ID (hàm layChatId tự điền).
 * shortcut: ai có link web app đều gửi được dữ liệu vào Sheet; giữ kín link, nếu lộ thì Deploy bản mới.
 */

var SHEET_TIN = 'Tin thue';
var COT_TIN = ['Ngày thấy', 'Dự án', 'Mã tin', 'Tiêu đề', 'Giá', 'Diện tích', 'Phòng ngủ',
  'Vị trí', 'Ngày đăng', 'Link', 'Trạng thái', 'Ghi chú'];
var TRANG_THAI = ['Mới', 'Đã xem', 'Đã liên hệ', 'Bỏ qua'];
var TIN_TOI_DA_TELEGRAM = 15;

/** Chạy 1 lần: tạo sheet "Tin thue", tiêu đề, dropdown trạng thái. */
function setup() {
  var ss = SpreadsheetApp.getActive();
  var tin = ss.getSheetByName(SHEET_TIN) || ss.insertSheet(SHEET_TIN);
  if (tin.getLastRow() === 0) tin.appendRow(COT_TIN);
  tin.setFrozenRows(1);
  tin.getRange('K2:K').setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(TRANG_THAI, true).build());
}

/** Mở link web app trên trình duyệt → trang cài bookmarklet. */
function doGet() {
  var url = ScriptApp.getService().getUrl();
  var js = 'javascript:' + encodeURIComponent('(' + thuThapTin_.toString() + ')(' + JSON.stringify(url) + ')');
  var html = '<meta name="viewport" content="width=device-width"><div style="font-family:sans-serif;max-width:640px;margin:24px auto;line-height:1.6">' +
    '<h2>Cài nút “Lưu tin BĐS”</h2>' +
    '<p><b>Cách 1:</b> bật thanh dấu trang (Ctrl/Cmd + Shift + B), rồi <b>kéo nút xanh dưới đây</b> thả lên thanh dấu trang.</p>' +
    '<p><a href="' + esc(js) + '" style="background:#0a7;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none">Lưu tin BĐS</a></p>' +
    '<p><b>Cách 2 (nếu kéo không được):</b> tạo dấu trang mới, tên “Lưu tin BĐS”, ô URL dán toàn bộ đoạn dưới:</p>' +
    '<textarea style="width:100%;height:140px" onclick="this.select()">' + esc(js) + '</textarea>' +
    '<p>Dùng: mở trang tin cho thuê của dự án trên batdongsan.com.vn → bấm “Lưu tin BĐS”.</p></div>';
  return HtmlService.createHtmlOutput(html).setTitle('Cài nút Lưu tin BĐS');
}

/** Nhận tin từ bookmarklet: fetch gửi JSON thô, hoặc form dự phòng gửi trường "data". */
function doPost(e) {
  var tuForm = e.parameter && e.parameter.data;
  var kq;
  try {
    kq = nhanTin(JSON.parse(tuForm || e.postData.contents));
  } catch (err) {
    kq = { loi: String(err.message || err) };
  }
  if (tuForm) {
    return HtmlService.createHtmlOutput('<h3 style="font-family:sans-serif">' +
      esc(kq.loi ? 'Lỗi: ' + kq.loi : 'Đã lưu ' + kq.moi + ' tin mới (trên trang có ' + kq.tong + ' tin).') +
      '</h3><p style="font-family:sans-serif">Có thể đóng tab này.</p>');
  }
  return ContentService.createTextOutput(JSON.stringify(kq)).setMimeType(ContentService.MimeType.JSON);
}

function nhanTin(data) {
  var tinVao = chuanHoa(data);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sh = SpreadsheetApp.getActive().getSheetByName(SHEET_TIN);
    if (!sh) throw new Error('Chưa chạy hàm setup');
    var daCo = sh.getLastRow() > 1
      ? sh.getRange(2, 3, sh.getLastRow() - 1, 1).getValues().map(function (r) { return String(r[0]); })
      : [];
    var moi = locTinMoi(tinVao.tin, daCo);
    if (moi.length) {
      var bayGio = new Date();
      sh.getRange(sh.getLastRow() + 1, 1, moi.length, COT_TIN.length).setValues(moi.map(function (t) {
        return [bayGio, tinVao.duAn, t.id, t.tieuDe, t.gia, t.dienTich, t.phongNgu, t.viTri, t.ngayDang, t.link, 'Mới', ''];
      }));
    }
  } finally {
    lock.releaseLock();
  }
  if (moi.length) guiTelegram(soanTinNhan(tinVao.duAn, moi, SpreadsheetApp.getActive().getUrl()));
  return { tong: tinVao.tin.length, moi: moi.length };
}

/** Kiểm tra dữ liệu từ trình duyệt (ranh giới tin cậy): chỉ nhận mã tin là số, cắt độ dài chuỗi. */
function chuanHoa(data) {
  if (!data || !Array.isArray(data.tin)) throw new Error('Dữ liệu không hợp lệ');
  var s = function (v, n) { return String(v == null ? '' : v).slice(0, n || 300); };
  return {
    duAn: s(data.duAn, 150) || 'Không rõ dự án',
    tin: data.tin.slice(0, 200).filter(function (t) { return t && /^\d{4,12}$/.test(String(t.id)); }).map(function (t) {
      var link = s(t.link, 500);
      return {
        id: String(t.id), tieuDe: s(t.tieuDe), gia: s(t.gia, 60), dienTich: s(t.dienTich, 60),
        phongNgu: s(t.phongNgu, 30), viTri: s(t.viTri, 150), ngayDang: s(t.ngayDang, 40),
        link: /^https:\/\/batdongsan\.com\.vn\//.test(link) ? link : ''
      };
    })
  };
}

function locTinMoi(tin, daCo) {
  var thay = {};
  daCo.forEach(function (id) { thay[id] = true; });
  return tin.filter(function (t) {
    if (thay[t.id]) return false;
    thay[t.id] = true;
    return true;
  });
}

/** Chạy trong trình duyệt của Hào trên trang batdongsan (được nhúng vào bookmarklet, không chạy ở máy chủ). */
function thuThapTin_(url) {
  var the = document.querySelectorAll('.js__card');
  var links = the.length
    ? [].map.call(the, function (c) { return c.querySelector('a[href*="-pr"]'); })
    : [].slice.call(document.querySelectorAll('a[href*="-pr"]'));
  var thay = {}, tin = [];
  links.forEach(function (a) {
    var m = a && a.href.match(/-pr(\d{4,12})(?:[/?#]|$)/);
    if (!m || thay[m[1]]) return;
    thay[m[1]] = 1;
    var c = a.closest('.js__card') || a.parentElement;
    var lay = function (sel, nhan) {
      var e = c.querySelector(sel);
      return e ? ((nhan && e.getAttribute('aria-label')) || e.textContent).replace(/\s+/g, ' ').trim() : '';
    };
    tin.push({
      id: m[1], link: a.href.split('?')[0],
      tieuDe: lay('.js__card-title') || a.title || a.textContent.replace(/\s+/g, ' ').trim(),
      gia: lay('[class*="config-price"]'), dienTich: lay('[class*="config-area"]'),
      phongNgu: lay('[class*="config-bedroom"]', 1), viTri: lay('[class*="card-location"]'),
      ngayDang: lay('[class*="published-at"]', 1)
    });
  });
  if (!tin.length) { alert('Không thấy tin nào trên trang này. Hãy mở trang danh sách tin cho thuê của dự án.'); return; }
  var h1 = document.querySelector('h1');
  var body = JSON.stringify({ duAn: (h1 ? h1.textContent : document.title).replace(/\s+/g, ' ').trim(), trang: location.href, tin: tin });
  fetch(url, { method: 'POST', body: body }).then(function (r) { return r.json(); }).then(function (d) {
    alert(d.loi ? 'Lỗi: ' + d.loi : 'Đã lưu ' + d.moi + ' tin mới / ' + d.tong + ' tin trên trang.');
  }).catch(function () {
    // trang chặn fetch (CSP/CORS) → gửi bằng form sang tab mới
    var f = document.createElement('form'), i = document.createElement('input');
    f.method = 'POST'; f.action = url; f.target = '_blank';
    i.type = 'hidden'; i.name = 'data'; i.value = body;
    f.appendChild(i); document.body.appendChild(f); f.submit(); f.remove();
  });
}

function soanTinNhan(duAn, tin, sheetUrl) {
  var dong = ['<b>🏢 ' + esc(duAn) + '</b>: ' + tin.length + ' tin cho thuê mới', ''];
  tin.slice(0, TIN_TOI_DA_TELEGRAM).forEach(function (t) {
    dong.push('• ' + esc([t.gia, t.dienTich, t.phongNgu].filter(String).join(' · ')) +
      ' – <a href="' + esc(t.link) + '">' + esc(t.tieuDe.slice(0, 70)) + '</a>');
  });
  if (tin.length > TIN_TOI_DA_TELEGRAM) dong.push('… và ' + (tin.length - TIN_TOI_DA_TELEGRAM) + ' tin khác trong Sheet');
  dong.push('', '<a href="' + esc(sheetUrl) + '">Mở Google Sheet</a>');
  return dong.join('\n');
}

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function guiTelegram(text) {
  var props = PropertiesService.getScriptProperties();
  var token = props.getProperty('TELEGRAM_TOKEN'), chatId = props.getProperty('TELEGRAM_CHAT_ID');
  if (!token || !chatId) throw new Error('Thiếu TELEGRAM_TOKEN hoặc TELEGRAM_CHAT_ID trong Script Properties');
  // Telegram giới hạn 4096 ký tự/tin: cắt theo dòng
  var phan = [], cur = '';
  text.split('\n').forEach(function (d) {
    if ((cur + '\n' + d).length > 3900) { phan.push(cur); cur = d; } else { cur = cur ? cur + '\n' + d : d; }
  });
  if (cur) phan.push(cur);
  phan.forEach(function (p) {
    var res = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
      method: 'post', muteHttpExceptions: true,
      payload: { chat_id: chatId, text: p, parse_mode: 'HTML', disable_web_page_preview: 'true' }
    });
    if (res.getResponseCode() !== 200) throw new Error('Telegram lỗi: ' + res.getContentText());
  });
}

/** Nhắn 1 tin bất kỳ cho bot trước, rồi chạy hàm này để tự lưu chat id. */
function layChatId() {
  var props = PropertiesService.getScriptProperties();
  var res = JSON.parse(UrlFetchApp.fetch('https://api.telegram.org/bot' +
    props.getProperty('TELEGRAM_TOKEN') + '/getUpdates').getContentText());
  var u = (res.result || []).pop();
  if (!u) throw new Error('Chưa thấy tin nhắn nào. Hãy nhắn cho bot rồi chạy lại.');
  var chat = (u.message || u.channel_post).chat;
  props.setProperty('TELEGRAM_CHAT_ID', String(chat.id));
  guiTelegram('✅ Đã kết nối bot với Google Sheet.');
}
