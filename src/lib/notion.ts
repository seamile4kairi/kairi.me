import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  Client,
  collectPaginatedAPI,
  isFullDatabase,
  isFullPage,
  type PageObjectResponse,
  type QueryDataSourceResponse,
  type RichTextItemResponse,
} from '@notionhq/client';
import type {
  OrganizationDetail,
  OrganizationSummary,
  PrivateTopicSecret,
  PublishableTopicStatus,
  SkillTag,
  TitleSegment,
  TopicItem,
  TopicType,
} from '../types/topic';
import {
  ensureFallbackWorkThumbnail,
  processPageIcon,
  processWorkThumbnail,
} from './images';
import { fetchPageBodyHtml } from './notion-blocks';

const PRIVATE_MANIFEST_PATH = path.join(process.cwd(), '.cache', 'private-topics.json');

function getEnv(key: string): string {
  const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const val = metaEnv?.[key] ?? process.env[key];
  if (!val) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return val;
}

function normalizeId(id: string): string {
  return id.replace(/-/g, '').toLowerCase();
}

function richTextToPlain(items: RichTextItemResponse[] | undefined): string {
  if (!items || items.length === 0) return '';
  return items.map((item) => item.plain_text).join('');
}

function richTextToSegments(items: RichTextItemResponse[] | undefined): TitleSegment[] {
  if (!items || items.length === 0) return [];
  return items
    .filter((item) => item.plain_text.length > 0)
    .map((item) => ({
      text: item.plain_text,
      href: item.href ?? null,
    }));
}

function extractCoverUrl(page: PageObjectResponse): string | null {
  if (!page.cover) return null;
  if (page.cover.type === 'external') return page.cover.external.url;
  if (page.cover.type === 'file') return page.cover.file.url;
  return null;
}

async function resolveDataSourceId(notion: Client, databaseId: string): Promise<string> {
  const db = await notion.databases.retrieve({ database_id: databaseId });
  if (isFullDatabase(db) && db.data_sources.length > 0) {
    return db.data_sources[0].id;
  }
  throw new Error(`Could not resolve data_source_id for database: ${databaseId}`);
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;

  async function next(): Promise<void> {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx], idx);
    }
  }

  const runners = Array.from({ length: Math.min(limit, items.length) }, () => next());
  await Promise.all(runners);
  return results;
}

export interface TopicDetailEntry {
  topic: TopicItem;
  /** 公開案件のみビルド時に HTML が入る。非公開案件（isLocked === true）は空文字。 */
  bodyHtml: string;
}

export interface TopicsDataset {
  topics: TopicItem[];
  availableRoles: SkillTag[];
  workDetails: TopicDetailEntry[];
  organizations: OrganizationDetail[];
}

let cachedDatasetPromise: Promise<TopicsDataset> | null = null;

export function getTopicsDataset(): Promise<TopicsDataset> {
  if (!cachedDatasetPromise) {
    cachedDatasetPromise = loadTopicsDataset();
  }
  return cachedDatasetPromise;
}

async function resolveOptionalDataSourceRows(
  notion: Client,
  databaseId: string,
  label: string,
): Promise<QueryDataSourceResponse['results']> {
  try {
    const dsId = await resolveDataSourceId(notion, databaseId);
    return await collectPaginatedAPI(notion.dataSources.query, {
      data_source_id: dsId,
      result_type: 'page',
    });
  } catch (err) {
    console.warn(
      `[notion] ${label} DB (${databaseId}) を読み取れませんでした。`,
      err instanceof Error ? err.message : err,
    );
    return [];
  }
}

