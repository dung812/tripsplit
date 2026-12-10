import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { bankByBin, BANKS } from './banks';
import { reminderText } from './reminder';
import { buildVietQr, crc16, isValidAccount, transferMemo } from './vietqr';

describe('VietQR', () => {
  it('CRC16/CCITT-FALSE đúng vector chuẩn', () => {
    assert.equal(crc16('123456789'), '29B1');
  });

  it('chuỗi có số tiền đúng cấu trúc và CRC khớp', () => {
    const s = buildVietQr({ bin: '970436', account: '0123456789', amount: 123_000, memo: 'Hoàng - Đà Lạt' });
    assert.ok(s.startsWith('000201010212'));
    assert.ok(s.includes('0010A000000727'));
    assert.ok(s.includes('0006970436'));
    assert.ok(s.includes('01100123456789'));
    assert.ok(s.includes('0208QRIBFTTA'));
    assert.ok(s.includes('5303704'));
    assert.ok(s.includes('5406123000'));
    assert.ok(s.includes('5802VN'));
    assert.ok(s.includes('62160812HOANG DA LAT'));
    assert.equal(s.slice(-8, -4), '6304');
    assert.equal(s.slice(-4), crc16(s.slice(0, -4)));
  });

  it('độ dài trường ngoài (38) khớp nội dung', () => {
    const s = buildVietQr({ bin: '970422', account: '123456789012', amount: 5000 });
    // 00 02 01 | 01 02 12 | 38 LL ...
    const i = s.indexOf('38', 12);
    assert.equal(i, 12);
    const len = Number(s.slice(14, 16));
    assert.equal(s.slice(16 + len, 16 + len + 4), '5303');
  });

  it('không có số tiền: dùng mã tĩnh 11 và không có trường 54', () => {
    const s = buildVietQr({ bin: '970436', account: '0123456789' });
    assert.ok(s.startsWith('000201010211'));
    assert.ok(s.includes('53037045802VN')); // sau 704 là thẳng 58 (không có số tiền)
  });

  it('từ chối đầu vào sai', () => {
    assert.throws(() => buildVietQr({ bin: '12', account: '0123456789' }));
    assert.throws(() => buildVietQr({ bin: '970436', account: 'abc' }));
    assert.throws(() => buildVietQr({ bin: '970436', account: '0123456789', amount: 1.5 }));
  });

  it('nội dung chuyển khoản không dấu, tối đa 25 ký tự', () => {
    assert.equal(transferMemo('Đức chia tiền'), 'DUC CHIA TIEN');
    assert.ok(transferMemo('Một chuyến đi rất dài tới Đà Lạt cùng nhóm bạn').length <= 25);
    assert.equal(transferMemo('a/b*c'), 'A B C');
  });

  it('tin nhắn nhắc nợ: đóng thêm có tài khoản, hoàn tiền không có QR', () => {
    const bank = { name: 'Vietcombank', account: '0123456789', holder: 'NGUYEN VAN A' };
    const c = reminderText({ kind: 'collect', name: 'Hoàng', tripName: 'Đà Lạt', amount: 123_000, bank });
    assert.ok(c.includes('đóng thêm 123.000 ₫'));
    assert.ok(c.includes('Vietcombank · 0123456789 · NGUYEN VAN A'));
    assert.ok(c.includes('Nội dung: HOANG DA LAT'));
    assert.ok(c.includes('Chia tiền nhóm'));
    const noBank = reminderText({ kind: 'collect', name: 'Hoàng', tripName: 'Đà Lạt', amount: 5000 });
    assert.ok(!noBank.includes('Chuyển khoản'));
    const r = reminderText({ kind: 'refund', name: 'Đức', tripName: 'Đà Lạt', amount: 1_551_500, bank });
    assert.ok(r.includes('hoàn lại cho bạn 1.551.500 ₫'));
    assert.ok(!r.includes('0123456789'));
  });

  it('số tài khoản 6 đến 19 chữ số', () => {
    assert.ok(isValidAccount('123456'));
    assert.ok(!isValidAccount('12345'));
    assert.ok(!isValidAccount('12 34 56'));
  });

  it('danh sách ngân hàng: BIN 6 số, không trùng', () => {
    assert.ok(BANKS.length > 20);
    assert.equal(new Set(BANKS.map((b) => b.bin)).size, BANKS.length);
    for (const b of BANKS) assert.match(b.bin, /^\d{6}$/);
    assert.equal(bankByBin('970436')?.name, 'Vietcombank');
  });
});
