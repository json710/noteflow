<script setup>
import { ref, computed, watch, onMounted, nextTick } from 'vue';
import { BookOpen, Star, Plus, Search, X, LayoutGrid, List, Menu, Sun, Moon, Pencil, Trash2, FileText, FolderOpen, Sparkles, ArrowUpDown } from 'lucide-vue-next';
import { notesApi } from './services/notesApi.js';
const categories = ['Personal', 'Work', 'Study', 'Ideas', 'Uncategorized'];
const section = ref('All Notes'), search = ref(''), sort = ref('updated'), notes = ref([]), stats = ref({ totalNotes: 0, favoriteNotes: 0, categoryCount: 0, categories: {} });
const loading = ref(true), error = ref(''), menu = ref(false), editor = ref(false), deleting = ref(null), saving = ref(false), titleInput = ref(null), formError = ref('');
const form = ref({ title: '', content: '', category: 'Uncategorized' }), initial = ref(''), editing = ref(null), returnFocus = ref(null), toasts = ref([]);
const view = ref(localStorage.getItem('noteflow-view') || 'grid');
const theme = ref(localStorage.getItem('noteflow-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
watch(theme, value => { document.documentElement.dataset.theme = value; localStorage.setItem('noteflow-theme', value); }, { immediate: true });
watch(view, value => localStorage.setItem('noteflow-view', value));
const description = computed(() => section.value === 'Favorites' ? 'Your most important thoughts, all in one place.' : section.value === 'All Notes' ? 'Your ideas, thoughts, and everything in between.' : `Everything you have saved in ${section.value}.`);
let sequence = 0, timer;
async function load() {
  const current = ++sequence; loading.value = true; error.value = '';
  const query = new URLSearchParams({ sort: sort.value });
  if (search.value.trim()) query.set('search', search.value.trim());
  if (section.value === 'Favorites') query.set('favorite', 'true');
  else if (categories.includes(section.value)) query.set('category', section.value);
  try { const [list, counts] = await Promise.all([notesApi.list(query), notesApi.stats()]); if (current === sequence) { notes.value = list; stats.value = counts; } }
  catch (e) { if (current === sequence) error.value = e.message; }
  finally { if (current === sequence) loading.value = false; }
}
watch([section, sort], load);
watch(search, () => { clearTimeout(timer); sequence++; timer = setTimeout(load, 200); });
function toast(message, kind = 'success') { const id = Date.now() + Math.random(); toasts.value.push({ id, message, kind }); setTimeout(() => toasts.value = toasts.value.filter(t => t.id !== id), 4500); }
function selectSection(value) { section.value = value; menu.value = false; }
function openEditor(note = null) { returnFocus.value = document.activeElement; editing.value = note; form.value = note ? { title: note.title, content: note.content, category: note.category } : { title: '', content: '', category: categories.includes(section.value) ? section.value : 'Uncategorized' }; initial.value = JSON.stringify(form.value); formError.value = ''; editor.value = true; nextTick(() => titleInput.value?.focus()); }
function closeEditor() { if (saving.value) return; if (JSON.stringify(form.value) !== initial.value && !window.confirm('Discard your unsaved changes?')) return; editor.value = false; nextTick(() => returnFocus.value?.focus()); }
async function save() { if (saving.value) return; if (!form.value.title.trim()) { formError.value = 'Please enter a title.'; titleInput.value?.focus(); return; } formError.value = ''; saving.value = true; try { if (editing.value) await notesApi.update(editing.value.id, form.value); else await notesApi.create(form.value); toast(editing.value ? 'Note updated successfully' : 'Note created successfully'); editor.value = false; nextTick(() => returnFocus.value?.focus()); await load(); } catch (e) { formError.value = e.message; toast(e.message, 'error'); } finally { saving.value = false; } }
async function favorite(note) { if (note.busy) return; note.busy = true; try { await notesApi.favorite(note.id, !note.is_favorite); toast(note.is_favorite ? 'Removed from favorites' : 'Added to favorites'); await load(); } catch (e) { note.busy = false; toast(e.message, 'error'); } }
function confirmDelete(note) { returnFocus.value = document.activeElement; deleting.value = note; nextTick(() => document.querySelector('.dialog .cancel-button')?.focus()); }
function closeDelete() { if (saving.value) return; deleting.value = null; nextTick(() => returnFocus.value?.focus()); }
async function remove() { if (saving.value) return; saving.value = true; try { await notesApi.remove(deleting.value.id); deleting.value = null; toast('Note deleted successfully'); await load(); } catch (e) { toast(e.message, 'error'); } finally { saving.value = false; } }
function onKey(event) { if (event.key === 'Escape') { if (deleting.value) closeDelete(); else if (editor.value) closeEditor(); else menu.value = false; } if (event.key === 'Tab' && (editor.value || deleting.value)) { const dialog = document.querySelector('.dialog'); const items = [...dialog.querySelectorAll('button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled)')]; if (!items.length) return; if (event.shiftKey && document.activeElement === items[0]) { event.preventDefault(); items.at(-1).focus(); } else if (!event.shiftKey && document.activeElement === items.at(-1)) { event.preventDefault(); items[0].focus(); } } }
onMounted(load);
</script>

<template>
  <div class="app-shell" @keydown="onKey">
    <div v-if="menu" class="sidebar-overlay" @click="menu = false"></div>
    <aside class="sidebar" :class="{ 'sidebar-open': menu }">
      <div class="brand"><span class="brand-icon"><BookOpen :size="20" /></span><span>NoteFlow<small>YOUR PERSONAL WORKSPACE</small></span><button class="icon-button mobile-close" aria-label="Close navigation" @click="menu = false"><X :size="18" /></button></div>
      <div class="nav-label">WORKSPACE</div>
      <nav aria-label="Main navigation">
        <button class="nav-item" :class="{ active: section === 'All Notes' }" @click="selectSection('All Notes')"><FileText :size="18"/> All Notes <span>{{ stats.totalNotes }}</span></button>
        <button class="nav-item" :class="{ active: section === 'Favorites' }" @click="selectSection('Favorites')"><Star :size="18"/> Favorites <span>{{ stats.favoriteNotes }}</span></button>
        <div class="nav-label categories-label">CATEGORIES</div>
        <button v-for="category in categories" :key="category" class="nav-item" :class="{ active: section === category }" @click="selectSection(category)"><span class="category-dot" :class="category.toLowerCase()"></span>{{ category }}<span>{{ stats.categories[category] || 0 }}</span></button>
      </nav>
      <div class="sidebar-bottom"><div class="theme-row"><span><Sun :size="17"/> Appearance</span><button class="icon-button" :aria-label="theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'" @click="theme = theme === 'dark' ? 'light' : 'dark'"><Moon v-if="theme === 'light'" :size="18"/><Sun v-else :size="18"/></button></div><p>Made for your best ideas <span>✦</span></p></div>
    </aside>
    <main class="main">
      <div class="mobile-top"><button class="icon-button" aria-label="Open navigation" @click="menu = true"><Menu :size="22"/></button><span>NoteFlow</span></div>
      <div class="content-wrap">
        <div class="eyebrow"><span>WORKSPACE</span><span>/</span><span>{{ section.toUpperCase() }}</span></div>
        <header class="page-header"><div><h1>{{ section }}</h1><p>{{ description }}</p></div><button class="primary-button" @click="openEditor()"><Plus :size="18"/> New Note</button></header>
        <div class="demo-notice">This is a shared demo. Notes are visible to everyone and can be changed or deleted by other visitors.</div>
        <section class="stats" aria-label="Workspace statistics">
          <div class="stat-card"><span class="stat-icon violet"><FileText :size="19"/></span><div><p>Total notes</p><strong>{{ stats.totalNotes }}</strong></div><span class="stat-caption">YOUR COLLECTION</span></div>
          <div class="stat-card"><span class="stat-icon amber"><Star :size="19"/></span><div><p>Favorites</p><strong>{{ stats.favoriteNotes }}</strong></div><span class="stat-caption">SAVED FOR LATER</span></div>
          <div class="stat-card"><span class="stat-icon blue"><FolderOpen :size="19"/></span><div><p>Categories</p><strong>{{ stats.categoryCount }}</strong></div><span class="stat-caption">IN USE</span></div>
        </section>
        <section class="notes-section" aria-label="Notes"><div class="section-heading"><div><h2>Your notes <span>{{ notes.length }}</span></h2><p>A little space for everything on your mind.</p></div></div>
          <div class="toolbar"><div class="search-wrap"><Search :size="18"/><input v-model="search" aria-label="Search notes" placeholder="Search your notes..."/><button v-if="search" class="icon-button" aria-label="Clear search" @click="search = ''"><X :size="16"/></button><kbd v-else>⌕</kbd></div><div class="toolbar-right"><div class="sort-wrap"><ArrowUpDown :size="16"/><select v-model="sort" aria-label="Sort notes"><option value="updated">Recently updated</option><option value="newest">Recently created</option><option value="oldest">Oldest created</option><option value="title-asc">Title A–Z</option><option value="title-desc">Title Z–A</option></select></div><div class="view-switch"><button :class="{ selected: view === 'grid' }" class="icon-button" aria-label="Grid view" :aria-pressed="view === 'grid'" @click="view = 'grid'"><LayoutGrid :size="17"/></button><button :class="{ selected: view === 'list' }" class="icon-button" aria-label="List view" :aria-pressed="view === 'list'" @click="view = 'list'"><List :size="18"/></button></div></div></div>
          <div v-if="loading" class="state" role="status">Loading your notes…</div><div v-else-if="error" class="state" role="alert"><p>{{ error }}</p><button class="secondary-button" @click="load">Try again</button></div>
          <div v-else-if="!notes.length" class="empty-state"><div class="empty-icon"><Sparkles :size="25"/></div><h3>{{ search ? 'No notes found' : section === 'Favorites' ? 'No favorites yet' : section === 'All Notes' ? 'A fresh page awaits' : 'Nothing here yet' }}</h3><p>{{ search ? 'Try a different search term or clear your search.' : section === 'Favorites' ? 'Star a note to keep it close at hand.' : 'Capture an idea, make a plan, or write something down.' }}</p><button v-if="search" class="secondary-button" @click="search = ''">Clear search</button><button v-else-if="section !== 'Favorites'" class="primary-button" @click="openEditor()"><Plus :size="17"/> Create your first note</button></div>
          <div v-else class="notes-grid" :class="{ 'list-view': view === 'list' }"><article v-for="note in notes" :key="note.id" class="note-card"><div class="card-top"><span class="badge" :class="note.category.toLowerCase()"><span class="category-dot" :class="note.category.toLowerCase()"></span>{{ note.category }}</span><button class="icon-button star-button" :class="{ starred: note.is_favorite }" :aria-label="note.is_favorite ? 'Remove from favorites' : 'Add to favorites'" :aria-pressed="note.is_favorite" :disabled="note.busy" @click="favorite(note)"><Star :size="18" :fill="note.is_favorite ? 'currentColor' : 'none'"/></button></div><button class="note-body" @click="openEditor(note)"><h3>{{ note.title }}</h3><p>{{ note.content || 'No additional content' }}</p></button><div class="card-footer"><span>Updated {{ new Date(note.updated_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) }}</span><div><button class="icon-button" :aria-label="`Edit ${note.title}`" @click="openEditor(note)"><Pencil :size="16"/></button><button class="icon-button delete-icon" :aria-label="`Delete ${note.title}`" @click="confirmDelete(note)"><Trash2 :size="16"/></button></div></div></article></div>
        </section><footer>Thoughtfully organized, effortlessly yours. <span>✦</span></footer>
      </div>
    </main>
    <Transition><div v-if="editor" class="modal-backdrop" @click.self="closeEditor"><section class="dialog editor-dialog" role="dialog" aria-modal="true" aria-labelledby="editor-title"><div class="dialog-heading"><div><h2 id="editor-title">{{ editing ? 'Edit note' : 'Create a note' }}</h2><p>Give your thoughts a place to live.</p></div><button class="icon-button" aria-label="Close editor" @click="closeEditor"><X :size="20"/></button></div><form @submit.prevent="save"><label for="title">Title <span>*</span></label><input id="title" ref="titleInput" v-model="form.title" maxlength="120" placeholder="Give your note a title" :aria-invalid="!!formError" :aria-describedby="formError ? 'form-error' : undefined"/><div class="field-hint">{{ form.title.length }} / 120</div><p v-if="formError" id="form-error" class="form-error" role="alert">{{ formError }}</p><label for="category">Category</label><select id="category" v-model="form.category"><option v-for="category in categories" :key="category">{{ category }}</option></select><label for="content">Content</label><textarea id="content" v-model="form.content" maxlength="20000" placeholder="Start writing here..."></textarea><div class="field-hint">{{ form.content.length }} / 20,000</div><div class="dialog-actions"><button type="button" class="secondary-button" @click="closeEditor">Cancel</button><button class="primary-button" :disabled="saving">{{ saving ? 'Saving…' : editing ? 'Save changes' : 'Create note' }}</button></div></form></section></div></Transition>
    <Transition><div v-if="deleting" class="modal-backdrop" @click.self="closeDelete"><section class="dialog confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="delete-title" aria-describedby="delete-description"><div class="delete-symbol"><Trash2 :size="22"/></div><h2 id="delete-title">Delete this note?</h2><p id="delete-description">“{{ deleting.title }}” will be permanently deleted. This action cannot be undone.</p><div class="dialog-actions"><button class="secondary-button cancel-button" @click="closeDelete">Cancel</button><button class="danger-button" :disabled="saving" @click="remove">{{ saving ? 'Deleting…' : 'Delete note' }}</button></div></section></div></Transition>
    <div class="toast-stack" aria-live="polite"><div v-for="item in toasts" :key="item.id" class="toast" :class="item.kind"><span>{{ item.message }}</span><button class="icon-button" aria-label="Dismiss notification" @click="toasts = toasts.filter(t => t.id !== item.id)"><X :size="16"/></button></div></div>
  </div>
</template>
