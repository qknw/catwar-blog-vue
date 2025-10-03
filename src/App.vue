<script setup>
import { ref, computed, watch, onMounted, nextTick } from 'vue';
import ToolbarSection from './components/ToolbarSection.vue';
import PreviewPane from './components/PreviewPane.vue';
import PromptDialog from './components/PromptDialog.vue';
import { bbcodeToHtml, simpleTagMap, promptTagMap, toolbarButtons, tagDefinitions } from './parser/index.js';

const THEME_STORAGE_KEY = 'editor-theme';

const title = ref('');
const content = ref('');
const previewVisible = ref(true);
const theme = ref('light');
const textareaRef = ref(null);
const highlightScrollTop = ref(0);
const highlightScrollLeft = ref(0);

const recognizedTags = new Set(Object.keys(tagDefinitions).map((tag) => tag.toLowerCase()));
const selfClosingTags = new Set(
  Object.entries(tagDefinitions)
    .filter(([, def]) => def.selfClosing)
    .map(([name]) => name.toLowerCase())
);

const ZERO_WIDTH_SPACE = '&#8203;';

const escapeHtml = (value) => String(value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;');

const findUnclosedTagMatches = (text) => {
  if (typeof text !== 'string' || text.length === 0) {
    return [];
  }

  const regex = /\[(\/)?([a-z0-9]+)(?:=[^\]]+)?\]/gi;
  const stack = [];
  let match;

  while ((match = regex.exec(text)) !== null) {
    const [, closingSlash, rawName] = match;
    const name = rawName.toLowerCase();

    if (!recognizedTags.has(name)) {
      continue;
    }

    if (closingSlash) {
      for (let i = stack.length - 1; i >= 0; i -= 1) {
        if (stack[i].name === name) {
          stack.splice(i, 1);
          break;
        }
      }
      continue;
    }

    if (selfClosingTags.has(name)) {
      continue;
    }

    stack.push({ name, index: match.index, length: match[0].length });
  }

  return stack;
};

const buildHighlightedHtml = (text, matches) => {
  if (typeof text !== 'string' || text.length === 0) {
    return ZERO_WIDTH_SPACE;
  }

  if (!Array.isArray(matches) || matches.length === 0) {
    return `${escapeHtml(text)}${ZERO_WIDTH_SPACE}`;
  }

  const sorted = [...matches].sort((a, b) => a.index - b.index);
  let cursor = 0;
  let html = '';

  for (const match of sorted) {
    if (match.index > cursor) {
      html += escapeHtml(text.slice(cursor, match.index));
    } else if (match.index < cursor) {
      continue;
    }

    const tagText = text.slice(match.index, match.index + match.length);
    html += `<span class="bbcode-highlight-unclosed">${escapeHtml(tagText)}</span>`;
    cursor = match.index + match.length;
  }

  if (cursor < text.length) {
    html += escapeHtml(text.slice(cursor));
  }

  return `${html}${ZERO_WIDTH_SPACE}`;
};

const summarizeUnclosedTags = (matches) => {
  if (!Array.isArray(matches) || matches.length === 0) {
    return [];
  }

  const counts = new Map();
  matches.forEach((match) => {
    const count = counts.get(match.name) ?? 0;
    counts.set(match.name, count + 1);
  });

  return Array.from(counts.entries()).map(([name, count]) => (count > 1 ? `${name}×${count}` : name));
};

const promptVisible = ref(false);
const promptMessage = ref('');
const promptValue = ref('');
let promptResolver = null;

const openPrompt = (message, defaultValue = '') => new Promise((resolve) => {
  promptMessage.value = message;
  promptValue.value = defaultValue ?? '';
  promptResolver = resolve;
  promptVisible.value = true;
});

const resolvePrompt = (value) => {
  const resolver = promptResolver;
  promptResolver = null;
  promptVisible.value = false;
  if (typeof resolver === 'function') {
    resolver(value);
  }
  promptMessage.value = '';
  promptValue.value = '';
};

const handlePromptConfirm = () => {
  resolvePrompt(promptValue.value);
};

const handlePromptCancel = () => {
  resolvePrompt(null);
};

const parsedHtml = computed(() => bbcodeToHtml(content.value));
const previewTitle = computed(() => title.value || 'Предпросмотр');
const isDark = computed(() => theme.value === 'dark');
const themeButtonLabel = computed(() => (isDark.value ? 'Светлая тема' : 'Тёмная тема'));
const unclosedTagMatches = computed(() => findUnclosedTagMatches(content.value));
const highlightedContent = computed(() => buildHighlightedHtml(content.value, unclosedTagMatches.value));
const unclosedTagSummary = computed(() => summarizeUnclosedTags(unclosedTagMatches.value));
const highlightTransform = computed(() => ({
  transform: `translate(${-highlightScrollLeft.value}px, ${-highlightScrollTop.value}px)`
}));

const getStoredTheme = () => {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY);
  } catch (error) {
    return null;
  }
};

