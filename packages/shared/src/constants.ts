/**
 * 前后端共用的枚举、分区字典与文案键。
 * 这里的值是接口契约的一部分：后端入库、前端展示都以此为准。
 */

export const LOCALES = ['zh-CN', 'zh-TW'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'zh-CN';

export const REGION_CODES = ['HK', 'MO', 'GD'] as const;
export type RegionCode = (typeof REGION_CODES)[number];

export interface RegionMeta {
  code: RegionCode;
  nameZhCn: string;
  nameZhTw: string;
  nameEn: string;
}

export const REGIONS: RegionMeta[] = [
  { code: 'HK', nameZhCn: '香港', nameZhTw: '香港', nameEn: 'Hong Kong' },
  { code: 'MO', nameZhCn: '澳门', nameZhTw: '澳門', nameEn: 'Macau' },
  { code: 'GD', nameZhCn: '广东', nameZhTw: '廣東', nameEn: 'Guangdong' },
];

export const TOPIC_CODES = ['AIRCRAFT', 'PRINCIPLES', 'SPACE', 'CAREER', 'OTHER'] as const;
export type TopicCode = (typeof TOPIC_CODES)[number];

export interface TopicMeta {
  code: TopicCode;
  nameZhCn: string;
  nameZhTw: string;
}

export const TOPICS: TopicMeta[] = [
  { code: 'AIRCRAFT', nameZhCn: '飞机与结构', nameZhTw: '飛機與結構' },
  { code: 'PRINCIPLES', nameZhCn: '飞行原理', nameZhTw: '飛行原理' },
  { code: 'SPACE', nameZhCn: '航天与太空', nameZhTw: '航天與太空' },
  { code: 'CAREER', nameZhCn: '升学与职业', nameZhTw: '升學與職業' },
  { code: 'OTHER', nameZhCn: '其他', nameZhTw: '其他' },
];

export const QUESTION_STATUSES = ['PENDING', 'PUBLISHED', 'ANSWERED', 'REJECTED', 'CLOSED'] as const;
export type QuestionStatus = (typeof QUESTION_STATUSES)[number];

/** 公开可见的问题状态：只有这两种会出现在问答广场、地图与公开统计里。 */
export const PUBLIC_QUESTION_STATUSES: QuestionStatus[] = ['PUBLISHED', 'ANSWERED'];

export const QUESTION_STATUS_LABELS: Record<QuestionStatus, { zhCn: string; zhTw: string }> = {
  PENDING: { zhCn: '待审核', zhTw: '待審核' },
  PUBLISHED: { zhCn: '待解答', zhTw: '待解答' },
  ANSWERED: { zhCn: '已回答', zhTw: '已回答' },
  REJECTED: { zhCn: '已驳回', zhTw: '已駁回' },
  CLOSED: { zhCn: '已关闭', zhTw: '已關閉' },
};

export const TRUST_LEVELS = ['NEW', 'VERIFIED', 'TRUSTED'] as const;
export type TrustLevel = (typeof TRUST_LEVELS)[number];

/** 每日提问配额：NEW 1 题、VERIFIED 3 题、TRUSTED 5 题。 */
export const TRUST_LEVEL_QUOTA: Record<TrustLevel, number> = {
  NEW: 1,
  VERIFIED: 3,
  TRUSTED: 5,
};

export const USER_STATUSES = ['ACTIVE', 'MUTED', 'BANNED', 'DELETED'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const ADMIN_ROLES = ['SUPERADMIN', 'EDITOR'] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export const REJECT_REASON_PRESETS = [
  'IRRELEVANT',
  'PRIVACY',
  'ABUSIVE',
  'DUPLICATE',
  'UNCLEAR',
  'OTHER',
] as const;
export type RejectReasonPreset = (typeof REJECT_REASON_PRESETS)[number];

/** 驳回原因预设对应的文案键，前端按语言渲染。 */
export const REJECT_REASON_LABELS: Record<RejectReasonPreset, { zhCn: string; zhTw: string }> = {
  IRRELEVANT: { zhCn: '与航空航天无关', zhTw: '與航空航天無關' },
  PRIVACY: { zhCn: '含个人隐私信息', zhTw: '含個人私隱資訊' },
  ABUSIVE: { zhCn: '含不当或攻击性内容', zhTw: '含不當或攻擊性內容' },
  DUPLICATE: { zhCn: '重复提问', zhTw: '重複提問' },
  UNCLEAR: { zhCn: '表述不清，无法回答', zhTw: '表述不清，無法回答' },
  OTHER: { zhCn: '其他', zhTw: '其他' },
};

export const ERROR_CODES = [
  'VALIDATION_ERROR',
  'UNAUTHORIZED',
  'INVALID_CREDENTIALS',
  'FORBIDDEN',
  'NOT_FOUND',
  'RATE_LIMITED',
  'CAPTCHA_FAILED',
  'ACCOUNT_LOCKED',
  'QUOTA_EXCEEDED',
  'CONTENT_REJECTED',
  'INTERNAL_ERROR',
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export interface DistrictMeta {
  code: string;
  region: RegionCode;
  nameZhCn: string;
  nameZhTw: string;
  nameEn: string;
  sortOrder: number;
  /** 「其他/不确定」不在地图上着色，只计入地区总数与列表。 */
  onMap: boolean;
  /** 是否属于粤港澳大湾区内地九市（仅广东分区可能为 true）。 */
  gba?: boolean;
}

/** 香港 18 区 + 澳门 7 堂区与路氹填海区 + 广东 21 个地级市，外加三地的「其他/不确定」。 */
export const DISTRICTS: DistrictMeta[] = [
  { code: 'HK-CW', region: 'HK', nameZhCn: '中西区', nameZhTw: '中西區', nameEn: 'Central & Western', sortOrder: 1, onMap: true },
  { code: 'HK-WC', region: 'HK', nameZhCn: '湾仔区', nameZhTw: '灣仔區', nameEn: 'Wan Chai', sortOrder: 2, onMap: true },
  { code: 'HK-EA', region: 'HK', nameZhCn: '东区', nameZhTw: '東區', nameEn: 'Eastern', sortOrder: 3, onMap: true },
  { code: 'HK-SO', region: 'HK', nameZhCn: '南区', nameZhTw: '南區', nameEn: 'Southern', sortOrder: 4, onMap: true },
  { code: 'HK-YTM', region: 'HK', nameZhCn: '油尖旺区', nameZhTw: '油尖旺區', nameEn: 'Yau Tsim Mong', sortOrder: 5, onMap: true },
  { code: 'HK-SSP', region: 'HK', nameZhCn: '深水埗区', nameZhTw: '深水埗區', nameEn: 'Sham Shui Po', sortOrder: 6, onMap: true },
  { code: 'HK-KC', region: 'HK', nameZhCn: '九龙城区', nameZhTw: '九龍城區', nameEn: 'Kowloon City', sortOrder: 7, onMap: true },
  { code: 'HK-WTS', region: 'HK', nameZhCn: '黄大仙区', nameZhTw: '黃大仙區', nameEn: 'Wong Tai Sin', sortOrder: 8, onMap: true },
  { code: 'HK-KT', region: 'HK', nameZhCn: '观塘区', nameZhTw: '觀塘區', nameEn: 'Kwun Tong', sortOrder: 9, onMap: true },
  { code: 'HK-KI', region: 'HK', nameZhCn: '葵青区', nameZhTw: '葵青區', nameEn: 'Kwai Tsing', sortOrder: 10, onMap: true },
  { code: 'HK-TW', region: 'HK', nameZhCn: '荃湾区', nameZhTw: '荃灣區', nameEn: 'Tsuen Wan', sortOrder: 11, onMap: true },
  { code: 'HK-TM', region: 'HK', nameZhCn: '屯门区', nameZhTw: '屯門區', nameEn: 'Tuen Mun', sortOrder: 12, onMap: true },
  { code: 'HK-YL', region: 'HK', nameZhCn: '元朗区', nameZhTw: '元朗區', nameEn: 'Yuen Long', sortOrder: 13, onMap: true },
  { code: 'HK-NO', region: 'HK', nameZhCn: '北区', nameZhTw: '北區', nameEn: 'North', sortOrder: 14, onMap: true },
  { code: 'HK-TP', region: 'HK', nameZhCn: '大埔区', nameZhTw: '大埔區', nameEn: 'Tai Po', sortOrder: 15, onMap: true },
  { code: 'HK-ST', region: 'HK', nameZhCn: '沙田区', nameZhTw: '沙田區', nameEn: 'Sha Tin', sortOrder: 16, onMap: true },
  { code: 'HK-SK', region: 'HK', nameZhCn: '西贡区', nameZhTw: '西貢區', nameEn: 'Sai Kung', sortOrder: 17, onMap: true },
  { code: 'HK-IS', region: 'HK', nameZhCn: '离岛区', nameZhTw: '離島區', nameEn: 'Islands', sortOrder: 18, onMap: true },
  { code: 'HK-OT', region: 'HK', nameZhCn: '其他/不确定', nameZhTw: '其他/不確定', nameEn: 'Other', sortOrder: 19, onMap: false },
  { code: 'MO-FAT', region: 'MO', nameZhCn: '花地玛堂区', nameZhTw: '花地瑪堂區', nameEn: 'Nossa Senhora de Fátima', sortOrder: 1, onMap: true },
  { code: 'MO-SAN', region: 'MO', nameZhCn: '花王堂区', nameZhTw: '花王堂區', nameEn: 'Santo António', sortOrder: 2, onMap: true },
  { code: 'MO-LAZ', region: 'MO', nameZhCn: '望德堂区', nameZhTw: '望德堂區', nameEn: 'São Lázaro', sortOrder: 3, onMap: true },
  { code: 'MO-SE', region: 'MO', nameZhCn: '大堂区', nameZhTw: '大堂區', nameEn: 'Sé', sortOrder: 4, onMap: true },
  { code: 'MO-SAO', region: 'MO', nameZhCn: '风顺堂区', nameZhTw: '風順堂區', nameEn: 'São Lourenço', sortOrder: 5, onMap: true },
  { code: 'MO-CAR', region: 'MO', nameZhCn: '嘉模堂区（氹仔）', nameZhTw: '嘉模堂區（氹仔）', nameEn: 'Nossa Senhora do Carmo (Taipa)', sortOrder: 6, onMap: true },
  { code: 'MO-SFR', region: 'MO', nameZhCn: '圣方济各堂区（路环）', nameZhTw: '聖方濟各堂區（路環）', nameEn: 'São Francisco (Coloane)', sortOrder: 7, onMap: true },
  { code: 'MO-COT', region: 'MO', nameZhCn: '路氹填海区', nameZhTw: '路氹填海區', nameEn: 'Cotai', sortOrder: 8, onMap: true },
  { code: 'MO-OT', region: 'MO', nameZhCn: '其他/不确定', nameZhTw: '其他/不確定', nameEn: 'Other', sortOrder: 9, onMap: false },
  /* 广东省 21 个地级市；前 9 个为粤港澳大湾区内地城市（gba: true）。 */
  { code: 'GD-GZ', region: 'GD', nameZhCn: '广州市', nameZhTw: '廣州市', nameEn: 'Guangzhou', sortOrder: 1, onMap: true, gba: true },
  { code: 'GD-SZ', region: 'GD', nameZhCn: '深圳市', nameZhTw: '深圳市', nameEn: 'Shenzhen', sortOrder: 2, onMap: true, gba: true },
  { code: 'GD-ZH', region: 'GD', nameZhCn: '珠海市', nameZhTw: '珠海市', nameEn: 'Zhuhai', sortOrder: 3, onMap: true, gba: true },
  { code: 'GD-FS', region: 'GD', nameZhCn: '佛山市', nameZhTw: '佛山市', nameEn: 'Foshan', sortOrder: 4, onMap: true, gba: true },
  { code: 'GD-HZ', region: 'GD', nameZhCn: '惠州市', nameZhTw: '惠州市', nameEn: 'Huizhou', sortOrder: 5, onMap: true, gba: true },
  { code: 'GD-DG', region: 'GD', nameZhCn: '东莞市', nameZhTw: '東莞市', nameEn: 'Dongguan', sortOrder: 6, onMap: true, gba: true },
  { code: 'GD-ZS', region: 'GD', nameZhCn: '中山市', nameZhTw: '中山市', nameEn: 'Zhongshan', sortOrder: 7, onMap: true, gba: true },
  { code: 'GD-JM', region: 'GD', nameZhCn: '江门市', nameZhTw: '江門市', nameEn: 'Jiangmen', sortOrder: 8, onMap: true, gba: true },
  { code: 'GD-ZQ', region: 'GD', nameZhCn: '肇庆市', nameZhTw: '肇慶市', nameEn: 'Zhaoqing', sortOrder: 9, onMap: true, gba: true },
  { code: 'GD-SG', region: 'GD', nameZhCn: '韶关市', nameZhTw: '韶關市', nameEn: 'Shaoguan', sortOrder: 10, onMap: true },
  { code: 'GD-ST', region: 'GD', nameZhCn: '汕头市', nameZhTw: '汕頭市', nameEn: 'Shantou', sortOrder: 11, onMap: true },
  { code: 'GD-ZJ', region: 'GD', nameZhCn: '湛江市', nameZhTw: '湛江市', nameEn: 'Zhanjiang', sortOrder: 12, onMap: true },
  { code: 'GD-MM', region: 'GD', nameZhCn: '茂名市', nameZhTw: '茂名市', nameEn: 'Maoming', sortOrder: 13, onMap: true },
  { code: 'GD-MZ', region: 'GD', nameZhCn: '梅州市', nameZhTw: '梅州市', nameEn: 'Meizhou', sortOrder: 14, onMap: true },
  { code: 'GD-SW', region: 'GD', nameZhCn: '汕尾市', nameZhTw: '汕尾市', nameEn: 'Shanwei', sortOrder: 15, onMap: true },
  { code: 'GD-HY', region: 'GD', nameZhCn: '河源市', nameZhTw: '河源市', nameEn: 'Heyuan', sortOrder: 16, onMap: true },
  { code: 'GD-YJ', region: 'GD', nameZhCn: '阳江市', nameZhTw: '陽江市', nameEn: 'Yangjiang', sortOrder: 17, onMap: true },
  { code: 'GD-QY', region: 'GD', nameZhCn: '清远市', nameZhTw: '清遠市', nameEn: 'Qingyuan', sortOrder: 18, onMap: true },
  { code: 'GD-CZ', region: 'GD', nameZhCn: '潮州市', nameZhTw: '潮州市', nameEn: 'Chaozhou', sortOrder: 19, onMap: true },
  { code: 'GD-JY', region: 'GD', nameZhCn: '揭阳市', nameZhTw: '揭陽市', nameEn: 'Jieyang', sortOrder: 20, onMap: true },
  { code: 'GD-YF', region: 'GD', nameZhCn: '云浮市', nameZhTw: '雲浮市', nameEn: 'Yunfu', sortOrder: 21, onMap: true },
  { code: 'GD-OT', region: 'GD', nameZhCn: '其他/不确定', nameZhTw: '其他/不確定', nameEn: 'Other', sortOrder: 22, onMap: false },
];

/** 粤港澳大湾区内地九市（广东分区中 gba 为 true 的城市）。 */
export const GBA_DISTRICT_CODES: string[] = DISTRICTS.filter((d) => d.gba).map((d) => d.code);

export function isGbaDistrict(code: string): boolean {
  return Boolean(DISTRICT_BY_CODE[code]?.gba);
}

export const DISTRICT_BY_CODE: Record<string, DistrictMeta> = Object.fromEntries(
  DISTRICTS.map((d) => [d.code, d]),
);

export function districtsOfRegion(region: RegionCode): DistrictMeta[] {
  return DISTRICTS.filter((d) => d.region === region);
}

/** 站点设置默认值；后台可改，公开站 bootstrap 直接消费。 */
export const SETTING_DEFAULTS = {
  siteName: '云桥平台',
  askEnabled: true,
  maintenanceMode: false,
  maintenanceMessage: '',
  contactEmail: '',
  answerSlaHours: 48,
  heroTitleZhCn: '港澳中学生的航空航天问答平台',
  heroTitleZhTw: '港澳中學生的航空航天問答平台',
} as const;

export type SettingKey = keyof typeof SETTING_DEFAULTS;

export const SETTING_KEYS = Object.keys(SETTING_DEFAULTS) as SettingKey[];

/** 提问提交的最短耗时（毫秒）：低于此值视为脚本提交。 */
export const MIN_SUBMIT_ELAPSED_MS = 3000;

/** 同一账号 30 秒内提交完全相同的内容视为重复提交。 */
export const DUPLICATE_WINDOW_MS = 30_000;

/* ------------------------------ 知识中心 ------------------------------ */

export const ARTICLE_CATEGORIES = ['SPACE', 'AVIATION', 'CAREER', 'BAY_AREA'] as const;
export type ArticleCategory = (typeof ARTICLE_CATEGORIES)[number];

export const ARTICLE_CATEGORY_LABELS: Record<ArticleCategory, { zhCn: string; zhTw: string }> = {
  SPACE: { zhCn: '航天与太空', zhTw: '航天與太空' },
  AVIATION: { zhCn: '航空时光机', zhTw: '航空時光機' },
  CAREER: { zhCn: '升学与职业', zhTw: '升學與職業' },
  BAY_AREA: { zhCn: '湾区航空', zhTw: '灣區航空' },
};

export const ARTICLE_STATUSES = ['DRAFT', 'PUBLISHED'] as const;
export type ArticleStatus = (typeof ARTICLE_STATUSES)[number];

/** 文章话题映射：详情页“相关问答”按此话题取 3 条。 */
export const ARTICLE_CATEGORY_TOPIC: Record<ArticleCategory, TopicCode> = {
  SPACE: 'SPACE',
  AVIATION: 'AIRCRAFT',
  CAREER: 'CAREER',
  BAY_AREA: 'OTHER',
};
