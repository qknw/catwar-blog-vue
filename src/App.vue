<script setup>
import { ref, computed, watch, onMounted, nextTick } from 'vue';
import ToolbarSection from './components/ToolbarSection.vue';
import PreviewPane from './components/PreviewPane.vue';
import PromptDialog from './components/PromptDialog.vue';
import { bbcodeToHtml, simpleTagMap, promptTagMap, toolbarButtons } from './parser/index.js';

const THEME_STORAGE_KEY = 'editor-theme';

const title = ref('');
const content = ref('');
const previewVisible = ref(true);
const theme = ref('light');
const textareaRef = ref(null);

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

onMounted(() => {
  const storedTheme = getStoredTheme();
  if (storedTheme === 'dark') {
    theme.value = 'dark';
  }
});
</script>

<template>
  <div class="app-layout">
    <section class="editor-pane">
      <div class="editor-container">
        <ToolbarSection :buttons="toolbarButtons" @command="handleToolbarCommand" />
        <input type="text" class="input-field" v-model="title" id="blog-title" placeholder="Название блога" />
        <textarea
          id="bbcode-input"
          class="textarea-field"
          ref="textareaRef"
          v-model="content"
          placeholder="Текст"
        ></textarea>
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
