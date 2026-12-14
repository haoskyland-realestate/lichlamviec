/**
 * Hào Sky Land – Theo dõi tin cho thuê căn hộ trên batdongsan.com.vn
 * Chạy trong Google Apps Script gắn với 1 Google Sheet.
 * Sheet "Cau hinh": Dự án | Link tìm kiếm | Bật
 * Sheet "Tin thue": tin mới được nối thêm, chống trùng theo Mã tin.
 * Script Properties cần có: TELEGRAM_TOKEN, TELEGRAM_CHAT_ID.
 */

var SHEET_CAU_HINH = 'Cau hinh';
var SHEET_TIN = 'Tin thue';
var SO_TRANG = 2;          // số trang kết quả quét cho mỗi link
var TIN_TOI_DA_MOI_DU_AN = 10; // số tin liệt kê trong Telegram cho mỗi dự án
var COT_TIN = ['Ngày thấy', 'Dự án', 'Mã tin', 'Tiêu đề', 'Giá', 'Diện tích', 'Phòng ngủ',
  'Vị trí', 'Ngày đăng', 'Link', 'Trạng thái', 'Ghi chú'];
var TRANG_THAI = ['Mới', 'Đã xem', 'Đã liên hệ', 'Bỏ qua'];

/** Chạy 1 lần: tạo sheet, tiêu đề, dropdown trạng thái và lịch chạy 6 tiếng/lần. */
function setup() {
  var ss = SpreadsheetApp.getActive();
  var ch = ss.getSheetByName(SHEET_CAU_HINH) || ss.insertSheet(SHEET_CAU_HINH);
  if (ch.getLastRow() === 0) {
    ch.appendRow(['Dự án', 'Link tìm kiếm batdongsan.com.vn', 'Bật']);
    // batdongsan đang đặt tên mới: Sunshine City Sài Gòn = Sunshine Sky City; Diamond River = Noble Crystal Riverside
    ch.appendRow(['Sunshine City Sài Gòn (Q7)',
      'https://batdongsan.com.vn/cho-thue-can-ho-chung-cu-sunshine-sky-city', true]);
    ch.appendRow(['Sunshine Diamond River (Q7)',
      'https://batdongsan.com.vn/cho-thue-can-ho-chung-cu-noble-crystal-riverside-3340', true]);
    ch.getRange('C2:C200').insertCheckboxes();
    ch.setFrozenRows(1);
  }
  var tin = ss.getSheetByName(SHEET_TIN) || ss.insertSheet(SHEET_TIN);
  if (tin.getLastRow() === 0) {
    tin.appendRow(COT_TIN);
    tin.setFrozenRows(1);
    tin.getRange('K2:K').setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(TRANG_THAI, true).build());
  }
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'quetTinMoi') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('quetTinMoi').timeBased().everyHours(6).create();
}

/** Hàm chính: quét mọi dự án đang bật, ghi tin mới vào Sheet, báo Telegram. */
function quetTinMoi() {
  var ss = SpreadsheetApp.getActive();
  var tin = ss.getSheetByName(SHEET_TIN);
  var cauHinh = ss.getSheetByName(SHEET_CAU_HINH).getDataRange().getValues().slice(1)
    .filter(function (r) { return r[0] && r[1] && r[2] === true; });

  var daCo = {};
  if (tin.getLastRow() > 1) {
    tin.getRange(2, 3, tin.getLastRow() - 1, 1).getValues()
      .forEach(function (r) { daCo[String(r[0])] = true; });
  }

  var bayGio = new Date();
  var hangMoi = [], baoCao = [], loi = [];
  cauHinh.forEach(function (r) {
    var duAn = String(r[0]), link = String(r[1]).trim();
    var moi = [];
    for (var p = 1; p <= SO_TRANG; p++) {
      var kq = taiTrang(linkTrang(link, p));
      if (kq.loi) { loi.push(duAn + ' (trang ' + p + '): ' + kq.loi); break; }
      var ds = tachTin(kq.html);
      if (!ds.length) { if (p === 1) loi.push(duAn + ': không đọc được tin nào (web đổi giao diện hoặc chặn bot)'); break; }
      ds.forEach(function (t) {
        if (daCo[t.id]) return;
        daCo[t.id] = true;
        moi.push(t);
        hangMoi.push([bayGio, duAn, t.id, t.tieuDe, t.gia, t.dienTich, t.phongNgu,
          t.viTri, t.ngayDang, t.link, 'Mới', '']);
      });
      Utilities.sleep(1500); // tránh gửi request dồn dập
    }
    if (moi.length) baoCao.push({ duAn: duAn, tin: moi });
  });

  if (hangMoi.length) {
    tin.getRange(tin.getLastRow() + 1, 1, hangMoi.length, COT_TIN.length).setValues(hangMoi);
  }
  guiTelegram(soanTinNhan(baoCao, loi, ss.getUrl()));
}

