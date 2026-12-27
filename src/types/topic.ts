export interface SkillTag {
  id: string;
  name: string;
  slug: string;
}

export interface OrganizationSummary {
  id: string;
  name: string;
  slug: string;
  dateStart?: string;
  dateEnd?: string | null;
  jobTitle?: string;
  link?: string;
}

export interface OrganizationDetail extends OrganizationSummary {
  bodyHtml: string;
  relatedWorks: TopicItem[];
}

export interface TitleSegment {
  text: string;
  href?: string | null;
}

export type TopicIcon =
  | { type: 'emoji'; value: string }
  | { type: 'image'; url: string };

export type TopicType = 'Work' | 'Event';
export type PublishableTopicStatus = '公開中' | '更新予定';

/**
 * 公開案件（isPrivate: false）と非公開案件（isPrivate: true）で共通利用する正規化データ型。
 * 未認証時は isLocked === true となり、機密フィールド（実Title / stakeholder / link / 元画像）は一切含まれない。
 */
export interface TopicItem {
  id: string;
  type: TopicType;
  status: PublishableTopicStatus;
  dateStart: string;
  dateEnd: string | null;
  displayTitle: string;
  titleSegments: TitleSegment[];
  icon: TopicIcon | null;
  thumbnailUrl: string | null;
  roles: SkillTag[];
  belongs: OrganizationSummary[];
  isFeatured: boolean;
  isPrivate: boolean;
  isLocked: boolean;
  stakeholder?: string;
  link?: string;
  linkArchived?: string;
}

/**
 * Step 4 の認証解除 API がサーバー側でのみ参照する非公開差分データ（公開バンドルには含めない）
 */
export interface PrivateTopicSecret {
  id: string;
  displayTitle: string;
  titleSegments: TitleSegment[];
  hasUnmaskedThumb: boolean;
  bodyHtml?: string;
  stakeholder?: string;
  link?: string;
  linkArchived?: string;
}
