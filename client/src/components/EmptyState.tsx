import { Card, CardContent } from '@/components/ui/card';

export const EmptyState = ({ message }: { message: string }) => (
  <Card className="rounded-3xl border-zinc-200/80 bg-card/85 dark:border-zinc-700/80">
    <CardContent className="p-8 text-center text-zinc-500 dark:text-zinc-400">{message}</CardContent>
  </Card>
);
