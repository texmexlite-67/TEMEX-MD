import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from '../lib/store';

export function Toasts() {
  const { toasts, dismiss } = useStore();

  return (
    <div className="pointer-events-none fixed bottom-4 left-1/2 z-[70] flex w-full max-w-sm -translate-x-1/2 flex-col gap-2 px-4">
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <motion.button
            key={t.id}
            layout
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            onClick={() => dismiss(t.id)}
            className={`pointer-events-auto flex w-full items-center gap-2 rounded-[calc(var(--radius)-6px)] border px-3 py-2.5 text-left text-[12.5px] backdrop-blur-xl ${
              t.kind === 'err'
                ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                : 'border-[rgb(var(--accent)/0.4)] bg-[color-mix(in_oklab,var(--surface)_92%,transparent)] text-[var(--ink)]'
            }`}
          >
            <span className={`size-1.5 shrink-0 rounded-full ${t.kind === 'err' ? 'bg-rose-400' : 'bg-[rgb(var(--accent))]'}`} />
            <span className="flex-1">{t.msg}</span>
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  );
}
