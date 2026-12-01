<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue';
import {
  BookOpen,
  Star,
  Plus,
  Search,
  X,
  LayoutGrid,
  List,
  Menu,
  Sun,
  Moon,
  Pencil,
  Trash2,
  FileText,
  ArrowUpDown,
  ArrowLeft,
  Check,
  CircleAlert,
  Globe2,
  Keyboard,
  ChevronRight,
  PenLine,
} from 'lucide-vue-next';
import { notesApi } from './services/notesApi.js';
const searchInput = ref(null),
  newButton = ref(null),
  menuButton = ref(null);
const shortcut = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';
const categories = ['Personal', 'Work', 'Study', 'Ideas', 'Uncategorized'];
const section = ref('All Notes'),
  search = ref(''),
  sort = ref('updated'),
  notes = ref([]),
  stats = ref({ totalNotes: 0, favoriteNotes: 0, categoryCount: 0, categories: {} });
const loading = ref(true),
  error = ref(''),
  menu = ref(false),
  editor = ref(false),
  deleting = ref(null),
  saving = ref(false),
  titleInput = ref(null),
  formError = ref('');
const form = ref({ title: '', content: '', category: 'Uncategorized' }),
  initial = ref(''),
  editing = ref(null),
  returnFocus = ref(null),
  toasts = ref([]);
