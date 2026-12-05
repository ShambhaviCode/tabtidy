import { X } from 'lucide-react';
import { getEnv } from '@/app/env';
import { useData, useNow, timeAgo } from '@/hooks/useApp';
import { IconButton } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/overlays';
import { TabRow } from '@/components/TabBits';

export function FavoritesView({ header }: { header: React.ReactNode }) {
  const env = getEnv();
  const data = useData();
  const toast = useToast();
  const now = useNow();
  return (
    <div>
      {header}
      {data.favorites.length === 0 ? (
        <div className="rounded-[20px] border border-dashed border-line-strong px-6 py-14 text-center">
          <h2 className="display text-[24px]">No favorites yet</h2>
          <p className="mx-auto mt-2 max-w-[400px] text-[14px] text-muted">In All tabs, hover a tab and press the star. Favorites are pages you return to often: a dashboard, a syllabus, a doc.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-x-3 rounded-[18px] border border-line bg-surface p-2 shadow-card max-lg:grid-cols-1">
          {data.favorites.map((f) => (
            <TabRow
              key={f.id}
              url={f.url}
              title={f.title}
              sub={`Starred ${timeAgo(f.createdAt, now)}`}
              onActivate={() => void env.browser.createTab({ url: f.url, active: true })}
              right={
                <IconButton
                  size="sm"
                  label={`Remove ${f.title} from favorites`}
                  onClick={async () => {
                    const list = await env.repo.favorites();
                    await env.repo.saveFavorites(list.filter((x) => x.id !== f.id));
                    toast({ message: 'Removed from favorites', action: { label: 'Undo', run: async () => env.repo.saveFavorites([f, ...(await env.repo.favorites())]) } });
                  }}
                >
                  <X size={14} />
                </IconButton>
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
