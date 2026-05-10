import { Link } from 'react-router-dom';
import { EmptyBlock } from '@/shared/ui/StateBlock';
import { Button } from '@/shared/ui/Button';

export function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-background p-6">
      <div className="w-full max-w-xl">
        <EmptyBlock
          title="Page not found"
          detail="The route is not part of the recruiter workspace."
          action={
            <Link to="/jobs">
              <Button variant="primary">Go to jobs</Button>
            </Link>
          }
        />
      </div>
    </main>
  );
}
