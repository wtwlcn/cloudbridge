<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { AdminQuestionDetailDto, RegionCode } from '@yunqiao/shared';
import { REGIONS } from '@yunqiao/shared';
import { districtsOfRegion } from '@yunqiao/shared';
import {
  adminApproveQuestion,
  adminCloseQuestion,
  adminCreateAnswer,
  adminDeleteAnswer,
  adminDeleteQuestion,
  adminPatchAnswer,
  adminPatchQuestion,
  adminQuestion,
  adminReopenQuestion,
  adminRejectQuestion,
} from '@/api';
import { districtName } from '@/utils/district';

function regionLabel(region: RegionCode): string {
  return REGIONS.find((r) => r.code === region)?.nameZhCn ?? region;
}

const route = useRoute();
const router = useRouter();
const id = computed(() => String(route.params.id ?? ''));

const detail = ref<AdminQuestionDetailDto | null>(null);
const loading = ref(true);
const failed = ref(false);
const busy = ref(false);
const message = ref<string | null>(null);
const errorText = ref<string | null>(null);

const STATUS_TEXT: Record<string, string> = {
  PENDING: '待审核',
  PUBLISHED: '待回答',
  ANSWERED: '已回答',
  REJECTED: '已驳回',
  CLOSED: '已关闭',
};

const TOPIC_TEXT: Record<string, string> = {
  AIRCRAFT: '飞机与结构',
  PRINCIPLES: '飞行原理',
  SPACE: '航天与太空',
  CAREER: '升学与职业',
  OTHER: '其他',
};

const PRESETS = [
  { key: 'IRRELEVANT', label: '与航空航天无关' },
  { key: 'PRIVACY', label: '含个人隐私信息' },
  { key: 'ABUSIVE', label: '含不当或攻击性内容' },
  { key: 'DUPLICATE', label: '重复提问' },
  { key: 'UNCLEAR', label: '表述不清，无法回答' },
  { key: 'OTHER', label: '其他' },
];

const rejectForm = reactive({ preset: 'IRRELEVANT', note: '' });
const closeReason = ref('');
const editForm = reactive({
  title: '',
  content: '',
  topic: 'OTHER' as string,
  districtCode: '',
  nickname: '',
});
const answerForm = reactive({ content: '', contentHk: '' });
const editingAnswerId = ref<string | null>(null);
const editAnswerForm = reactive({ content: '', contentHk: '' });

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    const data = await adminQuestion(id.value);
    detail.value = data;
    editForm.title = data.title;
    editForm.content = data.content;
    editForm.topic = data.topic;
    editForm.districtCode = data.districtCode;
    editForm.nickname = data.nickname ?? '';
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);
const districtOptions = computed(() => {
  if (!detail.value) return [];
  return districtsOfRegion(detail.value.region);
});

function flash(text: string) {
  message.value = text;
  errorText.value = null;
  setTimeout(() => {
    if (message.value === text) message.value = null;
  }, 3000);
}

async function run(action: () => Promise<unknown>, okText: string) {
  if (busy.value) return;
  busy.value = true;
  errorText.value = null;
  try {
    await action();
    flash(okText);
    await load();
  } catch (error) {
    errorText.value = error instanceof Error ? error.message : '操作失败';
  } finally {
    busy.value = false;
  }
}

function approve() {
  void run(() => adminApproveQuestion(id.value), '已通过审核并公开');
}

function reject() {
  void run(() => adminRejectQuestion(id.value, { preset: rejectForm.preset, note: rejectForm.note.trim() || undefined }), '已驳回');
}

function close() {
  if (!closeReason.value.trim()) {
    errorText.value = '请填写关闭原因';
    return;
  }
  void run(() => adminCloseQuestion(id.value, closeReason.value.trim()), '已关闭');
}

function reopen() {
  void run(() => adminReopenQuestion(id.value), '已重开');
}

async function removeQuestion() {
  if (!window.confirm('确认删除这个问题？删除后公开页不可见（软删除）。')) return;
  await run(() => adminDeleteQuestion(id.value), '已删除');
  await router.push('/admin/questions');
}

