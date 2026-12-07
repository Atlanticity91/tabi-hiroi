import type { Lang } from '@/domain/types';

/** 47 Japanese prefectures with JIS codes and names in en/fr/ja. */
export interface Prefecture {
  code: string; // JIS '01'..'47'
  names: { en: string; fr: string; ja: string };
}

export const PREFECTURES: Prefecture[] = [
  { code: '01', names: { en: 'Hokkaido', fr: 'Hokkaido', ja: '北海道' } },
  { code: '02', names: { en: 'Aomori', fr: 'Aomori', ja: '青森県' } },
  { code: '03', names: { en: 'Iwate', fr: 'Iwate', ja: '岩手県' } },
  { code: '04', names: { en: 'Miyagi', fr: 'Miyagi', ja: '宮城県' } },
  { code: '05', names: { en: 'Akita', fr: 'Akita', ja: '秋田県' } },
  { code: '06', names: { en: 'Yamagata', fr: 'Yamagata', ja: '山形県' } },
  { code: '07', names: { en: 'Fukushima', fr: 'Fukushima', ja: '福島県' } },
  { code: '08', names: { en: 'Ibaraki', fr: 'Ibaraki', ja: '茨城県' } },
  { code: '09', names: { en: 'Tochigi', fr: 'Tochigi', ja: '栃木県' } },
  { code: '10', names: { en: 'Gunma', fr: 'Gunma', ja: '群馬県' } },
  { code: '11', names: { en: 'Saitama', fr: 'Saitama', ja: '埼玉県' } },
  { code: '12', names: { en: 'Chiba', fr: 'Chiba', ja: '千葉県' } },
  { code: '13', names: { en: 'Tokyo', fr: 'Tokyo', ja: '東京都' } },
  { code: '14', names: { en: 'Kanagawa', fr: 'Kanagawa', ja: '神奈川県' } },
  { code: '15', names: { en: 'Niigata', fr: 'Niigata', ja: '新潟県' } },
  { code: '16', names: { en: 'Toyama', fr: 'Toyama', ja: '富山県' } },
  { code: '17', names: { en: 'Ishikawa', fr: 'Ishikawa', ja: '石川県' } },
  { code: '18', names: { en: 'Fukui', fr: 'Fukui', ja: '福井県' } },
  { code: '19', names: { en: 'Yamanashi', fr: 'Yamanashi', ja: '山梨県' } },
  { code: '20', names: { en: 'Nagano', fr: 'Nagano', ja: '長野県' } },
  { code: '21', names: { en: 'Gifu', fr: 'Gifu', ja: '岐阜県' } },
  { code: '22', names: { en: 'Shizuoka', fr: 'Shizuoka', ja: '静岡県' } },
  { code: '23', names: { en: 'Aichi', fr: 'Aichi', ja: '愛知県' } },
  { code: '24', names: { en: 'Mie', fr: 'Mie', ja: '三重県' } },
  { code: '25', names: { en: 'Shiga', fr: 'Shiga', ja: '滋賀県' } },
  { code: '26', names: { en: 'Kyoto', fr: 'Kyoto', ja: '京都府' } },
  { code: '27', names: { en: 'Osaka', fr: 'Osaka', ja: '大阪府' } },
  { code: '28', names: { en: 'Hyogo', fr: 'Hyogo', ja: '兵庫県' } },
  { code: '29', names: { en: 'Nara', fr: 'Nara', ja: '奈良県' } },
  { code: '30', names: { en: 'Wakayama', fr: 'Wakayama', ja: '和歌山県' } },
  { code: '31', names: { en: 'Tottori', fr: 'Tottori', ja: '鳥取県' } },
  { code: '32', names: { en: 'Shimane', fr: 'Shimane', ja: '島根県' } },
  { code: '33', names: { en: 'Okayama', fr: 'Okayama', ja: '岡山県' } },
  { code: '34', names: { en: 'Hiroshima', fr: 'Hiroshima', ja: '広島県' } },
  { code: '35', names: { en: 'Yamaguchi', fr: 'Yamaguchi', ja: '山口県' } },
  { code: '36', names: { en: 'Tokushima', fr: 'Tokushima', ja: '徳島県' } },
  { code: '37', names: { en: 'Kagawa', fr: 'Kagawa', ja: '香川県' } },
  { code: '38', names: { en: 'Ehime', fr: 'Ehime', ja: '愛媛県' } },
  { code: '39', names: { en: 'Kochi', fr: 'Kochi', ja: '高知県' } },
  { code: '40', names: { en: 'Fukuoka', fr: 'Fukuoka', ja: '福岡県' } },
  { code: '41', names: { en: 'Saga', fr: 'Saga', ja: '佐賀県' } },
  { code: '42', names: { en: 'Nagasaki', fr: 'Nagasaki', ja: '長崎県' } },
  { code: '43', names: { en: 'Kumamoto', fr: 'Kumamoto', ja: '熊本県' } },
  { code: '44', names: { en: 'Oita', fr: 'Oita', ja: '大分県' } },
  { code: '45', names: { en: 'Miyazaki', fr: 'Miyazaki', ja: '宮崎県' } },
  { code: '46', names: { en: 'Kagoshima', fr: 'Kagoshima', ja: '鹿児島県' } },
  { code: '47', names: { en: 'Okinawa', fr: 'Okinawa', ja: '沖縄県' } },
];

export function prefectureByCode(code: string): Prefecture | undefined {
  return PREFECTURES.find((p) => p.code === code);
}

export function prefectureNames(lang: Lang): { code: string; name: string }[] {
  return PREFECTURES.map((p) => {
    const name = (p.names as Record<string, string>)[lang] ?? p.names.en ?? p.names.ja;
    return { code: p.code, name };
  });
}
