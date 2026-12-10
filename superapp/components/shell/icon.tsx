import {
  BookOpen, Calculator, Compass, Droplet, HandCoins, HeartHandshake, Home, Landmark, LayoutGrid, Route, SearchCheck, Siren, Users,
  type LucideProps,
} from 'lucide-react';

const map = { BookOpen, Calculator, Compass, Droplet, HandCoins, HeartHandshake, Home, Landmark, LayoutGrid, Route, SearchCheck, Siren, Users };

export function ModuleIcon({ name, ...p }: { name: string } & LucideProps) {
  const C = map[name as keyof typeof map] ?? LayoutGrid;
  return <C {...p} />;
}