async function resolveDatabaseViewOrder(
  notion: Client,
  databaseId: string,
): Promise<Map<string, number>> {
  const orderMap = new Map<string, number>();
  try {
    const views = await notion.views.list({ database_id: databaseId });
    const firstView = views.results[0];
    if (!firstView) return orderMap;

    const query = await notion.views.queries.create({ view_id: firstView.id });
    query.results.forEach((item, idx) => {
      orderMap.set(normalizeId(item.id), idx);
    });
  } catch (err) {
    console.warn(
      `[notion] View 並び順の取得をスキップしました (${databaseId}):`,
      err instanceof Error ? err.message : err,
    );
  }
  return orderMap;
}

async function loadTopicsDataset(): Promise<TopicsDataset> {
  const notion = new Client({ auth: getEnv('NOTION_TOKEN') });
  const skillsDbId = getEnv('NOTION_SKILLS_DB_ID');

  const [topicsDsId, fallbackWorkThumb, skillViewOrder] = await Promise.all([
    resolveDataSourceId(notion, getEnv('NOTION_TOPICS_DB_ID')),
    ensureFallbackWorkThumbnail(),
    resolveDatabaseViewOrder(notion, skillsDbId),
  ]);

  const [skillRows, orgRows, topicRows] = await Promise.all([
    resolveOptionalDataSourceRows(notion, skillsDbId, 'Skills'),
    resolveOptionalDataSourceRows(notion, getEnv('NOTION_ORGANIZATIONS_DB_ID'), 'Organizations'),
    collectPaginatedAPI(notion.dataSources.query, {
      data_source_id: topicsDsId,
      result_type: 'page',
      filter: {
        or: [
          { property: 'Status', status: { equals: '公開中' } },
          { property: 'Status', status: { equals: '更新予定' } },
        ],
      },
      sorts: [{ property: 'Date', direction: 'descending' }],
    }),
  ]);

  // 1. Skills マップ構築（Notion テーブルビューの順序と同期）
  const orderedSkills: SkillTag[] = [];
  const skillsById = new Map<string, SkillTag>();

  for (const row of skillRows) {
    if (!isFullPage(row)) continue;
    const id = normalizeId(row.id);
    const nameProp = row.properties.Name;
    const slugProp = row.properties.Slug;
    const name = nameProp?.type === 'title' ? richTextToPlain(nameProp.title).trim() : '';
    const slug =
      slugProp?.type === 'rich_text' ? richTextToPlain(slugProp.rich_text).trim() : id;
    if (!name) continue;
    const skill: SkillTag = { id, name, slug: slug || id };
    orderedSkills.push(skill);
    skillsById.set(id, skill);
  }

  if (skillViewOrder.size > 0) {
    orderedSkills.sort((a, b) => {
      const idxA = skillViewOrder.get(a.id) ?? Number.MAX_SAFE_INTEGER;
      const idxB = skillViewOrder.get(b.id) ?? Number.MAX_SAFE_INTEGER;
      return idxA - idxB;
    });
  }
  const skillRankById = new Map<string, number>(
    orderedSkills.map((s, idx) => [s.id, idx]),
  );

  // 2. Organizations マップ構築
  const orgsById = new Map<string, OrganizationSummary>();
  for (const row of orgRows) {
    if (!isFullPage(row)) continue;
    const id = normalizeId(row.id);
    const nameProp = row.properties.Name;
    const slugProp = row.properties.Slug;
    const jobProp = row.properties.JobTitle;
    const linkProp = row.properties.Link;
    const dateProp = row.properties.Date;

    const name = nameProp?.type === 'title' ? richTextToPlain(nameProp.title).trim() : '';
    const slug = slugProp?.type === 'rich_text' ? richTextToPlain(slugProp.rich_text).trim() : id;
    if (!name) continue;
    const jobTitle =
      jobProp?.type === 'rich_text' ? richTextToPlain(jobProp.rich_text).trim() : '';
    const link = linkProp?.type === 'url' ? (linkProp.url ?? '').trim() : '';
    const dateStart = dateProp?.type === 'date' ? dateProp.date?.start : undefined;
    const dateEnd = dateProp?.type === 'date' ? (dateProp.date?.end ?? null) : undefined;

    orgsById.set(id, {
      id,
      name,
      slug,
      ...(dateStart ? { dateStart } : {}),
      ...(dateStart !== undefined ? { dateEnd: dateEnd ?? null } : {}),
      ...(jobTitle ? { jobTitle } : {}),
      ...(link ? { link } : {}),
    });
  }

  // 3. Topics 正規化＆画像最適化＆Work本文ブロック取得（6並列）
  const fullTopicPages = topicRows.filter(isFullPage);
  const privateSecrets: Record<string, PrivateTopicSecret> = {};
  const publicBodyHtmlById = new Map<string, string>();

  const parsedItems = await mapWithConcurrency(fullTopicPages, 6, async (page) => {
    const id = normalizeId(page.id);
    const props = page.properties;

    const typeName = props.Type?.type === 'select' ? props.Type.select?.name : null;
    if (typeName !== 'Work' && typeName !== 'Event') return null;
    const type: TopicType = typeName;

    const statusName = props.Status?.type === 'status' ? props.Status.status?.name : null;
    if (statusName !== '公開中' && statusName !== '更新予定') return null;
    const status: PublishableTopicStatus = statusName;

    const dateObj = props.Date?.type === 'date' ? props.Date.date : null;
    if (!dateObj?.start) return null;
    const dateStart = dateObj.start;
    const dateEnd = dateObj.end ?? null;

    const isPrivate = props.isPrivate?.type === 'checkbox' ? props.isPrivate.checkbox : false;
    const isFeatured = props.isFeatured?.type === 'checkbox' ? props.isFeatured.checkbox : false;

    const titleRich = props.Title?.type === 'title' ? props.Title.title : [];
    const realTitle = richTextToPlain(titleRich).trim() || 'Untitled';
    const realSegments = richTextToSegments(titleRich);

    const altRich = props.TitleAlt?.type === 'rich_text' ? props.TitleAlt.rich_text : [];
    const altTitle = richTextToPlain(altRich).trim() || '非公開プロジェクト';

    const stakeholder =
      props.Stakeholder?.type === 'rich_text'
        ? richTextToPlain(props.Stakeholder.rich_text).trim()
        : '';
    const link = props.Link?.type === 'url' ? (props.Link.url ?? '').trim() : '';
    const linkArchived =
      props.LinkArchived?.type === 'url' ? (props.LinkArchived.url ?? '').trim() : '';

    const roles: SkillTag[] =
      props.Roles?.type === 'relation'
        ? props.Roles.relation
            .map((rel) => skillsById.get(normalizeId(rel.id)))
            .filter((s): s is SkillTag => Boolean(s))
            .sort(
              (a, b) =>
                (skillRankById.get(a.id) ?? Number.MAX_SAFE_INTEGER) -
                (skillRankById.get(b.id) ?? Number.MAX_SAFE_INTEGER),
            )
        : [];

    const belongs: OrganizationSummary[] =
      props.Belongs?.type === 'relation'
        ? props.Belongs.relation
            .map((rel) => orgsById.get(normalizeId(rel.id)))
            .filter((o): o is OrganizationSummary => Boolean(o))
        : [];

    const [icon, thumbResult, bodyHtml] = await Promise.all([
      processPageIcon({ topicId: id, rawIcon: page.icon, isPrivate }),
      type === 'Work'
        ? processWorkThumbnail({
            topicId: id,
            coverUrl: extractCoverUrl(page),
            isPrivate,
            fallbackUrl: fallbackWorkThumb,
          })
        : Promise.resolve(null),
      type === 'Work' ? fetchPageBodyHtml(notion, page.id, isPrivate) : Promise.resolve(''),
    ]);

    if (isPrivate) {
      privateSecrets[id] = {
        id,
        displayTitle: realTitle,
        titleSegments: realSegments.length > 0 ? realSegments : [{ text: realTitle }],
        hasUnmaskedThumb: thumbResult?.hasUnmaskedPrivateThumb ?? false,
        ...(bodyHtml ? { bodyHtml } : {}),
        ...(stakeholder ? { stakeholder } : {}),
        ...(link ? { link } : {}),
        ...(linkArchived ? { linkArchived } : {}),
      };

      const maskedItem: TopicItem = {
        id,
        type,
        status,
        dateStart,
        dateEnd,
        displayTitle: altTitle,
        titleSegments: [{ text: altTitle }],
        icon,
        thumbnailUrl: type === 'Work' ? (thumbResult?.publicThumbUrl ?? fallbackWorkThumb) : null,
        roles,
        belongs,
        isFeatured,
        isPrivate: true,
        isLocked: true,
      };
      return maskedItem;
    }

    if (bodyHtml) {
      publicBodyHtmlById.set(id, bodyHtml);
    }

    const publicItem: TopicItem = {
      id,
      type,
      status,
      dateStart,
      dateEnd,
      displayTitle: realTitle,
      titleSegments: realSegments.length > 0 ? realSegments : [{ text: realTitle }],
      icon,
      thumbnailUrl: type === 'Work' ? (thumbResult?.publicThumbUrl ?? fallbackWorkThumb) : null,
      roles,
      belongs,
      isFeatured,
      isPrivate: false,
      isLocked: false,
      ...(stakeholder ? { stakeholder } : {}),
      ...(link ? { link } : {}),
      ...(linkArchived ? { linkArchived } : {}),
    };
    return publicItem;
  });

  const topics = parsedItems
    .filter((item): item is TopicItem => item !== null)
    .sort((a, b) => {
      if (a.dateStart !== b.dateStart) {
        return b.dateStart.localeCompare(a.dateStart);
      }
      const endA = a.dateEnd ?? '';
      const endB = b.dateEnd ?? '';
      return endB.localeCompare(endA);
    });

  // 4. Work 詳細ページ用エントリ作成
  const workDetails: TopicDetailEntry[] = topics
    .filter((t) => t.type === 'Work')
    .map((topic) => ({
      topic,
      bodyHtml: topic.isLocked ? '' : (publicBodyHtmlById.get(topic.id) ?? ''),
    }));

  // 5. 公開対象 Topics から紐づきがある Organizations の詳細データ構築
  const referencedOrgIds = new Set<string>();
  for (const t of topics) {
    for (const org of t.belongs) {
      referencedOrgIds.add(org.id);
    }
  }

  const targetOrgs = [...referencedOrgIds]
    .map((id) => orgsById.get(id))
    .filter((o): o is OrganizationSummary => Boolean(o));

  const organizations = (
    await mapWithConcurrency(targetOrgs, 4, async (org) => {
      const bodyHtml = await fetchPageBodyHtml(notion, org.id, false);
      const relatedWorks = topics.filter(
        (t) => t.type === 'Work' && t.belongs.some((b) => b.id === org.id),
      );
      const detail: OrganizationDetail = {
        ...org,
        bodyHtml,
        relatedWorks,
      };
      return detail;
    })
  ).sort((a, b) => (b.dateStart ?? '').localeCompare(a.dateStart ?? ''));

  // 6. 非公開データの保護マニフェストを .cache/（公開外）へ保存（Step 4 で使用）
  await mkdir(path.dirname(PRIVATE_MANIFEST_PATH), { recursive: true });
  await writeFile(PRIVATE_MANIFEST_PATH, JSON.stringify(privateSecrets, null, 2), 'utf-8');

  // 7. 実際に掲出対象 Topics に紐づいている担当領域（Roles）のみをフィルター候補として返す
  const usedRoleIds = new Set<string>();
  for (const t of topics) {
    for (const r of t.roles) {
      usedRoleIds.add(r.id);
    }
  }
  const availableRoles = orderedSkills.filter((s) => usedRoleIds.has(s.id));

  return { topics, availableRoles, workDetails, organizations };
}