function saveEdit() {
  void run(
    () =>
      adminPatchQuestion(id.value, {
        title: editForm.title.trim(),
        content: editForm.content.trim(),
        topic: editForm.topic,
        districtCode: editForm.districtCode,
        nickname: editForm.nickname.trim() || null,
      }),
    '已保存修改',
  );
}

function submitAnswer() {
  if (!answerForm.content.trim()) {
    errorText.value = '回答内容不能为空';
    return;
  }
  void run(
    () =>
      adminCreateAnswer(id.value, {
        content: answerForm.content.trim(),
        contentHk: answerForm.contentHk.trim() || null,
      }),
    '回答已发布',
  ).then(() => {
    answerForm.content = '';
    answerForm.contentHk = '';
  });
}

function startEditAnswer(answerId: string, content: string, contentHk: string | null) {
  editingAnswerId.value = answerId;
  editAnswerForm.content = content;
  editAnswerForm.contentHk = contentHk ?? '';
}

function saveAnswer(answerId: string) {
  void run(
    () =>
      adminPatchAnswer(answerId, {
        content: editAnswerForm.content.trim(),
        contentHk: editAnswerForm.contentHk.trim() || null,
      }),
    '回答已更新',
  ).then(() => {
    editingAnswerId.value = null;
  });
}

function removeAnswer(answerId: string) {
  if (!window.confirm('确认删除这条回答？')) return;
  void run(() => adminDeleteAnswer(answerId), '回答已删除');
}

</script>

