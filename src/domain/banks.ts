/** Ngân hàng hỗ trợ chuyển khoản VietQR (mã BIN NAPAS). Nguồn: danh sách công khai của VietQR (api.vietqr.io/v2/banks), lấy 2026-11-23. */
export interface Bank {
  code: string;
  name: string;
  bin: string;
}

export const BANKS: Bank[] = [
  { code: 'VCB', name: 'Vietcombank', bin: '970436' },
  { code: 'ICB', name: 'VietinBank', bin: '970415' },
  { code: 'BIDV', name: 'BIDV', bin: '970418' },
  { code: 'VBA', name: 'Agribank', bin: '970405' },
  { code: 'TCB', name: 'Techcombank', bin: '970407' },
  { code: 'MB', name: 'MBBank', bin: '970422' },
  { code: 'ACB', name: 'ACB', bin: '970416' },
  { code: 'VPB', name: 'VPBank', bin: '970432' },
  { code: 'TPB', name: 'TPBank', bin: '970423' },
  { code: 'STB', name: 'Sacombank', bin: '970403' },
  { code: 'HDB', name: 'HDBank', bin: '970437' },
  { code: 'VIB', name: 'VIB', bin: '970441' },
  { code: 'SHB', name: 'SHB', bin: '970443' },
  { code: 'OCB', name: 'OCB', bin: '970448' },
  { code: 'MSB', name: 'MSB', bin: '970426' },
  { code: 'EIB', name: 'Eximbank', bin: '970431' },
  { code: 'SCB', name: 'SCB', bin: '970429' },
  { code: 'LPB', name: 'LPBank', bin: '970449' },
  { code: 'SEAB', name: 'SeABank', bin: '970440' },
  { code: 'ABB', name: 'ABBANK', bin: '970425' },
  { code: 'BAB', name: 'BacABank', bin: '970409' },
  { code: 'BVB', name: 'BaoVietBank', bin: '970438' },
  { code: 'CAKE', name: 'CAKE', bin: '546034' },
  { code: 'CBB', name: 'CBBank', bin: '970444' },
  { code: 'CIMB', name: 'CIMB', bin: '422589' },
  { code: 'COOPBANK', name: 'COOPBANK', bin: '970446' },
  { code: 'IVB', name: 'IndovinaBank', bin: '970434' },
  { code: 'KBank', name: 'KBank', bin: '668888' },
  { code: 'KLB', name: 'KienLongBank', bin: '970452' },
  { code: 'KBHCM', name: 'KookminHCM', bin: '970463' },
  { code: 'KBHN', name: 'KookminHN', bin: '970462' },
  { code: 'MBV', name: 'MBV', bin: '970414' },
  { code: 'NAB', name: 'NamABank', bin: '970428' },
  { code: 'NCB', name: 'NCB', bin: '970419' },
  { code: 'PGB', name: 'PGBank', bin: '970430' },
  { code: 'PVCB', name: 'PVcomBank', bin: '970412' },
  { code: 'SGICB', name: 'SaigonBank', bin: '970400' },
  { code: 'SHBVN', name: 'ShinhanBank', bin: '970424' },
  { code: 'TIMO', name: 'Timo', bin: '963388' },
  { code: 'Ubank', name: 'Ubank', bin: '546035' },
  { code: 'VAB', name: 'VietABank', bin: '970427' },
  { code: 'VIETBANK', name: 'VietBank', bin: '970433' },
  { code: 'VCCB', name: 'VietCapitalBank', bin: '970454' },
  { code: 'WVN', name: 'Woori', bin: '970457' },
];

export function bankByBin(bin: string | null | undefined): Bank | undefined {
  return BANKS.find((b) => b.bin === bin);
}
