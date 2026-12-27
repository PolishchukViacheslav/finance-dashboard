import { createFileRoute } from '@tanstack/react-router';
import { useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

interface Product {
  id: number;
  title: string;
  description: string;
  price: number;
}

interface ProductsData {
  products: Product[];
}

type ProductsSearch = { q?: string };

function toQueryText(value: unknown): string | undefined {
  const item = Array.isArray(value) ? value[0] : value;
  if (typeof item === 'string') return item === '' ? undefined : item;
  if (typeof item === 'number' || typeof item === 'boolean') return String(item);
  return undefined;
}

function filterByTitle<T extends { title: string }>(items: T[], query: string): T[] {
  const needle = query.toLowerCase();
  return items.filter(item => item.title.toLowerCase().includes(needle));
}

export const Route = createFileRoute('/products')({
  validateSearch: (search: Record<string, unknown>): ProductsSearch => {
    const q = toQueryText(search.q);
    return q === undefined ? {} : { q };
  },
  loader: async () => {
    const res = await fetch('https://dummyjson.com/products');
    if (!res.ok) {
      throw new Error('Failed to fetch products');
    }
    return (await res.json()) as ProductsData;
  },
  component: ProductsPage,
});

function ProductsPage() {
  const { products } = Route.useLoaderData();
  const { q } = Route.useSearch();
  const navigate = Route.useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(q ?? '');
  const [adoptedQ, setAdoptedQ] = useState(q);

  // Adopt URL changes (reload, shared link, Back/Forward) into the box during render.
  if (q !== adoptedQ) {
    setAdoptedQ(q);
    setText(q ?? '');
  }

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value;
    setText(value);
    navigate({ search: value === '' ? {} : { q: value }, replace: true, resetScroll: false });
  };

  const clearSearch = () => {
    setText('');
    navigate({ search: {}, replace: true, resetScroll: false });
    inputRef.current?.focus();
  };

  const query = text.trim();
  const visibleProducts = query === '' ? products : filterByTitle(products, query);
  const noMatch = query !== '' && visibleProducts.length === 0;

  return (
    <div className="flex flex-col gap-4 p-4">
      <label htmlFor="product-search" className="sr-only">
        Search products
      </label>
      <Input
        id="product-search"
        type="search"
        ref={inputRef}
        value={text}
        onChange={handleChange}
        placeholder="Search products"
        autoComplete="off"
        className="w-full max-w-md"
      />
      <output className="block min-w-0 wrap-anywhere">{noMatch ? `No products match "${query}"` : ''}</output>
      {noMatch ? (
        <Button type="button" variant="outline" onClick={clearSearch} className="self-start">
          Clear search
        </Button>
      ) : (
        <div className="flex flex-wrap gap-4">
          {visibleProducts.map(product => (
            <Card key={product.id} className="max-w-400 w-full flex-1 min-w-[min(100%,24rem)]">
              <CardHeader>
                <CardTitle>{product.title}</CardTitle>
                <CardDescription>{product.description}</CardDescription>
                <CardContent>
                  <Button
                    variant="secondary"
                    className="w-full mt-4 cursor-pointer hover:bg-gray-500 hover:text-white transition-colors duration-300"
                  >
                    Buy for {product.price}
                  </Button>
                </CardContent>
              </CardHeader>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