const view = ref(localStorage.getItem('noteflow-view') || 'grid');
const theme = ref(
  localStorage.getItem('noteflow-theme') ||
    (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
);
watch(
  theme,
  (value) => {
    document.documentElement.dataset.theme = value;
    localStorage.setItem('noteflow-theme', value);
  },
  { immediate: true },
);
watch(view, (value) => localStorage.setItem('noteflow-view', value));
const description = computed(() =>
  section.value === 'Favorites'
    ? 'Your most important thoughts, all in one place.'
    : section.value === 'All Notes'
      ? 'Your ideas, thoughts, and everything in between.'
      : `Everything you have saved in ${section.value}.`,
);
const dirty = computed(() => editor.value && JSON.stringify(form.value) !== initial.value);
const words = computed(() => form.value.content.trim().split(/\s+/u).filter(Boolean).length);
const modalOpen = computed(() => editor.value || !!deleting.value);
watch([modalOpen, menu], ([modal, navigation]) => {
  document.body.style.overflow = modal || navigation ? 'hidden' : '';
});
let sequence = 0,
  timer;
async function load() {
  const current = ++sequence;
  loading.value = true;
  error.value = '';
  const query = new URLSearchParams({ sort: sort.value });
  if (search.value.trim()) query.set('search', search.value.trim());
  if (section.value === 'Favorites') query.set('favorite', 'true');
  else if (categories.includes(section.value)) query.set('category', section.value);
  try {
    const [list, counts] = await Promise.all([notesApi.list(query), notesApi.stats()]);
    if (current === sequence) {
      notes.value = list;
      stats.value = counts;
    }
  } catch (e) {
    if (current === sequence) error.value = e.message;
  } finally {
    if (current === sequence) loading.value = false;
  }
}
watch([section, sort], load);
watch(search, () => {
  clearTimeout(timer);
  sequence++;
  loading.value = true;
  timer = setTimeout(load, 200);
});
function toast(message, kind = 'success') {
  const id = Date.now() + Math.random();
  toasts.value.push({ id, message, kind });
  setTimeout(() => (toasts.value = toasts.value.filter((t) => t.id !== id)), 4500);
}
function restoreFocus() {
  nextTick(() => (returnFocus.value?.isConnected ? returnFocus.value : newButton.value)?.focus());
}
function openMenu() {
  menu.value = true;
  nextTick(() => document.querySelector('.mobile-close')?.focus());
}
function closeMenu() {
  menu.value = false;
  nextTick(() => menuButton.value?.focus());
}
function selectSection(value) {
  section.value = value;
  if (menu.value) closeMenu();
}
function openEditor(note = null) {
  returnFocus.value = document.activeElement;
  editing.value = note;
  form.value = note
    ? { title: note.title, content: note.content, category: note.category }
    : {
        title: '',
        content: '',
        category: categories.includes(section.value) ? section.value : 'Uncategorized',
      };
  initial.value = JSON.stringify(form.value);
  formError.value = '';
  editor.value = true;
  nextTick(() => titleInput.value?.focus());
}
function closeEditor() {
  if (saving.value) return;
  if (
    JSON.stringify(form.value) !== initial.value &&
    !window.confirm('Discard your unsaved changes?')
  )
    return;
  editor.value = false;
  restoreFocus();
}
async function save() {
  if (saving.value) return;
  if (!form.value.title.trim()) {
    formError.value = 'Please enter a title.';
    titleInput.value?.focus();
    return;
  }
  formError.value = '';
  saving.value = true;
  try {
    if (editing.value) await notesApi.update(editing.value.id, form.value);
    else await notesApi.create(form.value);
    toast(editing.value ? 'Changes saved.' : 'Note saved. One less thing to remember.');
    editor.value = false;
    await load();
    restoreFocus();
  } catch (e) {
    formError.value = e.message;
  } finally {
    saving.value = false;
  }
}
async function favorite(note) {
  if (note.busy) return;
  note.busy = true;
  try {
    await notesApi.favorite(note.id, !note.is_favorite);
    toast(note.is_favorite ? 'Removed from favorites' : 'Added to favorites');
    await load();
  } catch (e) {
    note.busy = false;
    toast(e.message, 'error');
  }
}
function confirmDelete(note) {
  returnFocus.value = document.activeElement;
  deleting.value = note;
  nextTick(() => document.querySelector('.cancel-button')?.focus());
}
function closeDelete() {
  if (saving.value) return;
  deleting.value = null;
  restoreFocus();
}
async function remove() {
  if (saving.value) return;
  saving.value = true;
  try {
    await notesApi.remove(deleting.value.id);
    deleting.value = null;
    toast('Note deleted successfully');
    await load();
    restoreFocus();
  } catch (e) {
    toast(e.message, 'error');
  } finally {
    saving.value = false;
  }
}
function onKey(event) {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's' && editor.value) {
    event.preventDefault();
    save();
    return;
  }
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k' && !modalOpen.value) {
    event.preventDefault();
    menu.value = false;
    nextTick(() => searchInput.value?.focus());
    return;
  }
  if (event.key === 'Escape') {
    if (deleting.value) closeDelete();
    else if (editor.value) closeEditor();
    else if (menu.value) closeMenu();
    else if (document.activeElement === searchInput.value) search.value = '';
  }
  if (event.key === 'Tab' && (modalOpen.value || menu.value)) {
    const dialog = document.querySelector(modalOpen.value ? '.dialog' : '.sidebar');
    const items = [
      ...dialog.querySelectorAll(
        'button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled)',
      ),
    ].filter((el) => el.getClientRects().length);
    if (!items.length) return;
    if (event.shiftKey && document.activeElement === items[0]) {
      event.preventDefault();
      items.at(-1).focus();
    } else if (!event.shiftKey && document.activeElement === items.at(-1)) {
      event.preventDefault();
      items[0].focus();
    }
  }
}
function beforeUnload(event) {
  if (dirty.value) {
    event.preventDefault();
    event.returnValue = '';
  }
}
onMounted(() => {
  load();
  document.addEventListener('keydown', onKey);
  window.addEventListener('beforeunload', beforeUnload);
});
onBeforeUnmount(() => {
  clearTimeout(timer);
  document.removeEventListener('keydown', onKey);
  window.removeEventListener('beforeunload', beforeUnload);
  document.body.style.overflow = '';
});
</script>

