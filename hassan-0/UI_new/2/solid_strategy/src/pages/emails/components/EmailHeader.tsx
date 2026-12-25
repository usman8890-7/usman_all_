export default function EmailHeader() {
  return (
    <div className="text-center mb-8">
      <div className="flex items-center justify-center gap-3 mb-4">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center relative overflow-hidden"
          style={{ background: 'oklch(var(--primary-500))' }}
        >
          <span className="text-white font-black text-lg leading-none" style={{ fontFamily: 'var(--font-heading)' }}>S</span>
        </div>
        <span className="text-xl font-bold tracking-tight" style={{ color: 'oklch(var(--foreground-50))', fontFamily: 'var(--font-heading)' }}>
          Solid <span style={{ color: 'oklch(var(--primary-500))' }}>Strategy</span>
        </span>
      </div>
    </div>
  );
}