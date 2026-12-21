import { useState } from 'react';
import { BookOpen, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { useWorkspaceStore } from '../../stores/workspaceStore';
import { Button, Modal, PageHeader } from '../../components/ui/Primitives';

export function ResearchPage() {
  const papers = useWorkspaceStore((s) => s.papers);
  const addPaper = useWorkspaceStore((s) => s.addPaper);
  const updatePaperNotes = useWorkspaceStore((s) => s.updatePaperNotes);

  const [selectedId, setSelectedId] = useState(papers[0]?.id ?? '');
  const [notesDraft, setNotesDraft] = useState(papers[0]?.notes ?? '');
  const [addOpen, setAddOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newAuthors, setNewAuthors] = useState('');
  const [newAbstract, setNewAbstract] = useState('');

  const selected = papers.find((p) => p.id === selectedId) ?? papers[0];

  const handleSelect = (id: string) => {
    setSelectedId(id);
    const p = papers.find((x) => x.id === id);
    setNotesDraft(p?.notes ?? '');
  };

  const handleAddPaper = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newAbstract.trim()) {
      toast.error('Enter both a title and abstract.');
      return;
    }
    const id = `paper-${Date.now()}`;
    addPaper({
      id,
      title: newTitle.trim(),
      authors: newAuthors.trim() || 'Uploaded document',
      year: new Date().getFullYear(),
      venue: 'Workspace upload',
      status: 'unread',
      abstract: newAbstract.trim(),
      sourceExcerpts: ['Uploaded abstract awaiting excerpt indexing.'],
      aiSuggestions: ['Connect backend document parsing to extract structured literature citations.'],
      notes: '',
      citations: [],
    });
    setSelectedId(id);
    setNotesDraft('');
    setNewTitle('');
    setNewAuthors('');
    setNewAbstract('');
    setAddOpen(false);
    toast.success('Added research paper to workspace.');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Research Workspace"
        description="Read papers alongside source-backed excerpts, personal notes, and clearly separated AI suggestions."
        actions={
          <Button variant="primary" onClick={() => setAddOpen(true)}>
            <Plus className="w-4 h-4" />
            Add paper
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Paper List */}
        <div className="space-y-2">
          {papers.map((paper) => (
            <button
              key={paper.id}
              type="button"
              onClick={() => handleSelect(paper.id)}
              className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                selected?.id === paper.id
                  ? 'border-[var(--nr-accent)] bg-[var(--nr-accent-subtle)]'
                  : 'border-[var(--nr-border)] bg-[var(--nr-surface)] hover:border-[var(--nr-border-strong)]'
              }`}
            >
              <div className="flex items-center gap-1.5 text-[11px] text-[var(--nr-fg-muted)] mb-1">
                <BookOpen className="w-3.5 h-3.5" />
                <span>{paper.venue}</span>
                <span>·</span>
                <span>{paper.year}</span>
              </div>
              <div className="text-sm font-medium text-[var(--nr-fg)] leading-snug">{paper.title}</div>
              <div className="mt-1 text-xs text-[var(--nr-fg-muted)]">{paper.authors}</div>
            </button>
          ))}
        </div>

        {/* Reading Pane */}
        {selected && (
          <div className="lg:col-span-2 space-y-5">
            <article className="rounded-xl border border-[var(--nr-border)] bg-[var(--nr-surface)] p-6 space-y-4">
              <div>
                <div className="text-xs text-[var(--nr-fg-muted)]">
                  {selected.authors} · {selected.venue} ({selected.year})
                </div>
                <h2 className="mt-1.5 text-xl font-semibold text-[var(--nr-fg)]">{selected.title}</h2>
              </div>
              <p className="text-sm text-[var(--nr-fg-secondary)] leading-relaxed">{selected.abstract}</p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[var(--nr-border)]">
                <div>
                  <h3 className="text-xs font-semibold text-[var(--nr-fg)] mb-2">Source-backed excerpts</h3>
                  <ul className="space-y-2 text-xs text-[var(--nr-fg-secondary)] leading-relaxed list-disc pl-4">
                    {selected.sourceExcerpts.map((ex, i) => (
                      <li key={i}>{ex}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-[var(--nr-fg)] mb-2">AI suggestions (non-authoritative)</h3>
                  <ul className="space-y-2 text-xs text-[var(--nr-fg-muted)] leading-relaxed list-disc pl-4">
                    {selected.aiSuggestions.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {selected.citations.length > 0 && (
                <div className="pt-3 border-t border-[var(--nr-border)]">
                  <h3 className="text-xs font-semibold text-[var(--nr-fg)] mb-1.5">Citations</h3>
                  <ul className="text-xs font-mono text-[var(--nr-fg-muted)] space-y-1">
                    {selected.citations.map((c, i) => (
                      <li key={i}>[{i + 1}] {c}</li>
                    ))}
                  </ul>
                </div>
              )}
            </article>

            <div className="rounded-xl border border-[var(--nr-border)] bg-[var(--nr-surface)] p-5 space-y-3">
              <label htmlFor="paper-notes" className="block text-sm font-semibold text-[var(--nr-fg)]">
                Research notes
              </label>
              <textarea
                id="paper-notes"
                rows={3}
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                placeholder="Record takeaways, experimental hypotheses, or open questions..."
                className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-sm text-[var(--nr-fg)]"
              />
              <div className="flex justify-end">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    updatePaperNotes(selected.id, notesDraft);
                    toast.success('Saved research notes.');
                  }}
                >
                  Save notes
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add research paper">
        <form onSubmit={handleAddPaper} className="space-y-4">
          <div>
            <label htmlFor="p-title" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1">
              Paper title
            </label>
            <input
              id="p-title"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-sm text-[var(--nr-fg)]"
            />
          </div>
          <div>
            <label htmlFor="p-authors" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1">
              Authors
            </label>
            <input
              id="p-authors"
              value={newAuthors}
              onChange={(e) => setNewAuthors(e.target.value)}
              className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-sm text-[var(--nr-fg)]"
            />
          </div>
          <div>
            <label htmlFor="p-abstract" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1">
              Abstract or summary text
            </label>
            <textarea
              id="p-abstract"
              rows={4}
              value={newAbstract}
              onChange={(e) => setNewAbstract(e.target.value)}
              className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-sm text-[var(--nr-fg)]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Add to workspace
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