<template>
  <div>
    <div class="admin-page-head">
      <div class="admin-row">
        <RouterLink to="/admin/questions" class="btn btn--secondary btn--sm">← 返回列表</RouterLink>
        <h1 style="font-size: 22px">问题处理</h1>
      </div>
      <button type="button" class="btn btn--secondary btn--sm" @click="load">刷新</button>
    </div>

    <p v-if="message" class="notice notice--info" role="status">{{ message }}</p>
    <p v-if="errorText" class="form-error-summary" role="alert">{{ errorText }}</p>
    <p v-if="failed" class="form-error-summary">载入失败。</p>
    <p v-else-if="loading" class="admin-hint">载入中…</p>

    <template v-else-if="detail">
      <div class="admin-detail-grid">
        <!-- 左：问题内容与账号信息 -->
        <div>
          <section class="admin-panel">
            <div class="admin-row" style="margin-bottom: 12px">
              <span class="stamp">{{ STATUS_TEXT[detail.status] }}</span>
              <span class="stamp">{{ TOPIC_TEXT[detail.topic] }}</span>
              <span class="stamp">{{ regionLabel(detail.region) }} · {{ districtName(detail.districtCode, 'zh-CN') }}</span>
              <span v-if="detail.isSeed" class="stamp">种子数据</span>
            </div>
            <h2 style="margin-bottom: 8px">{{ detail.title }}</h2>
            <p class="admin-pre">{{ detail.content }}</p>
            <p v-if="detail.rejectReason" class="error-text" style="margin-top: 8px">驳回原因：{{ detail.rejectReason }}</p>
          </section>

          <section class="admin-panel">
            <h2>审核提示</h2>
            <div v-if="detail.sensitiveHits.length > 0" class="admin-row" style="margin-bottom: 8px">
              <span class="admin-hint">命中敏感词：</span>
              <span v-for="hit in detail.sensitiveHits" :key="hit.word" class="stamp stamp--rejected">{{ hit.word }}（{{ hit.category }}）</span>
            </div>
            <div v-if="detail.piiHints.length > 0" class="admin-row" style="margin-bottom: 8px">
              <span class="admin-hint">疑似个人信息：</span>
              <span v-for="hint in detail.piiHints" :key="hint" class="stamp stamp--rejected">{{ hint }}</span>
            </div>
            <p v-if="detail.sensitiveHits.length === 0 && detail.piiHints.length === 0" class="admin-hint">
              没有命中敏感词，也没有发现疑似个人信息的格式。
            </p>
            <p class="admin-hint" style="margin-top: 8px">敏感词只作提示，是否通过由你判断。</p>
          </section>

          <section class="admin-panel">
            <h2>提问账号与元数据</h2>
            <dl class="admin-kv">
              <dt>昵称</dt>
              <dd>{{ detail.nickname ?? '—' }}</dd>
              <dt>提问账号</dt>
              <dd>{{ detail.username ?? '（无账号 / 已注销）' }}</dd>
              <dt>信任等级</dt>
              <dd>{{ detail.trustLevel ?? '—' }}</dd>
              <dt>账号状态</dt>
              <dd>{{ detail.userStatus ?? '—' }}</dd>
              <dt>原始语言</dt>
              <dd>{{ detail.sourceLocale === 'ZH_TW' ? '繁体' : '简体' }}</dd>
              <dt>IP 哈希</dt>
              <dd class="mono">{{ detail.ipHash ?? '—' }}</dd>
              <dt>提交时间</dt>
              <dd>{{ new Date(detail.createdAt).toLocaleString('zh-CN', { timeZone: 'Asia/Hong_Kong', hour12: false }) }}</dd>
              <dt>繁体转换稿</dt>
              <dd>{{ detail.titleHk ?? '—' }}</dd>
            </dl>
          </section>

          <section class="admin-panel">
            <h2>编辑问题</h2>
            <div class="field">
              <label class="label" for="edit-title">标题</label>
              <input id="edit-title" v-model="editForm.title" class="input" type="text" maxlength="80" />
            </div>
            <div class="field">
              <label class="label" for="edit-content">正文</label>
              <textarea id="edit-content" v-model="editForm.content" class="textarea" rows="5" maxlength="1500" />
            </div>
            <div class="admin-row">
              <div class="field" style="flex: 1; min-width: 160px">
                <label class="label" for="edit-topic">话题</label>
                <select id="edit-topic" v-model="editForm.topic" class="select">
                  <option v-for="(label, key) in TOPIC_TEXT" :key="key" :value="key">{{ label }}</option>
                </select>
              </div>
              <div class="field" style="flex: 1; min-width: 160px">
                <label class="label" for="edit-district">分区</label>
                <select id="edit-district" v-model="editForm.districtCode" class="select">
                  <option v-for="d in districtOptions" :key="d.code" :value="d.code">{{ d.nameZhCn }}</option>
                </select>
              </div>
              <div class="field" style="flex: 1; min-width: 160px">
                <label class="label" for="edit-nick">昵称</label>
                <input id="edit-nick" v-model="editForm.nickname" class="input" type="text" maxlength="24" />
              </div>
            </div>
            <button type="button" class="btn btn--secondary btn--sm" :disabled="busy" @click="saveEdit">保存修改</button>
          </section>
        </div>

        <!-- 右：操作面板 -->
        <div>
          <section class="admin-panel">
            <h2>操作</h2>

            <template v-if="detail.status === 'PENDING'">
              <button type="button" class="btn btn--primary btn-block" :disabled="busy" @click="approve">通过审核</button>
              <div class="field" style="margin-top: 16px">
                <label class="label" for="reject-preset">驳回原因</label>
                <select id="reject-preset" v-model="rejectForm.preset" class="select">
                  <option v-for="p in PRESETS" :key="p.key" :value="p.key">{{ p.label }}</option>
                </select>
                <textarea v-model="rejectForm.note" class="textarea" rows="2" maxlength="200" placeholder="补充说明（选填，200 字内）" />
                <button type="button" class="btn btn--danger btn--sm" :disabled="busy" @click="reject">驳回问题</button>
              </div>
            </template>

            <template v-else-if="detail.status === 'PUBLISHED' || detail.status === 'ANSWERED'">
              <div class="field">
                <label class="label" for="close-reason">关闭原因（关闭后不在公开页显示）</label>
                <input id="close-reason" v-model="closeReason" class="input" type="text" maxlength="200" />
                <button type="button" class="btn btn--secondary btn--sm" :disabled="busy" @click="close">关闭问题</button>
              </div>
            </template>

            <template v-else-if="detail.status === 'CLOSED'">
              <button type="button" class="btn btn--primary btn-block" :disabled="busy" @click="reopen">重开问题</button>
            </template>

            <p v-if="detail.status === 'REJECTED'" class="admin-hint">已驳回的问题不能直接通过；如需恢复请联系技术调整。</p>

            <hr style="border: 0; border-top: 1px solid var(--c-line); margin: 16px 0" />
            <button type="button" class="btn btn--danger btn--sm btn-block" :disabled="busy" @click="removeQuestion">
              删除问题（软删除）
            </button>
          </section>

          <section class="admin-panel">
            <h2>审计摘要</h2>
            <ul class="admin-hint" style="display: flex; flex-direction: column; gap: 6px; font-size: 13px">
              <li v-for="log in detail.audit" :key="log.id">
                {{ new Date(log.createdAt).toLocaleString('zh-CN', { timeZone: 'Asia/Hong_Kong', hour12: false }) }}
                · {{ log.actorName ?? '系统' }} · {{ log.action }}
              </li>
              <li v-if="detail.audit.length === 0">暂无记录</li>
            </ul>
          </section>
        </div>
      </div>

      <!-- 回答区 -->
      <section class="admin-panel" style="margin-top: 16px">
        <h2>导师回答（{{ detail.answers.length }}）</h2>

        <article v-for="a in detail.answers" :key="a.id" style="border: 1px solid var(--c-line); border-radius: 6px; padding: 12px; margin-bottom: 12px">
          <div class="admin-row" style="margin-bottom: 8px">
            <span class="stamp stamp--answered">云桥导师团</span>
            <span class="small">{{ a.authorName }}</span>
            <span class="admin-hint">{{ new Date(a.createdAt).toLocaleString('zh-CN', { timeZone: 'Asia/Hong_Kong', hour12: false }) }}</span>
          </div>

          <template v-if="editingAnswerId === a.id">
            <div class="field">
              <label class="label">回答正文（简体，Markdown）</label>
              <textarea v-model="editAnswerForm.content" class="textarea" rows="6" maxlength="3000" />
            </div>
            <div class="field">
              <label class="label">繁体版本（留空则由系统自动转换）</label>
              <textarea v-model="editAnswerForm.contentHk" class="textarea" rows="4" maxlength="3000" />
            </div>
            <div class="admin-row">
              <button type="button" class="btn btn--primary btn--sm" :disabled="busy" @click="saveAnswer(a.id)">保存</button>
              <button type="button" class="btn btn--secondary btn--sm" @click="editingAnswerId = null">取消</button>
            </div>
          </template>
          <template v-else>
            <p class="admin-pre">{{ a.content }}</p>
            <div class="admin-row" style="margin-top: 8px">
              <button type="button" class="btn btn--secondary btn--sm" @click="startEditAnswer(a.id, a.content, a.contentHk)">
                编辑
              </button>
              <button type="button" class="btn btn--danger btn--sm" :disabled="busy" @click="removeAnswer(a.id)">删除</button>
            </div>
          </template>
        </article>

        <div v-if="detail.status === 'PUBLISHED' || detail.status === 'ANSWERED'">
          <h2 style="margin-top: 16px">发布新回答</h2>
          <div class="field">
            <label class="label" for="ans-content">回答正文（简体，Markdown；支持段落、加粗、列表、引用、代码、h3/h4、链接）</label>
            <textarea id="ans-content" v-model="answerForm.content" class="textarea" rows="8" maxlength="3000" />
          </div>
          <div class="field">
            <label class="label" for="ans-hk">繁体版本（选填；留空由系统自动转换，可发布后再修正）</label>
            <textarea id="ans-hk" v-model="answerForm.contentHk" class="textarea" rows="4" maxlength="3000" />
          </div>
          <button type="button" class="btn btn--primary" :disabled="busy" @click="submitAnswer">发布回答</button>
          <p class="admin-hint" style="margin-top: 8px">建议结构：先给结论 → 再解释 → 一个生活类比 → 一个可以动手试的小实验。</p>
        </div>
        <p v-else class="admin-hint">问题通过审核后才能发布回答。</p>

      </section>
    </template>
  </div>
</template>