function linkTrang(link, p) {
  if (p === 1) return link;
  var parts = link.split('?');
  return parts[0].replace(/\/$/, '') + '/p' + p + (parts[1] ? '?' + parts[1] : '');
}

function taiTrang(url) {
  try {
    var res = UrlFetchApp.fetch(url, {
      muteHttpExceptions: true,
      followRedirects: true,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
        'Accept-Language': 'vi-VN,vi;q=0.9'
      }
    });
    var code = res.getResponseCode();
    if (code !== 200) return { loi: 'HTTP ' + code + (code === 403 ? ' – bị chặn' : '') };
    return { html: res.getContentText('UTF-8') };
  } catch (e) {
    return { loi: e.message };
  }
}

/** Tách danh sách tin từ HTML trang kết quả. Hàm thuần để test được ngoài Apps Script. */
function tachTin(html) {
  var re = /data-product-id="(\d+)"/g, m, moc = [], thay = {};
  while ((m = re.exec(html))) {
    if (thay[m[1]]) continue;
    thay[m[1]] = true;
    moc.push({ id: m[1], viTri: m.index });
  }
  // lùi về đầu thẻ card chứa mã tin để không mất phần trước nó
  return moc.map(function (x, i) {
    var dau = html.lastIndexOf('js__card ', x.viTri);
    var cuoi = i + 1 < moc.length ? html.lastIndexOf('js__card ', moc[i + 1].viTri) : html.length;
    var c = html.slice(dau < 0 ? x.viTri : dau, cuoi > x.viTri ? cuoi : html.length);
    var href = lay(c, /href="([^"]*-pr\d+[^"]*)"/);
    return {
      id: x.id,
      tieuDe: lay(c, /js__card-title[^>]*>([\s\S]*?)<\/(?:span|h3)>/) || lay(c, /title="([^"]+)"/),
      gia: lay(c, /re__card-config-price[^>]*>([\s\S]*?)<\/span>/),
      dienTich: lay(c, /re__card-config-area[^>]*>([\s\S]*?)<\/span>/),
      phongNgu: lay(c, /re__card-config-bedroom[^>]*aria-label="([^"]+)"/),
      viTri: lay(c, /re__card-location[\s\S]*?<span[^>]*>([\s\S]*?)<\/span>/),
      ngayDang: lay(c, /published-at[^>]*aria-label="([^"]+)"/),
      link: href ? (href.indexOf('http') === 0 ? href : 'https://batdongsan.com.vn' + href) : ''
    };
  });
}

function lay(s, re) {
  var m = s.match(re);
  if (!m) return '';
  return m[1].replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ').trim();
}

function soanTinNhan(baoCao, loi, sheetUrl) {
  var tong = baoCao.reduce(function (s, b) { return s + b.tin.length; }, 0);
  var dong = [];
  if (!tong && !loi.length) return ''; // không có gì mới thì không làm phiền
  dong.push('<b>🏢 ' + tong + ' tin cho thuê mới</b>');
  baoCao.forEach(function (b) {
    dong.push('', '<b>' + esc(b.duAn) + '</b> – ' + b.tin.length + ' tin');
    b.tin.slice(0, TIN_TOI_DA_MOI_DU_AN).forEach(function (t) {
      dong.push('• ' + esc([t.gia, t.dienTich, t.phongNgu].filter(String).join(' · ')) +
        ' – <a href="' + esc(t.link) + '">' + esc(t.tieuDe.slice(0, 70)) + '</a>');
    });
    if (b.tin.length > TIN_TOI_DA_MOI_DU_AN) dong.push('… và ' + (b.tin.length - TIN_TOI_DA_MOI_DU_AN) + ' tin khác trong Sheet');
  });
  if (loi.length) dong.push('', '<b>⚠️ Lỗi</b>', esc(loi.join('\n')));
  dong.push('', '<a href="' + esc(sheetUrl) + '">Mở Google Sheet</a>');
  return dong.join('\n');
}

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function guiTelegram(text) {
  if (!text) return;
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