const storeTheme = (value) => {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, value);
  } catch (error) {
    /* ignore */
  }
};

const applyTheme = (value) => {
  document.body.classList.toggle('theme-dark', value === 'dark');
  storeTheme(value);
};

const updateSelection = (start, end) => {
  nextTick(() => {
    const textarea = textareaRef.value;
    if (!textarea) {
      return;
    }
    textarea.focus();
    textarea.setSelectionRange(start, end);
  });
};

const insertTags = (startTag, endTag = '') => {
  const textarea = textareaRef.value;
  if (!textarea) {
    return;
  }
  const startPos = textarea.selectionStart ?? 0;
  const endPos = textarea.selectionEnd ?? 0;
  const before = content.value.substring(0, startPos);
  const selected = content.value.substring(startPos, endPos);
  const after = content.value.substring(endPos);
  content.value = `${before}${startTag}${selected}${endTag}${after}`;

  if (selected.length === 0) {
    const caret = startPos + startTag.length;
    updateSelection(caret, caret);
  } else {
    const selectionStart = startPos + startTag.length;
    updateSelection(selectionStart, selectionStart + selected.length);
  }
};

const handleTextareaScroll = () => {
  const textarea = textareaRef.value;
  if (!textarea) {
    return;
  }
  highlightScrollTop.value = textarea.scrollTop;
  highlightScrollLeft.value = textarea.scrollLeft;
};

const handleToolbarCommand = async (button) => {
  const command = button.command;
  if (simpleTagMap[command]) {
    const { start, end } = simpleTagMap[command];
    insertTags(start, end);
    return;
  }

  if (promptTagMap[command]) {
    const { prompt: promptText, defaultValue } = promptTagMap[command];
    const param = await openPrompt(promptText, defaultValue);
    if (typeof param === 'string' && param.trim() !== '') {
      const trimmed = param.trim();
      const startTag = `[${command}=${trimmed}]`;
      const endTag = `[/${command}]`;
      insertTags(startTag, endTag);
    }
  }
};

const showPreview = () => {
  previewVisible.value = true;
};

const saveContent = () => {
  const rawContent = content.value;
  const trimmedTitle = title.value.trim();
  const titleForFile = trimmedTitle || 'Без названия';

  if (rawContent.trim() === '' && trimmedTitle === '') {
    return;
  }

  const fileContent = `Название: ${titleForFile}\n\n---\n\n${rawContent}`;
  const blob = new Blob([fileContent], { type: 'text/plain;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  const safeFilename = trimmedTitle.replace(/[^a-z0-9]/gi, '_').toLowerCase();
  const filename = (safeFilename || 'blog_post') + '.txt';
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

const toggleTheme = () => {
  theme.value = theme.value === 'dark' ? 'light' : 'dark';
};

watch(theme, (value) => {
  applyTheme(value);
}, { immediate: true });

watch(content, () => {
  nextTick(() => {
    handleTextareaScroll();
  });
});

onMounted(() => {
  const storedTheme = getStoredTheme();
  if (storedTheme === 'dark') {
    theme.value = 'dark';
  }
  nextTick(() => {
    handleTextareaScroll();
  });
});
</script>

<template>
  <div class="app-layout">
    <section class="editor-pane">
      <div class="editor-container">
        <ToolbarSection :buttons="toolbarButtons" @command="handleToolbarCommand" />
        <input type="text" class="input-field" v-model="title" id="blog-title" placeholder="Название блога" />
        <div class="textarea-wrapper">
          <div class="textarea-highlight" aria-hidden="true">
            <div class="textarea-highlight-content" :style="highlightTransform" v-html="highlightedContent"></div>
          </div>
          <textarea
            id="bbcode-input"
            class="textarea-field"
            ref="textareaRef"
            v-model="content"
            placeholder="Текст"
            @scroll="handleTextareaScroll"
          ></textarea>
        </div>
        <p v-if="unclosedTagSummary.length" class="textarea-warning">
          Незакрытые теги: {{ unclosedTagSummary.join(', ') }}
        </p>
        <div class="actions">
          <button
            id="theme-toggle"
            class="action-button"
            type="button"
            :aria-pressed="isDark"
            @click="toggleTheme"
          >{{ themeButtonLabel }}</button>
          <div style="flex-grow: 1;"></div>
          <button id="preview-button" class="action-button" type="button" @click="showPreview">Предпросмотр</button>
          <button id="save-button" class="action-button" type="button" @click="saveContent">Сохранить</button>
        </div>
      </div>
    </section>
    <PreviewPane class="preview-pane" :visible="previewVisible" :title="previewTitle" :html="parsedHtml" />
  </div>
  <PromptDialog
    v-model="promptValue"
    :visible="promptVisible"
    title="Параметр BBCode"
    :message="promptMessage"
    @confirm="handlePromptConfirm"
    @cancel="handlePromptCancel"
  />
</template>
