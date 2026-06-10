import type { __FEATURE_PASCAL__ } from '../types';

export function __FEATURE_PASCAL__List({ items }: { items: __FEATURE_PASCAL__[] }) {
  if (items.length === 0) {
    return <p>Keine Eintraege.</p>;
  }
  return (
    <ul>
      {items.map((item) => (
        <li key={item.id}>{item.name}</li>
      ))}
    </ul>
  );
}