<template>
  <div class="app-shell">
    <a href="#notes" class="skip-link" :inert="modalOpen || menu">Skip to notes</a>
    <div v-if="menu" class="sidebar-overlay" @click="closeMenu"></div>
    <aside id="navigation" class="sidebar" :class="{ 'sidebar-open': menu }" :inert="modalOpen">
      <div class="brand">
        <span class="brand-icon"><BookOpen :size="20" /></span><span>NoteFlow</span
        ><button class="icon-button mobile-close" aria-label="Close navigation" @click="closeMenu">
          <X :size="20" />
        </button>
      </div>
      <div class="workspace-name">
        <span class="workspace-avatar">N</span>
        <div>Notes workspace<small>Shared demo</small></div>
      </div>
      <nav aria-label="Main navigation">
        <button
          class="nav-item"
          :class="{ active: section === 'All Notes' }"
          :aria-current="section === 'All Notes' ? 'page' : undefined"
          @click="selectSection('All Notes')"
        >
          <FileText :size="18" /> All Notes <span>{{ stats.totalNotes }}</span>
        </button>
        <button
          class="nav-item"
          :class="{ active: section === 'Favorites' }"
          :aria-current="section === 'Favorites' ? 'page' : undefined"
          @click="selectSection('Favorites')"
        >
          <Star :size="18" /> Favorites <span>{{ stats.favoriteNotes }}</span>
        </button>
        <h2 class="nav-label">
          Categories <span>{{ stats.categoryCount }} in use</span>
        </h2>
        <button
          v-for="category in categories"
          :key="category"
          class="nav-item"
          :class="{ active: section === category }"
          :aria-current="section === category ? 'page' : undefined"
          @click="selectSection(category)"
        >
          <span class="category-dot" :class="category.toLowerCase()"></span>{{ category
          }}<span>{{ stats.categories[category] || 0 }}</span>
        </button>
      </nav>
      <div class="sidebar-bottom">
        <div class="sidebar-tip">
          <Keyboard :size="17" /><span>Find a thought</span><kbd>{{ shortcut }} K</kbd>
        </div>
        <button
          class="theme-toggle"
          @click="theme = theme === 'dark' ? 'light' : 'dark'"
          :aria-label="theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'"
        >
          <Moon v-if="theme === 'dark'" :size="17" /><Sun v-else :size="17" /><span
            >{{ theme === 'dark' ? 'Dark' : 'Light' }} appearance</span
          ><span class="theme-indicator" aria-hidden="true"></span>
        </button>
        <div class="workspace-summary">
          {{ stats.totalNotes }} {{ stats.totalNotes === 1 ? 'note' : 'notes' }} in your workspace
        </div>
      </div>
    </aside>
    <main class="main" :inert="modalOpen || menu">
      <div class="topbar">
        <div class="location">
          <button
            ref="menuButton"
            class="icon-button mobile-menu"
            aria-label="Open navigation"
            :aria-expanded="menu"
            aria-controls="navigation"
            @click="openMenu"
          >
            <Menu :size="20" /></button
          ><BookOpen class="desktop-mark" :size="17" /><span>Workspace</span
          ><ChevronRight :size="14" /><strong>{{ section }}</strong>
        </div>
        <span class="shared-label"><Globe2 :size="14" /> Shared demo</span>
      </div>
      <div class="content-wrap">
        <header class="page-header">
          <div>
            <h1>{{ section }}</h1>
            <p>{{ description }}</p>
          </div>
          <button ref="newButton" class="primary-button" @click="openEditor()">
            <Plus :size="18" /> New note
          </button>
        </header>
        <section id="notes" class="notes-section" aria-label="Notes" tabindex="-1">
          <div class="toolbar">
            <div class="search-wrap">
              <Search :size="18" /><input
                ref="searchInput"
                v-model="search"
                type="search"
                aria-label="Search notes"
                placeholder="Search titles and notes…"
              /><button
                v-if="search"
                class="icon-button"
                aria-label="Clear search"
                @click="
                  search = '';
                  searchInput?.focus();
                "
              >
                <X :size="16" /></button
              ><kbd v-else>{{ shortcut }} K</kbd>
            </div>
            <div class="toolbar-right">
              <div class="sort-wrap">
                <ArrowUpDown :size="16" /><select v-model="sort" aria-label="Sort notes">
                  <option value="updated">Last edited</option>
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                  <option value="title-asc">Title A–Z</option>
                  <option value="title-desc">Title Z–A</option>
                </select>
              </div>
              <div class="view-switch" role="group" aria-label="Note layout">
                <button
                  :class="{ selected: view === 'grid' }"
                  class="icon-button"
                  aria-label="Grid view"
                  data-tooltip="Grid view"
                  :aria-pressed="view === 'grid'"
                  @click="view = 'grid'"
                >
                  <LayoutGrid :size="17" /></button
                ><button
                  :class="{ selected: view === 'list' }"
                  class="icon-button"
                  aria-label="List view"
                  data-tooltip="List view"
                  :aria-pressed="view === 'list'"
                  @click="view = 'list'"
                >
                  <List :size="18" />
                </button>
              </div>
            </div>
          </div>
          <div class="results-line" role="status" aria-live="polite">
            <span>{{
              loading
                ? 'Finding your notes…'
                : error
                  ? 'Unable to load notes'
                  : notes.length +
                    (notes.length === 1 ? ' note' : ' notes') +
                    (search ? ' found' : '')
            }}</span
            ><span v-if="search" class="search-summary">Matching “{{ search }}”</span
            ><span v-else>Make room for your next idea.</span>
          </div>
          <div v-if="loading" class="notes-grid skeleton-grid" aria-hidden="true">
            <div v-for="n in 6" :key="n" class="skeleton-card"><i></i><i></i><i></i><i></i></div>
          </div>
          <div v-else-if="error" class="empty-state error-state" role="alert">
            <CircleAlert :size="30" />
            <h2>Your notes couldn’t load</h2>
            <p>{{ error }}</p>
            <button class="secondary-button" @click="load">Try again</button>
          </div>
          <div v-else-if="!notes.length" class="empty-state">
            <div class="empty-paper">
              <Search v-if="search" :size="30" /><Star
                v-else-if="section === 'Favorites'"
                :size="30"
              /><PenLine v-else :size="30" />
            </div>
            <h2>
              {{
                search
                  ? 'No matching notes'
                  : section === 'Favorites'
                    ? 'Keep the good ones close'
                    : section === 'All Notes'
                      ? 'Your next idea starts here.'
                      : 'A little space for ' + section.toLowerCase() + '.'
              }}
            </h2>
            <p>
              {{
                search
                  ? 'Try a different word, or clear your search to see your notes again.'
                  : section === 'Favorites'
                    ? 'Star any note and it will be waiting for you here.'
                    : 'A passing thought. A plan for tomorrow. Write it down, and come back when you need it.'
              }}
            </p>
            <button v-if="search" class="secondary-button" @click="search = ''">Clear search</button
            ><button
              v-else-if="section === 'Favorites'"
              class="secondary-button"
              @click="selectSection('All Notes')"
            >
              Explore your notes</button
            ><button v-else class="primary-button" @click="openEditor()">
              <Plus :size="17" /> Write your first note</button
            ><span v-if="!search && section !== 'Favorites'" class="empty-hint"
              >Start with a title. The rest can follow.</span
            >
          </div>
          <div v-else class="notes-grid" :class="{ 'list-view': view === 'list' }">
            <article v-for="note in notes" :key="note.id" class="note-card">
              <div class="card-top">
                <span class="badge"
                  ><span class="category-dot" :class="note.category.toLowerCase()"></span
                  >{{ note.category }}</span
                ><button
                  class="icon-button star-button"
                  :class="{ starred: note.is_favorite }"
                  :aria-label="(note.is_favorite ? 'Remove favorite: ' : 'Favorite: ') + note.title"
                  :data-tooltip="note.is_favorite ? 'Remove favorite' : 'Favorite'"
                  :aria-pressed="!!note.is_favorite"
                  :disabled="note.busy"
                  @click="favorite(note)"
                >
                  <Star :size="17" :fill="note.is_favorite ? 'currentColor' : 'none'" />
                </button>
              </div>
              <button
                class="note-body"
                :aria-label="'Open ' + note.title"
                @click="openEditor(note)"
              >
                <h2>{{ note.title }}</h2>
                <p>{{ note.content || 'An open page. Keep writing…' }}</p>
              </button>
              <div class="card-footer">
                <time
                  :datetime="note.updated_at"
                  :title="'Last edited ' + new Date(note.updated_at).toLocaleString()"
                  >{{
                    new Date(note.updated_at).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })
                  }}</time
                >
                <div class="card-actions">
                  <button
                    class="icon-button"
                    :aria-label="'Edit ' + note.title"
                    data-tooltip="Edit note"
                    @click="openEditor(note)"
                  >
                    <Pencil :size="16" /></button
                  ><button
                    class="icon-button delete-icon"
                    :aria-label="'Delete ' + note.title"
                    data-tooltip="Delete note"
                    @click="confirmDelete(note)"
                  >
                    <Trash2 :size="16" />
                  </button>
                </div>
              </div>
            </article>
          </div>
        </section>
        <footer class="demo-notice">
          <Globe2 :size="16" />
          <p>
            This is a shared demo. Anyone with access can read, change, or delete notes. Please keep
            sensitive information out.
          </p>
        </footer>
      </div>
    </main>
    <Transition name="editor"
      ><div v-if="editor" class="editor-backdrop" @click.self="closeEditor">
        <section
          class="dialog editor-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="editor-title"
          :aria-busy="saving"
        >
          <form @submit.prevent="save" novalidate>
            <div class="editor-bar">
              <button
                type="button"
                class="icon-button"
                aria-label="Close editor"
                data-tooltip="Back to notes · Esc"
                @click="closeEditor"
              >
                <ArrowLeft :size="20" />
              </button>
              <h2 id="editor-title">{{ editing ? 'Edit note' : 'New note' }}</h2>
              <span class="save-state"
                ><span class="status-dot" :class="{ unsaved: dirty }"></span
                >{{ saving ? 'Saving…' : dirty ? 'Unsaved changes' : 'Ready to write' }}</span
              ><button class="primary-button" :disabled="saving">
                <Check :size="17" />{{ saving ? 'Saving…' : 'Save note' }}
              </button>
            </div>
            <div class="writing-page">
              <div class="editor-meta">
                <label for="category">Filed under</label
                ><select id="category" v-model="form.category" :disabled="saving">
                  <option v-for="category in categories" :key="category">{{ category }}</option>
                </select>
              </div>
              <label for="title" class="sr-only">Note title (required)</label
              ><input
                id="title"
                ref="titleInput"
                v-model="form.title"
                class="title-input"
                maxlength="120"
                placeholder="Untitled note"
                required
                :disabled="saving"
                :aria-invalid="!!formError"
                :aria-describedby="formError ? 'form-error' : undefined"
              />
              <p v-if="formError" id="form-error" class="form-error" role="alert">
                <CircleAlert :size="16" />{{ formError }}
              </p>
              <label for="content" class="sr-only">Note content</label
              ><textarea
                id="content"
                v-model="form.content"
                :disabled="saving"
                maxlength="20000"
                placeholder="Let your thoughts take shape…"
              ></textarea>
            </div>
            <div class="editor-footer">
              <span
                >{{ words }} {{ words === 1 ? 'word' : 'words'
                }}<span class="character-count">
                  · {{ form.content.length.toLocaleString() }} / 20,000 characters</span
                ></span
              ><span class="save-shortcut"
                ><kbd>{{ shortcut }} S</kbd> to save</span
              ><button type="button" class="text-button" :disabled="saving" @click="closeEditor">
                Cancel
              </button>
            </div>
          </form>
        </section>
      </div></Transition
    >
    <div v-if="deleting" class="modal-backdrop" @click.self="closeDelete">
      <section
        class="dialog confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-title"
        aria-describedby="delete-description"
      >
        <div class="delete-symbol"><Trash2 :size="24" /></div>
        <h2 id="delete-title">Delete this note?</h2>
        <p id="delete-description">
          “{{ deleting.title }}” will be permanently deleted. This can’t be undone.
        </p>
        <div class="dialog-actions">
          <button class="secondary-button cancel-button" :disabled="saving" @click="closeDelete">
            Keep note</button
          ><button class="danger-button" :disabled="saving" @click="remove">
            {{ saving ? 'Deleting…' : 'Delete note' }}
          </button>
        </div>
      </section>
    </div>
    <div class="toast-stack" aria-live="polite" aria-atomic="true">
      <div v-for="item in toasts" :key="item.id" class="toast" :class="item.kind">
        <CircleAlert v-if="item.kind === 'error'" :size="18" /><Check v-else :size="18" /><span>{{
          item.message
        }}</span
        ><button
          class="icon-button"
          aria-label="Dismiss notification"
          @click="toasts = toasts.filter((t) => t.id !== item.id)"
        >
          <X :size="16" />
        </button>
      </div>
    </div>
  </div>
</template>
