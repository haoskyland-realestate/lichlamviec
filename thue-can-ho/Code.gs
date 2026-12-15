/**
 * Hào Sky Land – Lưu tin cho thuê từ batdongsan.com.vn bằng bookmarklet → Google Sheet → Telegram.
 * Hào mở trang kết quả trên trình duyệt như bình thường, bấm bookmarklet: tin trên trang được gửi về đây,
 * lọc trùng theo Mã tin, ghi vào sheet "Tin thue", tin mới được nhắn Telegram.
 * Bấm nút ở trang chi tiết 1 tin: copy nội dung vào bộ nhớ tạm, lưu ảnh + nội dung vào Google Drive.
 * Script Properties: TELEGRAM_TOKEN (bắt buộc), TELEGRAM_CHAT_ID (hàm layChatId tự điền).
 * shortcut: ai có link web app đều gửi được dữ liệu vào Sheet; giữ kín link, nếu lộ thì Deploy bản mới.
 */

var SHEET_TIN = 'Tin thue';
var COT_TIN = ['Ngày thấy', 'Dự án', 'Mã tin', 'Tiêu đề', 'Giá', 'Diện tích', 'Phòng ngủ',
  'Vị trí', 'Ngày đăng', 'Link', 'Trạng thái', 'Ghi chú', 'Thư mục ảnh'];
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
    '<p>Trang danh sách tin → lưu các tin vào Sheet. Trang chi tiết 1 tin → copy nội dung + lưu ảnh vào Drive.</p></div>';
  return HtmlService.createHtmlOutput(html).setTitle('Cài nút Lưu tin BĐS');
}

/** Nhận tin từ bookmarklet: fetch gửi JSON thô, hoặc form dự phòng gửi trường "data". */
function doPost(e) {
  var tuForm = e.parameter && e.parameter.data;
  var kq;
  try {
    var d = JSON.parse(tuForm || e.postData.contents);
    kq = d && d.loai === 'chiTiet' ? luuChiTiet(d) : nhanTin(d);
  } catch (err) {
    kq = { loi: String(err.message || err) };
  }
  if (tuForm) {
    return HtmlService.createHtmlOutput('<h3 style="font-family:sans-serif">' +
      esc(kq.loi ? 'Lỗi: ' + kq.loi : kq.thongBao) +
      (kq.thuMuc ? '</h3><p style="font-family:sans-serif"><a href="' + esc(kq.thuMuc) + '">Mở thư mục ảnh</a>' : '') +
      '</p><p style="font-family:sans-serif">Có thể đóng tab này.</p>');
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
        return [bayGio, tinVao.duAn, t.id, t.tieuDe, t.gia, t.dienTich, t.phongNgu, t.viTri, t.ngayDang, t.link, 'Mới', '', ''];
      }));
    }
  } finally {
    lock.releaseLock();
  }
  if (moi.length) guiTelegram(soanTinNhan(tinVao.duAn, moi, SpreadsheetApp.getActive().getUrl()));
  return { tong: tinVao.tin.length, moi: moi.length,
    thongBao: 'Đã lưu ' + moi.length + ' tin mới / ' + tinVao.tin.length + ' tin trên trang.' };
}

/** Trang chi tiết: tải ảnh + lưu nội dung vào Drive (mỗi tin 1 thư mục), ghi link thư mục vào Sheet. */
function luuChiTiet(data) {
  var t = chuanHoaChiTiet(data);
  var goc = thuMucGoc_();
  var ten = t.id + ' – ' + t.tieuDe.slice(0, 60).replace(/[\/]/g, '-');
  var cu = goc.getFoldersByName(ten);
  if (cu.hasNext()) {
    var url0 = cu.next().getUrl();
    return { thuMuc: url0, thongBao: 'Đã copy nội dung. Tin này đã lưu vào Drive từ trước.' };
  }
  var thuMuc = goc.createFolder(ten);
  var ok = 0;
  if (t.anh.length) {
    UrlFetchApp.fetchAll(t.anh.map(function (u) {
      return { url: u, muteHttpExceptions: true, headers: { Referer: 'https://batdongsan.com.vn/' } };
    })).forEach(function (r, i) {
      var blob = r.getBlob(), loai = String(blob.getContentType() || '');
      if (r.getResponseCode() !== 200 || loai.indexOf('image/') !== 0) return;
      thuMuc.createFile(blob.setName('anh-' + ('0' + (i + 1)).slice(-2) + '.' + (loai.split('/')[1] || 'jpg')));
      ok++;
    });
  }
  thuMuc.createFile('noi-dung.txt', t.noiDung, MimeType.PLAIN_TEXT);
  ghiThuMucVaoSheet_(t, thuMuc.getUrl());
  guiTelegram('📥 <b>' + esc(t.tieuDe.slice(0, 90)) + '</b>\n' + esc([t.gia, t.dienTich].filter(String).join(' · ')) +
    '\nĐã lưu ' + ok + '/' + t.anh.length + ' ảnh + nội dung.\n<a href="' + esc(thuMuc.getUrl()) + '">Mở thư mục Drive</a> · <a href="' + esc(t.link) + '">Tin gốc</a>');
  return { anh: ok, tongAnh: t.anh.length, thuMuc: thuMuc.getUrl(),
    thongBao: 'Đã copy nội dung. Đã lưu ' + ok + '/' + t.anh.length + ' ảnh + nội dung vào Drive.' +
      (ok < t.anh.length ? ' Có ảnh tải lỗi – báo Claude.' : '') };
}

