import AppLayout from '@/components/feature/AppLayout';

interface PlaceholderProps {
  title: string;
  description: string;
  icon: string;
}

export default function PlaceholderPage({ title, description, icon }: PlaceholderProps) {
  return (
    <AppLayout>
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center animate-fade-in">
        <div className="w-20 h-20 rounded-2xl bg-primary-500/10 flex items-center justify-center mb-6">
          <i className={`${icon} text-3xl text-primary-400`} />
        </div>
        <h1 className="text-2xl font-bold text-foreground-50 mb-2">{title}</h1>
        <p className="text-sm text-foreground-500 max-w-[400px]">{description}</p>
        <div className="mt-8 px-4 py-2 rounded-full bg-background-200/60 border border-background-300/50 text-xs text-foreground-500">
          Coming in Phase 2
        </div>
      </div>
    </AppLayout>
  );
}