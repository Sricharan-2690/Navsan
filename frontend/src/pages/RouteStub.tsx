import { Construction } from 'lucide-react';
import { EmptyBlock } from '@/shared/ui/StateBlock';

export function RouteStub({ title }: { title: string }) {
  return (
    <main className="grid min-h-screen place-items-center bg-background p-6">
      <div className="w-full max-w-xl">
        <EmptyBlock
          title={title}
          detail="This route is reserved so existing links do not break while the surface is being built out."
          action={<Construction className="mx-auto h-5 w-5 text-muted" />}
        />
      </div>
    </main>
  );
}