function thuMucGoc_() {
  var props = PropertiesService.getScriptProperties(), id = props.getProperty('THU_MUC_ANH');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { /* bị xóa → tạo lại */ } }
  var f = DriveApp.createFolder('Hào Sky Land – Ảnh tin thuê');
  props.setProperty('THU_MUC_ANH', f.getId());
  return f;
}

function ghiThuMucVaoSheet_(t, url) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sh = SpreadsheetApp.getActive().getSheetByName(SHEET_TIN);
    var ids = sh.getLastRow() > 1 ? sh.getRange(2, 3, sh.getLastRow() - 1, 1).getValues() : [];
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0]) === t.id) { sh.getRange(i + 2, 13).setValue(url); return; }
    }
    sh.appendRow([new Date(), t.duAn, t.id, t.tieuDe, t.gia, t.dienTich, '', '', '', t.link, 'Mới', '', url]);
  } finally {
    lock.releaseLock();
  }
}

/** Kiểm tra dữ liệu trang chi tiết: chỉ tải ảnh từ máy chủ của batdongsan, không tải link lạ. */
function chuanHoaChiTiet(d) {
  if (!d || !/^\d{4,12}$/.test(String(d.id))) throw new Error('Thiếu mã tin');
  var link = cat_(d.link, 500);
  return {
    id: String(d.id), tieuDe: cat_(d.tieuDe) || 'Tin ' + d.id, gia: cat_(d.gia, 60), dienTich: cat_(d.dienTich, 60),
    duAn: cat_(d.duAn, 150) || 'Không rõ dự án', noiDung: cat_(d.noiDung, 30000),
    link: /^https:\/\/batdongsan\.com\.vn\//.test(link) ? link : '',
    anh: (Array.isArray(d.anh) ? d.anh : []).map(String)
      .filter(function (u) { return /^https:\/\/([a-z0-9-]+\.)*batdongsan\.com\.vn\/[^\s]*$/i.test(u); }).slice(0, 40)
  };
}

function cat_(v, n) { return String(v == null ? '' : v).slice(0, n || 300); }

/** Kiểm tra dữ liệu từ trình duyệt (ranh giới tin cậy): chỉ nhận mã tin là số, cắt độ dài chuỗi. */
function chuanHoa(data) {
  if (!data || !Array.isArray(data.tin)) throw new Error('Dữ liệu không hợp lệ');
  var s = cat_;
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
  var gui = function (body, daCopy) {
    fetch(url, { method: 'POST', body: body }).then(function (r) { return r.json(); }).then(function (d) {
      alert(d.loi ? 'Lỗi: ' + d.loi : d.thongBao + (daCopy === false ? ' (Không copy được, hãy copy tay.)' : ''));
    }).catch(function () {
      // trang chặn fetch (CSP/CORS) → gửi bằng form sang tab mới
      var f = document.createElement('form'), i = document.createElement('input');
      f.method = 'POST'; f.action = url; f.target = '_blank';
      i.type = 'hidden'; i.name = 'data'; i.value = body;
      f.appendChild(i); document.body.appendChild(f); f.submit(); f.remove();
    });
  };
  var ct = location.pathname.match(/-pr(\d{4,12})\/?$/);
  if (ct) {
    var chu = function (sel) { var e = document.querySelector(sel); return e ? e.innerText.trim() : ''; };
    var tieuDe = chu('h1') || document.title;
    // mỗi mục thông số = các phần tử con (tên, giá trị, ghi chú); đọc theo phần tử để không phụ thuộc CSS
    var muc = [].map.call(document.querySelectorAll('[class*="short-info-item"], [class*="specs-content-item"]'), function (e) {
      var con = [].map.call(e.children.length ? e.children : [e], function (c) { return c.textContent.replace(/\s+/g, ' ').trim(); });
      return con.filter(String);
    }).filter(function (x) { return x.length; });
    var dong = muc.map(function (x) { return x.join(': '); });
    var tim = function (re) { var x = muc.filter(function (m) { return re.test(m[0]); })[0]; return x && x[1] ? x[1] : ''; };
    var anh = [], daCo = {};
    [].forEach.call(document.querySelectorAll('img'), function (img) {
      var u = img.getAttribute('data-src') || img.currentSrc || img.src || '';
      // bỏ ảnh của tin gợi ý (.js__card), avatar, logo
      if (img.closest('.js__card') || !/^https:\/\/file\d*\.batdongsan\.com\.vn\//.test(u) || /avatar|logo|icon/i.test(u)) return;
      var k = u.split('?')[0].split('/').pop();
      if (!daCo[k]) { daCo[k] = 1; anh.push(u); }
    });
    var link = location.origin + location.pathname;
    var noiDung = [tieuDe, '', dong.join('\n'), '', 'Mô tả:', chu('[class*="detail-content"]') || chu('[class*="description"]'), '', 'Link: ' + link].join('\n');
    var bc = document.querySelectorAll('[class*="breadcrumb"] a');
    var body = JSON.stringify({ loai: 'chiTiet', id: ct[1], link: link, tieuDe: tieuDe, gia: tim(/^(Mức giá|Giá)/i),
      dienTich: tim(/^Diện tích/i), duAn: bc.length ? bc[bc.length - 1].innerText.trim() : '', noiDung: noiDung, anh: anh });
    navigator.clipboard.writeText(noiDung).then(function () { gui(body, true); }, function () { gui(body, false); });
    return;
  }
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
  gui(body);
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
