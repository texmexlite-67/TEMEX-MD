import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from '../lib/store';
import type { Member, Role } from '../types';

const ROLES: Role[] = ['member', 'dev', 'mod', 'admin', 'designer', 'owner'];

export function MemberForm() {
  const { formOpen, setFormOpen, addMember, theme } = useStore();
  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [title, setTitle] = useState('');
  const [bio, setBio] = useState('');
  const [role, setRole] = useState<Role>('member');
  const [skills, setSkills] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const id = `${handle.trim() || name.trim().toLowerCase().replace(/\s+/g, '-')}-${Date.now().toString(36)}`;
    const m: Member = {
      id,
      name: name.trim(),
      handle: handle.trim() || name.trim().toLowerCase().replace(/\s+/g, ''),
      role,
      title: title.trim() || 'Contributor',
      avatar: name.trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase(),
      location: '—',
      timezone: 'UTC',
      joined: new Date().toISOString().slice(0, 7),
      status: 'online',
      bio: bio.trim() || 'New to the roster.',
      skills: skills.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 6),
      badges: ['New'],
      stats: { commands: 0, commits: 0, uptime: 100, groups: 0 },
      socials: {},
    };

    addMember(m);
    setFormOpen(false);
    setName(''); setHandle(''); setTitle(''); setBio(''); setSkills(''); setRole('member');
  };

  const dur = theme.motion ? 0.22 : 0;

  return (
    <AnimatePresence>
      {formOpen && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: dur }}
          onClick={() => setFormOpen(false)}
          className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/65 p-4 backdrop-blur-sm"
        >
          <motion.form
            onSubmit={submit}
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}
            transition={{ duration: dur, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="card my-8 w-full max-w-md p-5"
          >
            <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold">Join the roster</h3>
            <p className="mt-1 text-[12px] text-[var(--muted)]">Stored locally in your browser — nothing leaves this page.</p>

            <div className="mt-4 space-y-3">
              <label className="block">
                <span className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.16em] text-[var(--faint)]">Name *</span>
                <input value={name} onChange={(e) => setName(e.target.value)} required className="input mt-1" placeholder="Amina W." />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.16em] text-[var(--faint)]">Handle</span>
                  <input value={handle} onChange={(e) => setHandle(e.target.value)} className="input mt-1" placeholder="amina" />
                </label>
                <label className="block">
                  <span className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.16em] text-[var(--faint)]">Role</span>
                  <select value={role} onChange={(e) => setRole(e.target.value as Role)} className="input mt-1 capitalize">
                    {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                </label>
              </div>
              <label className="block">
                <span className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.16em] text-[var(--faint)]">Title</span>
                <input value={title} onChange={(e) => setTitle(e.target.value)} className="input mt-1" placeholder="Backend · Media" />
              </label>
              <label className="block">
                <span className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.16em] text-[var(--faint)]">Bio</span>
                <textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={2} className="input mt-1 resize-none" placeholder="What you work on" />
              </label>
              <label className="block">
                <span className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.16em] text-[var(--faint)]">Skills (comma separated)</span>
                <input value={skills} onChange={(e) => setSkills(e.target.value)} className="input mt-1" placeholder="Node, React, ffmpeg" />
              </label>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setFormOpen(false)} className="btn btn-ghost">Cancel</button>
              <button type="submit" className="btn btn-accent">Add member</button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
